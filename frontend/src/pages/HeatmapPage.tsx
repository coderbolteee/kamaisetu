import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Clock, MapPin, ShieldCheck, Trash2, TrendingUp } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Input, Select, StatusBadge, useToast } from "../components/ui";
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
  InspireOneIcon,
  InspireThreeIcon,
  InspireTwoIcon,
} from "@/components/ui/icons";
import { LiquidPageEntrance } from "../components/ui/liquid-glass";
import { useAuth } from "../context/AuthContext";
import type { TranslationKeys } from "../i18n/en";
import {
  fetchHeatmapConsent,
  fetchHeatmapZones,
  updateHeatmapConsent,
  withdrawHeatmapContributions,
  type HeatmapZone,
} from "../lib/api";
import { formatINR } from "../lib/format";

export function HeatmapPage({ t }: { t: TranslationKeys }) {
  const { accessToken } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<"simulated" | "real">("simulated");
  const [platform, setPlatform] = useState("all");
  const [timeSlot, setTimeSlot] = useState("all");
  const [vehicleType, setVehicleType] = useState("all");
  const [date, setDate] = useState("");
  const [zones, setZones] = useState<HeatmapZone[]>([]);
  const [insights, setInsights] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [optIn, setOptIn] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const loadZones = useCallback(async () => {
    try {
      const res = await fetchHeatmapZones({
        mode,
        platform,
        time_slot: timeSlot,
        vehicle_type: vehicleType,
        date,
      });
      setZones(res.zones);
      setInsights(res.insights);
      setNotice(res.notice);
    } catch {
      // ignore transient errors
    }
  }, [mode, platform, timeSlot, vehicleType, date]);

  useEffect(() => {
    void loadZones();
  }, [loadZones]);

  useEffect(() => {
    if (accessToken) {
      fetchHeatmapConsent(accessToken)
        .then((res) => setOptIn(res.opt_in))
        .catch(() => {});
    }
  }, [accessToken]);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;
    try {
      const map = L.map(mapContainerRef.current).setView([22.7196, 75.8577], 12);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(map);
      const group = L.layerGroup().addTo(map);
      mapInstanceRef.current = map;
      layerGroupRef.current = group;
    } catch {
      // headless
    }
    return () => {
      mapInstanceRef.current?.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();
    for (const z of zones) {
      const hourly = z.avg_net_hourly_paise;
      const color =
        hourly === null
          ? "#94a3b8"
          : hourly >= 11500
            ? "#20C997"
            : hourly >= 9500
              ? "#F4A261"
              : "#E63946";

      const circle = L.circle([z.lat, z.lng], {
        radius: 1300,
        color,
        fillColor: color,
        fillOpacity: 0.42,
        weight: 2,
      });
      const label =
        hourly !== null
          ? `<b>${z.zone_name}</b><br/>Net Hourly: ₹${Math.round(hourly / 100)}/hr<br/>Avg Wait: ${z.avg_wait_minutes ?? 0} min`
          : `<b>${z.zone_name}</b><br/>${t.heatmapPage.belowThreshold}`;
      circle.bindPopup(label);
      circle.addTo(group);
    }
  }, [zones, t.heatmapPage.belowThreshold]);

  const handleConsentToggle = async (next: boolean) => {
    setOptIn(next);
    if (accessToken) {
      try {
        await updateHeatmapConsent(accessToken, next);
        showToast(next ? "Opted in to anonymised zone stats." : "Opted out.", "info");
      } catch {
        // ignore
      }
    }
  };

  const handleWithdrawDelete = async () => {
    if (!accessToken) return;
    try {
      const res = await withdrawHeatmapContributions(accessToken);
      setOptIn(false);
      showToast(`Deleted ${res.deleted_count} contributions.`, "info");
      void loadZones();
    } catch {
      // ignore
    }
  };

  const topZone = useMemo(() => {
    const valid = zones.filter((z) => z.avg_net_hourly_paise !== null);
    return valid.sort((a, b) => (b.avg_net_hourly_paise ?? 0) - (a.avg_net_hourly_paise ?? 0))[0] ?? null;
  }, [zones]);

  return (
    <LiquidPageEntrance
      triggerKey="heatmap"
      className="mx-auto w-full max-w-6xl space-y-10 px-4 py-6 md:px-7 md:py-8"
    >
      <PageHeader
        title={t.screens.heatmap.title}
        subtitle={t.screens.heatmap.subtitle}
        badge={
          <StatusBadge
            status={mode === "simulated" ? "caution" : "profit"}
            label={mode === "simulated" ? t.heatmapPage.modeSimulated : t.heatmapPage.modeReal}
          />
        }
      />

      <ActionCardGrid
        items={[
          {
            title: topZone ? topZone.zone_name : "Top Zone",
            value: topZone?.avg_net_hourly_paise ? `${formatINR(topZone.avg_net_hourly_paise)}/hr` : "—",
            description: topZone
              ? `Avg wait ${topZone.avg_wait_minutes ?? 0} min · ${topZone.avg_distance_km} km`
              : "Highest net hourly delivery zone",
            icon: DashboardFolderPlusIcon,
            tone: "mint",
          },
          {
            title: "Active Indore Zones",
            value: zones.length,
            description: notice || "Live filtered zone performance overview",
            icon: DashboardVideoIcon,
            tone: "wave",
          },
          {
            title: "Anonymised Sharing",
            value: optIn ? "Opted In" : "Private",
            description: "Strictly opt-in & threshold-protected rider stats",
            icon: DashboardImagesIcon,
            tone: optIn ? "sky" : "amber",
          },
        ]}
      />

      <WorkspaceSection title="Filter Zone Map" subtitle={notice || undefined}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Select label="Data Mode" value={mode} onChange={(e) => setMode(e.target.value as "simulated" | "real")}>
            <option value="simulated">{t.heatmapPage.modeSimulated}</option>
            <option value="real">{t.heatmapPage.modeReal}</option>
          </Select>
          <Select label={t.earningsPage.platform} value={platform} onChange={(e) => setPlatform(e.target.value)}>
            <option value="all">{t.earningsPage.filterPlatform}</option>
            <option value="zomato">Zomato</option>
            <option value="swiggy">Swiggy</option>
            <option value="blinkit">Blinkit</option>
            <option value="zepto">Zepto</option>
            <option value="rapido">Rapido</option>
          </Select>
          <Select label={t.heatmapPage.timeSlot} value={timeSlot} onChange={(e) => setTimeSlot(e.target.value)}>
            <option value="all">{t.heatmapPage.allSlots}</option>
            <option value="morning">{t.heatmapPage.morning}</option>
            <option value="afternoon">{t.heatmapPage.afternoon}</option>
            <option value="evening">{t.heatmapPage.evening}</option>
            <option value="night">{t.heatmapPage.night}</option>
          </Select>
          <Select label={t.onboardingForm.vehicleType} value={vehicleType} onChange={(e) => setVehicleType(e.target.value)}>
            <option value="all">{t.heatmapPage.allVehicles}</option>
            <option value="petrol_bike">{t.onboardingForm.petrolBike}</option>
            <option value="electric_scooter">{t.onboardingForm.electricScooter}</option>
            <option value="electric_bike">{t.onboardingForm.electricBike}</option>
          </Select>
          <Input label={t.earningsPage.date} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>

        <div className="mt-5 overflow-hidden rounded-2xl border p-1.5">
          <div ref={mapContainerRef} className="z-10 h-80 w-full overflow-hidden rounded-xl" />
        </div>
      </WorkspaceSection>

      <TipsCarousel
        title="Zone Positioning Tips"
        subtitle="Pick staging areas with fast restaurant handoffs and short returns"
        items={[
          {
            title: "Green zones beat ₹115/hr net",
            description: "High order density with minimal unpaid waiting",
            tag: "Hotspot",
            tone: "mint",
            icon: TrendingUp,
          },
          {
            title: "Check evening vs afternoon slots",
            description: "Switch time-slot filter before starting your next shift",
            tag: "Time Slots",
            tone: "wave",
            icon: Clock,
          },
          {
            title: "Privacy threshold protection",
            description: "Real mode hides zones below minimum contributor counts",
            tag: "Privacy",
            tone: "sky",
            icon: MapPin,
          },
        ]}
      />

      <div className="flex flex-col gap-8 lg:flex-row">
        <FolderTileSection
          title="Top Zone Snapshots"
          items={zones.slice(0, 4).map((z, idx) => ({
            label: z.zone_name,
            value:
              z.avg_net_hourly_paise !== null
                ? `${formatINR(z.avg_net_hourly_paise)}/hr`
                : "Below threshold",
            icon:
              idx === 0
                ? FigGraduationIcon
                : idx === 1
                  ? FigLightbulbIcon
                  : idx === 2
                    ? FigPlayIcon
                    : FigSparkleIcon,
          }))}
        />

        <QuickLinkSection
          title={t.leakPage.insightsTitle}
          items={
            insights.length > 0
              ? insights.map((ins, i) => ({
                  title: `Zone Insight #${i + 1}`,
                  subtitle: ins,
                  icon: i % 3 === 0 ? InspireOneIcon : i % 3 === 1 ? InspireTwoIcon : InspireThreeIcon,
                  to: "/order-check",
                }))
              : [
                  {
                    title: "Evaluate Orders in This Zone",
                    subtitle: "Run a 3-Second Order Check with your zone's average distance",
                    icon: InspireOneIcon,
                    to: "/order-check",
                  },
                  {
                    title: "Compare Fuel Drain",
                    subtitle: "Inspect unpaid waiting and empty returns in Leak Detector",
                    icon: InspireTwoIcon,
                    to: "/leak-detector",
                  },
                ]
          }
        />
      </div>

      <WorkspaceSection
        title={
          <span className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-[var(--mint)]" />
            <span>{t.heatmapPage.consentTitle}</span>
          </span>
        }
        subtitle={t.heatmapPage.consentDesc}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={optIn}
              onChange={(e) => void handleConsentToggle(e.target.checked)}
              className="accent-[var(--mint)]"
            />
            <span>{t.heatmapPage.optInLabel}</span>
          </label>
          {accessToken && (
            <Button
              variant="danger"
              size="sm"
              className="rounded-full"
              icon={<Trash2 className="size-4" />}
              onClick={() => void handleWithdrawDelete()}
            >
              {t.heatmapPage.withdrawDelete}
            </Button>
          )}
        </div>
      </WorkspaceSection>
    </LiquidPageEntrance>
  );
}
