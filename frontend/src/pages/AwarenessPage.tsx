import { BookOpen, ChevronLeft, ChevronRight, Download, Volume2 } from "lucide-react";
import { useState } from "react";
import { Button, Card, LaneDivider, StatusBadge } from "../components/ui";
import { getSpeechLocale, type SupportedLang } from "../i18n";
import type { TranslationKeys } from "../i18n/en";
import { speakText } from "../lib/speech";

const EXPLAINER_CARDS = [
  {
    title: "Asli Kamai Kya Hai? (Gross vs Real)",
    body: "App par ₹1,000 dikhne ka matlab ₹1,000 jeb mein nahi hota. Petrol, bike repair, aur mobile data katne ke baad jo bachta hai, wahi asli kamai hai.",
    tag: "Rule 1",
  },
  {
    title: "Dead Miles (Khali Wapasi)",
    body: "Order drop karne ke baad jab aap bina order ke wapas aate ho, tab bhi petrol aur waqt lagta hai. Order Check mein wapasi ke km zaroor jodein.",
    tag: "Rule 2",
  },
  {
    title: "Net Hourly Kamai",
    body: "Sirf din ka profit nahi, ghante ki kamai dekhein. Agar 10 ghante mein ₹600 bache, toh aapki asli kamai ₹60/ghanta hai.",
    tag: "Rule 3",
  },
];

const MYTHS = [
  {
    myth: "Myth: 'App payout = my income'",
    fact: "Fact: Fuel, maintenance, and empty return trips take 20%–35% of gross payouts.",
  },
  {
    myth: "Myth: 'KamaiSetu connects to my Zomato/Swiggy ID'",
    fact: "Fact: KamaiSetu NEVER logs into or touches any delivery app. Everything is 100% private and self-logged.",
  },
];

const FAQS = [
  {
    q: "Kya mera data kisi delivery company ko milega?",
    a: "Nahi. KamaiSetu kisi bhi delivery app se juda nahi hai aur na hi koi data share karta hai.",
  },
  {
    q: "Kya voice use karne par meri aawaz record hoti hai?",
    a: "Nahi. Aapki aawaz kabhi record ya store nahi hoti.",
  },
];

