import { useRef, useState, type ComponentType, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  BgFolderVector,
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
import { cn } from "@/lib/utils";

export type BadgeTone = "wave" | "neon" | "sky" | "mint" | "coral" | "amber";

const BADGE_GRADIENTS: Record<BadgeTone, string> = {
  wave: "linear-gradient(145deg, #1e7461 0%, #08443a 100%)",
  neon: "linear-gradient(145deg, #4f3d36 0%, #261e1b 100%)",
  sky: "linear-gradient(145deg, #3a9381 0%, #1e7461 100%)",
  mint: "linear-gradient(145deg, #2b8a74 0%, #09644f 100%)",
  coral: "linear-gradient(145deg, #c24b33 0%, #8f3220 100%)",
  amber: "linear-gradient(145deg, #b87a08 0%, #855500 100%)",
};

/* ------------------------------------------------------------------ */
/* Page Header                                                         */
/* ------------------------------------------------------------------ */
export function PageHeader({
  title,
  subtitle,
  badge,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header
      className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"
      data-ixd-header
    >
      <div className="min-w-0 flex-1">
        {badge && <div className="mb-2.5 flex flex-wrap items-center gap-2">{badge}</div>}
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        {subtitle && (
          <p className="text-muted-foreground mt-1.5 max-w-2xl text-sm leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Top 3-Column Action / KPI Cards (matching DashboardActionCard)      */
/* ------------------------------------------------------------------ */
export interface ActionCardItem {
  title: string;
  description: ReactNode;
  value?: ReactNode;
  icon: ComponentType<{ className?: string }>;
  tone?: BadgeTone;
  to?: string;
  onClick?: () => void;
  badge?: ReactNode;
}

export function ActionCardGrid({
  items,
  columns = 3,
}: {
  items: ActionCardItem[];
  columns?: 2 | 3 | 4;
}) {
  const colClass =
    columns === 2
      ? "md:grid-cols-2"
      : columns === 4
        ? "sm:grid-cols-2 lg:grid-cols-4"
        : "md:grid-cols-3";

  return (
    <section className={cn("grid grid-cols-1 gap-4", colClass)}>
      {items.map((item) => {
        const Icon = item.icon;
        const inner = (
          <div
            className={cn(
              "glass flex h-full w-full flex-col items-start justify-between gap-6 rounded-2xl border px-4 pt-4 pb-3.5 text-left transition-colors hover:bg-secondary",
              (item.to || item.onClick) && "cursor-pointer"
            )}
          >
            <div className="flex w-full items-start justify-between gap-3">
              <div
                className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg shadow-sm"
                style={{ background: BADGE_GRADIENTS[item.tone ?? "wave"] }}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.45),transparent_65%)]"
                />
                <Icon className="text-primary-foreground relative z-10 size-6" />
              </div>
              {item.badge}
            </div>

            <div className="flex w-full flex-col gap-1">
              {item.value !== undefined && (
                <div className="text-2xl font-bold tracking-tight tabular-nums">
                  {item.value}
                </div>
              )}
              <p className="font-medium">{item.title}</p>
              <div className="text-muted-foreground text-sm leading-4.5">
                {item.description}
              </div>
            </div>
          </div>
        );

        if (item.to) {
          return (
            <Link key={item.title} to={item.to} className="block h-full no-underline">
              {inner}
            </Link>
          );
        }

        if (item.onClick) {
          return (
            <button
              key={item.title}
              type="button"
              onClick={item.onClick}
              className="block h-full w-full text-left"
            >
              {inner}
            </button>
          );
        }

        return (
          <div key={item.title} className="h-full">
            {inner}
          </div>
        );
      })}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Workspace Surface Card (clean rounded-2xl border panel)             */
/* ------------------------------------------------------------------ */
export function WorkspaceSection({
  title,
  subtitle,
  actions,
  children,
  className,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "glass rounded-2xl border p-5 md:p-6",
        className
      )}
    >
      {(title || actions) && (
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            {title && <h2 className="text-lg font-semibold tracking-tight">{title}</h2>}
            {subtitle && (
              <p className="text-muted-foreground mt-1 text-sm">{subtitle}</p>
            )}
          </div>
          {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Dismissible Horizontal Tips Carousel (matching DashboardTips)       */
/* ------------------------------------------------------------------ */
export interface TipCardItem {
  title: string;
  description: string;
  tag?: string;
  tone?: BadgeTone;
  icon?: ComponentType<{ className?: string }>;
  image?: string;
  onClick?: () => void;
  to?: string;
}

export function TipsCarousel({
  title,
  subtitle,
  closeLabel = "Close Tips",
  items,
}: {
  title: string;
  subtitle: string;
  closeLabel?: string;
  items: TipCardItem[];
}) {
  const [visible, setVisible] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  if (!visible || items.length === 0) {
    return null;
  }

  function scrollRight() {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({
        left: Math.max(260, scrollRef.current.clientWidth * 0.75),
        behavior: "smooth",
      });
    }
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="text-muted-foreground mt-1.5 max-w-prose text-sm">
            {subtitle}
          </p>
        </div>

        <Button
          variant="secondary"
          onClick={() => setVisible(false)}
          className="h-auto shrink-0 self-start rounded-full px-5 py-2.5 text-xs"
          aria-label={closeLabel}
        >
          {closeLabel}
          <X className="size-4" />
        </Button>
      </div>

      <div className="relative overflow-hidden">
        <div
          ref={scrollRef}
          className="flex gap-6 overflow-x-auto scroll-smooth pb-2"
        >
          {items.map((tip) => {
            const Icon = tip.icon;
            const cardBody = (
              <article className="group flex w-64 shrink-0 flex-col items-start gap-3.5 text-left">
                <div
                  className="relative aspect-[3/2] w-64 overflow-hidden rounded-2xl border"
                  style={{ background: BADGE_GRADIENTS[tip.tone ?? "wave"] }}
                >
                  {tip.image ? (
                    <img
                      src={tip.image}
                      alt=""
                      width={256}
                      height={176}
                      className="size-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out motion-safe:group-hover:scale-105"
                    />
                  ) : (
                    <div className="relative flex size-full flex-col justify-between p-4 text-white motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out motion-safe:group-hover:scale-105">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(255,255,255,0.35),transparent_55%)]"
                      />
                      <div className="relative z-10 flex items-center justify-between">
                        {tip.tag && (
                          <span className="rounded-full bg-black/25 px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md">
                            {tip.tag}
                          </span>
                        )}
                        {Icon && <Icon className="size-5 opacity-90" />}
                      </div>
                      <div className="relative z-10 text-xs font-semibold opacity-90">
                        KamaiSetu Playbook
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex w-full flex-col gap-1">
                  <h3 className="font-medium">{tip.title}</h3>
                  <p className="text-muted-foreground text-sm leading-snug">
                    {tip.description}
                  </p>
                </div>
              </article>
            );

            if (tip.to) {
              return (
                <Link key={tip.title} to={tip.to} className="no-underline">
                  {cardBody}
                </Link>
              );
            }
            if (tip.onClick) {
              return (
                <button
                  key={tip.title}
                  type="button"
                  onClick={tip.onClick}
                  className="cursor-pointer text-left"
                >
                  {cardBody}
                </button>
              );
            }
            return <div key={tip.title}>{cardBody}</div>;
          })}
        </div>

        <div className="from-background via-background/70 pointer-events-none absolute top-0 right-0 h-56 w-14 bg-gradient-to-l to-transparent md:w-28" />

        <Button
          variant="outline"
          size="icon-lg"
          onClick={scrollRight}
          className="bg-secondary absolute top-16 right-1 z-10 flex rounded-full border"
          aria-label="Show more tips"
        >
          <ChevronRight className="size-5" />
        </Button>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Two-Column Lower Section: Folder Tiles + Quick Link List            */
/* ------------------------------------------------------------------ */
export interface FolderTileItem {
  label: string;
  value?: ReactNode;
  icon: ComponentType<{ className?: string }>;
  to?: string;
  onClick?: () => void;
}

export function FolderTileSection({
  title,
  items,
}: {
  title: string;
  items: FolderTileItem[];
}) {
  return (
    <section className="flex flex-1 flex-col items-start gap-6 lg:max-w-lg">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="grid w-full grid-cols-2 gap-4">
        {items.map((item) => {
          const Icon = item.icon;
          const content = (
            <div className="group flex cursor-pointer flex-col items-start gap-2.5 text-left">
              <div className="bg-secondary flex h-32 w-full items-center justify-center overflow-hidden rounded-xl border">
                <div className="relative flex size-20 items-center justify-center transition-transform duration-200 ease-out group-hover:-translate-y-1 group-hover:rotate-1">
                  <BgFolderVector className="absolute inset-0 size-full" />
                  <Icon className="relative z-10 mt-3 size-6 transition-transform duration-200 ease-out group-hover:scale-110" />
                </div>
              </div>
              <div>
                <h3 className="text-sm font-medium">{item.label}</h3>
                {item.value !== undefined && (
                  <div className="text-muted-foreground text-xs font-semibold tabular-nums">
                    {item.value}
                  </div>
                )}
              </div>
            </div>
          );

          if (item.to) {
            return (
              <Link key={item.label} to={item.to} className="block no-underline">
                {content}
              </Link>
            );
          }
          if (item.onClick) {
            return (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className="block w-full text-left"
              >
                {content}
              </button>
            );
          }
          return <div key={item.label}>{content}</div>;
        })}
      </div>
    </section>
  );
}

export interface QuickLinkItem {
  title: string;
  subtitle?: ReactNode;
  icon: ComponentType<{ className?: string }>;
  trailing?: ReactNode;
  to?: string;
  onClick?: () => void;
}

export function QuickLinkSection({
  title,
  items,
}: {
  title: string;
  items: QuickLinkItem[];
}) {
  return (
    <section className="flex flex-1 flex-col items-start gap-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="flex w-full flex-col gap-2">
        {items.map((item) => {
          const Icon = item.icon;
          const row = (
            <div className="bg-secondary group flex min-h-18 w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border py-3.5 pr-6 pl-5 transition-colors hover:brightness-105">
              <div className="flex min-w-0 items-center gap-4">
                <div className="flex size-8 shrink-0 items-center justify-center">
                  <Icon className="max-h-7 max-w-7 transition-transform duration-200 ease-out group-hover:scale-105" />
                </div>
                <div className="min-w-0">
                  <h3 className="truncate font-medium">{item.title}</h3>
                  {item.subtitle && (
                    <p className="text-muted-foreground truncate text-xs">
                      {item.subtitle}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                {item.trailing}
                <ArrowUpRight className="text-muted-foreground size-5 transition-transform duration-200 ease-out group-hover:translate-x-1 group-hover:-translate-y-1" />
              </div>
            </div>
          );

          if (item.to) {
            return (
              <Link key={item.title} to={item.to} className="block w-full no-underline">
                {row}
              </Link>
            );
          }
          if (item.onClick) {
            return (
              <button
                key={item.title}
                type="button"
                onClick={item.onClick}
                className="block w-full text-left"
              >
                {row}
              </button>
            );
          }
          return (
            <div key={item.title} className="w-full">
              {row}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Integrated Reference Component: DashboardContent                    */
/* ------------------------------------------------------------------ */
const dashboardActions: ActionCardItem[] = [
  {
    title: "3-Second Order Check",
    description: "Check true net profit after fuel & return distance in seconds",
    icon: DashboardFolderPlusIcon,
    tone: "wave",
    to: "/order-check",
  },
  {
    title: "Scan Payouts & OCR",
    description: "Extract Zomato, Swiggy, Blinkit & Zepto earnings automatically",
    icon: DashboardVideoIcon,
    tone: "neon",
    to: "/earnings",
  },
  {
    title: "Explore Profit Tools",
    description: "Compare EV savings, zone heatmaps & time leak detection",
    icon: DashboardImagesIcon,
    tone: "sky",
    to: "/ev-simulator",
  },
];

const dashboardTips: TipCardItem[] = [
  {
    title: "Spot dead-mile fuel drain",
    description: "Track unpaid pickup & empty return distance on every shift",
    tag: "Fuel Savings",
    tone: "wave",
    to: "/leak-detector",
  },
  {
    title: "Verify every order payout",
    description: "Check if surge payouts still beat your target hourly rate",
    tag: "Order Check",
    tone: "mint",
    to: "/order-check",
  },
  {
    title: "Compare Petrol vs EV math",
    description: "Calculate exact monthly break-even before switching bikes",
    tag: "EV Simulator",
    tone: "amber",
    to: "/ev-simulator",
  },
  {
    title: "Export verified PDF statements",
    description: "Download monthly profit reports ready for bike loans & KYC",
    tag: "Reports",
    tone: "coral",
    to: "/reports",
  },
];

const dashboardResources: FolderTileItem[] = [
  { label: "Order Check", icon: FigGraduationIcon, to: "/order-check" },
  { label: "Leak Detector", icon: FigLightbulbIcon, to: "/leak-detector" },
  { label: "EV Simulator", icon: FigPlayIcon, to: "/ev-simulator" },
  { label: "AI Assistant", icon: FigSparkleIcon, to: "/assistant" },
];

const inspiredDemos: QuickLinkItem[] = [
  { title: "Indore Zone Heatmap", icon: InspireOneIcon, to: "/heatmap" },
  { title: "Earnings & OCR Scanner", icon: InspireTwoIcon, to: "/earnings" },
  { title: "Fuel & Session Tracker", icon: InspireThreeIcon, to: "/expenses" },
  { title: "Monthly Profit Reports", icon: InspireFourIcon, to: "/reports" },
];

export function DashboardContent() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-10 px-4 py-6 md:px-7 md:py-8">
      <ActionCardGrid items={dashboardActions} />
      <TipsCarousel
        title="KamaiSetu Rider Tips"
        subtitle="Drive higher take-home profit across delivery platforms and daily shifts"
        items={dashboardTips}
      />
      <div className="flex flex-col gap-8 lg:flex-row">
        <FolderTileSection title="Resources" items={dashboardResources} />
        <QuickLinkSection title="Get Inspired" items={inspiredDemos} />
      </div>
    </div>
  );
}
