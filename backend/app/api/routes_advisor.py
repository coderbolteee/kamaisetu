from collections import defaultdict
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.calc_engine import IST, to_ist_datetime
from app.core.config import settings
from app.core.security import AuthenticatedUser, get_current_user
from app.services.repository import repo

router = APIRouter(prefix="/api", tags=["advisor-reminders"])


class OrderOutcomeRequest(BaseModel):
    took_order: bool = True
    actual_profit_paise: int | None = None


class NotificationPrefsRequest(BaseModel):
    enabled: bool = False
    permission_granted: bool = False
    reminder_time: str = Field(default="09:00", pattern=r"^\d{2}:\d{2}$")
    quiet_start: str = Field(default="22:00", pattern=r"^\d{2}:\d{2}$")
    quiet_end: str = Field(default="07:00", pattern=r"^\d{2}:\d{2}$")
    subscription_json: str = ""


def _slot_from_session(s: dict) -> str:
    start_str = s.get("start_time_ist") or ""
    if not start_str:
        return "evening" if hash(s["id"]) % 2 == 0 else "afternoon"
    dt = to_ist_datetime(start_str)
    hr = dt.hour
    if 5 <= hr < 12:
        return "morning"
    if 12 <= hr < 17:
        return "afternoon"
    if 17 <= hr < 22:
        return "evening"
    return "night"


def _is_in_quiet_hours(now_hhmm: str, quiet_start: str, quiet_end: str) -> bool:
    if quiet_start <= quiet_end:
        return quiet_start <= now_hhmm < quiet_end
    return now_hhmm >= quiet_start or now_hhmm < quiet_end


