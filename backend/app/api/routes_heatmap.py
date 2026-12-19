from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field

from app.core.security import AuthenticatedUser, get_current_user
from app.services.repository import repo

router = APIRouter(prefix="/api/heatmap", tags=["heatmap"])

# Configurable Indore coarse zones (simulated baseline, never mixed with real observations)
INDORE_ZONES = [
    {"zone_code": "IND-VN", "zone_name": "Vijay Nagar", "lat": 22.7533, "lng": 75.8937, "base_hourly": 12800, "base_earn": 16500, "base_dist": 4.2, "base_fuel": 1100, "base_wait": 8.0},
    {"zone_code": "IND-PL", "zone_name": "Palasia", "lat": 22.7244, "lng": 75.8839, "base_hourly": 11800, "base_earn": 15200, "base_dist": 3.8, "base_fuel": 1000, "base_wait": 10.0},
    {"zone_code": "IND-BK", "zone_name": "Bhawarkua", "lat": 22.6926, "lng": 75.8676, "base_hourly": 10400, "base_earn": 14000, "base_dist": 4.6, "base_fuel": 1250, "base_wait": 14.5},
    {"zone_code": "IND-RJ", "zone_name": "Rajwada", "lat": 22.7186, "lng": 75.8553, "base_hourly": 9200, "base_earn": 13100, "base_dist": 3.4, "base_fuel": 950, "base_wait": 17.0},
    {"zone_code": "IND-RA", "zone_name": "Rau / Bypass", "lat": 22.6366, "lng": 75.8056, "base_hourly": 8400, "base_earn": 14800, "base_dist": 6.8, "base_fuel": 1800, "base_wait": 9.0},
]

SLOT_MULTIPLIER = {
    "all": 1.0,
    "morning": 0.92,
    "afternoon": 0.85,
    "evening": 1.18,
    "night": 1.05,
}

PLATFORM_BONUS = {
    "all": 0,
    "zomato": 600,
    "swiggy": 400,
    "blinkit": 800,
    "zepto": 700,
    "rapido": -300,
    "independent": 200,
}

VEHICLE_FUEL_FACTOR = {
    "all": 1.0,
    "petrol_bike": 1.0,
    "electric_scooter": 0.2,
    "electric_bike": 0.22,
}


class ConsentPayload(BaseModel):
    opt_in: bool


class ZoneContributionPayload(BaseModel):
    city: str = Field(default="Indore", min_length=1, max_length=60)
    zone_code: Literal["IND-VN", "IND-PL", "IND-BK", "IND-RJ", "IND-RA"]
    time_slot: Literal["morning", "afternoon", "evening", "night"]
    platform_slug: Literal["zomato", "swiggy", "blinkit", "zepto", "rapido", "independent"]
    vehicle_type: Literal["petrol_bike", "electric_scooter", "electric_bike"]
    earnings_paise: int = Field(ge=0)
    distance_km: float = Field(ge=0, le=100)
    fuel_cost_paise: int = Field(ge=0)
    wait_minutes: int = Field(ge=0, le=240)
    net_hourly_paise: int
    contribution_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")


