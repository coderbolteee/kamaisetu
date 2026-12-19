import hashlib
import io
import re
import shutil
from dataclasses import dataclass, field
from datetime import datetime
from typing import Protocol

from PIL import Image, ImageOps
import pytesseract

PLATFORM_KEYWORDS: list[tuple[str, list[str]]] = [
    ("zomato", ["zomato", "ज़ोमैटो", "जोमैटो"]),
    ("swiggy", ["swiggy", "स्विगी"]),
    ("blinkit", ["blinkit", "ब्लिंकिट", "grofers"]),
    ("zepto", ["zepto", "ज़ेप्टो", "जेप्टो"]),
    ("rapido", ["rapido", "रैपिडो"]),
]

MONTH_MAP = {
    "jan": 1, "january": 1,
    "feb": 2, "february": 2,
    "mar": 3, "march": 3,
    "apr": 4, "april": 4,
    "may": 5,
    "jun": 6, "june": 6,
    "jul": 7, "july": 7,
    "aug": 8, "august": 8,
    "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10,
    "nov": 11, "november": 11,
    "dec": 12, "december": 12,
}


@dataclass
class OcrExtractionResult:
    platform_slug: str
    record_date: str
    gross_paise: int
    incentives_paise: int
    bonuses_paise: int
    other_payout_paise: int
    completed_orders: int
    confidence: dict[str, float] = field(default_factory=dict)
    raw_text: str = ""
    tesseract_available: bool = True


