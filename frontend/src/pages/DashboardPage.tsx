import { AnimatePresence, motion } from "framer-motion";
import { Database, HelpCircle, RefreshCw, Scissors, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Button,
  Card,
  ChartWrapper,
  LaneDivider,
  MoneyFigure,
  Skeleton,
  StatusBadge,
  WhatIsThis,
  useToast,
} from "../components/ui";
import { ShiftTrackerCard } from "../components/ShiftTrackerCard";
import { useAuth } from "../context/AuthContext";
import type { TranslationKeys } from "../i18n/en";
import {
  clearDemoData,
  fetchAdvisorSummary,
  fetchDashboard,
  loadDemoData,
  type AdvisorSummary,
  type DashboardResponse,
} from "../lib/api";
import { formatDateIST, formatINR } from "../lib/format";

export function DashboardPage({ t }: { t: TranslationKeys }) {
  const { accessToken } = useAuth();
  const { showToast } = useToast();

  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [advisor, setAdvisor] = useState<AdvisorSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tornOff, setTornOff] = useState(true);
  const [busyDemo, setBusyDemo] = useState(false);
  const [explainKey, setExplainKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      setData(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [res, adv] = await Promise.all([
        fetchDashboard(accessToken, period),
        fetchAdvisorSummary(accessToken).catch(() => null),
      ]);
      setData(res);
      setAdvisor(adv);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }, [accessToken, period]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleLoadDemo = async () => {
    if (!accessToken) {
      showToast("Sign in first to load 60-day demo data into your account.", "warning");
      return;
    }
    setBusyDemo(true);
    try {
      await loadDemoData(accessToken);
      showToast(t.dashboardPage.demoLoadedToast, "success");
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load demo data", "error");
    } finally {
      setBusyDemo(false);
    }
  };

  const handleClearDemo = async () => {
    if (!accessToken) return;
    setBusyDemo(true);
    try {
      await clearDemoData(accessToken);
      showToast(t.dashboardPage.demoClearedToast, "info");
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to clear demo data", "error");
    } finally {
      setBusyDemo(false);
    }
  };

  const replayReceipt = () => {
    setTornOff(false);
    setTimeout(() => setTornOff(true), 250);
  };

  return (
    <div className="space-y-6">
      {/* Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#14213D] dark:text-white sm:text-3xl">
            {t.screens.dashboard.title}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.screens.dashboard.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="profit"
            size="sm"
            loading={busyDemo}
            icon={<Database className="h-4 w-4" />}
            onClick={() => void handleLoadDemo()}
          >
            {t.dashboardPage.loadDemo}
          </Button>
          {data?.has_demo_data && (
            <Button
              variant="secondary"
              size="sm"
              loading={busyDemo}
              icon={<Trash2 className="h-4 w-4 text-[#E63946]" />}
              onClick={() => void handleClearDemo()}
            >
              {t.dashboardPage.clearDemo}
            </Button>
          )}
        </div>
      </div>

      {/* Period Switcher */}
      <div className="flex gap-2">
        {(["daily", "weekly", "monthly"] as const).map((p) => (
          <Button
            key={p}
            variant={period === p ? "primary" : "secondary"}
            size="sm"
            onClick={() => setPeriod(p)}
          >
            {t.dashboardPage[p]}
          </Button>
        ))}
      </div>

      <ShiftTrackerCard t={t} lang="en" onShiftUpdated={() => void load()} />

      {advisor && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card size="standard" className="flex items-center gap-4">
            <svg viewBox="0 0 80 80" className="h-20 w-20 shrink-0" aria-hidden="true">
              <circle cx="40" cy="40" r="32" fill="none" stroke="#CBD5E1" strokeWidth="8" />
              <circle
                cx="40"
                cy="40"
                r="32"
                fill="none"
                stroke="#20C997"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={`${Math.round((advisor.daily_goal.progress_pct / 100) * 201)} 201`}
                transform="rotate(-90 40 40)"
              />
              <text
                x="40"
                y="45"
                textAnchor="middle"
                fontSize="16"
                fontWeight="bold"
                fill="currentColor"
              >
                {advisor.daily_goal.progress_pct}%
              </text>
            </svg>
            <div>
              <div className="text-xs font-bold uppercase text-[#20C997]">Today&apos;s Plan</div>
              <p className="mt-1 text-sm font-semibold">{advisor.daily_goal.plan_text}</p>
            </div>
          </Card>

          <Card size="standard">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase text-slate-500">
                Personal Shift Advisor
              </span>
              <StatusBadge
                status={advisor.advisor_ready ? "profit" : "neutral"}
                label={advisor.advisor_ready ? `${advisor.confidence} confidence` : `${advisor.distinct_days}/14 days`}
              />
            </div>
            <p className="mt-2 text-sm font-semibold">{advisor.advisor_message}</p>
            <p className="mt-1 text-xs text-slate-500">{advisor.wait_tip}</p>
          </Card>
        </div>
      )}

      {!accessToken ? (
        <Card size="standard">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {t.earningsPage.localModeNotice}
          </p>
        </Card>
      ) : loading ? (
        <div className="space-y-4">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : error ? (
        <Card size="standard">
          <div className="flex items-center justify-between text-sm text-[#E63946]">
            <span>{error}</span>
            <Button variant="secondary" size="sm" icon={<RefreshCw className="h-4 w-4" />} onClick={() => void load()}>
              {t.common.retry}
            </Button>
          </div>
        </Card>
      ) : data ? (
        <>
          {/* Signature Receipt Tear-Off Hero */}
          <Card size="hero">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusBadge
                status={data.summary.energy_source === "actual" ? "profit" : "caution"}
                label={
                  data.summary.energy_source === "actual"
                    ? t.dashboardPage.actualEnergy
                    : t.dashboardPage.estimatedEnergy
                }
              />
              <button
                type="button"
                onClick={replayReceipt}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/20"
              >
                <Scissors className="h-3.5 w-3.5" />
                <span>{t.dashboardPage.replayReceipt}</span>
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl bg-white/10 p-4">
                <div className="flex items-center justify-between gap-2 text-xs uppercase tracking-wide text-slate-300">
                  <span>{t.dashboardPage.gross}</span>
                  <div className="flex items-center gap-1">
                    {data.explanations?.gross && (
                      <button
                        type="button"
                        onClick={() => setExplainKey("gross")}
                        className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-white/25"
                      >
                        <HelpCircle className="h-3 w-3" />
                        <span>{t.transparency.howCalculated}</span>
                      </button>
                    )}
                    <WhatIsThis
                      term={t.simpleOnboarding.helpTerms.grossTerm}
                      plainExplanation={t.simpleOnboarding.helpTerms.grossDesc}
                      exactTerm={t.simpleOnboarding.helpTerms.grossExact}
                      buttonLabel="?"
                    />
                  </div>
                </div>
                <MoneyFigure paise={data.summary.gross_paise} tone="inverse" size="lg" />
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={tornOff ? "torn" : "intact"}
                  initial={{ y: -8, opacity: 0.4, rotate: -1 }}
                  animate={{ y: 0, opacity: 1, rotate: 0 }}
                  transition={{ duration: 0.28 }}
                  className="rounded-xl border border-dashed border-[#F4A261]/60 bg-[#F4A261]/15 p-4"
                >
                  <div className="flex items-center justify-between gap-2 text-xs uppercase tracking-wide text-[#F4A261]">
                    <span>
                      - {t.dashboardPage.expenses} ({data.summary.expense_pct}%)
                    </span>
                    {data.explanations?.expenses && (
                      <button
                        type="button"
                        onClick={() => setExplainKey("expenses")}
                        className="inline-flex items-center gap-1 rounded-full bg-[#F4A261]/25 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-[#F4A261]/40"
                      >
                        <HelpCircle className="h-3 w-3" />
                        <span>?</span>
                      </button>
                    )}
                  </div>
                  <MoneyFigure
                    paise={data.summary.total_expenses_paise}
                    tone="caution"
                    size="lg"
                  />
                </motion.div>
              </AnimatePresence>

              <motion.div
                key={`profit-${data.summary.operating_profit_paise}-${tornOff}`}
                initial={{ scale: 0.94, opacity: 0.5 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.25 }}
                className="rounded-xl bg-[#20C997]/20 p-4 ring-1 ring-[#20C997]/40"
              >
                <div className="flex items-center justify-between gap-2 text-xs uppercase tracking-wide text-[#20C997]">
                  <span>= {t.dashboardPage.profit}</span>
                  {data.explanations?.profit && (
                    <button
                      type="button"
                      onClick={() => setExplainKey("profit")}
                      className="inline-flex items-center gap-1 rounded-full bg-[#20C997]/30 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-[#20C997]/50"
                    >
                      <HelpCircle className="h-3 w-3" />
                      <span>?</span>
                    </button>
                  )}
                </div>
                <MoneyFigure
                  paise={data.summary.operating_profit_paise}
                  tone={data.summary.operating_profit_paise >= 0 ? "profit" : "loss"}
                  size="xl"
                />
              </motion.div>
            </div>
          </Card>

          {/* Secondary Metrics */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card size="metric">
              <div className="text-xs font-semibold text-slate-500">{t.dashboardPage.netHourly}</div>
              <div className="font-display mt-1 text-2xl font-bold">
                {data.summary.net_hourly_paise !== null
                  ? `${formatINR(data.summary.net_hourly_paise)}/hr`
                  : "—"}
              </div>
            </Card>
            <Card size="metric">
              <div className="text-xs font-semibold text-slate-500">{t.dashboardPage.expensePct}</div>
              <div className="font-display mt-1 text-2xl font-bold">{data.summary.expense_pct}%</div>
            </Card>
            <Card size="metric">
              <div className="text-xs font-semibold text-slate-500">{t.dashboardPage.idleTime}</div>
              <div className="font-display mt-1 text-2xl font-bold">
                {(data.idle_minutes / 60).toFixed(1)}h
              </div>
            </Card>
            <Card size="metric">
              <div className="text-xs font-semibold text-slate-500">
                {t.dashboardPage.bestPlatform}
              </div>
              <div className="font-display mt-1 text-xl font-bold uppercase">
                {data.best_platform ? data.best_platform.platform_slug : "—"}
              </div>
            </Card>
          </div>

          <p className="text-xs text-slate-500">{t.dashboardPage.estimateNote}</p>

          {/* Where Does My Money Go? + WoW/MoM Comparison */}
          {data.cost_breakdown && (
            <Card size="standard">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold">
                  {t.transparency.whereMoneyGoes}
                </h2>
                <StatusBadge
                  status="caution"
                  label={t.transparency.per100Summary.replace(
                    "{x}",
                    String(data.cost_breakdown.per_100_rupees)
                  )}
                />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-[#F4F6F8] p-3 dark:bg-slate-800">
                  <div className="text-xs text-slate-500">{t.expensesPage.fuel}</div>
                  <div className="font-display text-lg font-bold">
                    {formatINR(data.cost_breakdown.fuel_paise)}
                  </div>
                </div>
                <div className="rounded-xl bg-[#F4F6F8] p-3 dark:bg-slate-800">
                  <div className="text-xs text-slate-500">{t.expensesPage.maintenance}</div>
                  <div className="font-display text-lg font-bold">
                    {formatINR(data.cost_breakdown.maintenance_paise)}
                  </div>
                </div>
                <div className="rounded-xl bg-[#F4F6F8] p-3 dark:bg-slate-800">
                  <div className="text-xs text-slate-500">{t.expensesPage.data}</div>
                  <div className="font-display text-lg font-bold">
                    {formatINR(data.cost_breakdown.data_paise)}
                  </div>
                </div>
                <div className="rounded-xl bg-[#F4F6F8] p-3 dark:bg-slate-800">
                  <div className="text-xs text-slate-500">{t.expensesPage.other}</div>
                  <div className="font-display text-lg font-bold">
                    {formatINR(data.cost_breakdown.other_paise)}
                  </div>
                </div>
              </div>

              {data.period_comparison && (
                <div className="mt-4 rounded-xl border border-slate-200 p-3 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200">
                  <span className="uppercase text-slate-400">{t.transparency.periodCompare}: </span>
                  {data.period_comparison.fuel_comparison_text}
                </div>
              )}
            </Card>
          )}

          {/* Recharts View */}
          <ChartWrapper
            title={t.dashboardPage.chartTitle}
            isEmpty={data.chart_series.every((c) => c.gross_rupees === 0 && c.expenses_rupees === 0)}
            emptyTitle={t.common.emptyTitle}
            emptyDescription={t.common.emptyDesc}
          >
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.chart_series}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="label" fontSize={11} />
                  <YAxis fontSize={11} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="gross_rupees" name={t.dashboardPage.gross} fill="#14213D" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses_rupees" name={t.dashboardPage.expenses} fill="#F4A261" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="profit_rupees" name={t.dashboardPage.profit} fill="#20C997" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartWrapper>

          {/* In-App Daily Profit Card */}
          <Card size="receipt">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold">
                {t.dashboardPage.dailyCardTitle} · {formatDateIST(data.daily_card.date)}
              </h2>
              <StatusBadge status="neutral" label="In-App Summary" />
            </div>
            <LaneDivider />
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div>
                <div className="text-xs text-slate-500">{t.dashboardPage.gross}</div>
                <div className="font-bold">{formatINR(data.daily_card.summary.gross_paise)}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{t.expensesPage.fuel}</div>
                <div className="font-bold">{formatINR(data.daily_card.summary.energy_paise)}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{t.expensesPage.maintenance}</div>
                <div className="font-bold">{formatINR(data.daily_card.summary.maintenance_paise)}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{t.expensesPage.data}</div>
                <div className="font-bold">{formatINR(data.daily_card.summary.data_paise)}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{t.expensesPage.other}</div>
                <div className="font-bold">{formatINR(data.daily_card.summary.other_expenses_paise)}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{t.dashboardPage.profit}</div>
                <div className="font-bold text-[#20C997]">
                  {formatINR(data.daily_card.summary.operating_profit_paise)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{t.dashboardPage.netHourly}</div>
                <div className="font-bold">
                  {data.daily_card.summary.net_hourly_paise !== null
                    ? `${formatINR(data.daily_card.summary.net_hourly_paise)}/hr`
                    : "—"}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{t.dashboardPage.idleTime}</div>
                <div className="font-bold">{(data.daily_card.idle_minutes / 60).toFixed(1)}h</div>
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              {data.daily_card.whatsapp_status.detail}
            </p>
          </Card>

          {/* "How was this calculated?" Explanation Sheet */}
          {explainKey && data.explanations?.[explainKey] && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
              role="dialog"
              aria-modal="true"
              onClick={() => setExplainKey(null)}
            >
              <div
                className="w-full max-w-md rounded-2xl bg-white p-5 text-[#14213D] shadow-2xl dark:bg-slate-900 dark:text-white"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold">
                    {t.transparency.howCalculated}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setExplainKey(null)}
                    className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-3 space-y-2 text-sm">
                  <div className="font-bold">{data.explanations[explainKey].title}</div>
                  <div className="rounded-xl bg-[#F4F6F8] p-3 font-medium dark:bg-slate-800">
                    {data.explanations[explainKey].formula}
                  </div>
                  <div className="flex items-center justify-between pt-1 text-xs">
                    <span className="text-slate-500">{t.transparency.sourceLabel}:</span>
                    <StatusBadge
                      status={data.explanations[explainKey].is_estimate ? "caution" : "profit"}
                      label={data.explanations[explainKey].source_label}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
