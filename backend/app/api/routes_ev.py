from dataclasses import asdict
from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.core.calc_engine import simulate_ev_comparison

router = APIRouter(prefix="/api/ev-simulator", tags=["ev-simulator"])


class EvSimulatorRequest(BaseModel):
    monthly_km: float = Field(default=2000.0, ge=0, le=20000)
    petrol_mileage_km_per_l: float = Field(default=45.0, gt=0, le=200)
    petrol_price_paise_per_l: int = Field(default=10500, ge=0)
    petrol_maintenance_paise: int = Field(default=150000, ge=0)
    ev_efficiency_km_per_kwh: float = Field(default=30.0, gt=0, le=200)
    electricity_price_paise_per_kwh: int = Field(default=800, ge=0)
    ev_maintenance_paise: int = Field(default=50000, ge=0)
    ev_battery_monthly_paise: int = Field(default=70000, ge=0)
    ev_rental_monthly_paise: int = Field(default=450000, ge=0)
    owned_ev_upfront_paise: int = Field(default=4500000, ge=0)


@router.post("/compare")
def compare_petrol_vs_ev(payload: EvSimulatorRequest):
    """Compare petrol bike, electric scooter, rented EV, and owned EV."""
    res = simulate_ev_comparison(**payload.model_dump())
    return {
        "result": {
            "monthly_km": res.monthly_km,
            "options": [asdict(o) for o in res.options],
            "best_option_key": res.best_option_key,
            "insight": res.insight,
        }
    }
