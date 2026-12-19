from dataclasses import asdict
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.api.routes_dashboard import _vehicle_cfg_from_dict
from app.core.calc_engine import analyze_shift_leaks, compute_period_profit
from app.core.security import AuthenticatedUser, get_current_user
from app.services.repository import repo

router = APIRouter(prefix="/api/leaks", tags=["leak-detector"])


class LeakAnalyzeRequest(BaseModel):
    session_date: str = Field(default="2026-12-16", pattern=r"^\d{4}-\d{2}-\d{2}$")
    online_minutes: int = Field(ge=0, le=1440)
    active_minutes: int = Field(ge=0, le=1440)
    restaurant_wait_minutes: int = Field(default=0, ge=0, le=1440)
    dark_store_wait_minutes: int = Field(default=0, ge=0, le=1440)
    travel_without_order_minutes: int = Field(default=0, ge=0, le=1440)
    work_km: float = Field(default=0.0, ge=0, le=1000)
    empty_return_km: float = Field(default=0.0, ge=0, le=1000)
    save_session: bool = False


@router.get("/summary")
def get_leaks_summary(current_user: AuthenticatedUser = Depends(get_current_user)):
    vehicle_cfg = _vehicle_cfg_from_dict(repo.get_or_create_vehicle(current_user.user_id))
    sessions = repo.list_sessions(current_user.user_id)
    earnings = repo.list_earnings(current_user.user_id)
    expenses = repo.list_expenses(current_user.user_id)

    # Compute historical net hourly rate if sessions + earnings exist
    total_gross = sum(e["gross_paise"] for e in earnings)
    total_online_h = sum(s["online_minutes"] for s in sessions) / 60.0
    total_km = sum(float(s["work_km"]) for s in sessions)
    actual_energy = sum(x["amount_paise"] for x in expenses if x["category"] in ("fuel", "charging"))
    has_actual_energy = any(x["category"] in ("fuel", "charging") for x in expenses)
    other_exp = sum(x["amount_paise"] for x in expenses if x["category"] == "other")

    historical_hourly: int | None = None
    if total_online_h > 0 and total_gross > 0:
        perf = compute_period_profit(
            gross_paise=total_gross,
            work_km=total_km,
            online_hours=total_online_h,
            vehicle=vehicle_cfg,
            days_count=max(1, len({s["session_date"] for s in sessions})),
            actual_energy_paise=actual_energy if has_actual_energy else None,
            other_expenses_paise=other_exp,
        )
        historical_hourly = perf.net_hourly_paise

    analysis = analyze_shift_leaks(
        online_minutes=sum(s["online_minutes"] for s in sessions),
        active_minutes=sum(s["active_minutes"] for s in sessions),
        restaurant_wait_minutes=sum(s["restaurant_wait_minutes"] for s in sessions),
        dark_store_wait_minutes=sum(s["dark_store_wait_minutes"] for s in sessions),
        travel_without_order_minutes=sum(s["travel_without_order_minutes"] for s in sessions),
        work_km=total_km,
        empty_return_km=sum(float(s["empty_return_km"]) for s in sessions),
        vehicle=vehicle_cfg,
        historical_net_hourly_paise=historical_hourly,
    )
    return {"analysis": asdict(analysis), "sessions": sessions}


@router.post("/analyze")
def analyze_or_save_leak_session(
    payload: LeakAnalyzeRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    vehicle_cfg = _vehicle_cfg_from_dict(repo.get_or_create_vehicle(current_user.user_id))
    try:
        analysis = analyze_shift_leaks(
            online_minutes=payload.online_minutes,
            active_minutes=payload.active_minutes,
            restaurant_wait_minutes=payload.restaurant_wait_minutes,
            dark_store_wait_minutes=payload.dark_store_wait_minutes,
            travel_without_order_minutes=payload.travel_without_order_minutes,
            work_km=payload.work_km,
            empty_return_km=payload.empty_return_km,
            vehicle=vehicle_cfg,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

    saved_session = None
    if payload.save_session:
        saved_session = repo.create_session(
            current_user.user_id,
            {
                "session_date": payload.session_date,
                "online_minutes": payload.online_minutes,
                "active_minutes": payload.active_minutes,
                "restaurant_wait_minutes": payload.restaurant_wait_minutes,
                "dark_store_wait_minutes": payload.dark_store_wait_minutes,
                "travel_without_order_minutes": payload.travel_without_order_minutes,
                "work_km": payload.work_km,
                "empty_return_km": payload.empty_return_km,
            },
        )
    return {"analysis": asdict(analysis), "session": saved_session}
