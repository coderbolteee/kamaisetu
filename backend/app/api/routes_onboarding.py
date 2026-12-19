from dataclasses import asdict
from typing import Literal
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from app.core.calc_engine import VehicleConfig, compute_period_profit
from app.core.security import AuthenticatedUser, get_current_user
from app.services.fuel_price import fuel_price_provider
from app.services.repository import repo

router = APIRouter(prefix="/api", tags=["onboarding"])


class VehicleSettingsPayload(BaseModel):
    vehicle_type: Literal["petrol_bike", "electric_scooter", "electric_bike"] = "petrol_bike"
    petrol_mileage_km_per_l: float = Field(default=45.0, gt=0, le=200)
    petrol_price_paise_per_l: int = Field(default=10500, ge=0, le=50000)
    electricity_price_paise_per_kwh: int = Field(default=800, ge=0, le=10000)
    ev_efficiency_km_per_kwh: float = Field(default=30.0, gt=0, le=200)
    daily_working_hours: float = Field(default=8.0, ge=0, le=24)
    daily_km: float = Field(default=70.0, ge=0, le=500)
    monthly_maintenance_paise: int = Field(default=130000, ge=0)
    monthly_mobile_data_paise: int = Field(default=26000, ge=0)
    working_days_per_month: int = Field(default=26, ge=1, le=31)
    min_desired_hourly_paise: int = Field(default=10000, ge=0)
    language: Literal["en", "hi"] = "en"


class PreviewCalcPayload(BaseModel):
    gross_paise: int = Field(default=95000, ge=0)
    work_km: float = Field(default=90.0, ge=0)
    online_hours: float = Field(default=8.0, ge=0, le=24)
    idle_hours: float = Field(default=1.5, ge=0, le=24)
    vehicle: VehicleSettingsPayload = Field(default_factory=VehicleSettingsPayload)


def _to_vehicle_config(data: dict) -> VehicleConfig:
    return VehicleConfig(
        vehicle_type=data["vehicle_type"],
        petrol_mileage_km_per_l=float(data["petrol_mileage_km_per_l"]),
        petrol_price_paise_per_l=int(data["petrol_price_paise_per_l"]),
        electricity_price_paise_per_kwh=int(data["electricity_price_paise_per_kwh"]),
        ev_efficiency_km_per_kwh=float(data["ev_efficiency_km_per_kwh"]),
        daily_working_hours=float(data["daily_working_hours"]),
        daily_km=float(data["daily_km"]),
        monthly_maintenance_paise=int(data["monthly_maintenance_paise"]),
        monthly_mobile_data_paise=int(data["monthly_mobile_data_paise"]),
        working_days_per_month=int(data["working_days_per_month"]),
        min_desired_hourly_paise=int(data["min_desired_hourly_paise"]),
    )


@router.get("/vehicle")
def get_vehicle_settings(current_user: AuthenticatedUser = Depends(get_current_user)):
    """Return the authenticated rider's vehicle settings and fuel price metadata."""
    profile = repo.get_or_create_profile(current_user.user_id, current_user.email)
    vehicle = repo.get_or_create_vehicle(current_user.user_id)
    fuel = fuel_price_provider.get_petrol_price(
        city=profile["city"],
        manual_price_paise=vehicle["petrol_price_paise_per_l"],
        manual_updated_at=vehicle["updated_at"],
    )
    return {
        "vehicle": vehicle,
        "language": profile["preferred_language"],
        "onboarding_completed": profile["onboarding_completed"],
        "fuel_status": asdict(fuel),
    }


@router.put("/vehicle")
def update_vehicle_settings(
    payload: VehicleSettingsPayload,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Persist vehicle settings for the JWT-authenticated rider."""
    saved = repo.upsert_vehicle(current_user.user_id, payload.model_dump())
    cfg = _to_vehicle_config(saved)
    sample = compute_period_profit(
        gross_paise=95000,
        work_km=cfg.daily_km,
        online_hours=cfg.daily_working_hours,
        vehicle=cfg,
    )
    return {"vehicle": saved, "daily_cost_preview": asdict(sample)}


@router.get("/fuel-price")
def get_fuel_price(
    city: str = Query(default="Indore"),
    manual_price_paise: int = Query(default=10500, ge=0),
):
    """Return live fuel price if available, or manual fallback with last update timestamp."""
    result = fuel_price_provider.get_petrol_price(
        city=city,
        manual_price_paise=manual_price_paise,
        manual_updated_at="",
    )
    return asdict(result)


@router.post("/calculate-preview")
def calculate_preview(payload: PreviewCalcPayload):
    """Stateless preview using the single-source-of-truth backend calculation engine."""
    cfg = _to_vehicle_config(payload.vehicle.model_dump())
    summary = compute_period_profit(
        gross_paise=payload.gross_paise,
        work_km=payload.work_km,
        online_hours=payload.online_hours,
        idle_hours=payload.idle_hours,
        vehicle=cfg,
    )
    return {"summary": asdict(summary)}
