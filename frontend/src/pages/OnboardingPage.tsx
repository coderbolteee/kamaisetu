import { AnimatePresence, motion } from "framer-motion";
import {
  Bike,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  IndianRupee,
  Mic,
  Minus,
  Plus,
  Route,
  Smartphone,
  Volume2,
  Wrench,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  Card,
  LaneDivider,
  MoneyFigure,
  Skeleton,
  StatusBadge,
  WhatIsThis,
  useToast,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import type { SupportedLang } from "../i18n";
import type { TranslationKeys } from "../i18n/en";
import {
  calculatePreview,
  fetchVehicleSettings,
  saveVehicleSettings,
  type ProfitSummary,
  type VehicleSettings,
  type VehicleType,
} from "../lib/api";
import { formatINR } from "../lib/format";
import { speakText, startVoiceRecognition } from "../lib/speech";

const POPULAR_BIKES = [
  { name: "Hero Splendor", mileage: 60 },
  { name: "Honda Activa", mileage: 45 },
  { name: "Honda Shine", mileage: 55 },
  { name: "Bajaj Pulsar", mileage: 42 },
  { name: "TVS Apache", mileage: 40 },
  { name: "Other Bike", mileage: 45 },
];

const DEFAULT_FORM: VehicleSettings = {
  vehicle_type: "petrol_bike",
  petrol_mileage_km_per_l: 45,
  petrol_price_paise_per_l: 10500,
  electricity_price_paise_per_kwh: 800,
  ev_efficiency_km_per_kwh: 30,
  daily_working_hours: 8,
  daily_km: 90,
  monthly_maintenance_paise: 130000,
  monthly_mobile_data_paise: 29900,
  working_days_per_month: 26,
  min_desired_hourly_paise: 10000,
  updated_at: new Date().toISOString(),
};

const TOTAL_QUESTIONS = 7;

export function OnboardingPage({
  t,
  lang,
  onLangChange,
}: {
  t: TranslationKeys;
  lang: SupportedLang;
  onLangChange: (lang: SupportedLang) => void;
}) {
  const apiLang: "en" | "hi" = lang === "hi" ? "hi" : "en";
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(1); // 1..7 questions, 8 = summary
  const [form, setForm] = useState<VehicleSettings>(DEFAULT_FORM);
  const [selectedBike, setSelectedBike] = useState("Honda Activa");
  const [dailyGoalRupees, setDailyGoalRupees] = useState(800);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [listeningMic, setListeningMic] = useState(false);
  const [preview, setPreview] = useState<ProfitSummary | null>(null);

  useEffect(() => {
    let mounted = true;
    if (accessToken) {
      fetchVehicleSettings(accessToken)
        .then((res) => {
          if (!mounted) return;
          setForm(res.vehicle);
          const goal = Math.round(
            (res.vehicle.min_desired_hourly_paise / 100) *
              Math.max(1, res.vehicle.daily_working_hours)
          );
          if (goal >= 200) setDailyGoalRupees(goal);
          onLangChange(res.language);
        })
        .catch(() => {})
        .finally(() => {
          if (mounted) setLoading(false);
        });
    } else {
      try {
        const local = localStorage.getItem("kamaisetu_vehicle");
        if (local) setForm(JSON.parse(local) as VehicleSettings);
      } catch {
        // ignore
      }
      setLoading(false);
    }
    return () => {
      mounted = false;
    };
  }, [accessToken, onLangChange]);

  // Keep computed hourly target synced with daily goal & working hours
  useEffect(() => {
    const hrs = Math.max(1, form.daily_working_hours);
    const hourlyPaise = Math.round((dailyGoalRupees * 100) / hrs);
    setForm((prev) =>
      prev.min_desired_hourly_paise === hourlyPaise
        ? prev
        : { ...prev, min_desired_hourly_paise: hourlyPaise }
    );
  }, [dailyGoalRupees, form.daily_working_hours]);

  useEffect(() => {
    if (step !== 8) return;
    let active = true;
    calculatePreview({
      gross_paise: dailyGoalRupees * 100,
      work_km: form.daily_km,
      online_hours: form.daily_working_hours,
      idle_hours: 1.5,
      vehicle: { ...form, language: apiLang },
    })
      .then((res) => {
        if (active) setPreview(res.summary);
      })
      .catch(() => {
        // Local fallback if backend is offline
        const energy =
          form.vehicle_type === "petrol_bike"
            ? Math.round((form.daily_km / form.petrol_mileage_km_per_l) * form.petrol_price_paise_per_l)
            : Math.round((form.daily_km / form.ev_efficiency_km_per_kwh) * form.electricity_price_paise_per_kwh);
        const maint = Math.round(form.monthly_maintenance_paise / Math.max(1, form.working_days_per_month));
        const data = Math.round(form.monthly_mobile_data_paise / Math.max(1, form.working_days_per_month));
        const totalExp = energy + maint + data;
        if (active) {
          setPreview({
            gross_paise: dailyGoalRupees * 100,
            energy_paise: energy,
            energy_source: "estimated",
            maintenance_paise: maint,
            data_paise: data,
            other_expenses_paise: 0,
            total_expenses_paise: totalExp,
            operating_profit_paise: dailyGoalRupees * 100 - totalExp,
            net_hourly_paise: Math.round((dailyGoalRupees * 100 - totalExp) / Math.max(1, form.daily_working_hours)),
            expense_pct: 0,
            daily_profit_paise: dailyGoalRupees * 100 - totalExp,
            monthly_projected_profit_paise: 0,
            waiting_opportunity_cost_paise: 0,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [step, form, lang, dailyGoalRupees]);

  const currentQuestionText = (): string => {
    const o = t.simpleOnboarding;
    if (step === 1) return o.q1Title;
    if (step === 2) return o.q2Title;
    if (step === 3) return o.q3Title;
    if (step === 4) return o.q4Title;
    if (step === 5) return o.q5Title;
    if (step === 6) return o.q6Title;
    if (step === 7) return o.q7Title;
    return o.summaryTitle;
  };

  const handleVoiceInput = () => {
    setListeningMic(true);
    startVoiceRecognition(
      lang,
      (transcript) => {
        const nums = transcript.match(/\d+/g);
        const numVal = nums ? Number(nums[0]) : null;
        if (step === 1) {
          const low = transcript.toLowerCase();
          if (low.includes("electric") || low.includes("ev") || low.includes("बिजली")) {
            setForm((p) => ({ ...p, vehicle_type: "electric_scooter" }));
          } else {
            const matched = POPULAR_BIKES.find((b) =>
              low.includes(b.name.split(" ")[1]?.toLowerCase() || "")
            );
            if (matched) {
              setSelectedBike(matched.name);
              setForm((p) => ({
                ...p,
                vehicle_type: "petrol_bike",
                petrol_mileage_km_per_l: matched.mileage,
              }));
            }
          }
        } else if (numVal !== null) {
          if (step === 2) setForm((p) => ({ ...p, daily_working_hours: Math.min(24, Math.max(1, numVal)) }));
          if (step === 3) setForm((p) => ({ ...p, daily_km: Math.min(400, Math.max(5, numVal)) }));
          if (step === 4) setForm((p) => ({ ...p, working_days_per_month: Math.min(31, Math.max(1, numVal)) }));
          if (step === 5) setForm((p) => ({ ...p, monthly_maintenance_paise: numVal * 100 }));
          if (step === 6) setForm((p) => ({ ...p, monthly_mobile_data_paise: numVal * 100 }));
          if (step === 7) setDailyGoalRupees(numVal);
        }
        showToast(transcript, "info");
      },
      (errMsg) => showToast(errMsg, "warning"),
      () => setListeningMic(false)
    );
  };

  const handleIdkSkip = () => {
    if (step === 3) {
      const estKm = Math.round(form.daily_working_hours * 11);
      setForm((p) => ({ ...p, daily_km: estKm }));
    } else if (step === 5) {
      const defaultMaint = form.vehicle_type === "petrol_bike" ? 130000 : 60000;
      setForm((p) => ({ ...p, monthly_maintenance_paise: defaultMaint }));
    }
    setStep((s) => Math.min(8, s + 1));
  };

  const handleSaveAndFinish = async () => {
    setSaving(true);
    try {
      const updated: VehicleSettings = { ...form, updated_at: new Date().toISOString() };
      if (accessToken) {
        await saveVehicleSettings(accessToken, { ...updated, language: apiLang });
      }
      try {
        localStorage.setItem("kamaisetu_vehicle", JSON.stringify(updated));
      } catch {
        // ignore storage restrictions
      }
      showToast(t.onboardingForm.savedToast, "success");
      navigate("/dashboard");
    } catch (err) {
      // Save locally even if offline so rider never loses progress
      try {
        localStorage.setItem("kamaisetu_vehicle", JSON.stringify(form));
      } catch {
        // ignore storage restrictions
      }
      showToast(err instanceof Error ? err.message : t.onboardingForm.savedToast, "warning");
      navigate("/dashboard");
    } finally {
      setSaving(false);
    }
  };

  const friendlyKmMessage = () => {
    const hrs = Math.max(1, form.daily_working_hours);
    const speed = form.daily_km / hrs;
    const template =
      speed > 18
        ? t.simpleOnboarding.friendlyHighKm
        : speed < 6
          ? t.simpleOnboarding.friendlyLowKm
          : t.simpleOnboarding.friendlyHoursKmOk;
    return template
      .replace("{km}", String(form.daily_km))
      .replace("{hours}", String(form.daily_working_hours));
  };

  if (loading) {
    return (
      <Card size="standard">
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="mt-4 h-48 w-full" />
      </Card>
    );
  }

  const StepIcon =
    step === 1
      ? Bike
      : step === 2
        ? Clock
        : step === 3
          ? Route
          : step === 4
            ? Calendar
            : step === 5
              ? Wrench
              : step === 6
                ? Smartphone
                : step === 7
                  ? IndianRupee
                  : CheckCircle2;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Card size="standard">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#14213D] dark:text-white">
              {t.screens.onboarding.title}
            </h1>
            {step <= TOTAL_QUESTIONS && (
              <p className="text-sm font-bold text-[#20C997]">
                {t.simpleOnboarding.stepOf
                  .replace("{step}", String(step))
                  .replace("{total}", String(TOTAL_QUESTIONS))}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<Volume2 className="h-4 w-4" />}
              onClick={() => speakText(currentQuestionText(), lang)}
            >
              {t.simpleOnboarding.listenBtn}
            </Button>
            {step <= TOTAL_QUESTIONS && (
              <Button
                variant={listeningMic ? "profit" : "secondary"}
                size="sm"
                icon={<Mic className="h-4 w-4" />}
                onClick={handleVoiceInput}
              >
                {t.simpleOnboarding.micBtn}
              </Button>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-[#20C997] transition-all duration-300"
            style={{ width: `${Math.min(100, Math.round((step / 8) * 100))}%` }}
          />
        </div>

        <LaneDivider />

        <AnimatePresence initial={false}>
          <motion.div
            key={step}
            initial={{ opacity: 0.4, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.16 }}
            className="space-y-5"
          >
            {step <= TOTAL_QUESTIONS && (
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#14213D] text-[#20C997]">
                  <StepIcon className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold leading-snug text-[#14213D] dark:text-white">
                    {currentQuestionText()}
                  </h2>
                  <span className="text-xs font-semibold text-[#d97706] dark:text-[#F4A261]">
                    {t.simpleOnboarding.estimateBadge}
                  </span>
                </div>
              </div>
            )}

            {/* Step 1: Vehicle Type + Popular Bike Picker + Fuel/EV Price */}
            {step === 1 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {(
                    [
                      ["petrol_bike", t.onboardingForm.petrolBike, Bike],
                      ["electric_scooter", t.onboardingForm.electricScooter, Zap],
                      ["electric_bike", t.onboardingForm.electricBike, Zap],
                    ] as Array<[VehicleType, string, typeof Bike]>
                  ).map(([val, label, Icon]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setForm({ ...form, vehicle_type: val })}
                      className={`flex min-h-[60px] items-center justify-center gap-2 rounded-2xl border-2 px-4 py-3 text-lg font-bold transition ${
                        form.vehicle_type === val
                          ? "border-[#20C997] bg-[#20C997]/15 text-[#14213D] dark:text-white"
                          : "border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>

                {form.vehicle_type === "petrol_bike" ? (
                  <>
                    <div>
                      <div className="mb-2 text-base font-semibold">
                        {t.simpleOnboarding.popularBikeLabel}
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                        {POPULAR_BIKES.map((bike) => (
                          <button
                            key={bike.name}
                            type="button"
                            onClick={() => {
                              setSelectedBike(bike.name);
                              setForm({ ...form, petrol_mileage_km_per_l: bike.mileage });
                            }}
                            className={`min-h-[52px] rounded-xl border-2 px-3 py-2 text-left text-base font-bold transition ${
                              selectedBike === bike.name
                                ? "border-[#14213D] bg-[#14213D] text-white dark:border-[#20C997] dark:bg-[#20C997] dark:text-[#14213D]"
                                : "border-slate-200 bg-[#F4F6F8] dark:border-slate-700 dark:bg-slate-800"
                            }`}
                          >
                            <div>{bike.name}</div>
                            <div className="text-xs opacity-80">{bike.mileage} km/L</div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F4F6F8] p-4 dark:bg-slate-800">
                      <span className="text-lg font-bold">{t.onboardingForm.petrolPrice}</span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          aria-label="Decrease petrol price"
                          onClick={() =>
                            setForm({
                              ...form,
                              petrol_price_paise_per_l: Math.max(5000, form.petrol_price_paise_per_l - 100),
                            })
                          }
                          className="flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow dark:bg-slate-700"
                        >
                          <Minus className="h-5 w-5" />
                        </button>
                        <span className="min-w-[80px] text-center font-display text-2xl font-extrabold">
                          ₹{Math.round(form.petrol_price_paise_per_l / 100)}
                        </span>
                        <button
                          type="button"
                          aria-label="Increase petrol price"
                          onClick={() =>
                            setForm({
                              ...form,
                              petrol_price_paise_per_l: form.petrol_price_paise_per_l + 100,
                            })
                          }
                          className="flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow dark:bg-slate-700"
                        >
                          <Plus className="h-5 w-5" />
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F4F6F8] p-4 dark:bg-slate-800">
                    <span className="text-lg font-bold">{t.onboardingForm.electricityPrice}</span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            electricity_price_paise_per_kwh: Math.max(
                              200,
                              form.electricity_price_paise_per_kwh - 100
                            ),
                          })
                        }
                        className="flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow dark:bg-slate-700"
                      >
                        <Minus className="h-5 w-5" />
                      </button>
                      <span className="min-w-[70px] text-center font-display text-2xl font-extrabold">
                        ₹{Math.round(form.electricity_price_paise_per_kwh / 100)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            electricity_price_paise_per_kwh:
                              form.electricity_price_paise_per_kwh + 100,
                          })
                        }
                        className="flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow dark:bg-slate-700"
                      >
                        <Plus className="h-5 w-5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Daily Working Hours */}
            {step === 2 && (
              <TapPresetStepper
                presets={[6, 8, 10, 12]}
                unit="hrs"
                value={form.daily_working_hours}
                stepAmount={1}
                min={1}
                max={18}
                typeLabel={t.simpleOnboarding.typeInstead}
                onChange={(v) => setForm({ ...form, daily_working_hours: v })}
              />
            )}

            {/* Step 3: Daily Distance km */}
            {step === 3 && (
              <div className="space-y-4">
                <TapPresetStepper
                  presets={[60, 90, 120, 150]}
                  unit="km"
                  value={form.daily_km}
                  stepAmount={5}
                  min={5}
                  max={350}
                  typeLabel={t.simpleOnboarding.typeInstead}
                  onChange={(v) => setForm({ ...form, daily_km: v })}
                />
                <div className="rounded-xl bg-[#20C997]/15 p-3 text-base font-semibold text-[#14213D] dark:text-[#20C997]">
                  {friendlyKmMessage()}
                </div>
              </div>
            )}

            {/* Step 4: Working Days per Month */}
            {step === 4 && (
              <TapPresetStepper
                presets={[20, 24, 26, 30]}
                unit="days"
                value={form.working_days_per_month}
                stepAmount={1}
                min={1}
                max={31}
                typeLabel={t.simpleOnboarding.typeInstead}
                onChange={(v) => setForm({ ...form, working_days_per_month: v })}
              />
            )}

            {/* Step 5: Monthly Gaadi ka Kharcha */}
            {step === 5 && (
              <div className="space-y-3">
                <div className="flex justify-end">
                  <WhatIsThis
                    term={t.simpleOnboarding.helpTerms.maintTerm}
                    plainExplanation={t.simpleOnboarding.helpTerms.maintDesc}
                    exactTerm={t.simpleOnboarding.helpTerms.maintExact}
                    buttonLabel={t.simpleOnboarding.whatIsThis}
                  />
                </div>
                <TapPresetStepper
                  presets={[500, 1000, 1500, 2000]}
                  unit="₹"
                  prefix
                  value={Math.round(form.monthly_maintenance_paise / 100)}
                  stepAmount={100}
                  min={0}
                  max={10000}
                  typeLabel={t.simpleOnboarding.typeInstead}
                  onChange={(v) => setForm({ ...form, monthly_maintenance_paise: v * 100 })}
                />
              </div>
            )}

            {/* Step 6: Monthly Phone Recharge */}
            {step === 6 && (
              <TapPresetStepper
                presets={[199, 299, 399]}
                unit="₹"
                prefix
                value={Math.round(form.monthly_mobile_data_paise / 100)}
                stepAmount={50}
                min={0}
                max={2000}
                typeLabel={t.simpleOnboarding.typeInstead}
                onChange={(v) => setForm({ ...form, monthly_mobile_data_paise: v * 100 })}
              />
            )}

            {/* Step 7: Daily Earning Goal */}
            {step === 7 && (
              <div className="space-y-3">
                <TapPresetStepper
                  presets={[600, 800, 1000]}
                  unit="₹"
                  prefix
                  value={dailyGoalRupees}
                  stepAmount={100}
                  min={200}
                  max={5000}
                  typeLabel={t.simpleOnboarding.typeInstead}
                  onChange={setDailyGoalRupees}
                />
                <div className="rounded-xl bg-[#F4F6F8] p-3 text-base font-semibold dark:bg-slate-800">
                  {t.simpleOnboarding.hourlyTargetComputed}:{" "}
                  <span className="text-[#20C997]">
                    {formatINR(form.min_desired_hourly_paise)}/hr
                  </span>
                </div>
              </div>
            )}

            {/* Step 8: Final Summary */}
            {step === 8 && (
              <div className="space-y-4">
                <h2 className="font-display text-2xl font-extrabold text-[#14213D] dark:text-white">
                  {t.simpleOnboarding.summaryTitle}
                </h2>
                <p className="text-base text-slate-600 dark:text-slate-300">
                  {t.simpleOnboarding.summaryDesc}
                </p>

                {preview && (
                  <Card size="hero">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <MoneyFigure
                        paise={preview.energy_paise}
                        tone="caution"
                        size="lg"
                        label={t.simpleOnboarding.dailyEnergy}
                      />
                      <MoneyFigure
                        paise={preview.maintenance_paise}
                        tone="inverse"
                        size="lg"
                        label={t.simpleOnboarding.dailyVehicleCost}
                      />
                      <MoneyFigure
                        paise={preview.data_paise}
                        tone="inverse"
                        size="lg"
                        label={t.simpleOnboarding.dailyPhoneCost}
                      />
                    </div>
                    <LaneDivider />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <MoneyFigure
                        paise={preview.total_expenses_paise}
                        tone="caution"
                        size="xl"
                        label={t.simpleOnboarding.totalDailyCost}
                      />
                      <StatusBadge
                        status="profit"
                        label={`${t.simpleOnboarding.hourlyTargetComputed}: ${formatINR(
                          form.min_desired_hourly_paise
                        )}/hr`}
                      />
                    </div>
                  </Card>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <LaneDivider />

        {/* Navigation Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            {step > 1 && (
              <Button
                variant="secondary"
                size="lg"
                icon={<ChevronLeft className="h-5 w-5" />}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
              >
                {t.simpleOnboarding.backBtn}
              </Button>
            )}
            {step <= TOTAL_QUESTIONS && (
              <Button variant="ghost" size="lg" onClick={handleIdkSkip}>
                {t.simpleOnboarding.idkSkip}
              </Button>
            )}
          </div>

          {step <= TOTAL_QUESTIONS ? (
            <Button
              variant="profit"
              size="lg"
              icon={<ChevronRight className="h-5 w-5" />}
              onClick={() => setStep((s) => Math.min(8, s + 1))}
            >
              {t.simpleOnboarding.nextBtn}
            </Button>
          ) : (
            <Button
              variant="profit"
              size="lg"
              loading={saving}
              icon={<CheckCircle2 className="h-5 w-5" />}
              onClick={() => void handleSaveAndFinish()}
            >
              {t.simpleOnboarding.finishBtn}
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}

function TapPresetStepper({
  presets,
  unit,
  prefix = false,
  value,
  stepAmount,
  min,
  max,
  typeLabel,
  onChange,
}: {
  presets: number[];
  unit: string;
  prefix?: boolean;
  value: number;
  stepAmount: number;
  min: number;
  max: number;
  typeLabel: string;
  onChange: (val: number) => void;
}) {
  const fmt = (n: number) => (prefix ? `${unit}${n}` : `${n} ${unit}`);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            className={`min-h-[56px] rounded-2xl border-2 px-4 py-3 font-display text-xl font-extrabold transition ${
              value === p
                ? "border-[#20C997] bg-[#20C997] text-[#14213D] shadow-sm"
                : "border-slate-300 bg-white text-[#14213D] hover:border-[#20C997] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            }`}
          >
            {fmt(p)}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F4F6F8] p-4 dark:bg-slate-800">
        <button
          type="button"
          aria-label="Decrease"
          onClick={() => onChange(Math.max(min, value - stepAmount))}
          className="flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow dark:bg-slate-700"
        >
          <Minus className="h-5 w-5" />
        </button>
        <div className="font-display text-3xl font-extrabold text-[#14213D] dark:text-white">
          {fmt(value)}
        </div>
        <button
          type="button"
          aria-label="Increase"
          onClick={() => onChange(Math.min(max, value + stepAmount))}
          className="flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow dark:bg-slate-700"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>

      <label className="block text-sm text-slate-500">
        <span>{typeLabel}: </span>
        <input
          type="number"
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || min)))}
          className="ml-2 w-28 rounded-lg border border-slate-300 px-2.5 py-1 text-base font-bold text-[#14213D] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        />
      </label>
    </div>
  );
}
