import { Bell, Download, Eye, Moon, RotateCcw, SlidersHorizontal, Sun, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button, Card, Input, LaneDivider, useToast } from "../components/ui";
import { useAccessibility, type TextSize } from "../context/AccessibilityContext";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { SUPPORTED_LANGUAGES, type SupportedLang } from "../i18n";
import type { TranslationKeys } from "../i18n/en";
import {
  deleteAccountData,
  exportAccountData,
  fetchNotificationPrefs,
  saveNotificationPrefs,
  type NotificationPrefs,
} from "../lib/api";

export function SettingsPage({
  t,
  lang,
  onSelectLang,
}: {
  t: TranslationKeys;
  lang: SupportedLang;
  onSelectLang: (l: SupportedLang) => void;
}) {
  const { theme, toggleTheme } = useTheme();
  const { textSize, setTextSize, highContrast, setHighContrast, replayWalkthrough } =
    useAccessibility();
  const { accessToken, signOut } = useAuth();
  const { showToast } = useToast();
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>({
    enabled: false,
    permission_granted: false,
    reminder_time: "09:00",
    quiet_start: "22:00",
    quiet_end: "07:00",
  });
  const [vapidConfigured, setVapidConfigured] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    fetchNotificationPrefs(accessToken)
      .then((res) => {
        setNotifPrefs(res.preferences);
        setVapidConfigured(res.vapid_configured);
      })
      .catch(() => {});
  }, [accessToken]);

  const handleEnableReminders = async () => {
    if (!accessToken) return;
    let granted = notifPrefs.permission_granted;
    if (typeof Notification !== "undefined" && Notification.permission !== "granted") {
      const perm = await Notification.requestPermission();
      granted = perm === "granted";
    } else if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      granted = true;
    }
    const next: NotificationPrefs = {
      ...notifPrefs,
      enabled: granted ? !notifPrefs.enabled : false,
      permission_granted: granted,
    };
    setNotifPrefs(next);
    await saveNotificationPrefs(accessToken, next);
    showToast(
      granted ? "Reminder settings saved." : "Browser notification permission was not granted.",
      granted ? "success" : "warning"
    );
  };

  const handleExport = async () => {
    if (!accessToken) {
      showToast("Sign in first to export your account data.", "warning");
      return;
    }
    try {
      const blob = await exportAccountData(accessToken);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "KamaiSetu_Data_Export.json";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Export failed", "error");
    }
  };

  const handleDelete = async () => {
    if (!accessToken) return;
    if (!window.confirm(t.privacyControls.deleteConfirm)) return;
    try {
      await deleteAccountData(accessToken);
      showToast(t.privacyControls.deletedToast, "info");
      await signOut();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Deletion failed", "error");
    }
  };

  return (
    <div className="space-y-5">
      <Card size="standard">
        <h1 className="font-display text-2xl font-extrabold text-[#14213D] dark:text-white sm:text-3xl">
          {t.screens.settings.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          {t.screens.settings.subtitle}
        </p>

        <LaneDivider />

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-semibold">{t.onboardingForm.language}</div>
              <div className="text-xs text-slate-500">
                {SUPPORTED_LANGUAGES.find((l) => l.code === lang)?.nativeLabel || lang}
              </div>
            </div>
            <select
              aria-label={t.onboardingForm.language}
              value={lang}
              onChange={(e) => onSelectLang(e.target.value as SupportedLang)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeLabel} ({l.englishName})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-semibold">Text Size</div>
              <div className="text-xs text-slate-500">{textSize}</div>
            </div>
            <div className="flex gap-1.5">
              {(["normal", "large", "xlarge"] as TextSize[]).map((sz) => (
                <Button
                  key={sz}
                  variant={textSize === sz ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => setTextSize(sz)}
                >
                  {sz === "normal" ? "A" : sz === "large" ? "A+" : "A++"}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-semibold">Sunlight High Contrast</div>
              <div className="text-xs text-slate-500">{highContrast ? "On" : "Off"}</div>
            </div>
            <Button
              variant={highContrast ? "profit" : "secondary"}
              size="sm"
              icon={<Eye className="h-4 w-4" />}
              onClick={() => setHighContrast(!highContrast)}
            >
              {highContrast ? "On" : "Off"}
            </Button>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-semibold">Visual Walkthrough</div>
              <div className="text-xs text-slate-500">4-card illustrated intro</div>
            </div>
            <Link to="/">
              <Button
                variant="secondary"
                size="sm"
                icon={<RotateCcw className="h-4 w-4" />}
                onClick={replayWalkthrough}
              >
                Replay
              </Button>
            </Link>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-semibold">Theme</div>
              <div className="text-xs text-slate-500">
                {theme === "light" ? t.theme.light : t.theme.dark}
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              onClick={toggleTheme}
            >
              {theme === "light" ? t.theme.dark : t.theme.light}
            </Button>
          </div>

          <div className="flex items-center justify-between gap-4 pt-2">
            <div>
              <div className="font-semibold">{t.screens.onboarding.title}</div>
              <div className="text-xs text-slate-500">{t.screens.onboarding.subtitle}</div>
            </div>
            <Link to="/onboarding">
              <Button variant="primary" size="sm" icon={<SlidersHorizontal className="h-4 w-4" />}>
                {t.common.openTool}
              </Button>
            </Link>
          </div>

          {accessToken && (
            <>
              <LaneDivider />
              <div className="space-y-3 rounded-xl bg-[#F4F6F8] p-4 dark:bg-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 font-semibold">
                      <Bell className="h-4 w-4 text-[#20C997]" />
                      <span>Shift Reminders (Max 2/day)</span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Gentle reminders at your shift start time and after 14 hours. Never sent without permission or during quiet hours.
                    </p>
                  </div>
                  <Button
                    variant={notifPrefs.enabled ? "profit" : "secondary"}
                    size="sm"
                    onClick={() => void handleEnableReminders()}
                  >
                    {notifPrefs.enabled ? "On" : "Enable"}
                  </Button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <Input
                    label="Start Time"
                    type="time"
                    value={notifPrefs.reminder_time}
                    onChange={(e) => setNotifPrefs({ ...notifPrefs, reminder_time: e.target.value })}
                  />
                  <Input
                    label="Quiet Start"
                    type="time"
                    value={notifPrefs.quiet_start}
                    onChange={(e) => setNotifPrefs({ ...notifPrefs, quiet_start: e.target.value })}
                  />
                  <Input
                    label="Quiet End"
                    type="time"
                    value={notifPrefs.quiet_end}
                    onChange={(e) => setNotifPrefs({ ...notifPrefs, quiet_end: e.target.value })}
                  />
                </div>
                {!vapidConfigured && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400">
                    Web Push VAPID keys are not configured on the server yet; preferences are saved for when push is enabled.
                  </p>
                )}
              </div>

              <LaneDivider />
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Download className="h-4 w-4" />}
                  onClick={() => void handleExport()}
                >
                  {t.privacyControls.exportBtn}
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  icon={<Trash2 className="h-4 w-4" />}
                  onClick={() => void handleDelete()}
                >
                  {t.privacyControls.deleteBtn}
                </Button>
              </div>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
