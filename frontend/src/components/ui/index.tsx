import gsap from "gsap";
import { X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { cn } from "../../lib/utils";
import { formatINR } from "../../lib/format";
import { AnimatedNumber, useLiquidTilt, useReducedMotion } from "./liquid-glass";
export { WhatIsThis } from "./HelpSheet";

/* ------------------------------------------------------------------ */
/* Toast Context                                                       */
/* ------------------------------------------------------------------ */
type ToastTone = "success" | "warning" | "error" | "info";
interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

const ToastContext = createContext<{
  showToast: (message: string, tone?: ToastTone) => void;
}>({
  showToast: () => {},
});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, tone: ToastTone = "info") => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => {
      if (prev.some((item) => item.message === message)) return prev;
      const base = tone === "error" ? prev.filter((item) => item.tone !== "error") : prev;
      return [...base, { id, message, tone }];
    });
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const toneStyle: Record<ToastTone, string> = {
    success: "border-[var(--mint)] text-[var(--good-ink)]",
    warning: "border-[var(--cat-4)] text-[var(--cat-4)]",
    error: "border-[var(--coral)] text-[var(--bad-ink)]",
    info: "border-[var(--cat-1)] text-[var(--text)]",
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-20 z-50 flex max-w-sm flex-col gap-2 sm:bottom-5">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              "glass-strong pointer-events-auto rounded-2xl border px-4 py-3 text-xs font-semibold shadow-2xl backdrop-blur-xl",
              toneStyle[t.tone]
            )}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

/* ------------------------------------------------------------------ */
/* Liquid Glass Card (with 3D tilt & pointer radial spotlight)        */
/* ------------------------------------------------------------------ */
type CardSize = "standard" | "hero" | "metric" | "receipt";

export function Card({
  size = "standard",
  tilt,
  animate = true,
  className = "",
  children,
}: {
  size?: CardSize;
  tilt?: number;
  animate?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const maxTilt = tilt ?? (size === "metric" ? 5.5 : size === "hero" ? 1.5 : 2);
  const { ref, onPointerMove, onPointerLeave } = useLiquidTilt(maxTilt, reduceMotion);

  const sizeClass =
    size === "hero"
      ? "card-hero"
      : size === "metric"
        ? "tile"
        : size === "receipt"
          ? "card-receipt"
          : "";

  const animClass = animate ? (size === "metric" ? "ixd-tile-anim" : "ixd-card-anim") : "";

  return (
    <div
      ref={ref}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className={cn("card glass", sizeClass, animClass, className)}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Liquid Glass Button                                                 */
/* ------------------------------------------------------------------ */
type ButtonVariant = "primary" | "secondary" | "profit" | "danger" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  icon,
  children,
  className = "",
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}) {
  const variants: Record<ButtonVariant, string> = {
    primary:
      "bg-[var(--primary)] text-[var(--primary-ink)] font-bold shadow-[0_6px_16px_rgb(var(--dark-shadow)/18%)] hover:brightness-110",
    profit:
      "bg-[linear-gradient(145deg,#1e7461,#08443a)] text-white font-bold border border-[rgb(196_248_231/45%)] shadow-[inset_0_1px_1px_rgb(214_252_240/45%),0_6px_14px_rgb(19_78_64/20%)] hover:brightness-110",
    secondary:
      "bg-[var(--raised)] text-[var(--text)] border border-[var(--rim)] hover:bg-[var(--glass-strong)]",
    danger:
      "bg-[linear-gradient(145deg,#b8452d,#7a2818)] text-white shadow-[0_6px_14px_rgb(164_60_39/24%)] hover:brightness-110",
    ghost:
      "bg-transparent text-[var(--muted)] hover:bg-[var(--inner)] hover:text-[var(--text)]",
  };

  const sizes: Record<ButtonSize, string> = {
    sm: "px-3.5 py-2 text-xs rounded-full gap-1.5",
    md: "px-4 py-2.5 text-sm rounded-[14px] gap-2",
    lg: "px-5 py-3 text-sm rounded-[16px] gap-2",
  };

  return (
    <button
      disabled={disabled || loading}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center font-semibold transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant],
        sizes[size],
        className
      )}
      {...rest}
    >
      {loading ? (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        icon
      )}
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Glass Input & Select                                                */
/* ------------------------------------------------------------------ */
export function Input({
  label,
  icon,
  className = "",
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  icon?: ReactNode;
}) {
  return (
    <label className="block">
      {label ? (
        <span
          className="mb-1.5 block text-xs font-semibold tracking-wide"
          style={{ color: "var(--muted)" }}
        >
          {label}
        </span>
      ) : null}
      <div className="relative">
        {icon && (
          <span
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2"
            style={{ color: "var(--muted)" }}
          >
            {icon}
          </span>
        )}
        <input className={cn("ixd-input", icon ? "pl-10" : "", className)} {...rest} />
      </div>
    </label>
  );
}

