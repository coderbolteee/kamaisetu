from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class NotificationResult:
    sent: bool
    configured: bool
    channel: str
    detail: str


class WhatsAppNotificationProvider(Protocol):
    def send_daily_summary(self, to_phone: str, message: str) -> NotificationResult: ...


class UnconfiguredWhatsAppProvider:
    """Prepared interface for a future authorised WhatsApp Business API. Never fakes sending."""

    def send_daily_summary(self, to_phone: str, message: str) -> NotificationResult:
        return NotificationResult(
            sent=False,
            configured=False,
            channel="whatsapp_business_api",
            detail="WhatsApp Business API is not configured. View your Daily Profit Card in-app.",
        )


whatsapp_provider: WhatsAppNotificationProvider = UnconfiguredWhatsAppProvider()
