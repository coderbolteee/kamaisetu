import gsap from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { MorphSVGPlugin } from "gsap/MorphSVGPlugin";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(DrawSVGPlugin, MorphSVGPlugin, MotionPathPlugin);
}

export function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduce(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return reduce;
}

export function useChromiumLiquid(): boolean {
  const [liquid, setLiquid] = useState(false);
  useEffect(() => {
    const ua = (navigator as Navigator & { userAgentData?: { brands: Array<{ brand: string }> } })
      .userAgentData;
    setLiquid(Boolean(ua && ua.brands.some((b) => /Chromium/.test(b.brand))));
  }, []);
  return liquid;
}

/**
 * Hidden SVG displacement filter used by `.ixd.liquid .glass-liquid`
 * for real-time liquid glass refraction.
 */
export function LiquidTurbulenceFilter() {
  return (
    <svg
      width="0"
      height="0"
      style={{ position: "absolute", pointerEvents: "none" }}
      aria-hidden="true"
      focusable="false"
    >
      <filter id="ixd-liquid" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.006 0.01"
          numOctaves={2}
          seed={11}
          result="noise"
        />
        <feGaussianBlur in="noise" stdDeviation={2.5} result="soft" />
        <feDisplacementMap
          in="SourceGraphic"
          in2="soft"
          scale={34}
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>
    </svg>
  );
}

/**
 * Attaches GSAP 3D perspective tilt + cursor radial spotlight (--mx, --my)
 * matching `.ixd .card` in InsightsDashboard.
 */
export function useLiquidTilt(maxTilt = 2.5, reduceMotion = false) {
  const ref = useRef<HTMLDivElement | null>(null);
  const rxRef = useRef<((v: number) => void) | null>(null);
  const ryRef = useRef<((v: number) => void) | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    gsap.set(el, { transformPerspective: 1000 });
    rxRef.current = gsap.quickTo(el, "rotationX", { duration: 0.6, ease: "power3.out" });
    ryRef.current = gsap.quickTo(el, "rotationY", { duration: 0.6, ease: "power3.out" });
  }, []);

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const el = ref.current;
      if (!el) return;
      const b = el.getBoundingClientRect();
      const x = e.clientX - b.left;
      const y = e.clientY - b.top;
      el.style.setProperty("--mx", `${x}px`);
      el.style.setProperty("--my", `${y}px`);
      if (!reduceMotion && maxTilt > 0) {
        rxRef.current?.((0.5 - y / b.height) * maxTilt);
        ryRef.current?.((x / b.width - 0.5) * maxTilt);
      }
    },
    [maxTilt, reduceMotion]
  );

  const onPointerLeave = useCallback(() => {
    if (maxTilt > 0) {
      rxRef.current?.(0);
      ryRef.current?.(0);
    }
  }, [maxTilt]);

  return { ref, onPointerMove, onPointerLeave };
}

/**
 * Runs the signature GSAP 3D entrance choreography across `.ixd-hero`, `.tile`, and `.card`
 * whenever `triggerKey` changes.
 */
export function LiquidPageEntrance({
  children,
  triggerKey,
  className = "",
}: {
  children: ReactNode;
  triggerKey?: string;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host || reduceMotion) return;
    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(host);
      const tl = gsap.timeline();
      const headers = q("[data-ixd-header]");
      const tiles = q(".ixd-tile-anim");
      const cards = q(".ixd-card-anim");
      if (headers.length) {
        tl.from(headers, { y: -14, opacity: 0, duration: 0.55, ease: "power3.out" }, 0.04);
      }
      if (tiles.length) {
        tl.from(
          tiles,
          {
            rotationX: -48,
            y: 44,
            opacity: 0,
            transformOrigin: "50% 100%",
            duration: 0.85,
            ease: "power3.out",
            stagger: 0.07,
          },
          0.08
        );
      }
      if (cards.length) {
        tl.from(
          cards,
          {
            rotationX: 18,
            y: 56,
            scale: 0.96,
            opacity: 0,
            transformOrigin: "50% 0%",
            duration: 0.95,
            ease: "power3.out",
            stagger: 0.09,
          },
          0.16
        );
      }
    }, host);
    return () => ctx.revert();
  }, [triggerKey, reduceMotion]);

  return (
    <div ref={hostRef} className={className}>
      {children}
    </div>
  );
}

