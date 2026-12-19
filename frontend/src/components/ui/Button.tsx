import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

type ButtonVariant =
  | "default"
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "profit"
  | "danger";

type ButtonSize = "default" | "sm" | "md" | "lg" | "icon" | "icon-lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  default:
    "bg-[var(--primary)] text-[var(--primary-ink)] shadow-[0_6px_16px_rgb(var(--dark-shadow)/18%)] hover:brightness-110",
  primary:
    "bg-[var(--primary)] text-[var(--primary-ink)] font-bold shadow-[0_6px_16px_rgb(var(--dark-shadow)/18%)] hover:brightness-110",
  profit:
    "bg-[linear-gradient(145deg,#1e7461,#08443a)] text-white font-bold border border-[rgb(196_248_231/45%)] shadow-[inset_0_1px_1px_rgb(214_252_240/45%),0_6px_14px_rgb(19_78_64/20%)] hover:brightness-110",
  secondary:
    "bg-[var(--raised)] text-[var(--text)] border border-[var(--rim)] hover:bg-[var(--glass-strong)]",
  outline:
    "border border-[var(--line)] bg-[var(--inner)] text-[var(--text)] hover:bg-[var(--raised)]",
  ghost:
    "bg-transparent text-[var(--muted)] hover:bg-[var(--inner)] hover:text-[var(--text)]",
  danger:
    "bg-[linear-gradient(145deg,#b8452d,#7a2818)] text-white shadow-[0_6px_14px_rgb(164_60_39/24%)] hover:brightness-110",
};

const sizeClasses: Record<ButtonSize, string> = {
  default: "h-10 px-4 py-2 text-sm rounded-xl gap-2",
  sm: "h-8 px-3.5 py-1.5 text-xs rounded-full gap-1.5",
  md: "h-10 px-4 py-2.5 text-sm rounded-[14px] gap-2",
  lg: "h-11 px-5 py-3 text-sm rounded-full gap-2",
  icon: "size-9 rounded-full p-0",
  "icon-lg": "size-10 rounded-full p-0",
};

export function Button({
  variant = "default",
  size = "default",
  loading = false,
  icon,
  children,
  className,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        "inline-flex shrink-0 cursor-pointer items-center justify-center font-medium transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50",
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...rest}
    >
      {loading ? (
        <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        icon
      )}
      {children}
    </button>
  );
}