export function Select({
  label,
  children,
  className = "",
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      {label ? (
        <span
          className="mb-1.5 block text-xs font-semibold tracking-wide"
          style={{ color: "var(--muted)" }}
        >
          {label}
        </span>
      ) : null}
      <select className={cn("ixd-select", className)} {...rest}>
        {children}
      </select>
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Status Badge, MoneyFigure (GSAP count-up), LaneDivider, Skeleton    */
/* ------------------------------------------------------------------ */
export function StatusBadge({
  status,
  label,
}: {
  status: "profit" | "caution" | "loss" | "neutral";
  label: string;
}) {
  const cls =
    status === "profit"
      ? "good"
      : status === "loss"
        ? "bad"
        : status === "caution"
          ? "caution"
          : "";
  return (
    <span className={cn("delta", cls)}>
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{
          background:
            status === "profit"
              ? "var(--mint)"
              : status === "loss"
                ? "var(--coral)"
                : status === "caution"
                  ? "var(--cat-4)"
                  : "var(--muted)",
        }}
      />
      {label}
    </span>
  );
}

export function MoneyFigure({
  paise,
  tone = "default",
  size = "md",
  label,
}: {
  paise: number;
  tone?: "default" | "profit" | "loss" | "caution" | "inverse";
  size?: "sm" | "md" | "lg" | "xl";
  label?: string;
}) {
  const toneColor =
    tone === "profit"
      ? "var(--good-ink)"
      : tone === "loss"
        ? "var(--bad-ink)"
        : tone === "caution"
          ? "var(--cat-4)"
          : "var(--text)";

  const sizeClass =
    size === "xl"
      ? "text-4xl sm:text-[44px] leading-none"
      : size === "lg"
        ? "text-2xl sm:text-3xl"
        : size === "md"
          ? "text-xl sm:text-2xl"
          : "text-base";

  const formatMoney = useMemo(() => (v: number) => formatINR(Math.round(v)), []);

  return (
    <div>
      {label && (
        <div
          className="mb-1 text-xs font-semibold tracking-wide"
          style={{ color: "var(--muted)" }}
        >
          {label}
        </div>
      )}
      <div
        className={cn("font-bold tracking-tight tabular-nums", sizeClass)}
        style={{ color: toneColor }}
      >
        <AnimatedNumber value={paise} format={formatMoney} />
      </div>
    </div>
  );
}

export function LaneDivider() {
  return <div className="ixd-divider" />;
}

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={cn("glass animate-pulse rounded-[24px]", className)}
      style={{ background: "var(--chip)" }}
    />
  );
}

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div
      className="rounded-2xl border border-dashed p-6 text-center"
      style={{ borderColor: "var(--edge-hi)", background: "var(--chip)" }}
    >
      <div className="text-sm font-bold">{title}</div>
      <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
        {description}
      </p>
    </div>
  );
}

export function ChartWrapper({
  title,
  isEmpty = false,
  emptyTitle = "No data yet",
  emptyDescription = "Add records to view charts",
  children,
}: {
  title: string;
  isEmpty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  children: ReactNode;
}) {
  return (
    <Card size="standard">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-bold tracking-tight">{title}</h2>
      </div>
      {isEmpty ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        children
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Liquid Glass Slide-Over Drawer                                      */
/* ------------------------------------------------------------------ */
export function Drawer({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open || !panelRef.current || reduceMotion) return;
    const t = gsap.fromTo(
      panelRef.current,
      { x: 40, opacity: 0, filter: "blur(8px)" },
      { x: 0, opacity: 1, filter: "blur(0px)", duration: 0.35, ease: "power3.out" }
    );
    return () => {
      t.kill();
    };
  }, [open, reduceMotion]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-sm">
      <div className="absolute inset-0" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="glass-strong relative z-10 h-full w-full max-w-md overflow-y-auto rounded-l-[28px] p-6 shadow-2xl"
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold tracking-tight">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="icon-btn glass"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
