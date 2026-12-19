from datetime import datetime, timedelta
from pathlib import Path
from typing import Literal
import tempfile
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from pydantic import BaseModel, Field

from app.core.security import AuthenticatedUser, get_current_user
from app.services.assistant_service import InMemoryRateLimiter
from app.services.ocr_service import ocr_provider
from app.services.repository import repo

router = APIRouter(prefix="/api/earnings", tags=["earnings-ocr"])
ocr_upload_limiter = InMemoryRateLimiter(max_requests=20, window_seconds=3600)

ALLOWED_MIME_TYPES = {"image/png", "image/jpeg", "image/jpg", "image/webp"}
MAX_FILE_BYTES = 8 * 1024 * 1024  # 8 MB
TEMP_UPLOAD_DIR = Path(tempfile.gettempdir()) / "kamaisetu_ocr_tmp"


class EarningUpdateRequest(BaseModel):
    platform_slug: Literal["zomato", "swiggy", "blinkit", "zepto", "rapido", "independent"]
    record_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    gross_paise: int = Field(ge=0)
    incentives_paise: int = Field(default=0, ge=0)
    bonuses_paise: int = Field(default=0, ge=0)
    other_payout_paise: int = Field(default=0, ge=0)
    completed_orders: int = Field(default=0, ge=0)
    notes: str = Field(default="", max_length=300)


class OcrConfirmRequest(EarningUpdateRequest):
    screenshot_id: str
    was_edited: bool = False
    keep_image: bool = False


@router.post("/ocr-upload")
async def upload_screenshot_for_ocr(
    file: UploadFile = File(...),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Validate screenshot, run swappable OCR, and flag duplicates without saving earnings yet."""
    if not ocr_upload_limiter.allow(current_user.user_id):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many screenshot uploads. Please wait before uploading again.",
        )
    content_type = (file.content_type or "").lower()
    if content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PNG, JPG, or WEBP screenshots are allowed.",
        )

    data = await file.read()
    if len(data) == 0 or len(data) > MAX_FILE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Screenshot must be non-empty and under 8 MB.",
        )

    try:
        extracted, file_hash, image_hash = ocr_provider.extract_payout(data)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not decode image file.",
        ) from exc

    TEMP_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    temp_path = TEMP_UPLOAD_DIR / f"{uuid.uuid4()}.img"
    temp_path.write_bytes(data)

    screenshot = repo.create_screenshot(
        user_id=current_user.user_id,
        file_hash=file_hash,
        image_hash=image_hash,
        mime_type=content_type,
        file_size_bytes=len(data),
        temp_path=str(temp_path),
    )

    dup_reasons = repo.find_duplicate_screenshot(current_user.user_id, file_hash, image_hash)
    if repo.find_duplicate_earning(
        current_user.user_id,
        extracted.platform_slug,
        extracted.record_date,
        extracted.gross_paise,
    ):
        dup_reasons.append("platform_date_amount")

    return {
        "screenshot_id": screenshot["id"],
        "is_duplicate": len(dup_reasons) > 0,
        "duplicate_reasons": dup_reasons,
        "tesseract_available": extracted.tesseract_available,
        "extracted": {
            "platform_slug": extracted.platform_slug,
            "record_date": extracted.record_date,
            "gross_paise": extracted.gross_paise,
            "incentives_paise": extracted.incentives_paise,
            "bonuses_paise": extracted.bonuses_paise,
            "other_payout_paise": extracted.other_payout_paise,
            "completed_orders": extracted.completed_orders,
            "confidence": extracted.confidence,
        },
    }


@router.post("/ocr-confirm", status_code=status.HTTP_201_CREATED)
def confirm_ocr_earning(
    payload: OcrConfirmRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Save confirmed OCR payout and delete temporary image unless keep_image is True."""
    if payload.incentives_paise > payload.gross_paise or payload.bonuses_paise > payload.gross_paise:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Incentives and bonuses cannot exceed gross payout.",
        )

    source = "edited" if payload.was_edited else "ocr"
    record = repo.create_earning(
        current_user.user_id,
        {
            "platform_slug": payload.platform_slug,
            "record_date": payload.record_date,
            "gross_paise": payload.gross_paise,
            "incentives_paise": payload.incentives_paise,
            "bonuses_paise": payload.bonuses_paise,
            "other_payout_paise": payload.other_payout_paise,
            "completed_orders": payload.completed_orders,
            "source": source,
            "notes": payload.notes,
        },
    )

    path_to_delete = repo.confirm_screenshot(
        current_user.user_id, payload.screenshot_id, payload.keep_image
    )
    if path_to_delete:
        try:
            Path(path_to_delete).unlink(missing_ok=True)
        except OSError:
            pass

    return {"record": record, "image_deleted": not payload.keep_image}


@router.put("/{record_id}")
def update_my_earning(
    record_id: str,
    payload: EarningUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    if payload.incentives_paise > payload.gross_paise or payload.bonuses_paise > payload.gross_paise:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Incentives and bonuses cannot exceed gross payout.",
        )
    updated = repo.update_earning(current_user.user_id, record_id, payload.model_dump())
    if updated is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Record not found.")
    return {"record": updated}


@router.post("/{record_id}/duplicate", status_code=status.HTTP_201_CREATED)
def duplicate_my_earning(
    record_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    existing = repo.get_earning(current_user.user_id, record_id)
    if existing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Record not found.")
    copy_rec = repo.create_earning(
        current_user.user_id,
        {
            "platform_slug": existing["platform_slug"],
            "record_date": existing["record_date"],
            "gross_paise": existing["gross_paise"],
            "incentives_paise": existing["incentives_paise"],
            "bonuses_paise": existing["bonuses_paise"],
            "other_payout_paise": existing["other_payout_paise"],
            "completed_orders": existing["completed_orders"],
            "source": "manual",
            "notes": existing["notes"],
        },
    )
    return {"record": copy_rec}


@router.get("/summary/overview")
def earnings_summary(
    platform: str = Query(default="all"),
    source: str = Query(default="all"),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Return filtered earnings plus daily, weekly, monthly totals and platform breakdown."""
    all_records = repo.list_earnings(current_user.user_id)
    filtered = [
        r
        for r in all_records
        if (platform == "all" or r["platform_slug"] == platform)
        and (source == "all" or r["source"] == source)
    ]

    today = datetime.now().date()
    week_ago = today - timedelta(days=6)
    month_prefix = today.strftime("%Y-%m")

    daily_paise = 0
    weekly_paise = 0
    monthly_paise = 0
    by_platform: dict[str, int] = {}

    for rec in filtered:
        by_platform[rec["platform_slug"]] = by_platform.get(rec["platform_slug"], 0) + rec["gross_paise"]
        try:
            rec_d = datetime.strptime(rec["record_date"], "%Y-%m-%d").date()
            if rec_d == today:
                daily_paise += rec["gross_paise"]
            if week_ago <= rec_d <= today:
                weekly_paise += rec["gross_paise"]
            if rec["record_date"].startswith(month_prefix):
                monthly_paise += rec["gross_paise"]
        except ValueError:
            pass

    return {
        "records": filtered,
        "totals": {
            "daily_paise": daily_paise,
            "weekly_paise": weekly_paise,
            "monthly_paise": monthly_paise,
            "total_paise": sum(r["gross_paise"] for r in filtered),
        },
        "by_platform": by_platform,
    }
