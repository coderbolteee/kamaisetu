import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, LogOut, ShieldCheck } from "lucide-react";
import { Input, Select, Skeleton, StatusBadge } from "../components/ui";
import { Button } from "@/components/ui/button";
import {
  ActionCardGrid,
  FolderTileSection,
  PageHeader,
  QuickLinkSection,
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
import { fetchMe, updateProfile } from "../lib/api";

export function ProfilePage({
  t,
  onLangChange,
}: {
  t: TranslationKeys;
  onLangChange: (lang: "en" | "hi") => void;
}) {
  const { user, accessToken, signOut } = useAuth();
  const [fullName, setFullName] = useState("");
  const [city, setCity] = useState("Indore");
  const [preferredLanguage, setPreferredLanguage] = useState<"en" | "hi">("en");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    let mounted = true;
    fetchMe(accessToken)
      .then((res) => {
        if (!mounted) return;
        setFullName(res.profile.full_name);
        setCity(res.profile.city || "Indore");
        setPreferredLanguage(res.profile.preferred_language);
      })
      .catch((err) => {
        if (mounted) setError(err instanceof Error ? err.message : "Failed to load profile");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [accessToken]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      await updateProfile(accessToken, {
        full_name: fullName.trim(),
        city: city.trim() || "Indore",
        preferred_language: preferredLanguage,
      });
      onLangChange(preferredLanguage);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save profile");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-6 md:px-7 md:py-8">
        <Skeleton className="h-12 w-1/3" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  return (
    <LiquidPageEntrance
      triggerKey="profile"
      className="mx-auto w-full max-w-6xl space-y-10 px-4 py-6 md:px-7 md:py-8"
    >
      <PageHeader
        title={t.profile.title}
        subtitle={
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-4 text-[var(--mint)]" />
            <span>{t.profile.subtitle}</span>
          </span>
        }
        badge={
          <StatusBadge
            status={accessToken ? "profit" : "caution"}
            label={accessToken ? "Signed In" : "Local Preview"}
          />
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<LogOut className="size-3.5" />}
            onClick={() => void signOut()}
          >
            {t.nav.logout}
          </Button>
        }
      />

      <ActionCardGrid
        items={[
          {
            title: t.profile.emailLabel,
            value: user?.email || "Guest Rider",
            description: "Authenticated account email",
            icon: DashboardFolderPlusIcon,
            tone: "wave",
          },
          {
            title: t.profile.city,
            value: city || "Indore",
            description: "Default delivery region & zone map",
            icon: DashboardVideoIcon,
            tone: "mint",
          },
          {
            title: t.profile.preferredLanguage,
            value: preferredLanguage === "en" ? t.profile.english : t.profile.hindi,
            description: "Preferred interface & report language",
            icon: DashboardImagesIcon,
            tone: "sky",
          },
        ]}
      />

      <WorkspaceSection title="Rider Account Details">
        <dl className="bg-secondary mb-5 grid grid-cols-1 gap-3 rounded-2xl border p-4 text-xs sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">{t.profile.emailLabel}</dt>
            <dd className="mt-0.5 font-semibold">{user?.email || "-"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t.profile.userIdLabel}</dt>
            <dd className="mt-0.5 truncate font-mono">{user?.id || "-"}</dd>
          </div>
        </dl>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label={t.profile.fullName}
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <Input
              label={t.profile.city}
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              required
            />
            <Select
              label={t.profile.preferredLanguage}
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as "en" | "hi")}
            >
              <option value="en">{t.profile.english}</option>
              <option value="hi">{t.profile.hindi}</option>
            </Select>
          </div>

          {error && (
            <div className="bg-secondary rounded-2xl border p-3 text-sm text-[var(--bad-ink)]">
              {error}
            </div>
          )}
          {saved && (
            <div
              className="flex items-center gap-2 rounded-2xl border p-3 text-sm font-medium"
              style={{ borderColor: "var(--mint)", background: "var(--chip)", color: "var(--good-ink)" }}
            >
              <CheckCircle2 className="size-4" />
              <span>{t.profile.saved}</span>
            </div>
          )}

          <Button type="submit" variant="primary" loading={saving} className="rounded-full px-6">
            {saving ? t.profile.saving : t.profile.saveBtn}
          </Button>
        </form>
      </WorkspaceSection>

      <div className="flex flex-col gap-8 lg:flex-row">
        <FolderTileSection
          title="Account Shortcuts"
          items={[
            { label: t.nav.dashboard, icon: FigGraduationIcon, to: "/dashboard" },
            { label: t.screens.onboarding.title, icon: FigLightbulbIcon, to: "/onboarding" },
            { label: t.nav.reports, icon: FigPlayIcon, to: "/reports" },
            { label: t.nav.settings, icon: FigSparkleIcon, to: "/settings" },
          ]}
        />

        <QuickLinkSection
          title="Manage Your Workspace"
          items={[
            {
              title: t.screens.onboarding.title,
              subtitle: t.screens.onboarding.subtitle,
              icon: InspireOneIcon,
              to: "/onboarding",
            },
            {
              title: t.screens.settings.title,
              subtitle: t.screens.settings.subtitle,
              icon: InspireTwoIcon,
              to: "/settings",
            },
            {
              title: t.screens.reports.title,
              subtitle: t.screens.reports.subtitle,
              icon: InspireThreeIcon,
              to: "/reports",
            },
          ]}
        />
      </div>
    </LiquidPageEntrance>
  );
}
