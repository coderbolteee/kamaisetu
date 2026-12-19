import {
  Activity,
  AlertCircle,
  ArrowRight,
  Bot,
  Calculator,
  Camera,
  CheckCircle2,
  FileText,
  Fuel,
  Gauge,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { VisualWalkthrough } from "../components/VisualWalkthrough";
import {
  Button,
  Card,
  LaneDivider,
  MoneyFigure,
  StatusBadge,
  useToast,
} from "../components/ui";
import { useAccessibility } from "../context/AccessibilityContext";
import { useAuth } from "../context/AuthContext";
import { SUPPORTED_LANGUAGES, type SupportedLang } from "../i18n";
import type { TranslationKeys } from "../i18n/en";
import { fetchHealth, type HealthResponse } from "../lib/api";
import { formatINR } from "../lib/format";

export function LandingScreen({
  t,
  lang = "en",
  onSelectLang,
}: {
  t: TranslationKeys;
  lang?: SupportedLang;
  onSelectLang?: (l: SupportedLang) => void;
}) {
  const { enterJudgeDemo } = useAuth();
  const { walkthroughSeen, markWalkthroughSeen } = useAccessibility();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [startingDemo, setStartingDemo] = useState(false);

  // Interactive live demo sliders
  const [demoPayout, setDemoPayout] = useState(75);
  const [demoDist, setDemoDist] = useState(5);

  const checkApi = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setHealth(await fetchHealth());
    } catch (err) {
      setHealth(null);
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void checkApi();
  }, [checkApi]);

  const handleJudgeDemo = async () => {
    setStartingDemo(true);
    try {
      await enterJudgeDemo();
      showToast("Judge demo account loaded with 60 days of data!", "success");
      navigate("/dashboard");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not start demo", "error");
    } finally {
      setStartingDemo(false);
    }
  };

  // Sample live calculation: ~₹3.05/km (fuel ₹2.33/km + maintenance ₹0.72/km) with +2 km pickup/return
  const totalKm = demoDist + 2;
  const estCostPaise = Math.round(totalKm * 305);
  const payoutPaise = demoPayout * 100;
  const estProfitPaise = payoutPaise - estCostPaise;

  const modules = [
    { to: "/order-check", icon: Calculator, title: t.nav.orderCheck, desc: t.screens.orderCheck.subtitle },
    { to: "/earnings", icon: Camera, title: t.nav.earnings, desc: t.screens.earnings.subtitle },
    { to: "/dashboard", icon: Gauge, title: t.nav.dashboard, desc: t.screens.dashboard.subtitle },
    { to: "/leak-detector", icon: Activity, title: t.nav.leakDetector, desc: t.screens.leakDetector.subtitle },
    { to: "/ev-simulator", icon: Fuel, title: t.nav.evSimulator, desc: t.screens.evSimulator.subtitle },
    { to: "/reports", icon: FileText, title: t.nav.reports, desc: t.screens.reports.subtitle },
    { to: "/heatmap", icon: MapPin, title: t.nav.heatmap, desc: t.screens.heatmap.subtitle },
    { to: "/assistant", icon: Bot, title: t.nav.assistant, desc: t.screens.assistant.subtitle },
  ];

  const platforms = ["Zomato", "Swiggy", "Blinkit", "Zepto", "Rapido", "Independent"];

  return (
    <div className="space-y-8">
      {/* Native-script Language Picker */}
      {onSelectLang && (
        <div className="flex flex-wrap items-center gap-2">
          {SUPPORTED_LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => onSelectLang(l.code)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                lang === l.code
                  ? "border-[#20C997] bg-[#20C997] text-[#14213D]"
                  : "border-slate-300 bg-white text-[#14213D] hover:border-[#20C997] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              }`}
            >
              {l.nativeLabel}
            </button>
          ))}
        </div>
      )}

      {/* Visual Onboarding Walkthrough (Skip / Replay) */}
      {!walkthroughSeen && (
        <VisualWalkthrough lang={lang} onSkip={markWalkthroughSeen} />
      )}

      {/* Hero */}
      <Card size="hero">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusBadge status="profit" label={t.brand.tagline} />
          <span className="text-xs font-semibold text-slate-300">कमाईसेतु · KamaiSetu</span>
        </div>
        <h1 className="font-display mt-3 text-3xl font-extrabold sm:text-4xl">
          {t.landingPage.problemTitle}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-200 sm:text-base">
          {t.landingPage.problemDesc}
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button
            variant="profit"
            size="lg"
            loading={startingDemo}
            icon={<Sparkles className="h-4 w-4" />}
            onClick={() => void handleJudgeDemo()}
          >
            {t.landingPage.tryDemoBtn}
          </Button>
          <Link to="/register">
            <Button variant="secondary" size="lg" icon={<ArrowRight className="h-4 w-4" />}>
              {t.landingPage.signUpBtn}
            </Button>
          </Link>
        </div>
      </Card>

      {/* Live Interactive Demo Sliders */}
      <Card size="receipt">
        <h2 className="font-display text-xl font-bold text-[#14213D] dark:text-white">
          {t.landingPage.liveDemoTitle}
        </h2>
        <LaneDivider />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm font-semibold">
                <span>{t.landingPage.sliderPayout}</span>
                <span>₹{demoPayout}</span>
              </div>
              <input
                type="range"
                min={20}
                max={250}
                step={5}
                value={demoPayout}
                onChange={(e) => setDemoPayout(Number(e.target.value))}
                className="mt-2 w-full accent-[#20C997]"
              />
            </div>
            <div>
              <div className="flex justify-between text-sm font-semibold">
                <span>{t.landingPage.sliderDistance}</span>
                <span>{demoDist} km (+2 km pickup/return)</span>
              </div>
              <input
                type="range"
                min={1}
                max={20}
                step={0.5}
                value={demoDist}
                onChange={(e) => setDemoDist(Number(e.target.value))}
                className="mt-2 w-full accent-[#14213D]"
              />
            </div>
          </div>

          <div className="flex flex-col justify-center rounded-2xl bg-[#14213D] p-5 text-white">
            <div className="flex items-center justify-between">
              <StatusBadge
                status={estProfitPaise > 2000 ? "profit" : estProfitPaise > 0 ? "caution" : "loss"}
                label={
                  estProfitPaise > 2000
                    ? t.orderCheckPage.verdictGreen
                    : estProfitPaise > 0
                      ? t.orderCheckPage.verdictYellow
                      : t.orderCheckPage.verdictRed
                }
              />
              <span className="text-xs text-slate-300">
                Est. Cost: {formatINR(estCostPaise)}
              </span>
            </div>
            <div className="mt-3">
              <MoneyFigure
                paise={estProfitPaise}
                tone={estProfitPaise > 0 ? "profit" : "loss"}
                size="xl"
                label={t.orderCheckPage.profit}
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Modules Grid */}
      <div>
        <h2 className="font-display mb-4 text-2xl font-bold">{t.landingPage.modulesTitle}</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {modules.map((m) => {
            const Icon = m.icon;
            return (
              <Link key={m.to} to={m.to} className="group block">
                <Card size="metric" className="h-full transition group-hover:border-[#20C997]">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#14213D] text-[#20C997]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="font-display text-base font-bold">{m.title}</h3>
                  </div>
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">{m.desc}</p>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Supported Platforms + Privacy Promises */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Card size="standard">
          <h2 className="font-display text-lg font-bold">{t.landingPage.platformsTitle}</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {platforms.map((p) => (
              <span
                key={p}
                className="rounded-xl border border-slate-200 bg-[#F4F6F8] px-3 py-1.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
              >
                {p}
              </span>
            ))}
          </div>
          <p className="mt-3 text-xs text-slate-500">{t.landingPage.platformsDisclaimer}</p>
        </Card>

        <Card size="standard">
          <h2 className="font-display flex items-center gap-2 text-lg font-bold">
            <ShieldCheck className="h-5 w-5 text-[#20C997]" />
            <span>{t.landingPage.privacyTitle}</span>
          </h2>
          <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-300">
            {t.landingPage.privacyPoints.map((pt, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#20C997]" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* API Connection Status */}
      <Card size="standard">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            {loading ? (
              <Activity className="h-6 w-6 animate-pulse text-[#F4A261]" />
            ) : health ? (
              <CheckCircle2 className="h-6 w-6 text-[#20C997]" />
            ) : (
              <AlertCircle className="h-6 w-6 text-[#E63946]" />
            )}
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {t.health.heading}
              </div>
              <div className="text-lg font-bold">
                {loading
                  ? t.health.checking
                  : health
                    ? t.health.connected
                    : t.health.disconnected}
              </div>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            loading={loading}
            icon={<RefreshCw className="h-4 w-4" />}
            onClick={() => void checkApi()}
          >
            {t.health.retry}
          </Button>
        </div>
        {error && (
          <div className="mt-3 rounded-xl bg-[#E63946]/10 p-3 text-xs text-[#E63946]">{error}</div>
        )}
      </Card>
    </div>
  );
}
