from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Protocol


@dataclass(frozen=True)
class FuelPriceResult:
    city: str
    petrol_price_paise_per_l: int
    source: str  # "manual" | "live"
    is_live: bool
    last_updated_at: str


class FuelPriceProvider(Protocol):
    def get_petrol_price(
        self, city: str, manual_price_paise: int, manual_updated_at: str
    ) -> FuelPriceResult: ...


class ManualFallbackFuelPriceProvider:
    """Uses optional live provider when available, otherwise falls back to user's manual price."""

    def __init__(self, live_enabled: bool = False) -> None:
        self.live_enabled = live_enabled

    def get_petrol_price(
        self, city: str, manual_price_paise: int, manual_updated_at: str
    ) -> FuelPriceResult:
        # No external live fuel API is configured by default; return manual price honestly.
        return FuelPriceResult(
            city=city,
            petrol_price_paise_per_l=manual_price_paise,
            source="manual",
            is_live=False,
            last_updated_at=manual_updated_at or datetime.now(timezone.utc).isoformat(),
        )


fuel_price_provider: FuelPriceProvider = ManualFallbackFuelPriceProvider()
