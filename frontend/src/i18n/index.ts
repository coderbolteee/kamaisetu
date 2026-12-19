import { en, type TranslationKeys } from "./en";
import { hi } from "./hi";

export type SupportedLang = "en" | "hi" | "mr" | "gu" | "ta" | "te" | "kn" | "bn";

export interface LanguageOption {
  code: SupportedLang;
  nativeLabel: string;
  englishName: string;
  speechLocale: string;
  fallback: "hi" | "en";
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: "hi", nativeLabel: "हिन्दी", englishName: "Hindi", speechLocale: "hi-IN", fallback: "en" },
  { code: "en", nativeLabel: "English", englishName: "English", speechLocale: "en-IN", fallback: "en" },
  { code: "mr", nativeLabel: "मराठी", englishName: "Marathi", speechLocale: "mr-IN", fallback: "hi" },
  { code: "gu", nativeLabel: "ગુજરાતી", englishName: "Gujarati", speechLocale: "gu-IN", fallback: "hi" },
  { code: "ta", nativeLabel: "தமிழ்", englishName: "Tamil", speechLocale: "ta-IN", fallback: "en" },
  { code: "te", nativeLabel: "తెలుగు", englishName: "Telugu", speechLocale: "te-IN", fallback: "en" },
  { code: "kn", nativeLabel: "ಕನ್ನಡ", englishName: "Kannada", speechLocale: "kn-IN", fallback: "en" },
  { code: "bn", nativeLabel: "বাংলা", englishName: "Bengali", speechLocale: "bn-IN", fallback: "hi" },
];

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends Array<infer U>
    ? Array<U>
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K];
};

const REGIONAL_OVERRIDES: Partial<Record<SupportedLang, DeepPartial<TranslationKeys>>> = {
  mr: {
    brand: {
      tagline: "प्रत्येक कमाईचा खरा हिशोब.",
      subtitle: "अॅप पेआउटपासून खऱ्या नफ्यापर्यंत तुमचा आर्थिक सोबती.",
    },
    nav: {
      home: "होम",
      dashboard: "डॅशबोर्ड",
      earnings: "कमाई",
      expenses: "खर्च",
      orderCheck: "ऑर्डर चेक",
      profile: "प्रोफाइल",
      settings: "सेटिंग्ज",
    },
    shiftCard: {
      startBtn: "काम सुरू करा (Start Shift)",
      endBtn: "काम संपवा (End Shift)",
    },
    orderCheckPage: {
      payoutLabel: "ऑर्डर पेआउट (₹)",
      distanceLabel: "अंतर (किमी)",
      verdictGreen: "फायदेशीर ऑर्डर",
      verdictYellow: "कमी नफा",
      verdictRed: "तोट्याची ऑर्डर",
    },
  },
  gu: {
    brand: { tagline: "દરેક કમાણીનો સાચો હિસાબ." },
    nav: { home: "હોમ", dashboard: "ડેશબોર્ડ", earnings: "કમાણી", expenses: "ખર્ચ", orderCheck: "ઓર્ડર ચેક" },
  },
  ta: {
    brand: { tagline: "ஒவ்வொரு வருமானத்தின் உண்மை கணக்கு." },
    nav: { home: "முகப்பு", dashboard: "டாஷ்போர்டு", earnings: "வருமானம்", expenses: "செலவுகள்", orderCheck: "ஆர்டர் செக்" },
  },
  te: {
    brand: { tagline: "ప్రతి సంపాదనకు అసలు లెక్క." },
    nav: { home: "హోమ్", dashboard: "డాష్‌బోర్డ్", earnings: "సంపాదన", expenses: "ఖర్చులు", orderCheck: "ఆర్డర్ చెక్" },
  },
  kn: {
    brand: { tagline: "ಪ್ರತಿ ಸಂಪಾದನೆಯ ನಿಜವಾದ ಲೆಕ್ಕ." },
    nav: { home: "ಹೋಮ್", dashboard: "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್", earnings: "ಸಂಪಾದನೆ", expenses: "ಖರ್ಚು", orderCheck: "ಆರ್ಡರ್ ಚೆಕ್" },
  },
  bn: {
    brand: { tagline: "প্রতিটি আয়ের আসল হিসাব।" },
    nav: { home: "হোম", dashboard: "ড্যাশবোর্ড", earnings: "আয়", expenses: "খরচ", orderCheck: "অর্ডার চেক" },
  },
};

function deepMerge<T extends Record<string, unknown>>(base: T, override: DeepPartial<T>): T {
  const result = { ...base } as Record<string, unknown>;
  for (const key of Object.keys(override)) {
    const val = (override as Record<string, unknown>)[key];
    if (val === undefined) continue;
    if (
      val &&
      typeof val === "object" &&
      !Array.isArray(val) &&
      base[key] &&
      typeof base[key] === "object" &&
      !Array.isArray(base[key])
    ) {
      result[key] = deepMerge(
        base[key] as Record<string, unknown>,
        val as DeepPartial<Record<string, unknown>>
      );
    } else {
      result[key] = val;
    }
  }
  return result as T;
}

export function getTranslations(lang: SupportedLang): TranslationKeys {
  if (lang === "en") return en;
  if (lang === "hi") return hi;
  const meta = SUPPORTED_LANGUAGES.find((l) => l.code === lang);
  const fallbackBase = meta?.fallback === "hi" ? hi : en;
  const override = REGIONAL_OVERRIDES[lang];
  if (!override) return fallbackBase;
  return deepMerge(fallbackBase, override);
}

export function getSpeechLocale(lang: SupportedLang): string {
  return SUPPORTED_LANGUAGES.find((l) => l.code === lang)?.speechLocale || "en-IN";
}
