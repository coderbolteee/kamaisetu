import calendar
from dataclasses import asdict
from datetime import datetime
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from pydantic import BaseModel, Field

from app.api.routes_dashboard import _aggregate_for_dates, _vehicle_cfg_from_dict
from app.core.calc_engine import (
    IST,
    resolve_daily_distance,
    shift_ist_date,
    to_ist_datetime,
    validate_odometer_pair,
)
from app.core.security import AuthenticatedUser, get_current_user
from app.services.ocr_service import ocr_provider
from app.services.repository import repo

router = APIRouter(prefix="/api/shifts", tags=["shifts"])


class StartShiftRequest(BaseModel):
    start_time_ist: str | None = None
    odometer_start: int | None = Field(default=None, ge=0)


class EndShiftRequest(BaseModel):
    end_time_ist: str | None = None
    odometer_start: int | None = Field(default=None, ge=0)
    odometer_end: int | None = Field(default=None, ge=0)
    fuel_litres: float | None = Field(default=None, ge=0)


class FixShiftTimesRequest(BaseModel):
    start_time_ist: str
    end_time_ist: str


class MonthlySuggestionRespondRequest(BaseModel):
    month: str = Field(pattern=r"^\d{4}-\d{2}$")
    accept: bool


@router.get("/active")
def get_active_shift(current_user: AuthenticatedUser = Depends(get_current_user)):
    active = repo.get_active_shift(current_user.user_id)
    if not active:
        return {"active": None, "needs_14h_reminder": False, "elapsed_minutes": 0}

    start_dt = to_ist_datetime(active["start_time_ist"])
    now_dt = datetime.now(IST)
    elapsed_minutes = max(0, round((now_dt - start_dt).total_seconds() / 60))
    return {
        "active": active,
        "elapsed_minutes": elapsed_minutes,
        "needs_14h_reminder": elapsed_minutes >= 14 * 60,
    }


@router.post("/start", status_code=status.HTTP_201_CREATED)
def start_shift(
    payload: StartShiftRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    start_dt = (
        to_ist_datetime(payload.start_time_ist)
        if payload.start_time_ist
        else datetime.now(IST)
    )
    session_date = shift_ist_date(start_dt)
    active = repo.start_active_shift(
        user_id=current_user.user_id,
        session_date=session_date,
        start_time_ist=start_dt.isoformat(),
        odometer_start=payload.odometer_start,
    )
    return {"active": active}


@router.post("/end", status_code=status.HTTP_201_CREATED)
def end_shift(
    payload: EndShiftRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    active = repo.get_active_shift(current_user.user_id)
    if not active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No active shift found. Start a shift first.",
        )

    start_dt = to_ist_datetime(active["start_time_ist"])
    end_dt = (
        to_ist_datetime(payload.end_time_ist)
        if payload.end_time_ist
        else datetime.now(IST)
    )
    if end_dt < start_dt:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="End time cannot be earlier than start time.",
        )

    odo_start = payload.odometer_start if payload.odometer_start is not None else active.get("odometer_start")
    odo_end = payload.odometer_end

    ok, err_msg, _diff = validate_odometer_pair(odo_start, odo_end)
    if not ok:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=err_msg,
        )

    online_minutes = min(1440, max(1, round((end_dt - start_dt).total_seconds() / 60)))
    session_date = shift_ist_date(start_dt)

    vehicle = repo.get_or_create_vehicle(current_user.user_id)
    # Check if fuel expense with litres was logged on this date
    day_litres = payload.fuel_litres
    if day_litres is None:
        expenses = repo.list_expenses(current_user.user_id)
        litres_sum = sum(
            float(x.get("litres", 0.0) or 0.0)
            for x in expenses
            if x["expense_date"] == session_date and x["category"] == "fuel"
        )
        day_litres = litres_sum if litres_sum > 0 else None

    work_km, dist_source = resolve_daily_distance(
        odometer_start=odo_start,
        odometer_end=odo_end,
        fuel_litres=day_litres,
        petrol_mileage_km_per_l=float(vehicle["petrol_mileage_km_per_l"]),
        online_hours=online_minutes / 60.0,
        default_daily_km=float(vehicle["daily_km"]),
    )

    saved_session = repo.create_session(
        current_user.user_id,
        {
            "session_date": session_date,
            "online_minutes": online_minutes,
            "active_minutes": online_minutes,
            "work_km": work_km,
            "distance_source": dist_source,
            "start_time_ist": start_dt.isoformat(),
            "end_time_ist": end_dt.isoformat(),
            "odometer_start": odo_start,
            "odometer_end": odo_end,
        },
    )
    repo.clear_active_shift(current_user.user_id)

    # Check if any earning was already logged today (at most 1 day-end question a day)
    today_earnings = [
        e for e in repo.list_earnings(current_user.user_id) if e["record_date"] == session_date
    ]
    return {
        "session": saved_session,
        "ask_day_end_earning": len(today_earnings) == 0,
    }


@router.put("/{session_id}/times")
def fix_shift_times(
    session_id: str,
    payload: FixShiftTimesRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    start_dt = to_ist_datetime(payload.start_time_ist)
    end_dt = to_ist_datetime(payload.end_time_ist)
    if end_dt < start_dt:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="End time cannot be earlier than start time.",
        )
    online_minutes = min(1440, max(1, round((end_dt - start_dt).total_seconds() / 60)))
    session_date = shift_ist_date(start_dt)
    updated = repo.update_session_times(
        current_user.user_id,
        session_id,
        start_dt.isoformat(),
        end_dt.isoformat(),
        online_minutes,
        session_date,
    )
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")
    return {"session": updated}


