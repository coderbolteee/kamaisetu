import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

export function BgFolderVector({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 88 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path
        d="M6 16C6 10.4772 10.4772 6 16 6H31.1716C33.8237 6 36.3673 7.05357 38.2426 8.92893L42.4853 13.1716C43.2354 13.9217 44.2528 14.3431 45.3137 14.3431H72C77.5228 14.3431 82 18.8203 82 24.3431V64C82 69.5228 77.5228 74 72 74H16C10.4772 74 6 69.5228 6 64V16Z"
        fill="var(--cat-1)"
        fillOpacity="0.16"
        stroke="var(--edge-hi)"
        strokeWidth="1.5"
      />
      <rect
        x="10"
        y="22"
        width="68"
        height="48"
        rx="10"
        fill="var(--glass-strong)"
        stroke="var(--edge)"
        strokeWidth="1.2"
      />
    </svg>
  );
}

export function DashboardFolderPlusIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 10v6" />
      <path d="M9 13h6" />
      <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
    </svg>
  );
}

export function DashboardVideoIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <polygon points="6 3 20 12 6 21 6 3" />
    </svg>
  );
}

export function DashboardImagesIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M18 22H4a2 2 0 0 1-2-2V6" />
      <path d="m22 13-1.296-1.296a2.41 2.41 0 0 0-3.408 0L11 18" />
      <circle cx="12" cy="8" r="2" />
      <rect width="16" height="16" x="6" y="2" rx="2" />
    </svg>
  );
}

export function FigGraduationIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" />
      <path d="M22 10v6" />
      <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />
    </svg>
  );
}

export function FigLightbulbIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
      <path d="M9 18h6" />
      <path d="M10 22h4" />
    </svg>
  );
}

export function FigPlayIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <circle cx="12" cy="12" r="10" />
      <polygon points="10 8 16 12 10 16 10 8" />
    </svg>
  );
}

export function FigSparkleIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
    </svg>
  );
}

export function InspireOneIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" {...props}>
      <rect x="3" y="3" width="22" height="22" rx="7" fill="var(--cat-1)" fillOpacity="0.18" />
      <path d="M10 18.5 14 9.5l4 9-4-2-4 2Z" stroke="var(--cat-1)" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

export function InspireTwoIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" {...props}>
      <rect x="3" y="3" width="22" height="22" rx="7" fill="var(--mint)" fillOpacity="0.18" />
      <path d="M9.5 14.5 12.5 17.5 18.5 10.5" stroke="var(--mint)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function InspireThreeIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" {...props}>
      <rect x="3" y="3" width="22" height="22" rx="7" fill="var(--cat-4)" fillOpacity="0.2" />
      <circle cx="14" cy="14" r="4.5" stroke="var(--cat-4)" strokeWidth="1.9" />
    </svg>
  );
}

export function InspireFourIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" {...props}>
      <rect x="3" y="3" width="22" height="22" rx="7" fill="var(--coral)" fillOpacity="0.2" />
      <path d="M9 18v-4m5 4V10m5 8v-6" stroke="var(--coral)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
