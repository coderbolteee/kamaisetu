from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.security import AuthenticatedUser, get_current_user
from app.services.assistant_service import (
    assistant_daily_limiter,
    assistant_rate_limiter,
    build_user_financial_context,
    detect_reply_language,
    get_weekly_three_baatein,
    llm_provider,
    run_what_if_simulation,
)

router = APIRouter(prefix="/api/assistant", tags=["assistant"])


class AssistantAskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=500)
    language: Literal["auto", "en", "hi", "hinglish"] = "auto"


class WhatIfRequest(BaseModel):
    petrol_price_delta_rupees: float = Field(default=0.0, ge=-50.0, le=100.0)
    mileage_delta_km_per_l: float = Field(default=0.0, ge=-30.0, le=60.0)
    hours_delta: float = Field(default=0.0, ge=-8.0, le=8.0)
    switch_to_ev: bool = False


@router.post("/ask")
async def ask_assistant(
    payload: AssistantAskRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    if not assistant_rate_limiter.allow(current_user.user_id):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Rate limit exceeded. Please wait a minute before asking again.",
        )
    if not assistant_daily_limiter.allow(current_user.user_id):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Daily assistant question limit (50) reached. Please try again tomorrow.",
        )

    context = build_user_financial_context(current_user.user_id)
    lang = (
        detect_reply_language(payload.question)
        if payload.language == "auto"
        else payload.language
    )
    answer, numbers_used = await llm_provider.generate_reply(payload.question, context, lang)
    return {
        "answer": answer,
        "language": lang,
        "numbers_used": numbers_used,
        "context_summary": context,
    }


@router.post("/what-if")
async def simulate_what_if(
    payload: WhatIfRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    return run_what_if_simulation(
        user_id=current_user.user_id,
        petrol_price_delta_rupees=payload.petrol_price_delta_rupees,
        mileage_delta_km_per_l=payload.mileage_delta_km_per_l,
        hours_delta=payload.hours_delta,
        switch_to_ev=payload.switch_to_ev,
    )


@router.get("/insights")
async def get_weekly_insights(
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    return get_weekly_three_baatein(current_user.user_id)
