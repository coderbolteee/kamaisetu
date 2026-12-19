import { Download, FileSpreadsheet, FileText, Share2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  Button,
  Card,
  EmptyState,
  Input,
  LaneDivider,
  MoneyFigure,
  Skeleton,
  StatusBadge,
  useToast,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import type { TranslationKeys } from "../i18n/en";
import {
  downloadReportCsv,
  downloadReportPdf,
  fetchReportHistory,
  fetchReportPreview,
  fetchWeeklySummary,
  type MonthlyReportHistoryItem,
  type MonthlyReportPreview,
  type WeeklySummaryReport,
} from "../lib/api";
import { formatDateIST, formatINR } from "../lib/format";

const CURRENT_MONTH = new Date().toISOString().slice(0, 7);

export function ReportsPage({ t }: { t: TranslationKeys }) {
  const { accessToken } = useAuth();
  const { showToast } = useToast();

  const [month, setMonth] = useState(CURRENT_MONTH);
  const [preview, setPreview] = useState<MonthlyReportPreview | null>(null);
  const [weekly, setWeekly] = useState<WeeklySummaryReport | null>(null);
  const [history, setHistory] = useState<MonthlyReportHistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const [pRes, hRes, wRes] = await Promise.all([
        fetchReportPreview(accessToken, month),
        fetchReportHistory(accessToken),
        fetchWeeklySummary(accessToken),
      ]);
      setPreview(pRes);
      setHistory(hRes.reports);
      setWeekly(wRes);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load report preview", "error");
    } finally {
      setLoading(false);
    }
  }, [accessToken, month, showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDownload = async () => {
    if (!accessToken) {
      showToast("Sign in to generate and download your monthly PDF report.", "warning");
      return;
    }
    setDownloading(true);
    try {
      const blob = await downloadReportPdf(accessToken, month);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `KamaiSetu_Report_${month}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "PDF download failed", "error");
    } finally {
      setDownloading(false);
    }
  };

  const handleCsvDownload = async () => {
    if (!accessToken) return;
    try {
      const blob = await downloadReportCsv(accessToken, month);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `KamaiSetu_Report_${month}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "CSV download failed", "error");
    }
  };

  const handleFamilySummaryImage = () => {
    if (!preview) return;
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 420;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#14213D";
    ctx.fillRect(0, 0, 720, 420);
    ctx.fillStyle = "#20C997";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText("KamaiSetu · Family Take-Home Summary", 36, 56);

    ctx.fillStyle = "#CBD5E1";
    ctx.font = "18px sans-serif";
    ctx.fillText(`Period: ${preview.report_month} (No app/personal IDs shown)`, 36, 94);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText(`Total Payout: ${formatINR(preview.summary.gross_paise)}`, 36, 160);
    ctx.fillStyle = "#F4A261";
    ctx.fillText(`Total Expenses: ${formatINR(preview.summary.total_expenses_paise)}`, 36, 205);
    ctx.fillStyle = "#20C997";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText(`Real Take-Home: ${formatINR(preview.summary.operating_profit_paise)}`, 36, 268);

    ctx.fillStyle = "#94A3B8";
    ctx.font = "12px sans-serif";
    ctx.fillText("Self-reported summary generated via KamaiSetu.", 36, 376);

    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `KamaiSetu_Family_Summary_${preview.report_month}.png`;
      a.click();
      URL.revokeObjectURL(url);
    });
  };

  return (
    <div className="space-y-6">
      <Card size="standard">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#14213D] dark:text-white">
              {t.screens.reports.title}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {t.screens.reports.subtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-44">
              <Input
                label={t.reportsPage.selectMonth}
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
              />
            </div>
            <Button
              variant="profit"
              loading={downloading}
              icon={<Download className="h-4 w-4" />}
              onClick={() => void handleDownload()}
            >
              {downloading ? t.reportsPage.downloading : t.reportsPage.downloadBtn}
            </Button>
            {accessToken && (
              <>
                <Button
                  variant="secondary"
                  icon={<FileSpreadsheet className="h-4 w-4" />}
                  onClick={() => void handleCsvDownload()}
                >
                  {t.transparency.downloadCsv}
                </Button>
                <Button
                  variant="secondary"
                  icon={<Share2 className="h-4 w-4" />}
                  onClick={handleFamilySummaryImage}
                >
                  {t.transparency.shareFamilyImage}
                </Button>
              </>
            )}
          </div>
        </div>
      </Card>

      {!accessToken ? (
        <Card size="standard">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {t.earningsPage.localModeNotice}
          </p>
        </Card>
      ) : loading ? (
        <Skeleton className="h-56 w-full" />
      ) : preview ? (
        <Card size="receipt">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-display text-xl font-bold">
                {preview.rider_name} · {preview.report_month}
              </div>
              <div className="text-xs text-slate-500">
                {preview.start_date} → {preview.end_date}
              </div>
            </div>
            {preview.includes_demo && (
              <StatusBadge status="caution" label={t.common.demoBadge} />
            )}
          </div>

          {preview.includes_demo && (
            <div className="mt-3 rounded-xl bg-[#F4A261]/15 p-3 text-xs font-semibold text-[#9a4d0e] dark:text-[#F4A261]">
              {t.reportsPage.demoWatermarkNote}
            </div>
          )}

          <LaneDivider />

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <MoneyFigure paise={preview.summary.gross_paise} tone="default" size="md" label={t.dashboardPage.gross} />
            <MoneyFigure paise={preview.summary.total_expenses_paise} tone="caution" size="md" label={t.dashboardPage.expenses} />
            <MoneyFigure
              paise={preview.summary.operating_profit_paise}
              tone={preview.summary.operating_profit_paise >= 0 ? "profit" : "loss"}
              size="md"
              label={t.dashboardPage.profit}
            />
            <div>
              <div className="text-xs font-semibold uppercase text-slate-500">
                {t.reportsPage.hoursWorked}
              </div>
              <div className="font-display text-2xl font-bold">
                {(preview.online_minutes / 60).toFixed(1)}h
              </div>
            </div>
          </div>

          <p className="mt-5 rounded-xl bg-[#F4F6F8] p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {preview.disclaimer}
          </p>
        </Card>
      ) : null}

      {weekly && (
        <Card size="standard">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold">
              {t.transparency.weeklySummaryTitle}
            </h2>
            <span className="text-xs text-slate-500">
              {weekly.start_date} → {weekly.end_date}
            </span>
          </div>
          <LaneDivider />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <MoneyFigure paise={weekly.summary.gross_paise} tone="default" size="md" label={t.dashboardPage.gross} />
            <MoneyFigure paise={weekly.summary.total_expenses_paise} tone="caution" size="md" label={t.dashboardPage.expenses} />
            <MoneyFigure
              paise={weekly.summary.operating_profit_paise}
              tone={weekly.summary.operating_profit_paise >= 0 ? "profit" : "loss"}
              size="md"
              label={t.dashboardPage.profit}
            />
            <div>
              <div className="text-xs font-semibold uppercase text-slate-500">
                {t.reportsPage.hoursWorked}
              </div>
              <div className="font-display text-2xl font-bold">
                {(weekly.online_minutes / 60).toFixed(1)}h
              </div>
            </div>
          </div>
          <p className="mt-4 text-xs text-slate-500">{weekly.disclaimer}</p>
        </Card>
      )}

      <Card size="standard">
        <h2 className="font-display flex items-center gap-2 text-lg font-bold">
          <FileText className="h-5 w-5 text-[#20C997]" />
          <span>{t.reportsPage.historyTitle}</span>
        </h2>
        <LaneDivider />
        {history.length === 0 ? (
          <EmptyState title={t.common.emptyTitle} description={t.common.emptyDesc} />
        ) : (
          <div className="space-y-2">
            {history.map((h) => (
              <div
                key={h.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800"
              >
                <div>
                  <span className="font-bold">{h.report_month}</span>
                  <span className="ml-2 text-xs text-slate-500">
                    {formatDateIST(h.created_at)}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  {h.includes_demo && <StatusBadge status="caution" label={t.common.demoBadge} />}
                  <span className="font-bold text-[#20C997]">
                    {formatINR(h.operating_profit_paise)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
