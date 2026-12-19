import { motion } from "framer-motion";
import {
  AlertTriangle,
  Camera,
  Copy,
  Edit3,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import {
  EmptyState,
  Input,
  MoneyFigure,
  Select,
  StatusBadge,
  useToast,
} from "../components/ui";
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
import { LiquidPageEntrance, LiquidSparkline } from "../components/ui/liquid-glass";
import { useAuth } from "../context/AuthContext";
import type { TranslationKeys } from "../i18n/en";
import {
  confirmOcrScreenshot,
  createEarning,
  deleteEarning,
  duplicateEarning,
  fetchEarningsSummary,
  updateEarning,
  uploadOcrScreenshot,
  type EarningRecord,
  type EarningSource,
  type PlatformSlug,
} from "../lib/api";
import { formatDateIST, formatINR } from "../lib/format";

const PLATFORMS: Array<{ slug: PlatformSlug; name: string }> = [
  { slug: "zomato", name: "Zomato" },
  { slug: "swiggy", name: "Swiggy" },
  { slug: "blinkit", name: "Blinkit" },
  { slug: "zepto", name: "Zepto" },
  { slug: "rapido", name: "Rapido" },
  { slug: "independent", name: "Independent" },
];

const TODAY_ISO = new Date().toISOString().slice(0, 10);

interface ReviewState {
  screenshotId: string;
  previewUrl: string;
  isDuplicate: boolean;
  duplicateReasons: string[];
  platform_slug: PlatformSlug;
  record_date: string;
  gross_rupees: string;
  incentives_rupees: string;
  bonuses_rupees: string;
  completed_orders: string;
  confidence: Record<string, number>;
  wasEdited: boolean;
  keepImage: boolean;
}

export function EarningsPage({ t }: { t: TranslationKeys }) {
  const { accessToken } = useAuth();
  const { showToast } = useToast();

  const [records, setRecords] = useState<EarningRecord[]>([]);
  const [filterPlatform, setFilterPlatform] = useState<string>("all");
  const [filterSource, setFilterSource] = useState<string>("all");
  const [scanning, setScanning] = useState(false);
  const [review, setReview] = useState<ReviewState | null>(null);
  const [lastDeleted, setLastDeleted] = useState<EarningRecord | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [platform, setPlatform] = useState<PlatformSlug>("zomato");
  const [recordDate, setRecordDate] = useState(TODAY_ISO);
  const [grossRupees, setGrossRupees] = useState("");
  const [incentivesRupees, setIncentivesRupees] = useState("0");
  const [bonusesRupees, setBonusesRupees] = useState("0");
  const [orders, setOrders] = useState("0");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadRecords = useCallback(async () => {
    if (accessToken) {
      try {
        const res = await fetchEarningsSummary(accessToken, "all", "all");
        setRecords(res.records);
        return;
      } catch {
        // fall back to local
      }
    }
    try {
      const saved = localStorage.getItem("kamaisetu_earnings");
      if (saved) setRecords(JSON.parse(saved) as EarningRecord[]);
    } catch {
      // ignore
    }
  }, [accessToken]);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  const persistLocal = (next: EarningRecord[]) => {
    setRecords(next);
    try {
      localStorage.setItem("kamaisetu_earnings", JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      showToast("File must be under 8 MB", "error");
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setScanning(true);

    try {
      if (accessToken) {
        const res = await uploadOcrScreenshot(accessToken, file);
        setReview({
          screenshotId: res.screenshot_id,
          previewUrl,
          isDuplicate: res.is_duplicate,
          duplicateReasons: res.duplicate_reasons,
          platform_slug: res.extracted.platform_slug,
          record_date: res.extracted.record_date,
          gross_rupees: String(Math.round(res.extracted.gross_paise / 100)),
          incentives_rupees: String(Math.round(res.extracted.incentives_paise / 100)),
          bonuses_rupees: String(Math.round(res.extracted.bonuses_paise / 100)),
          completed_orders: String(res.extracted.completed_orders),
          confidence: res.extracted.confidence,
          wasEdited: false,
          keepImage: false,
        });
      } else {
        const dup = records.some((r) => r.notes.includes(file.name));
        setReview({
          screenshotId: `local-${Date.now()}`,
          previewUrl,
          isDuplicate: dup,
          duplicateReasons: dup ? ["filename"] : [],
          platform_slug: "zomato",
          record_date: TODAY_ISO,
          gross_rupees: "",
          incentives_rupees: "0",
          bonuses_rupees: "0",
          completed_orders: "0",
          confidence: { platform_slug: 0.4, record_date: 0.5, gross_paise: 0.2 },
          wasEdited: false,
          keepImage: false,
        });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "OCR upload failed", "error");
      URL.revokeObjectURL(previewUrl);
    } finally {
      setScanning(false);
      e.target.value = "";
    }
  };

  const handleConfirmOcr = async (e: FormEvent) => {
    e.preventDefault();
    if (!review) return;
    const grossPaise = Math.round((Number(review.gross_rupees) || 0) * 100);
    const incPaise = Math.round((Number(review.incentives_rupees) || 0) * 100);
    const bonPaise = Math.round((Number(review.bonuses_rupees) || 0) * 100);

    if (grossPaise <= 0) {
      showToast("Enter a valid gross payout amount.", "error");
      return;
    }

    try {
      if (accessToken) {
        const res = await confirmOcrScreenshot(accessToken, {
          screenshot_id: review.screenshotId,
          platform_slug: review.platform_slug,
          record_date: review.record_date,
          gross_paise: grossPaise,
          incentives_paise: incPaise,
          bonuses_paise: bonPaise,
          other_payout_paise: 0,
          completed_orders: Number(review.completed_orders) || 0,
          notes: "",
          was_edited: review.wasEdited,
          keep_image: review.keepImage,
        });
        setRecords((prev) => [res.record, ...prev]);
      } else {
        const rec: EarningRecord = {
          id: `local-${Date.now()}`,
          platform_slug: review.platform_slug,
          record_date: review.record_date,
          gross_paise: grossPaise,
          incentives_paise: incPaise,
          bonuses_paise: bonPaise,
          other_payout_paise: 0,
          completed_orders: Number(review.completed_orders) || 0,
          source: review.wasEdited ? "edited" : "ocr",
          notes: "",
        };
        persistLocal([rec, ...records]);
      }
      URL.revokeObjectURL(review.previewUrl);
      setReview(null);
      showToast(t.earningsPage.savedToast, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save OCR payout", "error");
    }
  };

  const handleManualSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const grossPaise = Math.round((Number(grossRupees) || 0) * 100);
    const incPaise = Math.round((Number(incentivesRupees) || 0) * 100);
    const bonPaise = Math.round((Number(bonusesRupees) || 0) * 100);
    if (grossPaise <= 0 || incPaise > grossPaise || bonPaise > grossPaise) {
      showToast("Check payout, incentive, and bonus amounts.", "error");
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        if (accessToken) {
          const res = await updateEarning(accessToken, editingId, {
            platform_slug: platform,
            record_date: recordDate,
            gross_paise: grossPaise,
            incentives_paise: incPaise,
            bonuses_paise: bonPaise,
            other_payout_paise: 0,
            completed_orders: Number(orders) || 0,
            notes,
          });
          setRecords((prev) => prev.map((r) => (r.id === editingId ? res.record : r)));
        } else {
          persistLocal(
            records.map((r) =>
              r.id === editingId
                ? {
                    ...r,
                    platform_slug: platform,
                    record_date: recordDate,
                    gross_paise: grossPaise,
                    incentives_paise: incPaise,
                    bonuses_paise: bonPaise,
                    completed_orders: Number(orders) || 0,
                    source: "edited",
                    notes,
                  }
                : r
            )
          );
        }
        setEditingId(null);
      } else {
        if (accessToken) {
          const res = await createEarning(accessToken, {
            platform_slug: platform,
            record_date: recordDate,
            gross_paise: grossPaise,
            incentives_paise: incPaise,
            bonuses_paise: bonPaise,
            other_payout_paise: 0,
            completed_orders: Number(orders) || 0,
            source: "manual",
            notes,
          });
          setRecords((prev) => [res.record, ...prev]);
        } else {
          const rec: EarningRecord = {
            id: `local-${Date.now()}`,
            platform_slug: platform,
            record_date: recordDate,
            gross_paise: grossPaise,
            incentives_paise: incPaise,
            bonuses_paise: bonPaise,
            other_payout_paise: 0,
            completed_orders: Number(orders) || 0,
            source: "manual",
            notes,
          };
          persistLocal([rec, ...records]);
        }
      }
      setGrossRupees("");
      setIncentivesRupees("0");
      setBonusesRupees("0");
      setOrders("0");
      setNotes("");
      showToast(t.earningsPage.savedToast, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (rec: EarningRecord) => {
    setLastDeleted(rec);
    if (accessToken) {
      try {
        await deleteEarning(accessToken, rec.id);
      } catch {
        // ignore
      }
    }
    persistLocal(records.filter((r) => r.id !== rec.id));
    showToast(t.earningsPage.deletedToast, "warning");
  };

  const handleUndoDelete = async () => {
    if (!lastDeleted) return;
    const rec = lastDeleted;
    setLastDeleted(null);
    if (accessToken) {
      try {
        const res = await createEarning(accessToken, {
          platform_slug: rec.platform_slug,
          record_date: rec.record_date,
          gross_paise: rec.gross_paise,
          incentives_paise: rec.incentives_paise,
          bonuses_paise: rec.bonuses_paise,
          other_payout_paise: rec.other_payout_paise,
          completed_orders: rec.completed_orders,
          source: rec.source,
          notes: rec.notes,
        });
        setRecords((prev) => [res.record, ...prev]);
        return;
      } catch {
        // fallback
      }
    }
    persistLocal([rec, ...records]);
  };

  const handleDuplicate = async (rec: EarningRecord) => {
    if (accessToken) {
      try {
        const res = await duplicateEarning(accessToken, rec.id);
        setRecords((prev) => [res.record, ...prev]);
        showToast(t.earningsPage.savedToast, "success");
        return;
      } catch {
        // fallback
      }
    }
    persistLocal([{ ...rec, id: `local-${Date.now()}`, source: "manual" }, ...records]);
    showToast(t.earningsPage.savedToast, "success");
  };

  const filtered = useMemo(
    () =>
      records.filter(
        (r) =>
          (filterPlatform === "all" || r.platform_slug === filterPlatform) &&
          (filterSource === "all" || r.source === filterSource)
      ),
    [records, filterPlatform, filterSource]
  );

  const totals = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const monthPrefix = todayStr.slice(0, 7);
    const weekCutoff = new Date(now);
    weekCutoff.setDate(now.getDate() - 6);
    let daily = 0;
    let weekly = 0;
    let monthly = 0;
    const byPlatform: Record<string, number> = {};

    for (const r of filtered) {
      byPlatform[r.platform_slug] = (byPlatform[r.platform_slug] || 0) + r.gross_paise;
      if (r.record_date === todayStr) daily += r.gross_paise;
      if (r.record_date.startsWith(monthPrefix)) monthly += r.gross_paise;
      const d = new Date(r.record_date);
      if (!Number.isNaN(d.getTime()) && d >= weekCutoff) weekly += r.gross_paise;
    }
    return { daily, weekly, monthly, byPlatform };
  }, [filtered]);

  const sparkValues = useMemo(
    () =>
      filtered.length >= 2
        ? filtered.slice(0, 7).reverse().map((r) => r.gross_paise / 100)
        : [520, 740, 680, 940],
    [filtered]
  );

  const sourceLabel = (s: EarningSource) =>
    s === "ocr"
      ? t.earningsPage.sourceOcr
      : s === "edited"
        ? t.earningsPage.sourceEdited
        : t.earningsPage.sourceManual;

  const isLowConf = (key: string) => (review?.confidence[key] ?? 1) < 0.65;

  return (
    <LiquidPageEntrance
      triggerKey="earnings"
      className="mx-auto w-full max-w-6xl space-y-10 px-4 py-6 md:px-7 md:py-8"
    >
      <PageHeader
        title={t.screens.earnings.title}
        subtitle={t.screens.earnings.subtitle}
        badge={
          !accessToken ? (
            <StatusBadge status="caution" label={t.earningsPage.localModeNotice} />
          ) : (
            <StatusBadge status="profit" label={`${records.length} Payouts Logged`} />
          )
        }
        actions={
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-gradient-to-b from-[color-mix(in_srgb,var(--cat-1)_88%,#fff)] to-[var(--cat-1)] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:brightness-110">
            <Upload className="size-3.5" />
            <span>{t.earningsPage.chooseFile}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        }
      />

      <ActionCardGrid
        items={[
          {
            title: t.earningsPage.dailyTotal,
            value: <MoneyFigure paise={totals.daily} tone="profit" size="lg" />,
            description: <LiquidSparkline values={sparkValues} color="var(--mint)" className="mt-1" />,
            icon: DashboardFolderPlusIcon,
            tone: "mint",
          },
          {
            title: t.earningsPage.weeklyTotal,
            value: <MoneyFigure paise={totals.weekly} tone="default" size="lg" />,
            description: <LiquidSparkline values={sparkValues} color="var(--cat-1)" className="mt-1" />,
            icon: DashboardVideoIcon,
            tone: "wave",
          },
          {
            title: t.earningsPage.monthlyTotal,
            value: <MoneyFigure paise={totals.monthly} tone="default" size="lg" />,
            description: <LiquidSparkline values={sparkValues} color="var(--cat-3)" className="mt-1" />,
            icon: DashboardImagesIcon,
            tone: "sky",
          },
        ]}
      />

      <WorkspaceSection
        title={
          <span className="flex items-center gap-2">
            <Camera className="size-5 text-[var(--mint)]" />
            <span>{t.earningsPage.uploadTitle}</span>
          </span>
        }
        subtitle={t.earningsPage.uploadHint}
        actions={
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-secondary border px-4 py-2 text-xs font-semibold transition hover:brightness-105">
            <Upload className="size-3.5" />
            <span>{t.earningsPage.chooseFile}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        }
      >
        {scanning && (
          <div
            className="relative overflow-hidden rounded-2xl border p-8 text-center"
            style={{ borderColor: "var(--mint)", background: "var(--glass-strong)" }}
          >
            <motion.div
              animate={{ y: [0, 90, 0] }}
              transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
              className="pointer-events-none absolute inset-x-0 top-2 h-1 bg-gradient-to-r from-transparent via-[var(--mint)] to-transparent shadow-[0_0_14px_var(--mint)]"
            />
            <p className="font-semibold text-[var(--mint)]">{t.earningsPage.scanning}</p>
          </div>
        )}

        {review && !scanning && (
          <div className="space-y-4">
            {review.isDuplicate && (
              <div
                className="flex items-center gap-2 rounded-2xl border p-3 text-sm font-semibold"
                style={{ borderColor: "var(--coral)", background: "var(--chip)", color: "var(--bad-ink)" }}
              >
                <AlertTriangle className="size-5 shrink-0" />
                <span>
                  {t.earningsPage.duplicateWarning} ({review.duplicateReasons.join(", ")})
                </span>
              </div>
            )}

            <div
              className="rounded-2xl border p-3 text-xs font-semibold"
              style={{ borderColor: "var(--cat-4)", background: "var(--chip)", color: "var(--cat-4)" }}
            >
              {t.earningsPage.lowConfHint}
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="bg-secondary overflow-hidden rounded-2xl border p-2">
                <img
                  src={review.previewUrl}
                  alt="Uploaded payout screenshot"
                  className="max-h-96 w-full rounded-xl object-contain"
                />
              </div>

              <form onSubmit={handleConfirmOcr} className="space-y-3">
                <div className={isLowConf("platform_slug") ? "rounded-2xl p-1 ring-2 ring-[var(--cat-4)]" : ""}>
                  <Select
                    label={`${t.earningsPage.platform} (${Math.round((review.confidence.platform_slug ?? 0.5) * 100)}%)`}
                    value={review.platform_slug}
                    onChange={(e) =>
                      setReview({
                        ...review,
                        platform_slug: e.target.value as PlatformSlug,
                        wasEdited: true,
                      })
                    }
                  >
                    {PLATFORMS.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {p.name}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className={isLowConf("record_date") ? "rounded-2xl p-1 ring-2 ring-[var(--cat-4)]" : ""}>
                  <Input
                    label={`${t.earningsPage.date} (${Math.round((review.confidence.record_date ?? 0.5) * 100)}%)`}
                    type="date"
                    value={review.record_date}
                    onChange={(e) =>
                      setReview({ ...review, record_date: e.target.value, wasEdited: true })
                    }
                    required
                  />
                </div>

                <div className={isLowConf("gross_paise") ? "rounded-2xl p-1 ring-2 ring-[var(--cat-4)]" : ""}>
                  <Input
                    label={`${t.earningsPage.gross} (${Math.round((review.confidence.gross_paise ?? 0.5) * 100)}%)`}
                    type="number"
                    min="1"
                    value={review.gross_rupees}
                    onChange={(e) =>
                      setReview({ ...review, gross_rupees: e.target.value, wasEdited: true })
                    }
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label={t.earningsPage.incentives}
                    type="number"
                    min="0"
                    value={review.incentives_rupees}
                    onChange={(e) =>
                      setReview({ ...review, incentives_rupees: e.target.value, wasEdited: true })
                    }
                  />
                  <Input
                    label={t.earningsPage.orders}
                    type="number"
                    min="0"
                    value={review.completed_orders}
                    onChange={(e) =>
                      setReview({ ...review, completed_orders: e.target.value, wasEdited: true })
                    }
                  />
                </div>

                <label className="text-muted-foreground flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={review.keepImage}
                    onChange={(e) => setReview({ ...review, keepImage: e.target.checked })}
                    className="accent-[var(--mint)]"
                  />
                  <span>{t.earningsPage.keepImage}</span>
                </label>

                <div className="flex flex-wrap gap-2 pt-2">
                  <Button type="submit" variant="profit" className="rounded-full">
                    {t.earningsPage.confirmSave}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    className="rounded-full"
                    onClick={() => {
                      URL.revokeObjectURL(review.previewUrl);
                      setReview(null);
                    }}
                  >
                    {t.earningsPage.cancelReview}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {!scanning && !review && (
          <div className="bg-secondary flex flex-col items-start justify-between gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center">
            <p className="text-muted-foreground text-xs">
              Screenshots are parsed privately—low-confidence fields are highlighted in amber for quick review.
            </p>
            <StatusBadge status="neutral" label="PNG / JPG / WEBP · Max 8 MB" />
          </div>
        )}
      </WorkspaceSection>

      <WorkspaceSection title={t.earningsPage.manualTitle}>
        <form onSubmit={handleManualSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Select
            label={t.earningsPage.platform}
            value={platform}
            onChange={(e) => setPlatform(e.target.value as PlatformSlug)}
          >
            {PLATFORMS.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name}
              </option>
            ))}
          </Select>
          <Input
            label={t.earningsPage.date}
            type="date"
            value={recordDate}
            onChange={(e) => setRecordDate(e.target.value)}
            required
          />
          <Input
            label={t.earningsPage.gross}
            type="number"
            min="1"
            value={grossRupees}
            onChange={(e) => setGrossRupees(e.target.value)}
            required
          />
          <Input
            label={t.earningsPage.incentives}
            type="number"
            min="0"
            value={incentivesRupees}
            onChange={(e) => setIncentivesRupees(e.target.value)}
          />
          <Input
            label={t.earningsPage.bonuses}
            type="number"
            min="0"
            value={bonusesRupees}
            onChange={(e) => setBonusesRupees(e.target.value)}
          />
          <Input
            label={t.earningsPage.orders}
            type="number"
            min="0"
            value={orders}
            onChange={(e) => setOrders(e.target.value)}
          />
          <div className="flex flex-wrap gap-2 pt-1 sm:col-span-3">
            <Button
              type="submit"
              variant="primary"
              className="rounded-full"
              loading={submitting}
              icon={<Plus className="size-4" />}
            >
              {editingId ? t.earningsPage.updateManual : t.earningsPage.saveManual}
            </Button>
            {editingId && (
              <Button
                type="button"
                variant="secondary"
                className="rounded-full"
                onClick={() => {
                  setEditingId(null);
                  setGrossRupees("");
                }}
              >
                {t.earningsPage.cancelReview}
              </Button>
            )}
          </div>
        </form>
      </WorkspaceSection>

      <TipsCarousel
        title="OCR & Payout Tips"
        subtitle="Keep multi-app earnings accurate for loan statements and profit tracking"
        items={[
          {
            title: "Auto-discard screenshots",
            description: "Uncheck Keep Image to delete raw screenshots right after OCR",
            tag: "Privacy First",
            tone: "mint",
            icon: ShieldCheck,
          },
          {
            title: "Duplicate guard active",
            description: "KamaiSetu warns before saving the same daily summary twice",
            tag: "Smart Check",
            tone: "amber",
            icon: AlertTriangle,
          },
          {
            title: "Separate surge & bonuses",
            description: "Track base pay vs incentives to spot reliable weekday earnings",
            tag: "Analytics",
            tone: "wave",
            icon: Sparkles,
            to: "/dashboard",
          },
          {
            title: "Pair with fuel logs",
            description: "Log petrol or EV charging alongside payouts for true profit",
            tag: "Expenses",
            tone: "coral",
            icon: Camera,
            to: "/expenses",
          },
        ]}
      />

      {lastDeleted && (
        <div
          className="glass flex items-center justify-between rounded-2xl border px-4 py-3 text-sm"
          style={{ borderColor: "var(--cat-4)" }}
        >
          <span>
            {t.earningsPage.deletedToast} ({lastDeleted.platform_slug} · {formatINR(lastDeleted.gross_paise)})
          </span>
          <Button
            variant="secondary"
            size="sm"
            icon={<RotateCcw className="size-3.5" />}
            onClick={() => void handleUndoDelete()}
          >
            {t.earningsPage.undoBtn}
          </Button>
        </div>
      )}

      <WorkspaceSection
        title={t.earningsPage.historyTitle}
        actions={
          <div className="flex flex-wrap gap-2">
            <select
              value={filterPlatform}
              onChange={(e) => setFilterPlatform(e.target.value)}
              className="ixd-select !w-auto !py-1.5 !text-xs"
            >
              <option value="all">{t.earningsPage.filterPlatform}</option>
              {PLATFORMS.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              value={filterSource}
              onChange={(e) => setFilterSource(e.target.value)}
              className="ixd-select !w-auto !py-1.5 !text-xs"
            >
              <option value="all">{t.earningsPage.filterSource}</option>
              <option value="ocr">{t.earningsPage.sourceOcr}</option>
              <option value="manual">{t.earningsPage.sourceManual}</option>
              <option value="edited">{t.earningsPage.sourceEdited}</option>
            </select>
          </div>
        }
      >
        {filtered.length === 0 ? (
          <EmptyState title={t.common.emptyTitle} description={t.common.emptyDesc} />
        ) : (
          <div className="space-y-2.5">
            {filtered.map((rec) => (
              <div
                key={rec.id}
                className="bg-secondary flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-semibold uppercase">{rec.platform_slug}</span>
                    <StatusBadge
                      status={rec.source === "ocr" ? "profit" : rec.source === "edited" ? "caution" : "neutral"}
                      label={sourceLabel(rec.source)}
                    />
                    <span className="text-muted-foreground text-xs">
                      {formatDateIST(rec.record_date)}
                    </span>
                  </div>
                  <div className="text-muted-foreground mt-1 text-xs">
                    {rec.completed_orders} orders · Incentives {formatINR(rec.incentives_paise)}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <MoneyFigure paise={rec.gross_paise} tone="profit" size="md" />
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={t.earningsPage.editBtn}
                      onClick={() => {
                        setEditingId(rec.id);
                        setPlatform(rec.platform_slug);
                        setRecordDate(rec.record_date);
                        setGrossRupees(String(Math.round(rec.gross_paise / 100)));
                        setIncentivesRupees(String(Math.round(rec.incentives_paise / 100)));
                        setBonusesRupees(String(Math.round(rec.bonuses_paise / 100)));
                        setOrders(String(rec.completed_orders));
                        setNotes(rec.notes);
                      }}
                    >
                      <Edit3 className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={t.earningsPage.dupBtn}
                      onClick={() => void handleDuplicate(rec)}
                    >
                      <Copy className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={t.earningsPage.delBtn}
                      onClick={() => void handleDelete(rec)}
                    >
                      <Trash2 className="size-4 text-[var(--coral)]" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </WorkspaceSection>

      <div className="flex flex-col gap-8 lg:flex-row">
        <FolderTileSection
          title={t.earningsPage.platformBreakdown}
          items={
            Object.keys(totals.byPlatform).length > 0
              ? Object.entries(totals.byPlatform)
                  .slice(0, 4)
                  .map(([slug, paise], i) => ({
                    label: slug.toUpperCase(),
                    value: formatINR(paise),
                    icon:
                      i === 0
                        ? FigGraduationIcon
                        : i === 1
                          ? FigLightbulbIcon
                          : i === 2
                            ? FigPlayIcon
                            : FigSparkleIcon,
                  }))
              : [
                  { label: "Zomato", value: "₹0", icon: FigGraduationIcon },
                  { label: "Swiggy", value: "₹0", icon: FigLightbulbIcon },
                  { label: "Blinkit", value: "₹0", icon: FigPlayIcon },
                  { label: "Zepto", value: "₹0", icon: FigSparkleIcon },
                ]
          }
        />

        <QuickLinkSection
          title="Continue Profit Workflow"
          items={[
            {
              title: "Log Fuel & Daily Expenses",
              subtitle: "Deduct actual petrol, charging & maintenance spend",
              icon: InspireOneIcon,
              to: "/expenses",
            },
            {
              title: "View Profit Dashboard",
              subtitle: "Compare gross vs expenses vs operating profit",
              icon: InspireTwoIcon,
              to: "/dashboard",
            },
            {
              title: "Download Monthly Report",
              subtitle: "Generate verified PDF income summary",
              icon: InspireThreeIcon,
              to: "/reports",
            },
            {
              title: "Ask AI Assistant",
              subtitle: "Check which platform pays you highest net hourly",
              icon: InspireFourIcon,
              to: "/assistant",
            },
          ]}
        />
      </div>
    </LiquidPageEntrance>
  );
}
