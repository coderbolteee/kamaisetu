from datetime import datetime, timezone
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes_advisor import router as advisor_router
from app.api.routes_assistant import router as assistant_router
from app.api.routes_auth_profile import router as auth_profile_router
from app.api.routes_dashboard import router as dashboard_router
from app.api.routes_demo_auth import router as demo_auth_router
from app.api.routes_earnings import router as earnings_router
from app.api.routes_ev import router as ev_router
from app.api.routes_heatmap import router as heatmap_router
from app.api.routes_leaks import router as leaks_router
from app.api.routes_onboarding import router as onboarding_router
from app.api.routes_order_check import router as order_check_router
from app.api.routes_privacy import router as privacy_router
from app.api.routes_reports import router as reports_router
from app.api.routes_shifts import router as shifts_router
from app.api.routes_trust import router as trust_router
from app.core.config import settings

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Financial co-pilot API for Indian gig delivery partners.",
)

allowed_origins = list(
    {
        settings.frontend_url,
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    }
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(advisor_router)
app.include_router(assistant_router)
app.include_router(auth_profile_router)
app.include_router(dashboard_router)
app.include_router(demo_auth_router)
app.include_router(earnings_router)
app.include_router(ev_router)
app.include_router(heatmap_router)
app.include_router(leaks_router)
app.include_router(onboarding_router)
app.include_router(order_check_router)
app.include_router(privacy_router)
app.include_router(reports_router)
app.include_router(shifts_router)
app.include_router(trust_router)


@app.get("/api/health")
def health_check() -> dict[str, str]:
    """Return service health status for readiness and frontend connectivity checks."""
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.app_version,
        "environment": settings.app_env,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
