import { Bot, Mic, MicOff, Send, Sparkles, Volume2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { MicConsentModal } from "../components/MicConsentModal";
import { Button, Card, Input, LaneDivider, StatusBadge, useToast } from "../components/ui";
import { useAccessibility } from "../context/AccessibilityContext";
import { useAuth } from "../context/AuthContext";
import { getSpeechLocale, type SupportedLang } from "../i18n";
import type { TranslationKeys } from "../i18n/en";
import {
  askAssistant,
  fetchWeeklyInsights,
  runWhatIfSimulation,
  type WeeklyInsights,
  type WhatIfResult,
} from "../lib/api";
import { startVoiceRecognition, stopSpeaking, speakText } from "../lib/speech";

interface ChatMsg {
  role: "user" | "assistant";
  text: string;
  numbers_used?: string[];
}

export function AssistantPage({ t }: { t: TranslationKeys }) {
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const { micConsented, grantMicConsent } = useAccessibility();
  const uiLang = ((typeof localStorage !== "undefined" ? localStorage.getItem("kamaisetu_lang") : null) || "en") as SupportedLang;

  const [question, setQuestion] = useState("");
  const [replyLang, setReplyLang] = useState<"auto" | "en" | "hi" | "hinglish">("auto");
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [asking, setAsking] = useState(false);

  // Voice & hands-free state
  const [handsFree, setHandsFree] = useState(false);
  const [listening, setListening] = useState(false);
  const [showMicModal, setShowMicModal] = useState(false);
  const [stopRecFn, setStopRecFn] = useState<(() => void) | null>(null);

  // Weekly 3 Baatein
  const [insights, setInsights] = useState<WeeklyInsights | null>(null);

  // What-If Simulator
  const [petrolDelta, setPetrolDelta] = useState(0);
  const [mileageDelta, setMileageDelta] = useState(0);
  const [hoursDelta, setHoursDelta] = useState(0);
  const [switchToEv, setSwitchToEv] = useState(false);
  const [whatIf, setWhatIf] = useState<WhatIfResult | null>(null);
  const [simLoading, setSimLoading] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    fetchWeeklyInsights(accessToken)
      .then(setInsights)
      .catch(() => {
        /* non-fatal */
      });
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken) return;
    setSimLoading(true);
    runWhatIfSimulation(accessToken, {
      petrol_price_delta_rupees: petrolDelta,
      mileage_delta_km_per_l: mileageDelta,
      hours_delta: hoursDelta,
      switch_to_ev: switchToEv,
    })
      .then(setWhatIf)
      .catch(() => {
        /* non-fatal */
      })
      .finally(() => setSimLoading(false));
  }, [accessToken, petrolDelta, mileageDelta, hoursDelta, switchToEv]);

  const sendQuestion = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    if (!accessToken) {
      showToast("Sign in to ask the assistant about your personal records.", "warning");
      return;
    }

    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setQuestion("");
    setAsking(true);
    try {
      const res = await askAssistant(accessToken, trimmed, replyLang);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: res.answer, numbers_used: res.numbers_used || [] },
      ]);
      if (handsFree) {
        const ttsLang = res.language === "hi" ? "hi-IN" : getSpeechLocale(uiLang);
        speakText(res.answer, ttsLang);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Assistant request failed", "error");
    } finally {
      setAsking(false);
    }
  };

  const beginVoiceInput = () => {
    if (listening && stopRecFn) {
      stopRecFn();
      setListening(false);
      return;
    }
    setListening(true);
    const stop = startVoiceRecognition(
      getSpeechLocale(uiLang),
      (transcript) => {
        setQuestion(transcript);
        if (handsFree) {
          void sendQuestion(transcript);
        }
      },
      (err) => {
        showToast(err, "warning");
        setListening(false);
      },
      () => setListening(false)
    );
    setStopRecFn(() => stop);
  };

  const handleMicClick = () => {
    if (!micConsented) {
      setShowMicModal(true);
      return;
    }
    beginVoiceInput();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(question);
  };

  const chartData = whatIf
    ? [
        {
          name: "Before",
          daily: Math.round(whatIf.before.daily_profit_paise / 100),
        },
        {
          name: "After",
          daily: Math.round(whatIf.after.daily_profit_paise / 100),
        },
      ]
    : [];

  return (
    <div className="space-y-5">
      <MicConsentModal
        open={showMicModal}
        onAccept={() => {
          grantMicConsent();
          setShowMicModal(false);
          beginVoiceInput();
        }}
        onCancel={() => setShowMicModal(false)}
      />

      {/* Weekly 3 Baatein Insights */}
      {insights && (
        <Card size="standard">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display flex items-center gap-2 text-base font-extrabold text-[#14213D] dark:text-white">
              <Sparkles className="h-4 w-4 text-[#20C997]" />
              <span>Is Hafte ki 3 Baatein ({insights.week})</span>
            </h2>
            <button
              type="button"
              onClick={() => speakText(insights.baatein.join(". "), getSpeechLocale(uiLang))}
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-[#14213D] hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100"
            >
              <Volume2 className="h-3.5 w-3.5" />
              Listen
            </button>
          </div>
          <ul className="mt-2.5 space-y-1.5 text-sm text-slate-700 dark:text-slate-200">
            {insights.baatein.map((line, i) => (
              <li key={i} className="rounded-lg bg-[#F4F6F8] px-3 py-2 dark:bg-slate-900">
                {line}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Assistant Chat */}
      <Card size="standard">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display flex items-center gap-2 text-2xl font-extrabold text-[#14213D] dark:text-white">
              <Bot className="h-6 w-6 text-[#20C997]" />
              <span>{t.screens.assistant.title}</span>
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {t.screens.assistant.subtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !handsFree;
                setHandsFree(next);
                if (!next) stopSpeaking();
              }}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                handsFree
                  ? "bg-[#20C997] text-[#14213D]"
                  : "border border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              }`}
            >
              {handsFree ? "Hands-Free: ON" : "Hands-Free: OFF"}
            </button>
            <select
              value={replyLang}
              onChange={(e) => setReplyLang(e.target.value as "auto" | "en" | "hi" | "hinglish")}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="auto">Auto (EN / HI / Hinglish)</option>
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
              <option value="hinglish">Hinglish</option>
            </select>
          </div>
        </div>

        <div className="mt-3">
          <StatusBadge status="profit" label={t.assistantPage.groundingNote} />
        </div>

        <LaneDivider />

        {/* Suggested Question Chips */}
        <div className="flex flex-wrap gap-2">
          {t.assistantPage.chips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => void sendQuestion(chip)}
              disabled={asking}
              className="rounded-full border border-slate-300 bg-[#F4F6F8] px-3 py-1.5 text-xs font-semibold text-[#14213D] transition hover:border-[#20C997] hover:bg-[#20C997]/15 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Chat History */}
        <div className="mt-5 max-h-96 space-y-3 overflow-y-auto rounded-xl bg-[#F4F6F8] p-4 dark:bg-slate-950">
          {messages.length === 0 ? (
            <p className="text-center text-xs text-slate-500">{t.assistantPage.placeholder}</p>
          ) : (
            messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                    m.role === "user"
                      ? "bg-[#14213D] text-white"
                      : "border border-slate-200 bg-white text-[#14213D] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                  }`}
                >
                  <div>{m.text}</div>
                  {m.role === "assistant" && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => speakText(m.text, getSpeechLocale(uiLang))}
                        className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-[#14213D] hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                        aria-label="Speak reply"
                      >
                        <Volume2 className="h-3 w-3" />
                        Listen
                      </button>
                      {m.numbers_used && m.numbers_used.length > 0 && (
                        <>
                          <span className="text-[11px] font-semibold text-slate-500">
                            yeh numbers use hue:
                          </span>
                          {m.numbers_used.map((n, ni) => (
                            <span
                              key={ni}
                              className="rounded-full bg-[#20C997]/15 px-2 py-0.5 text-[11px] font-semibold text-[#0F766E] dark:text-[#20C997]"
                            >
                              {n}
                            </span>
                          ))}
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={handleMicClick}
            aria-label="Voice input"
            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition ${
              listening
                ? "border-[#E63946] bg-[#E63946]/15 text-[#E63946]"
                : "border-slate-300 bg-white text-[#14213D] hover:border-[#20C997] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <Input
            label=""
            aria-label={t.assistantPage.placeholder}
            placeholder={t.assistantPage.placeholder}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <Button
            type="submit"
            variant="profit"
            loading={asking}
            icon={<Send className="h-4 w-4" />}
          >
            {t.assistantPage.sendBtn}
          </Button>
        </form>
      </Card>

      {/* What-If Simulator */}
      <Card size="standard">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#14213D] dark:text-white">
              What if? (Agar... to?)
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Estimate how petrol price, mileage, hours, or EV affects your net profit.
            </p>
          </div>
          {whatIf && (
            <StatusBadge
              status={whatIf.daily_diff_paise >= 0 ? "profit" : "loss"}
              label={`Estimate: ${whatIf.daily_diff_paise >= 0 ? "+" : ""}₹${Math.round(whatIf.daily_diff_paise / 100)}/day (${whatIf.monthly_diff_paise >= 0 ? "+" : ""}₹${Math.round(whatIf.monthly_diff_paise / 100)}/mo)`}
            />
          )}
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <div>
              <label className="flex justify-between text-xs font-semibold text-[#14213D] dark:text-slate-200">
                <span>Petrol Price Change (₹/L)</span>
                <span>{petrolDelta >= 0 ? `+₹${petrolDelta}` : `-₹${Math.abs(petrolDelta)}`}</span>
              </label>
              <input
                type="range"
                min={-20}
                max={30}
                step={1}
                value={petrolDelta}
                onChange={(e) => setPetrolDelta(Number(e.target.value))}
                className="mt-1 w-full accent-[#20C997]"
              />
            </div>

            <div>
              <label className="flex justify-between text-xs font-semibold text-[#14213D] dark:text-slate-200">
                <span>Mileage Change (km/L)</span>
                <span>{mileageDelta >= 0 ? `+${mileageDelta}` : mileageDelta} km/L</span>
              </label>
              <input
                type="range"
                min={-15}
                max={20}
                step={1}
                value={mileageDelta}
                onChange={(e) => setMileageDelta(Number(e.target.value))}
                className="mt-1 w-full accent-[#20C997]"
              />
            </div>

            <div>
              <label className="flex justify-between text-xs font-semibold text-[#14213D] dark:text-slate-200">
                <span>Daily Hours Change</span>
                <span>{hoursDelta >= 0 ? `+${hoursDelta}` : hoursDelta} hr</span>
              </label>
              <input
                type="range"
                min={-4}
                max={4}
                step={0.5}
                value={hoursDelta}
                onChange={(e) => setHoursDelta(Number(e.target.value))}
                className="mt-1 w-full accent-[#20C997]"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-[#14213D] dark:text-slate-200">
              <input
                type="checkbox"
                checked={switchToEv}
                onChange={(e) => setSwitchToEv(e.target.checked)}
                className="h-4 w-4 accent-[#20C997]"
              />
              <span>Switch to EV (estimate)</span>
            </label>
          </div>

          <div className="h-48 rounded-xl bg-[#F4F6F8] p-3 dark:bg-slate-950">
            {simLoading && !whatIf ? (
              <p className="text-xs text-slate-500">Calculating estimate...</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="daily" fill="#20C997" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
