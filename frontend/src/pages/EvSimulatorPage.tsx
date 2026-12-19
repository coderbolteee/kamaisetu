import { motion } from "framer-motion";
import { Bike, Calculator, Fuel, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartWrapper, Input, StatusBadge } from "../components/ui";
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
import type { TranslationKeys } from "../i18n/en";
import { comparePetrolVsEv, type EvComparisonResult } from "../lib/api";
import { formatINR } from "../lib/format";

export function EvSimulatorPage({ t }: { t: TranslationKeys }) {
  const [monthlyKm, setMonthlyKm] = useState(2000);
  const [petrolMileage, setPetrolMileage] = useState(45);
  const [petrolPrice, setPetrolPrice] = useState(105);
  const [petrolMaint, setPetrolMaint] = useState(1500);
  const [evEff, setEvEff] = useState(30);
  const [elecPrice, setElecPrice] = useState(8);
  const [evMaint, setEvMaint] = useState(500);
  const [evBattery, setEvBattery] = useState(700);
  const [evRental, setEvRental] = useState(4500);
  const [ownedUpfront, setOwnedUpfront] = useState(45000);

  const [result, setResult] = useState<EvComparisonResult | null>(null);

  useEffect(() => {
    let active = true;
    comparePetrolVsEv({
      monthly_km: monthlyKm,
      petrol_mileage_km_per_l: Math.max(1, petrolMileage),
      petrol_price_paise_per_l: Math.round(petrolPrice * 100),
      petrol_maintenance_paise: Math.round(petrolMaint * 100),
      ev_efficiency_km_per_kwh: Math.max(1, evEff),
      electricity_price_paise_per_kwh: Math.round(elecPrice * 100),
      ev_maintenance_paise: Math.round(evMaint * 100),
      ev_battery_monthly_paise: Math.round(evBattery * 100),
      ev_rental_monthly_paise: Math.round(evRental * 100),
      owned_ev_upfront_paise: Math.round(ownedUpfront * 100),
    })
      .then((res) => {
        if (active) setResult(res.result);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [
    monthlyKm,
    petrolMileage,
    petrolPrice,
    petrolMaint,
    evEff,
    elecPrice,
    evMaint,
    evBattery,
    evRental,
    ownedUpfront,
  ]);

  const labelFor = (key: string) => {
    if (key === "current_petrol") return t.evPage.currentPetrol;
    if (key === "electric_scooter") return t.evPage.electricScooter;
    if (key === "rented_ev") return t.evPage.rentedEv;
    return t.evPage.ownedEv;
  };

  const chartData =
    result?.options.map((o) => ({
      name: labelFor(o.option_key),
      Energy: Math.round(o.energy_paise / 100),
      Rental: Math.round(o.rental_paise / 100),
      Maintenance: Math.round(o.maintenance_paise / 100),
      Battery: Math.round(o.battery_paise / 100),
    })) ?? [];

  const petrolOpt = result?.options.find((o) => o.option_key === "current_petrol");
  const ownedOpt = result?.options.find((o) => o.option_key === "owned_ev");
  const maxTotal = Math.max(
    1,
    ...(result?.options.map((o) => o.total_monthly_paise) ?? [1])
  );

  return (
    <LiquidPageEntrance
      triggerKey="ev-simulator"
      className="mx-auto w-full max-w-6xl space-y-10 px-4 py-6 md:px-7 md:py-8"
    >
      <PageHeader
        title={t.screens.evSimulator.title}
        subtitle={t.screens.evSimulator.subtitle}
        badge={<StatusBadge status="caution" label={t.evPage.sampleNote} />}
      />

      <ActionCardGrid
        items={[
          {
            title: t.evPage.currentPetrol,
            value: petrolOpt ? `${formatINR(petrolOpt.total_monthly_paise)}/mo` : "—",
            description: `${monthlyKm} km/mo at ${petrolMileage} km/l`,
            icon: DashboardFolderPlusIcon,
            tone: "coral",
          },
          {
            title: t.evPage.ownedEv,
            value: ownedOpt ? `${formatINR(ownedOpt.total_monthly_paise)}/mo` : "—",
            description: ownedOpt
              ? `${t.evPage.monthlySavings}: ${formatINR(ownedOpt.monthly_savings_paise)}`
              : "Includes charging, maintenance & battery reserve",
            icon: DashboardVideoIcon,
            tone: "mint",
          },
          {
            title: t.evPage.breakEven,
            value: ownedOpt?.breaks_even
              ? ownedOpt.break_even_months
                ? `${ownedOpt.break_even_months} mo`
                : t.evPage.breakEven
              : t.evPage.noBreakEven,
            description: result?.insight ?? "Adjust parameters below to simulate break-even",
            icon: DashboardImagesIcon,
            tone: "wave",
          },
        ]}
      />

      <WorkspaceSection title="Vehicle & Cost Parameters">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Input label={t.evPage.monthlyKm} type="number" min="0" value={monthlyKm} onChange={(e) => setMonthlyKm(Number(e.target.value) || 0)} />
          <Input label={t.onboardingForm.petrolMileage} type="number" min="5" value={petrolMileage} onChange={(e) => setPetrolMileage(Number(e.target.value) || 1)} />
          <Input label={t.onboardingForm.petrolPrice} type="number" min="10" value={petrolPrice} onChange={(e) => setPetrolPrice(Number(e.target.value) || 0)} />
          <Input label={t.evPage.petrolMaint} type="number" min="0" value={petrolMaint} onChange={(e) => setPetrolMaint(Number(e.target.value) || 0)} />
          <Input label={t.onboardingForm.evEfficiency} type="number" min="5" value={evEff} onChange={(e) => setEvEff(Number(e.target.value) || 1)} />
          <Input label={t.onboardingForm.electricityPrice} type="number" min="0" value={elecPrice} onChange={(e) => setElecPrice(Number(e.target.value) || 0)} />
          <Input label={t.evPage.evMaint} type="number" min="0" value={evMaint} onChange={(e) => setEvMaint(Number(e.target.value) || 0)} />
          <Input label={t.evPage.evBattery} type="number" min="0" value={evBattery} onChange={(e) => setEvBattery(Number(e.target.value) || 0)} />
          <Input label={t.evPage.evRental} type="number" min="0" value={evRental} onChange={(e) => setEvRental(Number(e.target.value) || 0)} />
          <Input label={t.evPage.ownedUpfront} type="number" min="0" value={ownedUpfront} onChange={(e) => setOwnedUpfront(Number(e.target.value) || 0)} />
        </div>
      </WorkspaceSection>

      {result && (
        <>
          <WorkspaceSection
            title={t.evPage.parallelRoads}
            actions={
              <StatusBadge
                status={ownedOpt?.breaks_even ? "profit" : "loss"}
                label={result.insight}
              />
            }
          >
            <div className="space-y-3">
              {[petrolOpt, ownedOpt].filter(Boolean).map((opt) => {
                if (!opt) return null;
                const pct = Math.min(100, Math.round((opt.total_monthly_paise / maxTotal) * 100));
                const isPetrol = opt.option_key === "current_petrol";
                return (
                  <div key={opt.option_key} className="bg-secondary rounded-2xl border p-3.5">
                    <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                      <span className="flex items-center gap-1.5">
                        {isPetrol ? (
                          <Bike className="size-4 text-[var(--coral)]" />
                        ) : (
                          <Zap className="size-4 text-[var(--mint)]" />
                        )}
                        {labelFor(opt.option_key)}
                      </span>
                      <span className="tabular-nums">{formatINR(opt.total_monthly_paise)}/mo</span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full" style={{ background: "var(--grid)" }}>
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.45 }}
                        className="h-full rounded-full"
                        style={{
                          background: isPetrol
                            ? "linear-gradient(90deg, var(--cat-2), var(--coral))"
                            : "linear-gradient(90deg, var(--cat-3), var(--mint))",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </WorkspaceSection>

          <ChartWrapper title={t.evPage.chartTitle}>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid stroke="var(--grid)" strokeDasharray="3 3" />
                  <XAxis dataKey="name" fontSize={11} stroke="var(--faint)" />
                  <YAxis fontSize={11} stroke="var(--faint)" />
                  <Tooltip
                    contentStyle={{
                      background: "var(--glass-strong)",
                      border: "1px solid var(--edge)",
                      borderRadius: "14px",
                      color: "var(--text)",
                    }}
                  />
                  <Legend />
                  <Bar dataKey="Energy" stackId="a" fill="var(--cat-1)" />
                  <Bar dataKey="Rental" stackId="a" fill="var(--coral)" />
                  <Bar dataKey="Maintenance" stackId="a" fill="var(--cat-4)" />
                  <Bar dataKey="Battery" stackId="a" fill="var(--mint)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartWrapper>
        </>
      )}

      <TipsCarousel
        title="EV Transition Playbook"
        subtitle="Decide when switching from petrol to electric actually pays off"
        items={[
          {
            title: "High daily km accelerates break-even",
            description: "Riders crossing 70+ km/day recover EV upfront cost months faster",
            tag: "Break-Even",
            tone: "mint",
            icon: Zap,
          },
          {
            title: "Include battery reserve",
            description: "Keep ₹600–₹800/month aside for future battery replacement",
            tag: "Battery Math",
            tone: "amber",
            icon: Fuel,
          },
          {
            title: "Compare rental vs ownership",
            description: "Rentals avoid upfront spend but cost more over 12+ months",
            tag: "Fleet Rental",
            tone: "wave",
            icon: Calculator,
          },
        ]}
      />

      {result && (
        <div className="flex flex-col gap-8 lg:flex-row">
          <FolderTileSection
            title="Monthly Cost by Vehicle"
            items={result.options.map((opt, idx) => ({
              label: labelFor(opt.option_key),
              value: `${formatINR(opt.total_monthly_paise)}/mo`,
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
            title="Savings & Next Actions"
            items={result.options
              .filter((o) => o.option_key !== "current_petrol")
              .map((opt, idx) => ({
                title: labelFor(opt.option_key),
                subtitle: `${t.evPage.annualSavings}: ${formatINR(opt.annual_savings_paise)}`,
                icon: idx === 0 ? InspireOneIcon : idx === 1 ? InspireTwoIcon : InspireThreeIcon,
                trailing: (
                  <StatusBadge
                    status={opt.breaks_even ? "profit" : "loss"}
                    label={
                      opt.breaks_even
                        ? opt.break_even_months
                          ? `${opt.break_even_months} mo`
                          : t.evPage.breakEven
                        : t.evPage.noBreakEven
                    }
                  />
                ),
                to: "/onboarding",
              }))}
          />
        </div>
      )}
    </LiquidPageEntrance>
  );
}