def compute_file_hash(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def compute_image_hash(image: Image.Image) -> str:
    """Compute a 64-bit difference hash (dHash) resilient to minor re-compression/resizing."""
    gray = ImageOps.grayscale(image).resize((9, 8), Image.Resampling.LANCZOS)
    pixels = list(gray.getdata())
    bits: list[str] = []
    for row in range(8):
        row_start = row * 9
        for col in range(8):
            bits.append("1" if pixels[row_start + col] > pixels[row_start + col + 1] else "0")
    return f"{int(''.join(bits), 2):016x}"


def _parse_rupees_to_paise(amount_str: str) -> int:
    cleaned = amount_str.replace(",", "").strip()
    try:
        return max(0, round(float(cleaned) * 100))
    except ValueError:
        return 0


def _extract_labeled_amount(lines: list[str], keywords: list[str]) -> tuple[int, float]:
    amount_re = re.compile(
        r"(?:₹|rs\.?|inr)\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)"
        r"|\b([0-9]{1,3}(?:,[0-9]{2,3})+(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)\b",
        re.I,
    )
    date_like_re = re.compile(r"\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b")
    for kw in keywords:
        for idx, line in enumerate(lines):
            low = line.lower()
            if kw in low:
                clean_line = date_like_re.sub("", line)
                matches = [m[0] or m[1] for m in amount_re.findall(clean_line) if (m[0] or m[1])]
                if matches:
                    val = _parse_rupees_to_paise(matches[-1])
                    if val > 0:
                        return val, 0.88
                if idx + 1 < len(lines) and not date_like_re.search(lines[idx + 1]):
                    next_matches = [
                        m[0] or m[1]
                        for m in amount_re.findall(lines[idx + 1])
                        if (m[0] or m[1])
                    ]
                    if next_matches:
                        val = _parse_rupees_to_paise(next_matches[0])
                        if val > 0:
                            return val, 0.72
    return 0, 0.25


def _extract_date(raw_text: str) -> tuple[str, float]:
    # YYYY-MM-DD
    m_iso = re.search(r"\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b", raw_text)
    if m_iso:
        y, mo, d = int(m_iso.group(1)), int(m_iso.group(2)), int(m_iso.group(3))
        if 1 <= mo <= 12 and 1 <= d <= 31:
            return f"{y:04d}-{mo:02d}-{d:02d}", 0.9

    # DD/MM/YYYY or DD-MM-YYYY
    m_dmy = re.search(r"\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2})\b", raw_text)
    if m_dmy:
        d, mo, y = int(m_dmy.group(1)), int(m_dmy.group(2)), int(m_dmy.group(3))
        if 1 <= mo <= 12 and 1 <= d <= 31:
            return f"{y:04d}-{mo:02d}-{d:02d}", 0.9

    # 15 Dec 2026
    m_text = re.search(r"\b(\d{1,2})\s+([A-Za-z]{3,9})\s+(20\d{2})\b", raw_text)
    if m_text:
        d = int(m_text.group(1))
        mo = MONTH_MAP.get(m_text.group(2).lower(), 0)
        y = int(m_text.group(3))
        if 1 <= mo <= 12 and 1 <= d <= 31:
            return f"{y:04d}-{mo:02d}-{d:02d}", 0.82

    return datetime.now().strftime("%Y-%m-%d"), 0.25


def parse_payout_text(
    raw_text: str,
    avg_word_conf: float = 0.85,
    tesseract_available: bool = True,
) -> OcrExtractionResult:
    """Layout-agnostic parser for English & Hindi gig-app payout screenshots."""
    lines = [ln.strip() for ln in raw_text.splitlines() if ln.strip()]
    low_all = raw_text.lower()

    platform_slug = "independent"
    platform_conf = 0.3
    for slug, keywords in PLATFORM_KEYWORDS:
        if any(kw in low_all for kw in keywords):
            platform_slug = slug
            platform_conf = round(min(0.96, max(0.7, avg_word_conf)), 2)
            break

    record_date, date_conf = _extract_date(raw_text)

    gross_paise, gross_conf = _extract_labeled_amount(
        lines,
        ["total earning", "total payout", "net payout", "payout", "total", "कुल कमाई", "कुल भुगतान"],
    )
    if gross_paise == 0:
        # Fallback: largest rupee-prefixed number in the text
        rupee_nums = re.findall(r"₹\s*([0-9,]+(?:\.[0-9]{1,2})?)", raw_text)
        parsed_vals = [_parse_rupees_to_paise(x) for x in rupee_nums]
        if parsed_vals:
            gross_paise = max(parsed_vals)
            gross_conf = 0.55

    incentives_paise, inc_conf = _extract_labeled_amount(
        lines, ["incentive", "surge", "peak", "प्रोत्साहन"]
    )
    bonuses_paise, bon_conf = _extract_labeled_amount(
        lines, ["bonus", "rain", "target", "बोनस"]
    )
    other_paise, other_conf = _extract_labeled_amount(
        lines, ["tip", "adjustment", "other", "टिप", "अन्य"]
    )

    orders = 0
    orders_conf = 0.25
    m_orders = re.search(r"(?:orders?|trips?|deliveries|ऑर्डर)\s*[:\-]?\s*(\d{1,3})\b", raw_text, re.I)
    if not m_orders:
        m_orders = re.search(r"\b(\d{1,3})\s*(?:orders?|trips?|deliveries|ऑर्डर)\b", raw_text, re.I)
    if m_orders:
        orders = int(m_orders.group(1))
        orders_conf = 0.85

    scale = max(0.35, min(1.0, avg_word_conf)) if tesseract_available else 0.2
    confidence = {
        "platform_slug": round(platform_conf * scale, 2),
        "record_date": round(date_conf * scale, 2),
        "gross_paise": round(gross_conf * scale, 2),
        "incentives_paise": round(inc_conf * scale, 2),
        "bonuses_paise": round(bon_conf * scale, 2),
        "other_payout_paise": round(other_conf * scale, 2),
        "completed_orders": round(orders_conf * scale, 2),
    }

    return OcrExtractionResult(
        platform_slug=platform_slug,
        record_date=record_date,
        gross_paise=gross_paise,
        incentives_paise=incentives_paise,
        bonuses_paise=bonuses_paise,
        other_payout_paise=other_paise,
        completed_orders=orders,
        confidence=confidence,
        raw_text=raw_text,
        tesseract_available=tesseract_available,
    )


class OcrProvider(Protocol):
    def extract_payout(self, image_bytes: bytes) -> tuple[OcrExtractionResult, str, str]: ...


class TesseractOcrProvider:
    """Swappable OCR provider backed by Tesseract (eng+hin) + Pillow."""

    def extract_payout(self, image_bytes: bytes) -> tuple[OcrExtractionResult, str, str]:
        image = Image.open(io.BytesIO(image_bytes))
        image.verify()
        image = Image.open(io.BytesIO(image_bytes)).convert("RGB")

        file_hash = compute_file_hash(image_bytes)
        image_hash = compute_image_hash(image)

        if shutil.which("tesseract") is None:
            result = parse_payout_text("", avg_word_conf=0.2, tesseract_available=False)
            return result, file_hash, image_hash

        gray = ImageOps.autocontrast(ImageOps.grayscale(image))
        try:
            data = pytesseract.image_to_data(
                gray, lang="eng+hin", output_type=pytesseract.Output.DICT
            )
        except pytesseract.TesseractError:
            data = pytesseract.image_to_data(
                gray, lang="eng", output_type=pytesseract.Output.DICT
            )

        words: list[str] = []
        confs: list[float] = []
        for text, conf in zip(data.get("text", []), data.get("conf", [])):
            if str(text).strip():
                words.append(str(text).strip())
            try:
                c = float(conf)
                if c >= 0:
                    confs.append(c / 100.0)
            except (TypeError, ValueError):
                pass

        raw_text = pytesseract.image_to_string(gray, lang="eng+hin") if words else ""
        avg_conf = sum(confs) / len(confs) if confs else 0.75
        result = parse_payout_text(raw_text, avg_word_conf=avg_conf, tesseract_available=True)
        return result, file_hash, image_hash

    def extract_odometer_digits(self, image_bytes: bytes) -> tuple[int | None, bool]:
        """Read digits-only from an odometer photo without storing the image."""
        image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        if shutil.which("tesseract") is None:
            return None, False
        gray = ImageOps.autocontrast(ImageOps.grayscale(image))
        try:
            raw = pytesseract.image_to_string(
                gray,
                lang="eng",
                config="--psm 7 -c tessedit_char_whitelist=0123456789",
            )
            digits = "".join(re.findall(r"\d+", raw))
            if digits:
                return int(digits[:7]), True
        except pytesseract.TesseractError:
            pass
        return None, True


ocr_provider: OcrProvider = TesseractOcrProvider()
