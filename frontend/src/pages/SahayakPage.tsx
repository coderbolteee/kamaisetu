import { FileDown, HandHelping, ShieldCheck, Volume2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Card, LaneDivider, StatusBadge, useToast } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { SUPPORTED_LANGUAGES, type SupportedLang, getSpeechLocale } from "../i18n";
import type { TranslationKeys } from "../i18n/en";
import { completeSahayakSetup, downloadSahayakFlyerPdf } from "../lib/api";
import { speakText } from "../lib/speech";

export function SahayakPage({ t: _t }: { t: TranslationKeys }) {
  const { accessToken, user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [selectedLang, setSelectedLang] = useState<SupportedLang>("hi");
  const [vehicleType, setVehicleType] = useState("petrol_bike");
  const [dailyKm, setDailyKm] = useState(60);
  const [workDays, setWorkDays] = useState(26);
  const [hourlyTarget, setHourlyTarget] = useState(150);
  const [riderConsented, setRiderConsented] = useState(false);
  const [saving, setSaving] = useState(false);

  const scriptToRead =
    selectedLang === "hi"
      ? "Namaste! Main aapke phone par KamaiSetu set karne mein madad kar raha hoon. Aapka password aur account sirf aapke paas rahega. Setup ke baad mere paas aapke data ka koi access nahi hoga."
      : "Hello! I am helping set up KamaiSetu on your own phone. You create your own password and give your own consent. Once finished, I have zero access to your account.";

  const handleFinish = async () => {
    if (!riderConsented) {
      showToast("The rider must tap the consent checkbox themselves.", "warning");
      return;
    }
    if (!accessToken) {
      showToast("Please have the rider sign in on their own phone first.", "warning");
      navigate("/signup");
      return;
    }
    setSaving(true);
    try {
      const res = await completeSahayakSetup(accessToken, {
        preferred_language: selectedLang,
        vehicle_type: vehicleType,
        daily_km: dailyKm,
        working_days_per_month: workDays,
        min_desired_hourly_paise: hourlyTarget * 100,
        rider_consented: true,
      });
      showToast(res.message, "success");
      navigate("/dashboard");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Sahayak setup failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleFlyerDownload = async () => {
    try {
      const blob = await downloadSahayakFlyerPdf();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "KamaiSetu_Sahayak_Flyer.pdf";
      a.click();
      URL.revokeObjectURL(url);
      showToast("Printable Hindi + English QR flyer downloaded!", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not download flyer", "error");
    }
  };

  return (
    <div className="space-y-5">
      <Card size="standard">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display flex items-center gap-2 text-2xl font-extrabold text-[#14213D] dark:text-white">
              <HandHelping className="h-6 w-6 text-[#20C997]" />
              <span>Sahayak Mode (Assisted Onboarding)</span>
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              For volunteers &amp; rider clubs helping a partner set up on their own phone.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            icon={<FileDown className="h-4 w-4" />}
            onClick={() => void handleFlyerDownload()}
          >
            Print QR Flyer PDF (HI + EN)
          </Button>
        </div>

        <div className="mt-3 rounded-xl bg-[#F4F6F8] p-4 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <StatusBadge status="profit" label="Read Aloud to Rider" />
            <button
              type="button"
              onClick={() => speakText(scriptToRead, getSpeechLocale(selectedLang))}
              className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#14213D] shadow-sm dark:bg-slate-800 dark:text-slate-100"
            >
              <Volume2 className="h-3.5 w-3.5" />
              Listen
            </button>
          </div>
          <p className="mt-2 text-sm text-[#14213D] dark:text-slate-200">{scriptToRead}</p>
        </div>

        <LaneDivider />

        {/* Stepper */}
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Step {step + 1} of 3</span>
            <span>{user ? `Signed in as: ${user.email}` : "Rider not signed in yet"}</span>
          </div>

          {step === 0 && (
            <div className="space-y-3">
              <p className="font-display text-base font-bold text-[#14213D] dark:text-white">
                1. Rider&apos;s Language &amp; Own Account
              </p>
              <div className="flex flex-wrap gap-2">
                {SUPPORTED_LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setSelectedLang(l.code)}
                    className={`rounded-xl border px-3 py-2 text-sm font-semibold ${
                      selectedLang === l.code
                        ? "border-[#20C997] bg-[#20C997]/15 text-[#14213D] dark:text-white"
                        : "border-slate-300 dark:border-slate-700"
                    }`}
                  >
                    {l.nativeLabel}
                  </button>
                ))}
              </div>
              {!accessToken && (
                <p className="rounded-xl bg-[#F4A261]/20 p-3 text-xs font-semibold text-[#14213D] dark:text-slate-100">
                  Hand the phone to the rider so they can create their own password on Sign Up (or sign in) — never type their password for them.
                </p>
              )}
              <Button type="button" variant="profit" onClick={() => setStep(1)}>
                Next: Vehicle &amp; Target
              </Button>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3">
              <p className="font-display text-base font-bold text-[#14213D] dark:text-white">
                2. Vehicle &amp; Daily Target
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold">
                  Vehicle
                  <select
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="petrol_bike">Petrol Bike</option>
                    <option value="petrol_scooter">Petrol Scooter</option>
                    <option value="ev_scooter">EV Scooter</option>
                    <option value="bicycle">Bicycle</option>
                  </select>
                </label>
                <label className="text-xs font-semibold">
                  Daily Distance (km)
                  <input
                    type="number"
                    value={dailyKm}
                    onChange={(e) => setDailyKm(Number(e.target.value) || 60)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </label>
                <label className="text-xs font-semibold">
                  Working Days / Month
                  <input
                    type="number"
                    value={workDays}
                    onChange={(e) => setWorkDays(Number(e.target.value) || 26)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </label>
                <label className="text-xs font-semibold">
                  Target Hourly Profit (₹/hr)
                  <input
                    type="number"
                    value={hourlyTarget}
                    onChange={(e) => setHourlyTarget(Number(e.target.value) || 150)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </label>
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => setStep(0)}>
                  Back
                </Button>
                <Button type="button" variant="profit" onClick={() => setStep(2)}>
                  Next: Rider Consent
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <p className="font-display flex items-center gap-2 text-base font-bold text-[#14213D] dark:text-white">
                <ShieldCheck className="h-5 w-5 text-[#20C997]" />
                3. Rider&apos;s Own Consent (No Helper Access)
              </p>
              <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={riderConsented}
                  onChange={(e) => setRiderConsented(e.target.checked)}
                  className="mt-1 h-5 w-5 accent-[#20C997]"
                />
                <span className="text-sm text-[#14213D] dark:text-slate-200">
                  I am the rider. I understand my records stay on my own account and the helper has no access after this setup.
                </span>
              </label>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button
                  type="button"
                  variant="profit"
                  loading={saving}
                  onClick={() => void handleFinish()}
                >
                  Save &amp; Finish Setup
                </Button>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
