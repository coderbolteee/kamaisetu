import { motion } from "framer-motion";
import { BookmarkPlus, CheckCircle, Mic, SlidersHorizontal, Volume2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { MicConsentModal } from "../components/MicConsentModal";
import {
  Button,
  Card,
  Drawer,
  Input,
  LaneDivider,
  MoneyFigure,
  Select,
  StatusBadge,
  useToast,
} from "../components/ui";
import { useAccessibility } from "../context/AccessibilityContext";
import { useAuth } from "../context/AuthContext";
import type { TranslationKeys } from "../i18n/en";
import {
  evaluateOrderCheck,
  fetchOrderAccuracy,
  fetchOrderCheckHistory,
  fetchVehicleSettings,
  markOrderOutcome,
  saveOrderCheck,
  type OrderCheckPayload,
  type OrderCheckResult,
  type PlatformSlug,
  type VehicleType,
} from "../lib/api";
import { formatINR } from "../lib/format";
import { speakText, startVoiceRecognition } from "../lib/speech";
import { parseVoiceCommand } from "../lib/voiceCommands";

function MeterNeedle({ verdict }: { verdict: "green" | "yellow" | "red" }) {
  const angle = verdict === "green" ? 68 : verdict === "yellow" ? 0 : -68;
  return (
    <div className="mx-auto flex flex-col items-center">
      <svg viewBox="0 0 200 115" className="h-28 w-48" aria-hidden="true">
        <path
          d="M 20 100 A 80 80 0 0 1 70 26"
          fill="none"
          stroke="#E63946"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M 76 24 A 80 80 0 0 1 124 24"
          fill="none"
          stroke="#F4A261"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M 130 26 A 80 80 0 0 1 180 100"
          fill="none"
          stroke="#20C997"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <motion.g
          animate={{ rotate: angle }}
          transition={{ type: "spring", stiffness: 180, damping: 18 }}
          style={{ originX: "100px", originY: "100px" }}
        >
          <line
            x1="100"
            y1="100"
            x2="100"
            y2="30"
            stroke="#FFFFFF"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="100" cy="100" r="8" fill="#20C997" />
        </motion.g>
      </svg>
    </div>
  );
}

export function OrderCheckPage({ t }: { t: TranslationKeys }) {
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const { micConsented, grantMicConsent } = useAccessibility();

  const [payoutRupees, setPayoutRupees] = useState("75");
  const [deliveryKm, setDeliveryKm] = useState("4.5");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [micModalOpen, setMicModalOpen] = useState(false);

  const [details, setDetails] = useState<Omit<OrderCheckPayload, "payout_paise" | "delivery_km">>({
    platform_slug: "zomato",
    pickup_km: 1.2,
    return_km: 1.5,
    delivery_minutes: 20,
    return_minutes: 6,
    extra_cost_paise: 0,
    vehicle_type: "petrol_bike",
    petrol_mileage_km_per_l: 45,
    petrol_price_paise_per_l: 10500,
    electricity_price_paise_per_kwh: 800,
    ev_efficiency_km_per_kwh: 30,
    monthly_maintenance_paise: 130000,
    working_days_per_month: 26,
    daily_km: 70,
    min_desired_hourly_paise: 10000,
  });

  const [result, setResult] = useState<OrderCheckResult | null>(null);
  const [accuracyMsg, setAccuracyMsg] = useState<string | null>(null);
  const [history, setHistory] = useState<
    Array<OrderCheckResult & { id: string; platform_slug: PlatformSlug; created_at: string; took_order?: number | boolean }>
  >([]);

  // Prefill from saved vehicle profile
  useEffect(() => {
    if (accessToken) {
      fetchVehicleSettings(accessToken)
        .then((res) => {
          setDetails((prev) => ({
            ...prev,
            vehicle_type: res.vehicle.vehicle_type,
            petrol_mileage_km_per_l: res.vehicle.petrol_mileage_km_per_l,
            petrol_price_paise_per_l: res.vehicle.petrol_price_paise_per_l,
            electricity_price_paise_per_kwh: res.vehicle.electricity_price_paise_per_kwh,
            ev_efficiency_km_per_kwh: res.vehicle.ev_efficiency_km_per_kwh,
            monthly_maintenance_paise: res.vehicle.monthly_maintenance_paise,
            working_days_per_month: res.vehicle.working_days_per_month,
            daily_km: res.vehicle.daily_km || 70,
            min_desired_hourly_paise: res.vehicle.min_desired_hourly_paise,
          }));
        })
        .catch(() => {});
      fetchOrderCheckHistory(accessToken)
        .then((res) => setHistory(res.records))
        .catch(() => {});
      fetchOrderAccuracy(accessToken)
        .then((res) => {
          if (res.compared_count > 0) setAccuracyMsg(res.message);
        })
        .catch(() => {});
    }
  }, [accessToken]);

  const buildPayload = useCallback(
    (): OrderCheckPayload => ({
      ...details,
      payout_paise: Math.max(0, Math.round((Number(payoutRupees) || 0) * 100)),
      delivery_km: Math.max(0, Number(deliveryKm) || 0),
    }),
    [details, payoutRupees, deliveryKm]
  );

  useEffect(() => {
    let active = true;
    evaluateOrderCheck(buildPayload())
      .then((res) => {
        if (active) setResult(res.result);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [buildPayload]);

  const handleSave = async (tookOrder = false) => {
    const payload = buildPayload();
    if (accessToken) {
      try {
        const res = await saveOrderCheck(accessToken, payload);
        if (tookOrder) {
          await markOrderOutcome(accessToken, res.record.id, true, res.result.profit_paise);
          const acc = await fetchOrderAccuracy(accessToken);
          if (acc.compared_count > 0) setAccuracyMsg(acc.message);
        }
        setHistory((prev) => [{ ...res.record, took_order: tookOrder }, ...prev]);
        showToast(
          tookOrder ? "Order logged as taken!" : t.orderCheckPage.savedToast,
          "success"
        );
        return;
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Failed to save", "error");
        return;
      }
    }
    if (result) {
      setHistory((prev) => [
        {
          ...result,
          id: `local-${Date.now()}`,
          platform_slug: details.platform_slug,
          created_at: new Date().toISOString(),
          took_order: tookOrder,
        },
        ...prev,
      ]);
      showToast(tookOrder ? "Order logged as taken!" : t.orderCheckPage.savedToast, "success");
    }
  };

  const verdictBadge = (verdict: "green" | "yellow" | "red") => {
    if (verdict === "green") {
      return <StatusBadge status="profit" label={t.orderCheckPage.verdictGreen} />;
    }
    if (verdict === "yellow") {
      return <StatusBadge status="caution" label={t.orderCheckPage.verdictYellow} />;
    }
    return <StatusBadge status="loss" label={t.orderCheckPage.verdictRed} />;
  };

  return (
    <div className="space-y-5">
      {/* Compact 3-Second Input + Instant Result Side-by-Side / Stacked */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card size="standard">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-display text-2xl font-extrabold text-[#14213D] dark:text-white">
              {t.screens.orderCheck.title}
            </h1>
            <div className="flex flex-wrap gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                aria-label={t.simpleOnboarding.micBtn}
                icon={<Mic className="h-4 w-4 text-[#20C997]" />}
                onClick={() => {
                  if (!micConsented) {
                    setMicModalOpen(true);
                    return;
                  }
                  startVoiceRecognition(
                    "en-IN",
                    (transcript) => {
                      const intent = parseVoiceCommand(transcript);
                      if (intent.type === "order_check") {
                        if (intent.payoutRupees) setPayoutRupees(String(intent.payoutRupees));
                        if (intent.distanceKm) setDeliveryKm(String(intent.distanceKm));
                      }
                      showToast(transcript, "info");
                    },
                    (err) => showToast(err, "warning")
                  );
                }}
              >
                {t.simpleOnboarding.micBtn}
              </Button>
              {result && (
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={t.simpleOnboarding.listenBtn}
                  icon={<Volume2 className="h-4 w-4" />}
                  onClick={() =>
                    speakText(
                      `${result.verdict}. Profit ₹${Math.round(result.profit_paise / 100)}. ${result.reason}`,
                      "en-IN"
                    )
                  }
                >
                  {t.simpleOnboarding.listenBtn}
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                icon={<SlidersHorizontal className="h-4 w-4" />}
                onClick={() => setDrawerOpen(true)}
              >
                {t.orderCheckPage.editDetails}
              </Button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Input
                label={t.orderCheckPage.payoutLabel}
                type="number"
                inputMode="decimal"
                min="0"
                className="min-h-[54px] text-xl font-bold"
                value={payoutRupees}
                onChange={(e) => setPayoutRupees(e.target.value)}
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[50, 75, 100, 150].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPayoutRupees(String(p))}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                      Number(payoutRupees) === p
                        ? "border-[#20C997] bg-[#20C997] text-[#14213D]"
                        : "border-slate-300 bg-[#F4F6F8] dark:border-slate-700 dark:bg-slate-800"
                    }`}
                  >
                    ₹{p}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Input
                label={t.orderCheckPage.distanceLabel}
                type="number"
                inputMode="decimal"
                step="0.5"
                min="0"
                className="min-h-[54px] text-xl font-bold"
                value={deliveryKm}
                onChange={(e) => setDeliveryKm(e.target.value)}
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[2, 4, 6, 10].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDeliveryKm(String(d))}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                      Number(deliveryKm) === d
                        ? "border-[#14213D] bg-[#14213D] text-white dark:border-[#20C997] dark:bg-[#20C997] dark:text-[#14213D]"
                        : "border-slate-300 bg-[#F4F6F8] dark:border-slate-700 dark:bg-slate-800"
                    }`}
                  >
                    {d} km
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button
              variant="profit"
              size="lg"
              icon={<CheckCircle className="h-4 w-4" />}
              onClick={() => void handleSave(true)}
            >
              Maine yeh order liya / I took this order
            </Button>
            <Button
              variant="secondary"
              size="lg"
              icon={<BookmarkPlus className="h-4 w-4" />}
              onClick={() => void handleSave(false)}
            >
              {t.orderCheckPage.saveCheck}
            </Button>
          </div>

          {accuracyMsg && (
            <div className="mt-3 rounded-xl bg-[#20C997]/15 p-2.5 text-xs font-semibold text-[#14213D] dark:text-[#20C997]">
              {accuracyMsg}
            </div>
          )}

          <p className="mt-4 text-xs text-slate-500">{t.orderCheckPage.disclaimer}</p>
        </Card>

        {result && (
          <Card size="hero">
            <div className="flex items-center justify-between">
              {verdictBadge(result.verdict)}
              <span className="text-xs font-semibold text-slate-300">
                {result.total_km} km · {result.total_minutes} min
              </span>
            </div>

            <MeterNeedle verdict={result.verdict} />

            <div className="mt-2 text-center">
              <MoneyFigure
                paise={result.profit_paise}
                tone={
                  result.verdict === "green"
                    ? "profit"
                    : result.verdict === "yellow"
                      ? "caution"
                      : "loss"
                }
                size="xl"
                label={t.orderCheckPage.profit}
              />
              <p className="mt-1 text-xs text-slate-200">{result.reason}</p>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-white/10 p-3 text-xs sm:grid-cols-4">
              <div>
                <div className="text-slate-300">{t.orderCheckPage.payoutLabel}</div>
                <div className="font-bold text-white">{formatINR(result.payout_paise)}</div>
              </div>
              <div>
                <div className="text-slate-300">{t.orderCheckPage.energyCost}</div>
                <div className="font-bold text-[#F4A261]">{formatINR(result.energy_cost_paise)}</div>
              </div>
              <div>
                <div className="text-slate-300">{t.orderCheckPage.returnDistance}</div>
                <div className="font-bold text-white">{result.return_km} km</div>
              </div>
              <div>
                <div className="text-slate-300">{t.orderCheckPage.hourlyIncome}</div>
                <div className="font-bold text-[#20C997]">
                  {result.hourly_profit_paise !== null
                    ? `${formatINR(result.hourly_profit_paise)}/hr`
                    : "—"}
                </div>
              </div>
            </div>
          </Card>
        )}
      </div>

      {/* Saved History */}
      {history.length > 0 && (
        <Card size="receipt">
          <h2 className="font-display text-lg font-bold">{t.orderCheckPage.historyTitle}</h2>
          <LaneDivider />
          <div className="space-y-2">
            {history.slice(0, 10).map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800"
              >
                <div className="flex items-center gap-2">
                  {verdictBadge(item.verdict)}
                  <span className="font-bold uppercase">{item.platform_slug}</span>
                  <span className="text-xs text-slate-500">
                    {formatINR(item.payout_paise)} · {item.total_km} km
                  </span>
                </div>
                <MoneyFigure
                  paise={item.profit_paise}
                  tone={item.profit_paise > 0 ? "profit" : "loss"}
                  size="sm"
                />
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Edit Details Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={t.orderCheckPage.editDetails}
      >
        <div className="space-y-3">
          <Select
            label={t.earningsPage.platform}
            value={details.platform_slug}
            onChange={(e) =>
              setDetails({ ...details, platform_slug: e.target.value as PlatformSlug })
            }
          >
            <option value="zomato">Zomato</option>
            <option value="swiggy">Swiggy</option>
            <option value="blinkit">Blinkit</option>
            <option value="zepto">Zepto</option>
            <option value="rapido">Rapido</option>
            <option value="independent">Independent</option>
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label={t.orderCheckPage.pickupKm}
              type="number"
              step="0.5"
              value={details.pickup_km}
              onChange={(e) =>
                setDetails({ ...details, pickup_km: Number(e.target.value) || 0 })
              }
            />
            <Input
              label={t.orderCheckPage.returnKm}
              type="number"
              step="0.5"
              value={details.return_km}
              onChange={(e) =>
                setDetails({ ...details, return_km: Number(e.target.value) || 0 })
              }
            />
            <Input
              label={t.orderCheckPage.deliveryMins}
              type="number"
              value={details.delivery_minutes}
              onChange={(e) =>
                setDetails({ ...details, delivery_minutes: Number(e.target.value) || 0 })
              }
            />
            <Input
              label={t.orderCheckPage.returnMins}
              type="number"
              value={details.return_minutes}
              onChange={(e) =>
                setDetails({ ...details, return_minutes: Number(e.target.value) || 0 })
              }
            />
          </div>
          <Select
            label={t.onboardingForm.vehicleType}
            value={details.vehicle_type}
            onChange={(e) =>
              setDetails({ ...details, vehicle_type: e.target.value as VehicleType })
            }
          >
            <option value="petrol_bike">{t.onboardingForm.petrolBike}</option>
            <option value="electric_scooter">{t.onboardingForm.electricScooter}</option>
            <option value="electric_bike">{t.onboardingForm.electricBike}</option>
          </Select>
          <Input
            label={t.orderCheckPage.extraCost}
            type="number"
            min="0"
            value={details.extra_cost_paise / 100}
            onChange={(e) =>
              setDetails({
                ...details,
                extra_cost_paise: Math.round((Number(e.target.value) || 0) * 100),
              })
            }
          />
          <Button variant="primary" className="w-full" onClick={() => setDrawerOpen(false)}>
            {t.common.close}
          </Button>
        </div>
      </Drawer>

      <MicConsentModal
        open={micModalOpen}
        onCancel={() => setMicModalOpen(false)}
        onAccept={() => {
          grantMicConsent();
          setMicModalOpen(false);
          startVoiceRecognition(
            "en-IN",
            (transcript) => {
              const intent = parseVoiceCommand(transcript);
              if (intent.type === "order_check") {
                if (intent.payoutRupees) setPayoutRupees(String(intent.payoutRupees));
                if (intent.distanceKm) setDeliveryKm(String(intent.distanceKm));
              }
              showToast(transcript, "info");
            },
            (err) => showToast(err, "warning")
          );
        }}
      />
    </div>
  );
}
