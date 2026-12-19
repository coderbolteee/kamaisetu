import { motion } from "framer-motion";
import { Activity, AlertTriangle, Clock, Fuel, Route } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Input, MoneyFigure, StatusBadge, useToast } from "../components/ui";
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
  InspireOneIcon,
  InspireThreeIcon,
  InspireTwoIcon,
} from "@/components/ui/icons";
import { LiquidPageEntrance } from "../components/ui/liquid-glass";
import { useAuth } from "../context/AuthContext";
import type { TranslationKeys } from "../i18n/en";
import { analyzeLeakSession, fetchLeaksSummary, type LeakAnalysis } from "../lib/api";
import { formatINR } from "../lib/format";

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export function LeakDetectorPage({ t }: { t: TranslationKeys }) {
  const { accessToken } = useAuth();
  const { showToast } = useToast();

  const [onlineMin, setOnlineMin] = useState("540");
  const [activeMin, setActiveMin] = useState("390");
  const [restWait, setRestWait] = useState("100");
  const [darkWait, setDarkWait] = useState("50");
  const [travelEmpty, setTravelEmpty] = useState("0");
  const [workKm, setWorkKm] = useState("95");
  const [emptyKm, setEmptyKm] = useState("36.45");
  const [analysis, setAnalysis] = useState<LeakAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);

  const computeLocalFallback = useCallback((): LeakAnalysis => {
    const on = Math.max(0, Number(onlineMin) || 0);
    const ac = Math.max(0, Number(activeMin) || 0);
    const rw = Math.max(0, Number(restWait) || 0);
    const dw = Math.max(0, Number(darkWait) || 0);
    const tr = Math.max(0, Number(travelEmpty) || 0);
    const ek = Math.max(0, Number(emptyKm) || 0);
    const idle = Math.max(0, on - ac);
    const wait = rw + dw;
    const fuelPaise = Math.round((ek / 45) * 10500);
    const oppPaise = Math.round((idle / 60) * 10000);
    const activePct = on > 0 ? Math.round((ac / on) * 1000) / 10 : 0;
    const idlePct = on > 0 ? Math.round((idle / on) * 1000) / 10 : 0;
    const waitPct = on > 0 ? Math.round((wait / on) * 1000) / 10 : 0;
    return {
      online_minutes: on,
      active_minutes: ac,
      idle_minutes: idle,
      unpaid_waiting_minutes: wait,
      restaurant_wait_minutes: rw,
      dark_store_wait_minutes: dw,
      travel_without_order_minutes: tr,
      work_km: Number(workKm) || 0,
      empty_return_km: ek,
      active_pct: activePct,
      idle_pct: idlePct,
      waiting_pct: waitPct,
      dead_mile_fuel_cost_paise: fuelPaise,
      opportunity_cost_paise: oppPaise,
      hourly_rate_used_paise: 10000,
      hourly_rate_source: "assumed",
      insights: [
        `You were online for ${(on / 60).toFixed(1)} hours but delivering for ${(ac / 60).toFixed(1)} hours.`,
        `Waiting was ${waitPct}% of your online time (${wait} min unpaid).`,
        `Empty returns (${ek} km) cost about ₹${Math.round(fuelPaise / 100)} in fuel/energy.`,
      ],
    };
  }, [onlineMin, activeMin, restWait, darkWait, travelEmpty, workKm, emptyKm]);

  useEffect(() => {
    if (accessToken) {
      fetchLeaksSummary(accessToken)
        .then((res) => {
          if (res.analysis.online_minutes > 0) setAnalysis(res.analysis);
          else setAnalysis(computeLocalFallback());
        })
        .catch(() => setAnalysis(computeLocalFallback()));
    } else {
      setAnalysis(computeLocalFallback());
    }
  }, [accessToken, computeLocalFallback]);

  const handleAnalyze = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const on = Number(onlineMin) || 0;
    const ac = Number(activeMin) || 0;
    const rw = Number(restWait) || 0;
    const dw = Number(darkWait) || 0;
    const tr = Number(travelEmpty) || 0;
    const wk = Number(workKm) || 0;
    const ek = Number(emptyKm) || 0;

    if (ac + rw + dw + tr > on) {
      setError("Active, waiting, and unpaid travel minutes cannot exceed online minutes.");
      return;
    }
    if (wk > 0 && ek > wk) {
      setError("Empty return km cannot exceed total work km.");
      return;
    }

    if (accessToken) {
      try {
        const res = await analyzeLeakSession(accessToken, {
          session_date: TODAY_ISO,
          online_minutes: on,
          active_minutes: ac,
          restaurant_wait_minutes: rw,
          dark_store_wait_minutes: dw,
          travel_without_order_minutes: tr,
          work_km: wk,
          empty_return_km: ek,
          save_session: true,
        });
        setAnalysis(res.analysis);
        showToast(t.earningsPage.savedToast, "success");
        return;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Analysis failed");
        return;
      }
    }
    setAnalysis(computeLocalFallback());
    showToast(t.earningsPage.savedToast, "success");
  };

  const totalMin = Math.max(1, analysis?.online_minutes ?? 1);
  const activeW = ((analysis?.active_minutes ?? 0) / totalMin) * 100;
  const waitW = ((analysis?.unpaid_waiting_minutes ?? 0) / totalMin) * 100;
  const emptyW = Math.max(0, 100 - activeW - waitW);

  return (
    <LiquidPageEntrance
      triggerKey="leak-detector"
      className="mx-auto w-full max-w-6xl space-y-10 px-4 py-6 md:px-7 md:py-8"
    >
      <PageHeader
        title={t.screens.leakDetector.title}
        subtitle={t.screens.leakDetector.subtitle}
        badge={
          analysis ? (
            <StatusBadge
              status={analysis.waiting_pct > 25 ? "loss" : "caution"}
              label={`${analysis.active_pct}% ${t.leakPage.activeLabel}`}
            />
          ) : undefined
        }
      />

      <ActionCardGrid
        items={[
          {
            title: t.leakPage.deadMileCost,
            value: analysis ? (
              <MoneyFigure paise={analysis.dead_mile_fuel_cost_paise} tone="caution" size="lg" />
            ) : (
              "—"
            ),
            description: analysis ? `${analysis.empty_return_km} km empty return fuel burn` : "Empty return fuel burn",
            icon: DashboardFolderPlusIcon,
            tone: "coral",
          },
          {
            title: t.leakPage.opportunityCost,
            value: analysis ? (
              <MoneyFigure paise={analysis.opportunity_cost_paise} tone="inverse" size="lg" />
            ) : (
              "—"
            ),
            description: analysis
              ? `${analysis.unpaid_waiting_minutes} min unpaid wait @ ${formatINR(analysis.hourly_rate_used_paise)}/hr`
              : "Lost earnings while waiting",
            icon: DashboardVideoIcon,
            tone: "amber",
          },
          {
            title: "Active Shift Efficiency",
            value: analysis ? `${analysis.active_pct}%` : "—",
            description: analysis
              ? `${analysis.active_minutes}m active out of ${analysis.online_minutes}m online`
              : "Active vs total online time",
            icon: DashboardImagesIcon,
            tone: "mint",
          },
        ]}
      />

      <WorkspaceSection title="Analyze Shift Leaks">
        <form onSubmit={handleAnalyze} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Input
            label={t.leakPage.onlineMins}
            type="number"
            min="0"
            value={onlineMin}
            onChange={(e) => setOnlineMin(e.target.value)}
            required
          />
          <Input
            label={t.leakPage.activeMins}
            type="number"
            min="0"
            value={activeMin}
            onChange={(e) => setActiveMin(e.target.value)}
            required
          />
          <Input
            label={t.leakPage.restWait}
            type="number"
            min="0"
            value={restWait}
            onChange={(e) => setRestWait(e.target.value)}
          />
          <Input
            label={t.leakPage.darkWait}
            type="number"
            min="0"
            value={darkWait}
            onChange={(e) => setDarkWait(e.target.value)}
          />
          <Input
            label={t.leakPage.travelEmpty}
            type="number"
            min="0"
            value={travelEmpty}
            onChange={(e) => setTravelEmpty(e.target.value)}
          />
          <Input
            label={t.expensesPage.workKm}
            type="number"
            step="0.5"
            min="0"
            value={workKm}
            onChange={(e) => setWorkKm(e.target.value)}
          />
          <Input
            label={t.leakPage.emptyReturnKm}
            type="number"
            step="0.5"
            min="0"
            value={emptyKm}
            onChange={(e) => setEmptyKm(e.target.value)}
          />
          <div className="flex items-end">
            <Button type="submit" variant="profit" className="w-full rounded-full" icon={<Activity className="size-4" />}>
              {t.leakPage.analyzeBtn}
            </Button>
          </div>
        </form>

        {error && (
          <div
            className="mt-4 flex items-center gap-2 rounded-2xl border p-3 text-sm"
            style={{ borderColor: "var(--coral)", background: "var(--chip)", color: "var(--bad-ink)" }}
          >
            <AlertTriangle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </WorkspaceSection>

      {analysis && (
        <WorkspaceSection
          title={t.leakPage.roadTimeline}
          subtitle={`${analysis.active_pct}% ${t.leakPage.activeLabel} · ${analysis.idle_pct}% Idle`}
        >
          <div className="bg-secondary overflow-hidden rounded-2xl border p-3.5">
            <div className="relative flex h-10 w-full overflow-hidden rounded-xl" style={{ background: "var(--grid)" }}>
              <motion.div
                initial={false}
                animate={{ width: `${activeW}%` }}
                transition={{ duration: 0.45 }}
                className="flex items-center justify-center text-xs font-extrabold text-[#06201a]"
                style={{ background: "var(--mint)" }}
              >
                {activeW > 6 ? `${analysis.active_pct}%` : ""}
              </motion.div>
              <motion.div
                initial={false}
                animate={{ width: `${waitW}%` }}
                transition={{ duration: 0.45 }}
                className="flex items-center justify-center text-xs font-extrabold text-[#1f1300]"
                style={{ background: "var(--cat-4)" }}
              >
                {waitW > 6 ? `${analysis.waiting_pct}%` : ""}
              </motion.div>
              <motion.div
                initial={false}
                animate={{ width: `${emptyW}%` }}
                transition={{ duration: 0.45 }}
                className="flex items-center justify-center text-xs font-extrabold text-white"
                style={{ background: "var(--coral)" }}
              >
                {emptyW > 6 ? `${Math.round(emptyW * 10) / 10}%` : ""}
              </motion.div>
            </div>
            <div className="text-muted-foreground mt-3 flex flex-wrap gap-4 text-xs">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-[var(--mint)]" />
                {t.leakPage.activeLabel} ({analysis.active_minutes}m)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-[var(--cat-4)]" />
                {t.leakPage.waitLabel} ({analysis.unpaid_waiting_minutes}m)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-[var(--coral)]" />
                {t.leakPage.emptyLabel} ({analysis.travel_without_order_minutes}m)
              </span>
            </div>
          </div>
        </WorkspaceSection>
      )}

      <TipsCarousel
        title="Stop Profit Leaks"
        subtitle="Practical shift tweaks that add ₹150–₹250 daily back to your pocket"
        items={[
          {
            title: "Cap slow restaurant waits",
            description: "Track kitchen wait hotspots and avoid low-prep outlets at peak hours",
            tag: "Wait Time",
            tone: "amber",
            icon: Clock,
          },
          {
            title: "Stage near dense clusters",
            description: "Wait between zones with multiple pickups to cut empty return km",
            tag: "Dead Miles",
            tone: "coral",
            icon: Route,
            to: "/heatmap",
          },
          {
            title: "Evaluate every long order",
            description: "Use 3-Second Order Check before accepting outskirts drops",
            tag: "Order Check",
            tone: "wave",
            icon: Fuel,
            to: "/order-check",
          },
        ]}
      />

      {analysis && (
        <div className="flex flex-col gap-8 lg:flex-row">
          <FolderTileSection
            title="Shift Time Breakdown"
            items={[
              {
                label: t.leakPage.activeLabel,
                value: `${analysis.active_minutes} min (${analysis.active_pct}%)`,
                icon: FigGraduationIcon,
              },
              {
                label: t.leakPage.waitLabel,
                value: `${analysis.unpaid_waiting_minutes} min (${analysis.waiting_pct}%)`,
                icon: FigLightbulbIcon,
              },
              {
                label: t.leakPage.emptyReturnKm,
                value: `${analysis.empty_return_km} km`,
                icon: FigPlayIcon,
              },
              {
                label: "Hourly Baseline",
                value: `${formatINR(analysis.hourly_rate_used_paise)}/hr`,
                icon: FigSparkleIcon,
              },
            ]}
          />

          <QuickLinkSection
            title={t.leakPage.insightsTitle}
            items={analysis.insights.map((msg, idx) => ({
              title: `Leak Insight #${idx + 1}`,
              subtitle: msg,
              icon: idx % 3 === 0 ? InspireOneIcon : idx % 3 === 1 ? InspireTwoIcon : InspireThreeIcon,
              to: idx === 0 ? "/heatmap" : idx === 1 ? "/order-check" : "/ev-simulator",
            }))}
          />
        </div>
      )}
    </LiquidPageEntrance>
  );
}
