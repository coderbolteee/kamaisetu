import io
from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field
from reportlab.graphics import renderPDF
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from app.core.config import settings
from app.core.security import AuthenticatedUser, get_current_user
from app.services.assistant_service import InMemoryRateLimiter
from app.services.repository import repo

router = APIRouter(tags=["trust"])
referral_rate_limiter = InMemoryRateLimiter(max_requests=5, window_seconds=3600)


class PrivacyPreferencesUpdate(BaseModel):
    analytics_opt_in: bool | None = None
    heatmap_opt_in: bool | None = None
    voice_opt_in: bool | None = None


class ReferralRedeemRequest(BaseModel):
    code: str = Field(min_length=3, max_length=32)


class SahayakSetupRequest(BaseModel):
    preferred_language: str = "hi"
    vehicle_type: str = "petrol_bike"
    daily_km: float = Field(default=60.0, ge=5.0, le=400.0)
    working_days_per_month: int = Field(default=26, ge=1, le=31)
    min_desired_hourly_paise: int = Field(default=15000, ge=1000, le=200000)
    rider_consented: bool = True


@router.get("/api/privacy/preferences")
def get_privacy_preferences(current_user: AuthenticatedUser = Depends(get_current_user)):
    return repo.get_privacy_preferences(current_user.user_id)


@router.put("/api/privacy/preferences")
def update_privacy_preferences(
    payload: PrivacyPreferencesUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    return repo.update_privacy_preferences(
        current_user.user_id,
        analytics_opt_in=payload.analytics_opt_in,
        heatmap_opt_in=payload.heatmap_opt_in,
        voice_opt_in=payload.voice_opt_in,
    )


@router.get("/api/referrals/me")
def get_my_referral(current_user: AuthenticatedUser = Depends(get_current_user)):
    stats = repo.get_referral_stats(current_user.user_id)
    base = settings.frontend_url.rstrip("/")
    return {
        "code": stats["code"],
        "invite_link": f"{base}/signup?ref={stats['code']}",
        "friends_joined": stats["friends_joined"],
        "already_redeemed_code": stats["already_redeemed_code"],
        "rewards_enabled": settings.referral_rewards_enabled,
    }


@router.post("/api/referrals/redeem")
def redeem_referral(
    payload: ReferralRedeemRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    if not referral_rate_limiter.allow(current_user.user_id):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many referral attempts. Please try again later.",
        )
    ok, msg = repo.redeem_referral_code(current_user.user_id, payload.code)
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)
    return {"redeemed": True, "message": msg}


@router.post("/api/sahayak/setup")
def complete_sahayak_setup(
    payload: SahayakSetupRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    if not payload.rider_consented:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Rider must give their own consent before setup.",
        )
    profile = repo.get_or_create_profile(current_user.user_id, current_user.email)
    repo.update_profile(
        current_user.user_id,
        profile["email"],
        profile["full_name"],
        profile["city"],
        payload.preferred_language,
    )
    vehicle = repo.get_or_create_vehicle(current_user.user_id)
    vehicle["vehicle_type"] = payload.vehicle_type
    vehicle["daily_km"] = payload.daily_km
    vehicle["working_days_per_month"] = payload.working_days_per_month
    vehicle["min_desired_hourly_paise"] = payload.min_desired_hourly_paise
    repo.upsert_vehicle(current_user.user_id, vehicle)
    repo.update_privacy_preferences(current_user.user_id, sahayak_assisted=True)
    # Never store helper credentials or grant helper access.
    return {
        "completed": True,
        "helper_access_retained": False,
        "message": "Setup saved to the rider's own account. Helper has no ongoing access.",
    }


@router.get("/api/sahayak/flyer.pdf")
def download_sahayak_flyer():
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    width, height = A4

    c.setFillColorRGB(20 / 255, 33 / 255, 61 / 255)
    c.rect(0, height - 110, width, 110, fill=1, stroke=0)

    c.setFillColorRGB(1, 1, 1)
    c.setFont("Helvetica-Bold", 24)
    c.drawString(45, height - 55, "KamaiSetu - Asli Kamai Ka Hisaab")
    c.setFont("Helvetica", 13)
    c.drawString(45, height - 82, "True Take-Home Calculator for Delivery Riders | Free & Private")

    c.setFillColorRGB(20 / 255, 33 / 255, 61 / 255)
    c.setFont("Helvetica-Bold", 15)
    c.drawString(45, height - 150, "4 Simple Steps / 4 Aasaan Kadam:")

    steps = [
        ("1. Scan QR & Open App", "QR scan karein aur apni bhasha (Hindi/English) chunein."),
        ("2. Apna Vehicle Chunein", "Petrol bike, scooter, ya EV ki mileage aur roz ke km set karein."),
        ("3. Shift Shuru / Khatam", "Roz ek tap se shift start karein aur petrol/payout record karein."),
        ("4. Asli Profit Dekhein", "Order Check aur Dashboard par apni asli ghante ki kamai jaanein."),
    ]
    y = height - 190
    for title, desc in steps:
        c.setFont("Helvetica-Bold", 12)
        c.drawString(45, y, title)
        c.setFont("Helvetica", 11)
        c.drawString(60, y - 18, desc)
        y -= 48

    # QR Code pointing to frontend_url
    app_url = settings.frontend_url or "https://kamaisetu.in"
    qr_widget = QrCodeWidget(app_url)
    bounds = qr_widget.getBounds()
    qr_w = bounds[2] - bounds[0]
    qr_h = bounds[3] - bounds[1]
    size = 160
    d = Drawing(size, size, transform=[size / qr_w, 0, 0, size / qr_h, 0, 0])
    d.add(qr_widget)
    renderPDF.draw(d, c, 45, height - 580)

    c.setFont("Helvetica-Bold", 12)
    c.drawString(225, height - 470, f"Scan to open: {app_url}")
    c.setFont("Helvetica", 10)
    c.drawString(225, height - 492, "100% Free | No delivery-app login needed | Your data stays yours")
    c.drawString(225, height - 510, "Aapka data kisi delivery app ya company ke saath share nahi hota.")

    c.showPage()
    c.save()
    pdf_bytes = buf.getvalue()
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="KamaiSetu_Sahayak_Flyer.pdf"'},
    )