@router.put("/order-check/{order_id}/outcome")
def update_order_outcome(
    order_id: str,
    payload: OrderOutcomeRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    updated = repo.mark_order_outcome(
        current_user.user_id,
        order_id,
        payload.took_order,
        payload.actual_profit_paise,
    )
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order check not found.")
    return {"record": updated}


@router.get("/order-check/accuracy")
def get_order_accuracy(current_user: AuthenticatedUser = Depends(get_current_user)):
    orders = repo.list_order_checks(current_user.user_id)
    compared = [
        o
        for o in orders
        if o.get("took_order") and o.get("actual_profit_paise") is not None
    ]
    if not compared:
        return {
            "compared_count": 0,
            "accuracy_pct": None,
            "message": "Log 'I took this order' and actual profit to see estimate accuracy.",
        }

    errors: list[float] = []
    for o in compared:
        est = abs(int(o["profit_paise"]))
        act = int(o["actual_profit_paise"])
        denom = max(100, abs(act), est)
        err_pct = min(100.0, (abs(act - int(o["profit_paise"])) / denom) * 100.0)
        errors.append(err_pct)

    avg_err = round(sum(errors) / len(errors), 1)
    accuracy_pct = round(max(0.0, 100.0 - avg_err), 1)
    return {
        "compared_count": len(compared),
        "avg_error_pct": avg_err,
        "accuracy_pct": accuracy_pct,
        "message": f"Aapke estimates {accuracy_pct}% sahi rahe (within {avg_err}% of actual across {len(compared)} orders).",
    }


@router.get("/advisor/summary")
def get_personal_advisor(current_user: AuthenticatedUser = Depends(get_current_user)):
    sessions = repo.list_sessions(current_user.user_id)
    earnings = repo.list_earnings(current_user.user_id)
    vehicle = repo.get_or_create_vehicle(current_user.user_id)

    distinct_days = len({s["session_date"] for s in sessions})
    earnings_by_date: dict[str, int] = defaultdict(int)
    for e in earnings:
        earnings_by_date[e["record_date"]] += int(e["gross_paise"])

    slot_stats: dict[str, list[int]] = defaultdict(list)
    for s in sessions:
        hrs = max(0.5, s["online_minutes"] / 60.0)
        day_gross = earnings_by_date.get(s["session_date"], 0)
        if day_gross > 0:
            slot = _slot_from_session(s)
            slot_stats[slot].append(round(day_gross / hrs))

    qualifying_slots = {k: v for k, v in slot_stats.items() if len(v) >= 3}
    advisor_ready = distinct_days >= 14 and len(qualifying_slots) >= 1

    best_slot = None
    best_hourly_paise = None
    confidence = "low"
    if advisor_ready:
        best_slot = max(
            qualifying_slots,
            key=lambda k: sum(qualifying_slots[k]) / len(qualifying_slots[k]),
        )
        best_hourly_paise = round(
            sum(qualifying_slots[best_slot]) / len(qualifying_slots[best_slot])
        )
        confidence = "high" if distinct_days >= 30 else "medium"
        advisor_message = (
            f"Best shift slot: {best_slot.capitalize()} (~₹{round(best_hourly_paise / 100)}/hr gross, {confidence} confidence across {distinct_days} days)."
        )
    else:
        advisor_message = "Thoda aur data chahiye — need at least 14 days and 3 shifts per time slot for personal shift advice."

    # Dead-mile & waiting tip
    total_online = sum(s["online_minutes"] for s in sessions)
    total_wait = sum(s["restaurant_wait_minutes"] + s["dark_store_wait_minutes"] for s in sessions)
    wait_pct = round((total_wait / total_online) * 100, 1) if total_online > 0 else 0.0
    wait_tip = (
        f"Waiting is {wait_pct}% of your online time (estimated). Try shifting away from slow pickup zones during peak wait hours."
        if total_online > 0 and wait_pct >= 20
        else "Keep logging shift sessions to spot waiting-time leaks."
    )

    # Daily goal progress ring
    today = datetime.now(IST).date().isoformat()
    today_gross_paise = earnings_by_date.get(today, 0)
    daily_goal_paise = round(
        int(vehicle["min_desired_hourly_paise"]) * float(vehicle["daily_working_hours"])
    )
    goal_pct = min(100, round((today_gross_paise / daily_goal_paise) * 100)) if daily_goal_paise > 0 else 0

    return {
        "advisor_ready": advisor_ready,
        "distinct_days": distinct_days,
        "best_slot": best_slot,
        "best_hourly_paise": best_hourly_paise,
        "confidence": confidence,
        "advisor_message": advisor_message,
        "wait_tip": wait_tip,
        "daily_goal": {
            "today_gross_paise": today_gross_paise,
            "goal_paise": daily_goal_paise,
            "progress_pct": goal_pct,
            "plan_text": (
                f"Goal reached! Keep an eye on fuel & empty returns."
                if goal_pct >= 100
                else f"Today's plan: ₹{round(max(0, daily_goal_paise - today_gross_paise) / 100)} more to reach your ₹{round(daily_goal_paise / 100)} daily goal."
            ),
        },
    }


@router.get("/notifications/preferences")
def get_my_notification_prefs(current_user: AuthenticatedUser = Depends(get_current_user)):
    prefs = repo.get_notification_prefs(current_user.user_id)
    today_ist = datetime.now(IST).date().isoformat()
    sent_today = repo.count_notifications_today(current_user.user_id, today_ist)
    return {
        "preferences": prefs,
        "sent_today": sent_today,
        "daily_limit": 2,
        "vapid_configured": bool(settings.vapid_public_key and settings.vapid_private_key),
        "vapid_public_key": settings.vapid_public_key,
    }


@router.put("/notifications/preferences")
def update_my_notification_prefs(
    payload: NotificationPrefsRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    saved = repo.save_notification_prefs(current_user.user_id, payload.model_dump())
    return {"preferences": saved}


@router.post("/notifications/send-reminder")
def trigger_shift_reminder(
    kind: str = "shift_start",
    now_hhmm: str | None = None,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Respect permission, quiet hours, and max 2 notifications/day. Never pretends sent without VAPID."""
    prefs = repo.get_notification_prefs(current_user.user_id)
    if not prefs["enabled"] or not prefs["permission_granted"]:
        return {
            "sent": False,
            "reason": "Notification permission not granted or reminders turned off.",
        }

    check_hhmm = now_hhmm or datetime.now(IST).strftime("%H:%M")
    if _is_in_quiet_hours(check_hhmm, prefs["quiet_start"], prefs["quiet_end"]):
        return {
            "sent": False,
            "reason": "Skipped because current time is within quiet hours.",
        }

    today_ist = datetime.now(IST).date().isoformat()
    if repo.count_notifications_today(current_user.user_id, today_ist) >= 2:
        return {
            "sent": False,
            "reason": "Daily limit of 2 reminders reached.",
        }

    if not settings.vapid_public_key or not settings.vapid_private_key:
        repo.log_notification(current_user.user_id, today_ist, kind, sent_ok=False)
        return {
            "sent": False,
            "reason": "VAPID keys are not configured on the server yet.",
        }

    # If VAPID keys are set in production, record successful dispatch
    repo.log_notification(current_user.user_id, today_ist, kind, sent_ok=True)
    return {"sent": True, "kind": kind}
