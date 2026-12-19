from dataclasses import asdict
from datetime import datetime, timedelta
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field

from app.core.calc_engine import VehicleConfig, compute_period_profit
from app.core.security import AuthenticatedUser, get_current_user
from app.services.notification_service import whatsapp_provider
from app.services.repository import repo

router = APIRouter(prefix="/api", tags=["expenses-dashboard"])


class ExpensePayload(BaseModel):
    expense_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    category: Literal["fuel", "charging", "maintenance", "data", "other"]
    amount_paise: int = Field(ge=0)
    litres: float = Field(default=0.0, ge=0, le=200)
    notes: str = Field(default="", max_length=300)


class SessionPayload(BaseModel):
    session_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    online_minutes: int = Field(ge=0, le=1440)
    active_minutes: int = Field(default=0, ge=0, le=1440)
    restaurant_wait_minutes: int = Field(default=0, ge=0, le=1440)
    dark_store_wait_minutes: int = Field(default=0, ge=0, le=1440)
    travel_without_order_minutes: int = Field(default=0, ge=0, le=1440)
    work_km: float = Field(default=0.0, ge=0, le=1000)
    empty_return_km: float = Field(default=0.0, ge=0, le=1000)


def _vehicle_cfg_from_dict(v: dict) -> VehicleConfig:
    return VehicleConfig(
        vehicle_type=v["vehicle_type"],
        petrol_mileage_km_per_l=float(v["petrol_mileage_km_per_l"]),
        petrol_price_paise_per_l=int(v["petrol_price_paise_per_l"]),
        electricity_price_paise_per_kwh=int(v["electricity_price_paise_per_kwh"]),
        ev_efficiency_km_per_kwh=float(v["ev_efficiency_km_per_kwh"]),
        daily_working_hours=float(v["daily_working_hours"]),
        daily_km=float(v["daily_km"]),
        monthly_maintenance_paise=int(v["monthly_maintenance_paise"]),
        monthly_mobile_data_paise=int(v["monthly_mobile_data_paise"]),
        working_days_per_month=int(v["working_days_per_month"]),
        min_desired_hourly_paise=int(v["min_desired_hourly_paise"]),
    )


@router.get("/expenses")
def list_expenses(current_user: AuthenticatedUser = Depends(get_current_user)):
    return {"records": repo.list_expenses(current_user.user_id)}