export function AwarenessPage({ t: _t }: { t: TranslationKeys }) {
  const [cardIdx, setCardIdx] = useState(0);
  const [grossVal, setGrossVal] = useState(1100);
  const [fuelVal, setFuelVal] = useState(260);
  const [otherVal, setOtherVal] = useState(90);

  const uiLang = ((typeof localStorage !== "undefined" ? localStorage.getItem("kamaisetu_lang") : null) || "hi") as SupportedLang;
  const activeCard = EXPLAINER_CARDS[cardIdx];
  const realTakeHome = Math.max(0, grossVal - fuelVal - otherVal);

  const downloadGrossVsRealImage = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 520;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#14213D";
    ctx.fillRect(0, 0, 900, 520);

    ctx.fillStyle = "#20C997";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText("KamaiSetu - Asli Kamai Ka Sach", 48, 68);

    ctx.fillStyle = "#CBD5E1";
    ctx.font = "20px sans-serif";
    ctx.fillText("Gross vs Real Take-Home (No Personal Details)", 48, 106);

    ctx.fillStyle = "#1E293B";
    ctx.fillRect(48, 140, 804, 290);

    ctx.fillStyle = "#F8FAFC";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText(`App Gross Payout:  ₹${grossVal}`, 80, 200);
    ctx.fillStyle = "#E63946";
    ctx.fillText(`Fuel / Energy:     -₹${fuelVal}`, 80, 255);
    ctx.fillText(`Repair & Data:     -₹${otherVal}`, 80, 305);

    ctx.fillStyle = "#20C997";
    ctx.font = "bold 36px sans-serif";
    ctx.fillText(`Asli Jeb Mein (Real): ₹${realTakeHome}`, 80, 380);

    ctx.fillStyle = "#94A3B8";
    ctx.font = "16px sans-serif";
    ctx.fillText("Self-calculated example | kamaisetu.in", 48, 482);

    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = "KamaiSetu_Gross_vs_Real.png";
    a.click();
  };

  return (
    <div className="space-y-5">
      {/* Swipeable / Stepped Explainer Cards */}
      <Card size="standard">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display flex items-center gap-2 text-2xl font-extrabold text-[#14213D] dark:text-white">
              <BookOpen className="h-6 w-6 text-[#20C997]" />
              <span>Asli Kamai Kya Hai?</span>
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Simple cards you can listen to and share with fellow riders.
            </p>
          </div>
          <button
            type="button"
            onClick={() => speakText(`${activeCard.title}. ${activeCard.body}`, getSpeechLocale(uiLang))}
            className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-[#14213D] hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100"
          >
            <Volume2 className="h-3.5 w-3.5" />
            Listen
          </button>
        </div>

        <div className="mt-4 rounded-2xl bg-[#14213D] p-5 text-white">
          <StatusBadge status="profit" label={activeCard.tag} />
          <h2 className="mt-3 font-display text-xl font-extrabold">{activeCard.title}</h2>
          <p className="mt-2 text-sm text-slate-200">{activeCard.body}</p>
          <div className="mt-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setCardIdx((i) => (i - 1 + EXPLAINER_CARDS.length) % EXPLAINER_CARDS.length)}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20"
            >
              <ChevronLeft className="h-4 w-4" /> Prev
            </button>
            <span className="text-xs text-slate-300">
              {cardIdx + 1} / {EXPLAINER_CARDS.length}
            </span>
            <button
              type="button"
              onClick={() => setCardIdx((i) => (i + 1) % EXPLAINER_CARDS.length)}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20"
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </Card>

      {/* Shareable Gross vs Real Image Generator (No PII) */}
      <Card size="standard">
        <h2 className="font-display text-lg font-extrabold text-[#14213D] dark:text-white">
          Shareable &ldquo;Gross vs Real&rdquo; Card (No Personal Details)
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="text-xs font-semibold">
            App Gross (₹)
            <input
              type="number"
              value={grossVal}
              onChange={(e) => setGrossVal(Number(e.target.value) || 0)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </label>
          <label className="text-xs font-semibold">
            Fuel / Charging (₹)
            <input
              type="number"
              value={fuelVal}
              onChange={(e) => setFuelVal(Number(e.target.value) || 0)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </label>
          <label className="text-xs font-semibold">
            Repair & Data (₹)
            <input
              type="number"
              value={otherVal}
              onChange={(e) => setOtherVal(Number(e.target.value) || 0)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F4F6F8] p-4 dark:bg-slate-900">
          <p className="font-display text-lg font-extrabold text-[#20C997]">
            Real Take-Home: ₹{realTakeHome}
          </p>
          <Button
            type="button"
            variant="profit"
            icon={<Download className="h-4 w-4" />}
            onClick={downloadGrossVsRealImage}
          >
            Download Shareable Image (PNG)
          </Button>
        </div>
      </Card>

      {/* Myth vs Fact & FAQ */}
      <Card size="standard">
        <h2 className="font-display text-lg font-extrabold text-[#14213D] dark:text-white">
          Myth vs Fact
        </h2>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {MYTHS.map((m, i) => (
            <div key={i} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="text-xs font-bold text-[#E63946]">{m.myth}</p>
              <p className="mt-1 text-xs font-semibold text-[#14213D] dark:text-slate-200">
                {m.fact}
              </p>
            </div>
          ))}
        </div>

        <LaneDivider />

        <h2 className="font-display text-lg font-extrabold text-[#14213D] dark:text-white">
          FAQ
        </h2>
        <div className="mt-3 space-y-2.5">
          {FAQS.map((f, i) => (
            <div key={i} className="rounded-xl bg-[#F4F6F8] p-3 dark:bg-slate-900">
              <p className="text-sm font-bold text-[#14213D] dark:text-white">{f.q}</p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{f.a}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