@router.post("/odometer-ocr")
async def read_odometer_photo(
    file: UploadFile = File(...),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Run digits-only OCR on an odometer photo in memory and never store the image."""
    content_type = (file.content_type or "").lower()
    if content_type not in {"image/png", "image/jpeg", "image/jpg", "image/webp"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PNG, JPG, or WEBP photos are supported.",
        )
    data = await file.read()
    if not data or len(data) > 8 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Photo must be under 8 MB.",
        )

    try:
        digits, tesseract_ok = ocr_provider.extract_odometer_digits(data)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not read photo.",
        ) from exc

    return {
        "digits": digits,
        "tesseract_available": tesseract_ok,
        "photo_stored": False,
    }


def _compute_monthly_stats(user_id: str, month: str) -> dict:
    year, mon = map(int, month.split("-"))
    last_day = calendar.monthrange(year, mon)[1]
    start_date = f"{month}-01"
    end_date = f"{month}-{last_day:02d}"

    vehicle = repo.get_or_create_vehicle(user_id)
    vehicle_cfg = _vehicle_cfg_from_dict(vehicle)
    earnings = repo.list_earnings(user_id)
    expenses = repo.list_expenses(user_id)
    sessions = repo.list_sessions(user_id)

    agg = _aggregate_for_dates(
        earnings=earnings,
        expenses=expenses,
        sessions=sessions,
        vehicle_cfg=vehicle_cfg,
        start_date=start_date,
        end_date=end_date,
    )

    s_in = [s for s in sessions if start_date <= s["session_date"] <= end_date]
    x_in = [x for x in expenses if start_date <= x["expense_date"] <= end_date]
    e_in = [e for e in earnings if start_date <= e["record_date"] <= end_date]

    active_dates = (
        {s["session_date"] for s in s_in}
        | {e["record_date"] for e in e_in}
    )
    days_worked = len(active_dates)

    total_online_h = sum(s["online_minutes"] for s in s_in) / 60.0
    total_km = sum(float(s["work_km"]) for s in s_in)

    avg_hours = round(total_online_h / days_worked, 1) if days_worked > 0 and total_online_h > 0 else float(vehicle["daily_working_hours"])
    avg_km = round(total_km / days_worked, 1) if days_worked > 0 and total_km > 0 else float(vehicle["daily_km"])

    actual_maint = sum(x["amount_paise"] for x in x_in if x["category"] == "maintenance")
    actual_data = sum(x["amount_paise"] for x in x_in if x["category"] == "data")

    can_suggest = days_worked >= 7
    suggestion_text = (
        f"You worked {days_worked} days this month, averaging {avg_hours} hours and {avg_km} km/day. Update your settings?"
        if can_suggest
        else "Need at least 7 days of data before suggesting settings updates."
    )

    return {
        "month": month,
        "days_worked": days_worked,
        "avg_hours_per_day": avg_hours,
        "avg_km_per_day": avg_km,
        "actual_maintenance_paise": actual_maint,
        "actual_data_paise": actual_data,
        "real_operating_profit_paise": agg["summary"]["operating_profit_paise"],
        "can_suggest_update": can_suggest,
        "suggestion_text": suggestion_text,
        "summary": agg["summary"],
    }


@router.get("/monthly-suggestion")
def get_monthly_suggestion(
    month: str = Query(pattern=r"^\d{4}-\d{2}$"),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    return _compute_monthly_stats(current_user.user_id, month)


@router.post("/monthly-suggestion/respond")
def respond_monthly_suggestion(
    payload: MonthlySuggestionRespondRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    stats = _compute_monthly_stats(current_user.user_id, payload.month)
    vehicle = repo.get_or_create_vehicle(current_user.user_id)

    if not payload.accept or not stats["can_suggest_update"]:
        return {"updated": False, "vehicle": vehicle, "stats": stats}

    # Save snapshot before applying confirmed update
    repo.save_vehicle_snapshot(current_user.user_id, payload.month, vehicle)

    next_maint = (
        stats["actual_maintenance_paise"]
        if stats["actual_maintenance_paise"] > 0
        else vehicle["monthly_maintenance_paise"]
    )
    next_data = (
        stats["actual_data_paise"]
        if stats["actual_data_paise"] > 0
        else vehicle["monthly_mobile_data_paise"]
    )

    updated = repo.upsert_vehicle(
        current_user.user_id,
        {
            "vehicle_type": vehicle["vehicle_type"],
            "petrol_mileage_km_per_l": vehicle["petrol_mileage_km_per_l"],
            "petrol_price_paise_per_l": vehicle["petrol_price_paise_per_l"],
            "electricity_price_paise_per_kwh": vehicle["electricity_price_paise_per_kwh"],
            "ev_efficiency_km_per_kwh": vehicle["ev_efficiency_km_per_kwh"],
            "daily_working_hours": stats["avg_hours_per_day"],
            "daily_km": stats["avg_km_per_day"],
            "monthly_maintenance_paise": next_maint,
            "monthly_mobile_data_paise": next_data,
            "working_days_per_month": max(1, min(31, stats["days_worked"])),
            "min_desired_hourly_paise": vehicle["min_desired_hourly_paise"],
        },
    )
    return {"updated": True, "vehicle": updated, "stats": stats}
