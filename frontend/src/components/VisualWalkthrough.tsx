import { ChevronLeft, ChevronRight, Volume2, X } from "lucide-react";
import { useState } from "react";
import { getSpeechLocale } from "../i18n";
import type { SupportedLang } from "../i18n";
import { speakText } from "../lib/speech";
import { Button, Card } from "./ui";

const WALKTHROUGH_CARDS = [
  {
    titleEn: "Your Delivery Money Co-Pilot",
    titleHi: "डिलीवरी कमाई का सही हिसाब",
    lineEn: "Track all apps in one place and see what you really take home.",
    lineHi: "सभी ऐप की कमाई एक जगह देखें और जानें असल में कितना बचा।",
    svg: (
      <svg viewBox="0 0 180 100" className="mx-auto h-24 w-44" aria-hidden="true">
        <rect x="10" y="15" width="160" height="70" rx="14" fill="#14213D" />
        <path d="M30 68 C65 25, 115 25, 150 68" stroke="#20C997" strokeWidth="5" fill="none" strokeLinecap="round" />
        <circle cx="34" cy="68" r="6" fill="#F4A261" />
        <circle cx="146" cy="68" r="6" fill="#20C997" />
      </svg>
    ),
  },
  {
    titleEn: "Payout vs. Real Take-Home",
    titleHi: "कुल कमाई बनाम असली बचत",
    lineEn: "Petrol, repair, and phone recharge are deducted automatically.",
    lineHi: "पेट्रोल, गाड़ी खर्च और रिचार्ज अपने-आप कटकर असली कमाई दिखती है।",
    svg: (
      <svg viewBox="0 0 180 100" className="mx-auto h-24 w-44" aria-hidden="true">
        <rect x="15" y="18" width="60" height="64" rx="10" fill="#F4A261" />
        <text x="45" y="56" textAnchor="middle" fill="#14213D" fontSize="18" fontWeight="bold">₹950</text>
        <path d="M82 50 H102" stroke="#14213D" strokeWidth="4" strokeLinecap="round" />
        <rect x="108" y="18" width="60" height="64" rx="10" fill="#20C997" />
        <text x="138" y="56" textAnchor="middle" fill="#14213D" fontSize="18" fontWeight="bold">₹680</text>
      </svg>
    ),
  },
  {
    titleEn: "3-Second Order Check",
    titleHi: "3 सेकंड में ऑर्डर चेक",
    lineEn: "Enter payout and km before riding to see Green, Yellow, or Red.",
    lineHi: "राइड से पहले पेआउट और किमी डालें — हरा, पीला या लाल तुरंत देखें।",
    svg: (
      <svg viewBox="0 0 180 100" className="mx-auto h-24 w-44" aria-hidden="true">
        <circle cx="40" cy="50" r="22" fill="#20C997" />
        <circle cx="90" cy="50" r="22" fill="#F4A261" />
        <circle cx="140" cy="50" r="22" fill="#E63946" />
      </svg>
    ),
  },
  {
    titleEn: "One-Tap Shift Button",
    titleHi: "एक टैप से शिफ्ट शुरू करें",
    lineEn: "Tap 'Kaam Shuru Karo' at start and 'Kaam Khatam' when done.",
    lineHi: "शुरू करते समय 'काम शुरू करो' और खत्म पर 'काम खत्म' दबाएं।",
    svg: (
      <svg viewBox="0 0 180 100" className="mx-auto h-24 w-44" aria-hidden="true">
        <rect x="25" y="25" width="130" height="50" rx="25" fill="#20C997" />
        <polygon points="80,38 80,62 104,50" fill="#14213D" />
      </svg>
    ),
  },
];

export function VisualWalkthrough({
  lang,
  onSkip,
}: {
  lang: SupportedLang;
  onSkip: () => void;
}) {
  const [idx, setIdx] = useState(0);
  const card = WALKTHROUGH_CARDS[idx];
  const isHi = lang === "hi" || lang === "mr" || lang === "gu" || lang === "bn";
  const title = isHi ? card.titleHi : card.titleEn;
  const line = isHi ? card.lineHi : card.lineEn;

  return (
    <Card size="receipt" className="border-2 border-[#20C997]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-[#20C997]">
          {idx + 1} / {WALKTHROUGH_CARDS.length}
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={<Volume2 className="h-3.5 w-3.5" />}
            onClick={() => speakText(`${title}. ${line}`, getSpeechLocale(lang))}
          >
            Listen
          </Button>
          <button
            type="button"
            onClick={onSkip}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
          >
            <X className="h-3.5 w-3.5" />
            <span>Skip</span>
          </button>
        </div>
      </div>

      <div className="mt-4 text-center">
        {card.svg}
        <h3 className="font-display mt-3 text-xl font-extrabold">{title}</h3>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{line}</p>
      </div>

      <div className="mt-5 flex items-center justify-between">
        <Button
          variant="secondary"
          size="sm"
          disabled={idx === 0}
          icon={<ChevronLeft className="h-4 w-4" />}
          onClick={() => setIdx((i) => Math.max(0, i - 1))}
        >
          Back
        </Button>
        {idx < WALKTHROUGH_CARDS.length - 1 ? (
          <Button
            variant="profit"
            size="sm"
            icon={<ChevronRight className="h-4 w-4" />}
            onClick={() => setIdx((i) => i + 1)}
          >
            Next
          </Button>
        ) : (
          <Button variant="profit" size="sm" onClick={onSkip}>
            Done
          </Button>
        )}
      </div>
    </Card>
  );
}
