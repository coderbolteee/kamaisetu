from datetime import datetime, timedelta, timezone
import jwt
from fastapi import APIRouter

from app.api.routes_dashboard import load_demo_data
from app.core.config import settings
from app.core.security import AuthenticatedUser
from app.services.repository import repo

router = APIRouter(prefix="/api/demo", tags=["judge-demo"])

JUDGE_USER_ID = "00000000-0000-0000-0000-000000000001"
JUDGE_EMAIL = "judge-demo@kamaisetu.in"


@router.post("/judge-session")
def create_judge_demo_session():
    """Provision a one-click demo account for judges with realistic data in every module."""
    secret = settings.supabase_jwt_secret or settings.demo_jwt_secret
    now = datetime.now(timezone.utc)
    token = jwt.encode(
        {
            "sub": JUDGE_USER_ID,
            "email": JUDGE_EMAIL,
            "role": "authenticated",
            "exp": int((now + timedelta(hours=12)).timestamp()),
        },
        secret,
        algorithm="HS256",
    )

    repo.update_profile(
        user_id=JUDGE_USER_ID,
        email=JUDGE_EMAIL,
        full_name="Aarav (Judge Demo)",
        city="Indore",
        preferred_language="en",
        onboarding_completed=True,
    )
    repo.upsert_vehicle(
        JUDGE_USER_ID,
        {
            "vehicle_type": "petrol_bike",
            "petrol_mileage_km_per_l": 45.0,
            "petrol_price_paise_per_l": 10500,
            "electricity_price_paise_per_kwh": 800,
            "ev_efficiency_km_per_kwh": 30.0,
            "daily_working_hours": 8.5,
            "daily_km": 82.0,
            "monthly_maintenance_paise": 130000,
            "monthly_mobile_data_paise": 26000,
            "working_days_per_month": 26,
            "min_desired_hourly_paise": 10000,
        },
    )

    # Seed 60 days of earnings, expenses, and sessions if not already loaded
    if not repo.list_earnings(JUDGE_USER_ID):
        load_demo_data(AuthenticatedUser(user_id=JUDGE_USER_ID, email=JUDGE_EMAIL))

    # Seed an Order Check history entry if empty
    if not repo.list_order_checks(JUDGE_USER_ID):
        repo.create_order_check(
            JUDGE_USER_ID,
            {
                "platform_slug": "zomato",
                "payout_paise": 8500,
                "pickup_km": 1.0,
                "delivery_km": 4.2,
                "return_km": 1.5,
                "total_km": 6.7,
                "delivery_minutes": 20,
                "return_minutes": 5,
                "extra_cost_paise": 0,
                "operating_cost_paise": 2029,
                "profit_paise": 6471,
                "hourly_profit_paise": 15530,
                "verdict": "green",
            },
        )

    return {
        "access_token": token,
        "user": {"id": JUDGE_USER_ID, "email": JUDGE_EMAIL},
    }
