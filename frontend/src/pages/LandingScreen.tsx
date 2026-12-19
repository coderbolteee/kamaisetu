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
import { MoneyFigure, StatusBadge, useToast } from "../components/ui";
import { Button } from "@/components/ui/button";
import {
  ActionCardGrid,
  FolderTileSection,
  PageHeader,
  QuickLinkSection,
  TipsCarousel,
  WorkspaceSection,
} from "@/components/ui/dashboard-blocks";
import {
  DashboardFolderPlusIcon,
  DashboardImagesIcon,
  DashboardVideoIcon,
  FigGraduationIcon,
  FigLightbulbIcon,
  FigPlayIcon,
  FigSparkleIcon,
  InspireFourIcon,
  InspireOneIcon,
  InspireThreeIcon,
  InspireTwoIcon,
} from "@/components/ui/icons";
import { LiquidPageEntrance, LiquidRingGauge } from "../components/ui/liquid-glass";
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
  onSelectLang?: (lang: SupportedLang) => void;
}) {
  const { enterJudgeDemo } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [startingDemo, setStartingDemo] = useState(false);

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

  const totalKm = demoDist + 2;
  const estCostPaise = Math.round(totalKm * 305);
  const payoutPaise = demoPayout * 100;
  const estProfitPaise = payoutPaise - estCostPaise;
  const marginPct = Math.max(
    0,
    Math.min(100, Math.round((estProfitPaise / Math.max(1, payoutPaise)) * 100))
  );

  const platforms = ["Zomato", "Swiggy", "Blinkit", "Zepto", "Rapido", "Independent"];

  return (
    <LiquidPageEntrance
      triggerKey="landing"
      className="mx-auto w-full max-w-6xl space-y-10 px-4 py-6 md:px-7 md:py-8"
    >
      <PageHeader
        badge={
          <>
            <img
              src="/logo.jpg"
              alt="KamaiSetu"
              className="h-7 w-7 rounded-lg border border-[var(--line)] object-cover"
            />
            <StatusBadge status="profit" label={t.brand.tagline} />
            <span className="text-muted-foreground text-xs font-semibold">
              कमाईसेतु · KamaiSetu
            </span>
          </>
        }
        title={t.landingPage.problemTitle}
        subtitle={t.landingPage.problemDesc}
        actions={
          <>
            <Button
              variant="profit"
              size="lg"
              loading={startingDemo}
              icon={<Sparkles className="size-4" />}
              onClick={() => void handleJudgeDemo()}
            >
              {t.landingPage.tryDemoBtn}
            </Button>
            <Link to="/register">
              <Button variant="secondary" size="lg" icon={<ArrowRight className="size-4" />}>
                {t.landingPage.signUpBtn}
              </Button>
            </Link>
          </>
        }
      />

      {onSelectLang && (
        <div className="flex flex-wrap items-center gap-2" aria-label="Choose language">
          {SUPPORTED_LANGUAGES.map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => onSelectLang(item.code)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                lang === item.code
                  ? "border-[var(--mint)] bg-[var(--mint)]/20 text-[var(--text)]"
                  : "border-[var(--line)] bg-[var(--inner)] text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              {item.nativeLabel}
            </button>
          ))}
        </div>
      )}

      <ActionCardGrid
        items={[
          {
            title: t.nav.orderCheck,
            description: "Record & evaluate an order's net profit after fuel in 3 seconds",
            icon: DashboardFolderPlusIcon,
            tone: "wave",
            to: "/order-check",
          },
          {
            title: t.nav.earnings,
            description: "Scan Zomato, Swiggy, Blinkit & Zepto payout screenshots with OCR",
            icon: DashboardVideoIcon,
            tone: "neon",
            to: "/earnings",
          },
          {
            title: t.nav.dashboard,
            description: "See true daily take-home pay, idle wait leaks & platform rankings",
            icon: DashboardImagesIcon,
            tone: "sky",
            to: "/dashboard",
          },
        ]}
      />

      <WorkspaceSection
        title={t.landingPage.liveDemoTitle}
        subtitle="Slide payout and delivery distance to preview true take-home margin"
      >
        <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-2">
          <div className="space-y-5">
            <div>
              <div className="flex justify-between text-sm font-medium">
                <span className="text-muted-foreground">{t.landingPage.sliderPayout}</span>
                <span className="font-semibold tabular-nums">₹{demoPayout}</span>
              </div>
              <input
                type="range"
                min={20}
                max={250}
                step={5}
                value={demoPayout}
                onChange={(e) => setDemoPayout(Number(e.target.value))}
                className="mt-2.5 w-full accent-[var(--mint)]"
              />
            </div>
            <div>
              <div className="flex justify-between text-sm font-medium">
                <span className="text-muted-foreground">{t.landingPage.sliderDistance}</span>
                <span className="font-semibold tabular-nums">{demoDist} km (+2 km pickup/return)</span>
              </div>
              <input
                type="range"
                min={1}
                max={20}
                step={0.5}
                value={demoDist}
                onChange={(e) => setDemoDist(Number(e.target.value))}
                className="mt-2.5 w-full accent-[var(--cat-1)]"
              />
            </div>
          </div>

          <div className="bg-secondary flex flex-col items-center gap-4 rounded-2xl border p-5 sm:flex-row sm:justify-between">
            <div>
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
              <div className="mt-3">
                <MoneyFigure
                  paise={estProfitPaise}
                  tone={estProfitPaise > 0 ? "profit" : "loss"}
                  size="xl"
                  label={t.orderCheckPage.profit}
                />
              </div>
              <div className="text-muted-foreground mt-2 text-xs">
                Est. Cost: {formatINR(estCostPaise)} · {totalKm} km total
              </div>
            </div>

            <LiquidRingGauge
              percent={marginPct}
              label={`${marginPct}%`}
              sublabel="margin"
              color={
                estProfitPaise > 2000
                  ? "var(--mint)"
                  : estProfitPaise > 0
                    ? "var(--cat-4)"
                    : "var(--coral)"
              }
            />
          </div>
        </div>
      </WorkspaceSection>

      <TipsCarousel
        title={t.landingPage.modulesTitle}
        subtitle="Built specifically for Indian gig & delivery riders across every platform"
        items={[
          {
            title: t.nav.orderCheck,
            description: t.screens.orderCheck.subtitle,
            tag: "Instant Check",
            tone: "wave",
            icon: Calculator,
            to: "/order-check",
          },
          {
            title: t.nav.leakDetector,
            description: t.screens.leakDetector.subtitle,
            tag: "Time & Fuel",
            tone: "amber",
            icon: Activity,
            to: "/leak-detector",
          },
          {
            title: t.nav.evSimulator,
            description: t.screens.evSimulator.subtitle,
            tag: "EV Break-Even",
            tone: "mint",
            icon: Fuel,
            to: "/ev-simulator",
          },
          {
            title: t.nav.heatmap,
            description: t.screens.heatmap.subtitle,
            tag: "Indore Zones",
            tone: "sky",
            icon: MapPin,
            to: "/heatmap",
          },
          {
            title: t.nav.assistant,
            description: t.screens.assistant.subtitle,
            tag: "AI Copilot",
            tone: "neon",
            icon: Bot,
            to: "/assistant",
          },
        ]}
      />

      <div className="flex flex-col gap-8 lg:flex-row">
        <FolderTileSection
          title="Core Rider Tools"
          items={[
            { label: t.nav.orderCheck, icon: FigGraduationIcon, to: "/order-check" },
            { label: t.nav.earnings, icon: FigLightbulbIcon, to: "/earnings" },
            { label: t.nav.leakDetector, icon: FigPlayIcon, to: "/leak-detector" },
            { label: t.nav.evSimulator, icon: FigSparkleIcon, to: "/ev-simulator" },
          ]}
        />

        <QuickLinkSection
          title="Explore KamaiSetu"
          items={[
            {
              title: t.nav.dashboard,
              subtitle: t.screens.dashboard.subtitle,
              icon: InspireOneIcon,
              trailing: <Gauge className="text-muted-foreground size-4" />,
              to: "/dashboard",
            },
            {
              title: t.nav.heatmap,
              subtitle: t.screens.heatmap.subtitle,
              icon: InspireTwoIcon,
              trailing: <MapPin className="text-muted-foreground size-4" />,
              to: "/heatmap",
            },
            {
              title: t.nav.reports,
              subtitle: t.screens.reports.subtitle,
              icon: InspireThreeIcon,
              trailing: <FileText className="text-muted-foreground size-4" />,
              to: "/reports",
            },
            {
              title: t.nav.assistant,
              subtitle: t.screens.assistant.subtitle,
              icon: InspireFourIcon,
              trailing: <Camera className="text-muted-foreground size-4" />,
              to: "/assistant",
            },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="glass rounded-2xl border p-5">
          <h2 className="text-base font-semibold">{t.landingPage.platformsTitle}</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {platforms.map((p) => (
              <span
                key={p}
                className="bg-secondary rounded-full border px-3 py-1.5 text-xs font-semibold"
              >
                {p}
              </span>
            ))}
          </div>
          <p className="text-muted-foreground mt-3 text-xs">
            {t.landingPage.platformsDisclaimer}
          </p>
        </div>

        <div className="glass rounded-2xl border p-5">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <ShieldCheck className="size-5 text-[var(--mint)]" />
            <span>{t.landingPage.privacyTitle}</span>
          </h2>
          <ul className="text-muted-foreground mt-3 space-y-2 text-xs">
            {t.landingPage.privacyPoints.map((pt, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-[var(--mint)]" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="glass flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          {loading ? (
            <Activity className="size-6 animate-pulse text-[var(--cat-4)]" />
          ) : health ? (
            <CheckCircle2 className="size-6 text-[var(--mint)]" />
          ) : (
            <AlertCircle className="size-6 text-[var(--coral)]" />
          )}
          <div>
            <div className="text-muted-foreground text-[11px] font-bold uppercase tracking-wider">
              {t.health.heading}
            </div>
            <div className="text-base font-semibold">
              {loading
                ? t.health.checking
                : health
                  ? t.health.connected
                  : t.health.disconnected}
            </div>
          </div>
        </div>
        <Button
          variant="secondary"
          size="sm"
          loading={loading}
          icon={<RefreshCw className="size-4" />}
          onClick={() => void checkApi()}
        >
          {t.health.retry}
        </Button>
        {error && (
          <div className="bg-secondary rounded-xl px-3 py-2 text-xs text-[var(--bad-ink)]">
            {error}
          </div>
        )}
      </div>
    </LiquidPageEntrance>
  );
}
