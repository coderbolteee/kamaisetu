import { AlertTriangle, Camera, Check, Clock, Play, Square, X } from "lucide-react";
import { useCallback, useEffect, useState, type ChangeEvent } from "react";
import { useAuth } from "../context/AuthContext";
import type { TranslationKeys } from "../i18n/en";
import {
  createEarning,
  endShift,
  fetchActiveShift,
  fetchMonthlySuggestion,
  readOdometerPhoto,
  respondMonthlySuggestion,
  startShift,
  type ActiveShiftState,
  type MonthlySuggestion,
  type PlatformSlug,
} from "../lib/api";
import { speakText } from "../lib/speech";
import { Button, Card, Input, StatusBadge, useToast } from "./ui";

const CURRENT_MONTH = new Date().toISOString().slice(0, 7);

export function ShiftTrackerCard({
  t,
  lang,
  onShiftUpdated,
}: {
  t: TranslationKeys;
  lang: "en" | "hi";
  onShiftUpdated?: () => void;
}) {
  const { accessToken } = useAuth();
  const { showToast } = useToast();

  const [shiftState, setShiftState] = useState<ActiveShiftState | null>(null);
  const [monthlySug, setMonthlySug] = useState<MonthlySuggestion | null>(null);
  const [monthlyDismissed, setMonthlyDismissed] = useState(false);

  // Odometer modal state
  const [odoMode, setOdoMode] = useState<"start" | "end" | null>(null);
  const [odoDigits, setOdoDigits] = useState<string>("");
  const [ocrConfirmNeeded, setOcrConfirmNeeded] = useState(false);
  const [busy, setBusy] = useState(false);

  // Day-end earning prompt
  const [dayEndOpen, setDayEndOpen] = useState(false);
  const [dayEndPlatform, setDayEndPlatform] = useState<PlatformSlug>("zomato");

  const loadShift = useCallback(async () => {
    if (!accessToken) return;
    try {
      const [act, sug] = await Promise.all([
        fetchActiveShift(accessToken),
        fetchMonthlySuggestion(accessToken, CURRENT_MONTH),
      ]);
      setShiftState(act);
      setMonthlySug(sug);
    } catch {
      // handled by global ConnectionBanner
    }
  }, [accessToken]);

  useEffect(() => {
    void loadShift();
  }, [loadShift]);

  if (!accessToken) return null;

  const isRunning = Boolean(shiftState?.active);
  const elapsedH = Math.floor((shiftState?.elapsed_minutes || 0) / 60);
  const elapsedM = (shiftState?.elapsed_minutes || 0) % 60;

  const handleOdoPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !accessToken) return;
    setBusy(true);
    try {
      const res = await readOdometerPhoto(accessToken, file);
      if (res.digits !== null) {
        setOdoDigits(String(res.digits));
        setOcrConfirmNeeded(true);
        speakText(String(res.digits), lang);
      } else {
        setOcrConfirmNeeded(false);
        showToast("Could not read digits clearly. Please type them below.", "warning");
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not read photo", "error");
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };

  const handleConfirmShiftAction = async (skipOdo = false) => {
    if (!accessToken || !odoMode) return;
    const parsedOdo = !skipOdo && odoDigits.trim() ? Number(odoDigits.trim()) : null;
    setBusy(true);
    try {
      if (odoMode === "start") {
        await startShift(accessToken, { odometer_start: parsedOdo });
        showToast("Shift started!", "success");
      } else {
        const res = await endShift(accessToken, { odometer_end: parsedOdo });
        showToast(
          `Shift saved (${res.session.work_km} km · ${res.session.distance_source})`,
          "success"
        );
        if (res.ask_day_end_earning) {
          setDayEndOpen(true);
        }
      }
      setOdoMode(null);
      setOdoDigits("");
      setOcrConfirmNeeded(false);
      await loadShift();
      onShiftUpdated?.();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not update shift", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleQuickDayEndEarning = async (rupees: number) => {
    if (!accessToken) return;
    setBusy(true);
    try {
      await createEarning(accessToken, {
        platform_slug: dayEndPlatform,
        record_date: new Date().toISOString().slice(0, 10),
        gross_paise: rupees * 100,
        incentives_paise: 0,
        bonuses_paise: 0,
        other_payout_paise: 0,
        completed_orders: 0,
        source: "manual",
        notes: "Day-end quick entry",
      });
      setDayEndOpen(false);
      showToast(t.earningsPage.savedToast, "success");
      onShiftUpdated?.();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleMonthlyRespond = async (accept: boolean) => {
    if (!accessToken) return;
    setBusy(true);
    try {
      const res = await respondMonthlySuggestion(accessToken, CURRENT_MONTH, accept);
      setMonthlyDismissed(true);
      showToast(
        res.updated ? t.onboardingForm.savedToast : t.shiftCard.monthlyNo,
        res.updated ? "success" : "info"
      );
      onShiftUpdated?.();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Big Shift Button Card */}
      <Card size="standard" className="border-2 border-[#20C997]/40">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            {isRunning ? (
              <>
                <StatusBadge
                  status="profit"
                  label={`${t.shiftCard.runningFor}: ${elapsedH}h ${elapsedM}m`}
                />
                {shiftState?.needs_14h_reminder && (
                  <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-[#E63946]">
                    <AlertTriangle className="h-4 w-4" />
                    <span>{t.shiftCard.reminder14h}</span>
                  </div>
                )}
              </>
            ) : (
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                <Clock className="h-4 w-4 text-[#20C997]" />
                <span>IST Shift Tracker</span>
              </div>
            )}
          </div>

          <Button
            variant={isRunning ? "danger" : "profit"}
            size="lg"
            className="w-full sm:w-auto min-h-[54px] text-base"
            icon={isRunning ? <Square className="h-5 w-5" /> : <Play className="h-5 w-5" />}
            onClick={() => {
              setOdoDigits("");
              setOcrConfirmNeeded(false);
              setOdoMode(isRunning ? "end" : "start");
            }}
          >
            {isRunning ? t.shiftCard.endBtn : t.shiftCard.startBtn}
          </Button>
        </div>

        {/* Odometer Optional Step */}
        {odoMode && (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-[#F4F6F8] p-4 dark:border-slate-700 dark:bg-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">{t.shiftCard.odoTitle}</h3>
              <button
                type="button"
                onClick={() => setOdoMode(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#20C997] bg-white p-4 text-center dark:bg-slate-900">
              <Camera className="h-6 w-6 text-[#20C997]" />
              <span className="mt-1 text-sm font-semibold">{t.shiftCard.odoTitle}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                capture="environment"
                onChange={handleOdoPhoto}
                className="hidden"
              />
            </label>

            {ocrConfirmNeeded && odoDigits && (
              <div className="rounded-xl bg-[#20C997]/15 p-3 text-center">
                <div className="font-display text-3xl font-extrabold">{odoDigits} km</div>
                <div className="mt-1 text-sm font-bold">{t.shiftCard.odoConfirm}</div>
                <div className="mt-2 flex justify-center gap-2">
                  <Button
                    variant="profit"
                    size="sm"
                    icon={<Check className="h-4 w-4" />}
                    onClick={() => void handleConfirmShiftAction(false)}
                  >
                    {t.shiftCard.odoYes}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setOcrConfirmNeeded(false)}
                  >
                    {t.shiftCard.odoNo}
                  </Button>
                </div>
              </div>
            )}

            <Input
              label={t.shiftCard.odoInputLabel}
              type="number"
              inputMode="numeric"
              min="0"
              value={odoDigits}
              onChange={(e) => setOdoDigits(e.target.value)}
            />

            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                loading={busy}
                onClick={() => void handleConfirmShiftAction(false)}
              >
                {odoMode === "start" ? t.shiftCard.startBtn : t.shiftCard.endBtn}
              </Button>
              <Button
                variant="ghost"
                loading={busy}
                onClick={() => void handleConfirmShiftAction(true)}
              >
                {t.shiftCard.odoSkip}
              </Button>
            </div>
          </div>
        )}

        {/* Day-End Quick Earning Prompt (max 1/day, skippable) */}
        {dayEndOpen && (
          <div className="mt-4 rounded-2xl border border-[#20C997] bg-[#20C997]/10 p-4 space-y-3">
            <h3 className="font-display text-xl font-bold">{t.shiftCard.dayEndTitle}</h3>
            <div className="flex flex-wrap gap-2">
              {(["zomato", "swiggy", "blinkit", "zepto", "rapido", "independent"] as PlatformSlug[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setDayEndPlatform(p)}
                  className={`rounded-lg px-3 py-1 text-xs font-bold uppercase ${
                    dayEndPlatform === p
                      ? "bg-[#14213D] text-white"
                      : "bg-white text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[600, 800, 1000, 1200].map((amt) => (
                <Button
                  key={amt}
                  variant="profit"
                  loading={busy}
                  onClick={() => void handleQuickDayEndEarning(amt)}
                >
                  ₹{amt}
                </Button>
              ))}
            </div>
            <Button variant="ghost" size="sm" onClick={() => setDayEndOpen(false)}>
              {t.shiftCard.dayEndSkip}
            </Button>
          </div>
        )}
      </Card>

      {/* Monthly Auto-Update Suggestion Card (>= 7 days of data) */}
      {monthlySug?.can_suggest_update && !monthlyDismissed && (
        <Card size="receipt">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <StatusBadge status="caution" label={monthlySug.month} />
              <p className="mt-2 text-base font-bold text-[#14213D] dark:text-white">
                {monthlySug.suggestion_text}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="profit"
                size="sm"
                loading={busy}
                onClick={() => void handleMonthlyRespond(true)}
              >
                {t.shiftCard.monthlyYes}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                loading={busy}
                onClick={() => void handleMonthlyRespond(false)}
              >
                {t.shiftCard.monthlyNo}
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