/**
 * Elastic sliding pill control matching `.ixd .seg` + GSAP elastic.out(1, .6) stretch.
 */
export interface ElasticOption<T extends string> {
  value: T;
  label: string;
}

export function ElasticSegmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = "",
}: {
  options: Array<ElasticOption<T>>;
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  className?: string;
}) {
  const segRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const prevRef = useRef<T>(value);
  const reduceMotion = useReducedMotion();

  const syncPill = useCallback(
    (animateFrom?: T) => {
      const seg = segRef.current;
      const pill = pillRef.current;
      if (!seg || !pill) return;
      const toBtn = seg.querySelector<HTMLButtonElement>(`[data-seg="${value}"]`);
      if (!toBtn) return;
      if (!animateFrom || animateFrom === value || reduceMotion) {
        gsap.set(pill, { x: toBtn.offsetLeft, width: toBtn.offsetWidth, scaleY: 1 });
        return;
      }
      const fromBtn = seg.querySelector<HTMLButtonElement>(`[data-seg="${animateFrom}"]`);
      if (!fromBtn) {
        gsap.set(pill, { x: toBtn.offsetLeft, width: toBtn.offsetWidth, scaleY: 1 });
        return;
      }
      const left = Math.min(fromBtn.offsetLeft, toBtn.offsetLeft);
      const right = Math.max(
        fromBtn.offsetLeft + fromBtn.offsetWidth,
        toBtn.offsetLeft + toBtn.offsetWidth
      );
      gsap
        .timeline({ defaults: { overwrite: "auto" } })
        .to(pill, {
          x: left,
          width: right - left,
          scaleY: 0.86,
          duration: 0.18,
          ease: "power2.in",
        })
        .to(pill, {
          x: toBtn.offsetLeft,
          width: toBtn.offsetWidth,
          scaleY: 1,
          duration: 0.6,
          ease: "elastic.out(1, 0.6)",
        });
    },
    [value, reduceMotion]
  );

  useLayoutEffect(() => {
    syncPill(prevRef.current);
    prevRef.current = value;
  }, [value, syncPill]);

  useEffect(() => {
    const seg = segRef.current;
    if (!seg) return;
    const ro = new ResizeObserver(() => syncPill());
    ro.observe(seg);
    document.fonts?.ready.then(() => syncPill());
    return () => ro.disconnect();
  }, [syncPill]);

  return (
    <div ref={segRef} className={`seg glass ${className}`} role="group" aria-label={ariaLabel}>
      <span ref={pillRef} className="pill" aria-hidden="true" />
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          data-seg={opt.value}
          aria-pressed={value === opt.value}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

/**
 * GSAP count-up value tween matching `countTo` in InsightsDashboard.
 */
export function AnimatedNumber({
  value,
  format = (n) => Math.round(n).toLocaleString("en-US"),
  className = "",
}: {
  value: number;
  format?: (v: number) => string;
  className?: string;
}) {
  const spanRef = useRef<HTMLSpanElement>(null);
  const stateRef = useRef({ v: 0 });
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const node = spanRef.current;
    if (!node) return;
    if (reduceMotion) {
      stateRef.current.v = value;
      node.textContent = format(value);
      return;
    }
    const tween = gsap.to(stateRef.current, {
      v: value,
      duration: 1.05,
      ease: "power3.out",
      overwrite: true,
      onUpdate: () => {
        node.textContent = format(stateRef.current.v);
      },
    });
    return () => {
      tween.kill();
    };
  }, [value, format, reduceMotion]);

  return (
    <span ref={spanRef} className={className}>
      {format(value)}
    </span>
  );
}

/**
 * DrawSVG animated sparkline matching InsightsDashboard's KPI tile sparklines.
 */
