from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.security import AuthenticatedUser, get_current_user
from app.services.repository import repo

router = APIRouter(prefix="/api", tags=["auth-profile"])


class ProfileUpdateRequest(BaseModel):
    full_name: str = Field(default="", max_length=120)
    city: str = Field(default="Indore", min_length=1, max_length=80)
    preferred_language: Literal["en", "hi"] = "en"
    onboarding_completed: bool | None = None


class EarningCreateRequest(BaseModel):
    platform_slug: Literal["zomato", "swiggy", "blinkit", "zepto", "rapido", "independent"]
    record_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    gross_paise: int = Field(ge=0)
    incentives_paise: int = Field(default=0, ge=0)
    bonuses_paise: int = Field(default=0, ge=0)
    other_payout_paise: int = Field(default=0, ge=0)
    completed_orders: int = Field(default=0, ge=0)
    source: Literal["ocr", "manual", "edited"] = "manual"
    is_demo: bool = False
    notes: str = Field(default="", max_length=300)


@router.get("/platforms")
def get_platforms():
    """Return the seeded delivery platform catalog."""
    return {"platforms": repo.list_platforms()}


@router.get("/me")
def get_me(current_user: AuthenticatedUser = Depends(get_current_user)):
    """Return the authenticated user's ID, email, and rider profile."""
    profile = repo.get_or_create_profile(current_user.user_id, current_user.email)
    return {"user": current_user.model_dump(), "profile": profile}


@router.put("/profile")
def update_my_profile(
    payload: ProfileUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Update the authenticated user's profile; user_id comes strictly from JWT."""
    profile = repo.update_profile(
        user_id=current_user.user_id,
        email=current_user.email,
        full_name=payload.full_name.strip(),
        city=payload.city.strip(),
        preferred_language=payload.preferred_language,
        onboarding_completed=payload.onboarding_completed,
    )
    return {"profile": profile}


@router.get("/earnings")
def list_my_earnings(current_user: AuthenticatedUser = Depends(get_current_user)):
    """List only the authenticated user's earnings records."""
    return {"records": repo.list_earnings(current_user.user_id)}


@router.post("/earnings", status_code=status.HTTP_201_CREATED)
def create_my_earning(
    payload: EarningCreateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Create an earnings record owned strictly by the JWT-authenticated user."""
    if payload.incentives_paise > payload.gross_paise or payload.bonuses_paise > payload.gross_paise:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Incentives and bonuses cannot exceed gross payout.",
        )
    record = repo.create_earning(current_user.user_id, payload.model_dump())
    return {"record": record}


@router.get("/earnings/{record_id}")
def get_my_earning(
    record_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Fetch a single earnings record only if owned by the authenticated user."""
    record = repo.get_earning(current_user.user_id, record_id)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Record not found.")
    return {"record": record}


@router.delete("/earnings/{record_id}")
def delete_my_earning(
    record_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Delete an earnings record only if owned by the authenticated user."""
    deleted = repo.delete_earning(current_user.user_id, record_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Record not found.")
    return {"deleted": True, "id": record_id}