@router.get("/zones")
def get_heatmap_zones(
    mode: Literal["simulated", "real"] = Query(default="simulated"),
    platform: str = Query(default="all"),
    time_slot: Literal["all", "morning", "afternoon", "evening", "night"] = Query(default="all"),
    vehicle_type: str = Query(default="all"),
    date: str = Query(default=""),
):
    """Return net-profit heatmap zones (simulated Indore OR privacy-thresholded real aggregates)."""
    if mode == "simulated":
        mult = SLOT_MULTIPLIER.get(time_slot, 1.0)
        p_adj = PLATFORM_BONUS.get(platform, 0)
        f_factor = VEHICLE_FUEL_FACTOR.get(vehicle_type, 1.0)

        zones = []
        for z in INDORE_ZONES:
            fuel = round(z["base_fuel"] * f_factor)
            fuel_saved = z["base_fuel"] - fuel
            net_hourly = round(z["base_hourly"] * mult + p_adj + fuel_saved * 2)
            wait = round(z["base_wait"] * (1.25 if time_slot == "afternoon" else 1.0), 1)
            zones.append(
                {
                    "zone_code": z["zone_code"],
                    "zone_name": z["zone_name"],
                    "lat": z["lat"],
                    "lng": z["lng"],
                    "is_simulated": True,
                    "real_stats_available": False,
                    "avg_net_hourly_paise": net_hourly,
                    "avg_earnings_paise": round(z["base_earn"] * mult),
                    "avg_distance_km": z["base_dist"],
                    "avg_fuel_cost_paise": fuel,
                    "avg_wait_minutes": wait,
                    "platform_slug": platform,
                    "time_slot": time_slot,
                    "vehicle_type": vehicle_type,
                }
            )

        best = max(zones, key=lambda item: item["avg_net_hourly_paise"])
        worst = min(zones, key=lambda item: item["avg_net_hourly_paise"])
        diff_rupees = round((best["avg_net_hourly_paise"] - worst["avg_net_hourly_paise"]) / 100)
        high_wait = max(zones, key=lambda item: item["avg_wait_minutes"])

        insights = [
            f"[Simulated] {best['zone_name']} earns about ₹{diff_rupees}/hour more than {worst['zone_name']}.",
            f"[Simulated] Waiting is highest in {high_wait['zone_name']} ({high_wait['avg_wait_minutes']} min avg).",
        ]
        return {
            "mode": "simulated",
            "city": "Indore",
            "zones": zones,
            "insights": insights,
            "notice": "Simulated Indore zones for preview — never mixed with real rider observations. KamaiSetu never claims live competitor demand, orders, or surge data.",
        }

    # Real mode: strictly privacy-thresholded (>= 20 observations from >= 5 distinct riders)
    real_rows = repo.get_real_zone_aggregates(
        city="Indore",
        platform=platform,
        time_slot=time_slot,
        vehicle_type=vehicle_type,
        date_filter=date,
    )
    by_code = {r["zone_code"]: r for r in real_rows}

    zones = []
    available_zones = []
    for z in INDORE_ZONES:
        agg = by_code.get(z["zone_code"])
        if agg and agg["real_stats_available"]:
            entry = {
                "zone_code": z["zone_code"],
                "zone_name": z["zone_name"],
                "lat": z["lat"],
                "lng": z["lng"],
                "is_simulated": False,
                **agg,
            }
            available_zones.append(entry)
        else:
            entry = {
                "zone_code": z["zone_code"],
                "zone_name": z["zone_name"],
                "lat": z["lat"],
                "lng": z["lng"],
                "is_simulated": False,
                "real_stats_available": False,
                "observation_count": agg["observation_count"] if agg else 0,
                "distinct_rider_count": agg["distinct_rider_count"] if agg else 0,
                "avg_net_hourly_paise": None,
                "avg_earnings_paise": None,
                "avg_distance_km": None,
                "avg_fuel_cost_paise": None,
                "avg_wait_minutes": None,
            }
        zones.append(entry)

    insights = []
    if len(available_zones) >= 2:
        best = max(available_zones, key=lambda x: x["avg_net_hourly_paise"])
        worst = min(available_zones, key=lambda x: x["avg_net_hourly_paise"])
        diff = round((best["avg_net_hourly_paise"] - worst["avg_net_hourly_paise"]) / 100)
        insights.append(f"{best['zone_name']} earns about ₹{diff}/hour more than {worst['zone_name']}.")
    elif len(available_zones) == 0:
        insights.append("No zones meet the privacy threshold (>= 20 observations from >= 5 riders) for these filters yet.")

    return {
        "mode": "real",
        "city": "Indore",
        "zones": zones,
        "insights": insights,
        "notice": "Real zone statistics are shown only with at least 20 anonymised observations from at least 5 riders.",
    }


@router.get("/consent")
def get_consent(current_user: AuthenticatedUser = Depends(get_current_user)):
    return {"opt_in": repo.get_zone_consent(current_user.user_id)}


@router.put("/consent")
def update_consent(
    payload: ConsentPayload,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    opt_in = repo.set_zone_consent(current_user.user_id, payload.opt_in)
    return {"opt_in": opt_in}


@router.post("/contribute", status_code=status.HTTP_201_CREATED)
def contribute_zone_observation(
    payload: ZoneContributionPayload,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    if not repo.get_zone_consent(current_user.user_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Explicit opt-in consent is required before contributing zone observations.",
        )
    saved = repo.add_zone_contribution(current_user.user_id, payload.model_dump())
    return {"contributed": True, "id": saved["id"], "zone_code": saved["zone_code"]}


@router.delete("/contributions")
def withdraw_and_delete_contributions(
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    deleted = repo.delete_user_zone_contributions(current_user.user_id)
    return {"withdrawn": True, "deleted_count": deleted}
