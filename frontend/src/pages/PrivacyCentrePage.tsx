import { Download, Lock, ShieldCheck, Trash2, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button, Card, LaneDivider, StatusBadge, useToast } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { getSpeechLocale, type SupportedLang } from "../i18n";
import type { TranslationKeys } from "../i18n/en";
import {
  deleteAccountData,
  exportAccountData,
  fetchPrivacyPreferences,
  updatePrivacyPreferences,
  type PrivacyPreferences,
} from "../lib/api";
import { speakText } from "../lib/speech";

export function PrivacyCentrePage({ t: _t }: { t: TranslationKeys }) {
  const { accessToken, signOut } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const uiLang = ((typeof localStorage !== "undefined" ? localStorage.getItem("kamaisetu_lang") : null) || "en") as SupportedLang;

  const [prefs, setPrefs] = useState<PrivacyPreferences>({
    analytics_opt_in: false,
    heatmap_opt_in: false,
    voice_opt_in: true,
    sahayak_assisted: false,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    fetchPrivacyPreferences(accessToken)
      .then((p) => {
        setPrefs(p);
        try {
          localStorage.setItem("kamaisetu_analytics_consent", p.analytics_opt_in ? "1" : "0");
        } catch {
          // ignore
        }
      })
      .catch(() => {
        /* non-fatal */
      })
      .finally(() => setLoading(false));
  }, [accessToken]);

  const togglePref = async (key: "analytics_opt_in" | "heatmap_opt_in" | "voice_opt_in") => {
    const nextVal = !prefs[key];
    setPrefs((prev) => ({ ...prev, [key]: nextVal }));
    if (key === "analytics_opt_in") {
      try {
        localStorage.setItem("kamaisetu_analytics_consent", nextVal ? "1" : "0");
      } catch {
        // ignore
      }
    }
    if (!accessToken) {
      showToast("Saved locally. Sign in to sync with your account.", "info");
      return;
    }
    setSaving(true);
    try {
      const updated = await updatePrivacyPreferences(accessToken, { [key]: nextVal });
      setPrefs(updated);
      showToast("Privacy setting updated", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not update preference", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    if (!accessToken) {
      showToast("Please sign in to export your data.", "warning");
      return;
    }
    try {
      const blob = await exportAccountData(accessToken);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "kamaisetu-my-data.json";
      a.click();
      URL.revokeObjectURL(url);
      showToast("Your data export downloaded.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Export failed", "error");
    }
  };

  const handleDelete = async () => {
    if (!accessToken) return;
    if (!window.confirm("Delete all your KamaiSetu records permanently? This cannot be undone.")) {
      return;
    }
    try {
      await deleteAccountData(accessToken);
      await signOut();
      showToast("Account data deleted.", "success");
      navigate("/");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Delete failed", "error");
    }
  };

  const summarySpeech =
    uiLang === "hi"
      ? "KamaiSetu mein aapka data sirf aapka hai. Hum aapki kamai kisi delivery app ya company ke saath share nahi karte aur na hi data bechte hain."
      : "In KamaiSetu, your data belongs only to you. We never sell your data, never share your earnings, and never contact delivery apps.";

  return (
    <div className="space-y-5">
      <Card size="standard">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display flex items-center gap-2 text-2xl font-extrabold text-[#14213D] dark:text-white">
              <ShieldCheck className="h-6 w-6 text-[#20C997]" />
              <span>Privacy Centre / गोपनीयता केंद्र</span>
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Plain-language control over what you store, share, export, or delete.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status="profit" label="Private & Locked" />
            <button
              type="button"
              onClick={() => speakText(summarySpeech, getSpeechLocale(uiLang))}
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-[#14213D] hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100"
            >
              <Volume2 className="h-3.5 w-3.5" />
              Listen
            </button>
          </div>
        </div>

        <LaneDivider />

        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl bg-[#F4F6F8] p-4 dark:bg-slate-900">
            <h2 className="font-display text-sm font-bold text-[#14213D] dark:text-white">
              1. What we store
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Only the payouts, expenses, vehicle settings, and shift hours you enter or upload.
            </p>
          </div>
          <div className="rounded-xl bg-[#F4F6F8] p-4 dark:bg-slate-900">
            <h2 className="font-display text-sm font-bold text-[#14213D] dark:text-white">
              2. What we NEVER do
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              No selling data. No sharing earnings. No contact or login with Zomato, Swiggy, Blinkit, Zepto, or Rapido. No audio recording.
            </p>
          </div>
          <div className="rounded-xl bg-[#F4F6F8] p-4 dark:bg-slate-900">
            <h2 className="font-display text-sm font-bold text-[#14213D] dark:text-white">
              3. Who can see what
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Only your signed-in account can read your records. Even Sahayak helpers have zero access once setup finishes.
            </p>
          </div>
        </div>

        <LaneDivider />

        {/* Toggles */}
        <h2 className="font-display text-base font-bold text-[#14213D] dark:text-white">
          Your Consent Toggles
        </h2>
        {loading ? (
          <p className="mt-2 text-xs text-slate-500">Loading preferences...</p>
        ) : (
          <div className="mt-3 space-y-3">
            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div>
                <p className="text-sm font-semibold text-[#14213D] dark:text-white">
                  Privacy-friendly analytics
                </p>
                <p className="text-xs text-slate-500">
                  Page counts only — zero personal or earnings data ever sent.
                </p>
              </div>
              <input
                type="checkbox"
                checked={prefs.analytics_opt_in}
                disabled={saving}
                onChange={() => void togglePref("analytics_opt_in")}
                aria-label="Privacy-friendly analytics"
                className="h-5 w-5 accent-[#20C997]"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div>
                <p className="text-sm font-semibold text-[#14213D] dark:text-white">
                  Optional Heatmap Contribution
                </p>
                <p className="text-xs text-slate-500">
                  Share anonymous zone averages only when 5+ riders and 20+ shifts exist.
                </p>
              </div>
              <input
                type="checkbox"
                checked={prefs.heatmap_opt_in}
                disabled={saving}
                onChange={() => void togglePref("heatmap_opt_in")}
                aria-label="Optional Heatmap Contribution"
                className="h-5 w-5 accent-[#20C997]"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div>
                <p className="text-sm font-semibold text-[#14213D] dark:text-white">
                  Voice Input & Read-Aloud
                </p>
                <p className="text-xs text-slate-500">
                  Uses browser speech features only when tapped. Audio is never recorded or stored.
                </p>
              </div>
              <input
                type="checkbox"
                checked={prefs.voice_opt_in}
                disabled={saving}
                onChange={() => void togglePref("voice_opt_in")}
                aria-label="Voice Input & Read-Aloud"
                className="h-5 w-5 accent-[#20C997]"
              />
            </label>
          </div>
        )}

        <LaneDivider />

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="secondary"
            icon={<Download className="h-4 w-4" />}
            onClick={() => void handleExport()}
          >
            Export My Data (JSON)
          </Button>
          <Button
            type="button"
            variant="danger"
            icon={<Trash2 className="h-4 w-4" />}
            onClick={() => void handleDelete()}
          >
            Delete All My Data
          </Button>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Lock className="h-3.5 w-3.5 text-[#20C997]" />
            Draft Legal Pages (Pending Legal Review):
          </span>
          <Link to="/privacy" className="font-semibold text-[#14213D] underline dark:text-slate-200">
            Privacy Policy (Draft)
          </Link>
          <Link to="/terms" className="font-semibold text-[#14213D] underline dark:text-slate-200">
            Terms of Use (Draft)
          </Link>
        </div>
      </Card>
    </div>
  );
}
