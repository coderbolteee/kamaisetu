from dataclasses import asdict
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.calc_engine import VehicleConfig, evaluate_order
from app.core.security import AuthenticatedUser, get_current_user
from app.services.repository import repo

router = APIRouter(prefix="/api/order-check", tags=["order-check"])


class OrderCheckRequest(BaseModel):
    platform_slug: Literal["zomato", "swiggy", "blinkit", "zepto", "rapido", "independent"] = "independent"
    payout_paise: int = Field(ge=0)
    pickup_km: float = Field(default=1.0, ge=0, le=200)
    delivery_km: float = Field(ge=0, le=200)
    return_km: float = Field(default=1.0, ge=0, le=200)
    delivery_minutes: int = Field(default=20, ge=0, le=600)
    return_minutes: int = Field(default=5, ge=0, le=600)
    extra_cost_paise: int = Field(default=0, ge=0)
    vehicle_type: Literal["petrol_bike", "electric_scooter", "electric_bike"] = "petrol_bike"
    petrol_mileage_km_per_l: float = Field(default=45.0, gt=0)
    petrol_price_paise_per_l: int = Field(default=10500, ge=0)
    electricity_price_paise_per_kwh: int = Field(default=800, ge=0)
    ev_efficiency_km_per_kwh: float = Field(default=30.0, gt=0)
    monthly_maintenance_paise: int = Field(default=130000, ge=0)
    working_days_per_month: int = Field(default=26, ge=1, le=31)
    daily_km: float = Field(default=70.0, gt=0)
    min_desired_hourly_paise: int = Field(default=10000, ge=0)


def _eval(payload: OrderCheckRequest):
    cfg = VehicleConfig(
        vehicle_type=payload.vehicle_type,
        petrol_mileage_km_per_l=payload.petrol_mileage_km_per_l,
        petrol_price_paise_per_l=payload.petrol_price_paise_per_l,
        electricity_price_paise_per_kwh=payload.electricity_price_paise_per_kwh,
        ev_efficiency_km_per_kwh=payload.ev_efficiency_km_per_kwh,
        monthly_maintenance_paise=payload.monthly_maintenance_paise,
        working_days_per_month=payload.working_days_per_month,
        daily_km=payload.daily_km,
        min_desired_hourly_paise=payload.min_desired_hourly_paise,
    )
    return evaluate_order(
        payout_paise=payload.payout_paise,
        pickup_km=payload.pickup_km,
        delivery_km=payload.delivery_km,
        return_km=payload.return_km,
        delivery_minutes=payload.delivery_minutes,
        return_minutes=payload.return_minutes,
        extra_cost_paise=payload.extra_cost_paise,
        vehicle=cfg,
    )


@router.post("/evaluate")
def evaluate_order_endpoint(payload: OrderCheckRequest):
    """Evaluate order profitability without saving. Safe for instant live feedback."""
    res = _eval(payload)
    return {
        "result": asdict(res),
        "disclaimer": "Results are estimates. KamaiSetu never accepts or rejects orders and never touches delivery apps.",
    }


@router.post("/save", status_code=status.HTTP_201_CREATED)
def save_order_check(
    payload: OrderCheckRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Evaluate and save an order check to the authenticated rider's history."""
    res = _eval(payload)
    saved = repo.create_order_check(
        current_user.user_id,
        {
            "platform_slug": payload.platform_slug,
            **asdict(res),
        },
    )
    return {"record": saved, "result": asdict(res)}


@router.get("/history")
def list_order_history(current_user: AuthenticatedUser = Depends(get_current_user)):
    return {"records": repo.list_order_checks(current_user.user_id)}


@router.delete("/{order_id}")
def delete_order_history(
    order_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    if not repo.delete_order_check(current_user.user_id, order_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order check not found.")
    return {"deleted": True, "id": order_id}