@router.post("/expenses", status_code=status.HTTP_201_CREATED)
def create_expense(
    payload: ExpensePayload,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    return {"record": repo.create_expense(current_user.user_id, payload.model_dump())}


@router.put("/expenses/{expense_id}")
def update_expense(
    expense_id: str,
    payload: ExpensePayload,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    updated = repo.update_expense(current_user.user_id, expense_id, payload.model_dump())
    if updated is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Expense not found.")
    return {"record": updated}


@router.delete("/expenses/{expense_id}")
def delete_expense(
    expense_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    if not repo.delete_expense(current_user.user_id, expense_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Expense not found.")
    return {"deleted": True, "id": expense_id}


@router.get("/sessions")
def list_sessions(current_user: AuthenticatedUser = Depends(get_current_user)):
    return {"records": repo.list_sessions(current_user.user_id)}


@router.post("/sessions", status_code=status.HTTP_201_CREATED)
def create_session(
    payload: SessionPayload,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    parts_total = (
        payload.active_minutes
        + payload.restaurant_wait_minutes
        + payload.dark_store_wait_minutes
        + payload.travel_without_order_minutes
    )
    if parts_total > payload.online_minutes:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Active and waiting minutes cannot exceed total online minutes.",
        )
    if payload.empty_return_km > payload.work_km:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Empty return km cannot exceed total work km.",
        )
    return {"record": repo.create_session(current_user.user_id, payload.model_dump())}


@router.delete("/sessions/{session_id}")
def delete_session(
    session_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    if not repo.delete_session(current_user.user_id, session_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")
    return {"deleted": True, "id": session_id}


def _aggregate_for_dates(
    *,
    earnings: list[dict],
    expenses: list[dict],
    sessions: list[dict],
    vehicle_cfg: VehicleConfig,
    start_date: str,
    end_date: str,
) -> dict:
    e_in = [r for r in earnings if start_date <= r["record_date"] <= end_date]
    x_in = [r for r in expenses if start_date <= r["expense_date"] <= end_date]
    s_in = [r for r in sessions if start_date <= r["session_date"] <= end_date]

    gross_paise = sum(r["gross_paise"] for r in e_in)

    # Actual fuel/charging entries prevent estimated fuel from being counted on top
    actual_energy = sum(r["amount_paise"] for r in x_in if r["category"] in ("fuel", "charging"))
    has_actual_energy = any(r["category"] in ("fuel", "charging") for r in x_in)

    actual_maint = sum(r["amount_paise"] for r in x_in if r["category"] == "maintenance")
    has_actual_maint = any(r["category"] == "maintenance" for r in x_in)

    actual_data = sum(r["amount_paise"] for r in x_in if r["category"] == "data")
    has_actual_data = any(r["category"] == "data" for r in x_in)

    other_paise = sum(r["amount_paise"] for r in x_in if r["category"] == "other")

    online_minutes = sum(s["online_minutes"] for s in s_in)
    active_minutes = sum(s["active_minutes"] for s in s_in)
    idle_minutes = max(0, online_minutes - active_minutes)
    work_km = sum(float(s["work_km"]) for s in s_in)

    active_dates = (
        {r["record_date"] for r in e_in}
        | {r["expense_date"] for r in x_in}
        | {r["session_date"] for r in s_in}
    )
    days_count = max(1, len(active_dates))

    # If no session km recorded yet, estimate km from profile daily_km only when earnings exist
    effective_km = work_km if work_km > 0 else (vehicle_cfg.daily_km * days_count if gross_paise > 0 else 0.0)
    effective_online_hours = (
        online_minutes / 60.0
        if online_minutes > 0
        else (vehicle_cfg.daily_working_hours * days_count if gross_paise > 0 else 0.0)
    )

    summary = compute_period_profit(
        gross_paise=gross_paise,
        work_km=effective_km,
        online_hours=effective_online_hours,
        idle_hours=idle_minutes / 60.0,
        vehicle=vehicle_cfg,
        days_count=days_count if active_dates else 0,
        actual_energy_paise=actual_energy if has_actual_energy else None,
        actual_maintenance_paise=actual_maint if has_actual_maint else None,
        actual_data_paise=actual_data if has_actual_data else None,
        other_expenses_paise=other_paise,
    )

    platform_totals: dict[str, int] = {}
    for r in e_in:
        platform_totals[r["platform_slug"]] = platform_totals.get(r["platform_slug"], 0) + r["gross_paise"]

    best_platform = None
    if platform_totals:
        best_slug = max(platform_totals, key=lambda k: platform_totals[k])
        best_platform = {
            "platform_slug": best_slug,
            "gross_paise": platform_totals[best_slug],
            "is_estimate": True,
        }

    return {
        "summary": asdict(summary),
        "online_minutes": online_minutes,
        "active_minutes": active_minutes,
        "idle_minutes": idle_minutes,
        "work_km": round(effective_km, 1),
        "platform_totals": platform_totals,
        "best_platform": best_platform,
        "per_platform_profit_is_estimate": True,
        "days_active": len(active_dates),
    }


@router.get("/dashboard")
def get_dashboard(
    period: Literal["daily", "weekly", "monthly"] = Query(default="weekly"),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    vehicle_cfg = _vehicle_cfg_from_dict(repo.get_or_create_vehicle(current_user.user_id))
    earnings = repo.list_earnings(current_user.user_id)
    expenses = repo.list_expenses(current_user.user_id)
    sessions = repo.list_sessions(current_user.user_id)

    today = datetime.now().date()
    if period == "daily":
        start_d = today
    elif period == "weekly":
        start_d = today - timedelta(days=6)
    else:
        start_d = today - timedelta(days=29)

    agg = _aggregate_for_dates(
        earnings=earnings,
        expenses=expenses,
        sessions=sessions,
        vehicle_cfg=vehicle_cfg,
        start_date=start_d.isoformat(),
        end_date=today.isoformat(),
    )

    # Build Recharts series by day in the selected window
    chart_series: list[dict] = []
    span_days = (today - start_d).days + 1
    for offset in range(span_days):
        d_str = (start_d + timedelta(days=offset)).isoformat()
        day_agg = _aggregate_for_dates(
            earnings=earnings,
            expenses=expenses,
            sessions=sessions,
            vehicle_cfg=vehicle_cfg,
            start_date=d_str,
            end_date=d_str,
        )
        chart_series.append(
            {
                "date": d_str,
                "label": d_str[5:],
                "gross_rupees": round(day_agg["summary"]["gross_paise"] / 100),
                "expenses_rupees": round(day_agg["summary"]["total_expenses_paise"] / 100),
                "profit_rupees": round(day_agg["summary"]["operating_profit_paise"] / 100),
            }
        )

    # Daily profit card for today (or most recent date with data)
    latest_date = today.isoformat()
    if not any(r["record_date"] == latest_date for r in earnings) and earnings:
        latest_date = earnings[0]["record_date"]
    daily_card = _aggregate_for_dates(
        earnings=earnings,
        expenses=expenses,
        sessions=sessions,
        vehicle_cfg=vehicle_cfg,
        start_date=latest_date,
        end_date=latest_date,
    )
    daily_card["date"] = latest_date
    daily_card["whatsapp_status"] = asdict(
        whatsapp_provider.send_daily_summary("", "")
    )

    has_demo = any(r.get("is_demo") for r in earnings) or any(
        r.get("is_demo") for r in expenses
    )

    # Previous period for WoW / MoM comparison
    span = (today - start_d).days + 1
    prev_end = start_d - timedelta(days=1)
    prev_start = prev_end - timedelta(days=span - 1)
    prev_agg = _aggregate_for_dates(
        earnings=earnings,
        expenses=expenses,
        sessions=sessions,
        vehicle_cfg=vehicle_cfg,
        start_date=prev_start.isoformat(),
        end_date=prev_end.isoformat(),
    )

    s_now = agg["summary"]
    s_prev = prev_agg["summary"]
    fuel_diff_rupees = round((s_now["energy_paise"] - s_prev["energy_paise"]) / 100)
    profit_diff_rupees = round((s_now["operating_profit_paise"] - s_prev["operating_profit_paise"]) / 100)

    if fuel_diff_rupees > 0:
        fuel_cmp_text = f"Petrol/charging par ₹{fuel_diff_rupees} zyada gaya / ₹{fuel_diff_rupees} more spent on fuel vs previous period."
    elif fuel_diff_rupees < 0:
        fuel_cmp_text = f"Petrol/charging par ₹{abs(fuel_diff_rupees)} bacha / ₹{abs(fuel_diff_rupees)} less spent on fuel vs previous period."
    else:
        fuel_cmp_text = "Fuel/charging spend is the same as the previous period."

    # Source labels for transparency
    e_in = [r for r in earnings if start_d.isoformat() <= r["record_date"] <= today.isoformat()]
    sources_used = {r.get("source", "manual") for r in e_in}
    gross_source_label = (
        "edited"
        if "edited" in sources_used
        else "from screenshot (OCR)"
        if "ocr" in sources_used
        else "typed by you"
    )
    s_in = [s for s in sessions if start_d.isoformat() <= s["session_date"] <= today.isoformat()]
    has_measured_session = any(s.get("distance_source") == "measured" for s in s_in)

    explanations = {
        "gross": {
            "title": "App Payout (Gross)",
            "formula": f"Sum of {len(e_in)} payout entries = ₹{round(s_now['gross_paise']/100):,}",
            "source_label": gross_source_label,
            "is_estimate": False,
        },
        "expenses": {
            "title": "Total Kharcha (Expenses)",
            "formula": (
                f"Fuel/EV (₹{round(s_now['energy_paise']/100):,}) + "
                f"Gaadi repair (₹{round(s_now['maintenance_paise']/100):,}) + "
                f"Phone (₹{round(s_now['data_paise']/100):,}) + "
                f"Other (₹{round(s_now['other_expenses_paise']/100):,}) = ₹{round(s_now['total_expenses_paise']/100):,}"
            ),
            "source_label": "typed by you" if s_now["energy_source"] == "actual" else "estimated",
            "is_estimate": s_now["energy_source"] != "actual",
        },
        "profit": {
            "title": "Asli Kamai (Real Operating Profit)",
            "formula": f"₹{round(s_now['gross_paise']/100):,} (Payout) − ₹{round(s_now['total_expenses_paise']/100):,} (Kharcha) = ₹{round(s_now['operating_profit_paise']/100):,}",
            "source_label": "estimated" if s_now["energy_source"] != "actual" else "measured",
            "is_estimate": s_now["energy_source"] != "actual",
        },
        "net_hourly": {
            "title": "Per Hour Kamai",
            "formula": (
                f"₹{round(s_now['operating_profit_paise']/100):,} ÷ {round(agg['online_minutes']/60, 1)} hrs = ₹{round(s_now['net_hourly_paise']/100)}/hr"
                if s_now["net_hourly_paise"] is not None and agg["online_minutes"] > 0
                else "Online hours are 0, so hourly rate is not calculated."
            ),
            "source_label": "measured" if has_measured_session else "estimated",
            "is_estimate": not has_measured_session,
        },
        "idle_time": {
            "title": "Free / Waiting Time",
            "formula": (
                f"{round(agg['online_minutes']/60, 1)}h online − {round(agg['active_minutes']/60, 1)}h active = "
                f"{round(agg['idle_minutes']/60, 1)}h idle (opportunity cost ₹{round(s_now['waiting_opportunity_cost_paise']/100):,}, NOT cash spent)"
            ),
            "source_label": "measured" if s_in else "estimated",
            "is_estimate": not bool(s_in),
        },
    }

    cost_breakdown = {
        "per_100_rupees": round(s_now["expense_pct"]),
        "fuel_paise": s_now["energy_paise"],
        "maintenance_paise": s_now["maintenance_paise"],
        "data_paise": s_now["data_paise"],
        "other_paise": s_now["other_expenses_paise"],
    }

    return {
        "period": period,
        "start_date": start_d.isoformat(),
        "end_date": today.isoformat(),
        **agg,
        "chart_series": chart_series,
        "daily_card": daily_card,
        "has_demo_data": has_demo,
        "explanations": explanations,
        "cost_breakdown": cost_breakdown,
        "period_comparison": {
            "prev_start_date": prev_start.isoformat(),
            "prev_end_date": prev_end.isoformat(),
            "fuel_diff_paise": s_now["energy_paise"] - s_prev["energy_paise"],
            "profit_diff_paise": s_now["operating_profit_paise"] - s_prev["operating_profit_paise"],
            "profit_diff_rupees": profit_diff_rupees,
            "fuel_comparison_text": fuel_cmp_text,
        },
    }


@router.post("/demo/load")
def load_demo_data(current_user: AuthenticatedUser = Depends(get_current_user)):
    """Create 60 days of realistic demo earnings, expenses, and sessions marked is_demo=True."""
    repo.clear_demo_data(current_user.user_id)
    today = datetime.now().date()
    platforms = ["zomato", "swiggy", "blinkit", "zepto", "rapido"]

    created_count = 0
    for i in range(60):
        d = (today - timedelta(days=i)).isoformat()
        p1 = platforms[i % len(platforms)]
        p2 = platforms[(i + 2) % len(platforms)]
        gross1 = 62000 + (i % 5) * 6500
        gross2 = 34000 + (i % 4) * 4500

        repo.create_earning(
            current_user.user_id,
            {
                "platform_slug": p1,
                "record_date": d,
                "gross_paise": gross1,
                "incentives_paise": 8000,
                "bonuses_paise": 4000 if i % 3 == 0 else 0,
                "completed_orders": 9 + (i % 4),
                "source": "ocr" if i % 2 == 0 else "manual",
                "is_demo": True,
                "notes": "Demo shift 1",
            },
        )
        repo.create_earning(
            current_user.user_id,
            {
                "platform_slug": p2,
                "record_date": d,
                "gross_paise": gross2,
                "incentives_paise": 3000,
                "bonuses_paise": 0,
                "completed_orders": 5 + (i % 3),
                "source": "manual",
                "is_demo": True,
                "notes": "Demo shift 2",
            },
        )
        repo.create_expense(
            current_user.user_id,
            {
                "expense_date": d,
                "category": "fuel",
                "amount_paise": 18500 + (i % 5) * 1500,
                "notes": "Demo petrol refill",
                "is_demo": True,
            },
        )
        online_min = 480 + (i % 3) * 30
        active_min = 360 + (i % 3) * 20
        rest_wait = 55 + (i % 4) * 5
        dark_wait = 35
        travel_empty = online_min - active_min - rest_wait - dark_wait
        repo.create_session(
            current_user.user_id,
            {
                "session_date": d,
                "online_minutes": online_min,
                "active_minutes": active_min,
                "restaurant_wait_minutes": rest_wait,
                "dark_store_wait_minutes": dark_wait,
                "travel_without_order_minutes": max(0, travel_empty),
                "work_km": 78.0 + (i % 6) * 4.0,
                "empty_return_km": 14.0 + (i % 4) * 2.0,
                "is_demo": True,
            },
        )
        created_count += 1

    return {"loaded_days": created_count}


@router.delete("/demo/clear")
def clear_demo_data(current_user: AuthenticatedUser = Depends(get_current_user)):
    """Remove ONLY demo records (is_demo=True), keeping all real user records intact."""
    removed = repo.clear_demo_data(current_user.user_id)
    return {"removed_records": removed}