export function LiquidSparkline({
  values,
  color = "var(--cat-1)",
  className = "",
}: {
  values: number[];
  color?: string;
  className?: string;
}) {
  const pathRef = useRef<SVGPathElement>(null);
  const dotRef = useRef<SVGCircleElement>(null);
  const reduceMotion = useReducedMotion();

  const W = 200;
  const H = 34;
  const pts = values.length >= 2 ? values : [0, values[0] ?? 0];
  const lo = Math.min(...pts);
  const hi = Math.max(...pts);
  const span = hi - lo || 1;
  const xs = pts.map((_, i) => 2 + ((W - 8) * i) / (pts.length - 1));
  const ys = pts.map((v) => 4 + (H - 8) * (1 - (v - lo) / span));

  let d = `M${xs[0].toFixed(2)},${ys[0].toFixed(2)}`;
  for (let i = 0; i < xs.length - 1; i++) {
    const mx = (xs[i] + xs[i + 1]) / 2;
    d += ` C${mx.toFixed(2)},${ys[i].toFixed(2)} ${mx.toFixed(2)},${ys[i + 1].toFixed(2)} ${xs[i + 1].toFixed(2)},${ys[i + 1].toFixed(2)}`;
  }

  useEffect(() => {
    const p = pathRef.current;
    const dot = dotRef.current;
    if (!p || !dot || reduceMotion) return;
    const t1 = gsap.fromTo(
      p,
      { drawSVG: "0%" },
      {
        drawSVG: "100%",
        duration: 1.1,
        ease: "power2.inOut",
        onComplete: () => {
          p.style.strokeDasharray = "";
          p.style.strokeDashoffset = "";
        },
      }
    );
    const t2 = gsap.from(dot, {
      scale: 0,
      transformOrigin: "50% 50%",
      duration: 0.4,
      delay: 0.9,
      ease: "back.out(3)",
    });
    return () => {
      t1.kill();
      t2.kill();
    };
  }, [d, reduceMotion]);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={`block h-[34px] w-full overflow-visible ${className}`}
      aria-hidden="true"
    >
      <path
        ref={pathRef}
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        ref={dotRef}
        cx={xs[xs.length - 1]}
        cy={ys[ys.length - 1]}
        r={3.5}
        fill={color}
        stroke="var(--ring)"
        strokeWidth={2}
      />
    </svg>
  );
}

/**
 * DrawSVG animated radial ring gauge matching Total Visitors & November Goal in InsightsDashboard.
 */
export function LiquidRingGauge({
  percent,
  label,
  sublabel,
  color = "var(--cat-1)",
}: {
  percent: number;
  label: string;
  sublabel: string;
  color?: string;
}) {
  const ringsRef = useRef<SVGGElement>(null);
  const reduceMotion = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));

  useEffect(() => {
    const g = ringsRef.current;
    if (!g || reduceMotion) return;
    const circles = g.querySelectorAll("circle");
    const t = gsap.fromTo(
      circles,
      { drawSVG: "0%" },
      { drawSVG: `0% ${clamped}%`, duration: 1.35, ease: "power3.inOut" }
    );
    return () => {
      t.kill();
    };
  }, [clamped, reduceMotion]);

  return (
    <div className="relative mx-auto w-[156px]">
      <svg viewBox="0 0 124 130" className="block w-full overflow-visible" aria-hidden="true">
        <circle
          cx="62"
          cy="66"
          r="50"
          fill="none"
          strokeWidth="13"
          style={{ stroke: color, opacity: 0.12 }}
        />
        <circle
          cx="62"
          cy="62"
          r="50"
          fill="none"
          strokeWidth="13"
          style={{ stroke: color, opacity: 0.16 }}
        />
        <g ref={ringsRef}>
          <circle
            cx="62"
            cy="66"
            r="50"
            fill="none"
            strokeWidth="13"
            strokeLinecap="round"
            transform="rotate(-90 62 66)"
            style={{ stroke: color }}
          />
          <circle
            cx="62"
            cy="66"
            r="50"
            fill="none"
            strokeWidth="13"
            strokeLinecap="round"
            transform="rotate(-90 62 66)"
            stroke="#000"
            opacity="0.28"
          />
          <circle
            cx="62"
            cy="62"
            r="50"
            fill="none"
            strokeWidth="13"
            strokeLinecap="round"
            transform="rotate(-90 62 62)"
            style={{ stroke: color }}
          />
          <circle
            cx="62"
            cy="62"
            r="54.5"
            fill="none"
            strokeWidth="2"
            strokeLinecap="round"
            transform="rotate(-90 62 62)"
            stroke="#fff"
            opacity="0.55"
          />
        </g>
      </svg>
      <div className="absolute inset-0 bottom-1.5 grid place-content-center text-center">
        <strong className="text-[26px] font-bold tracking-tight leading-none">{label}</strong>
        <small className="mt-1 text-[11px]" style={{ color: "var(--muted)" }}>
          {sublabel}
        </small>
      </div>
    </div>
  );
}
