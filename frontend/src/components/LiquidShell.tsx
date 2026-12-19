import gsap from "gsap";
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  Bot,
  Calculator,
  Camera,
  FileText,
  Fuel,
  Gauge,
  HandHelping,
  Languages,
  LayoutDashboard,
  Lock,
  LogIn,
  MapPin,
  Moon,
  MoreHorizontal,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  User,
  Users,
  Volume2,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LiquidTurbulenceFilter,
  useChromiumLiquid,
  useReducedMotion,
} from "./ui/liquid-glass";
import { useTheme } from "../context/ThemeContext";
import { SUPPORTED_LANGUAGES, getSpeechLocale, type SupportedLang } from "../i18n";
import type { TranslationKeys } from "../i18n/en";
import { speakText } from "../lib/speech";
import { ConnectionBanner } from "./ConnectionBanner";

export function LiquidShell({
  t,
  lang = "en",
  onSelectLang,
  children,
}: {
  t: TranslationKeys;
  lang?: SupportedLang;
  onSelectLang?: (lang: SupportedLang) => void;
  children: ReactNode;
}) {
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const liquid = useChromiumLiquid();

  const [moreOpen, setMoreOpen] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const moreBtnRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  const primaryTabs = [
    { path: "/dashboard", label: t.nav.dashboard, icon: Gauge },
    { path: "/order-check", label: t.nav.orderCheck, icon: Calculator },
    { path: "/earnings", label: t.nav.earnings, icon: Camera },
    { path: "/expenses", label: "Expenses", icon: Fuel },
  ];

  const moreItems = [
    { path: "/leak-detector", label: t.nav.leakDetector, desc: t.screens.leakDetector.subtitle, icon: Activity },
    { path: "/ev-simulator", label: t.nav.evSimulator, desc: t.screens.evSimulator.subtitle, icon: Fuel },
    { path: "/heatmap", label: t.nav.heatmap, desc: t.screens.heatmap.subtitle, icon: MapPin },
    { path: "/reports", label: t.nav.reports, desc: t.screens.reports.subtitle, icon: FileText },
    { path: "/assistant", label: t.nav.assistant, desc: t.screens.assistant.subtitle, icon: Bot },
    { path: "/insights", label: t.nav.insights, desc: "Full 4-page Liquid Glass GSAP Showcase", icon: Sparkles },
    { path: "/glassy-dashboard", label: "Glassy Dashboard", desc: "Spatial frosted glass analytics workspace", icon: LayoutDashboard },
    { path: "/privacy-centre", label: "Privacy Centre", desc: "Consent toggles, data export & deletion", icon: ShieldCheck },
    { path: "/referrals", label: "Invite Friends", desc: "Share your personal invite link", icon: Users },
    { path: "/awareness", label: "Asli Kamai Guide", desc: "Gross vs real take-home explainer", icon: BookOpen },
    { path: "/sahayak", label: "Sahayak Helper", desc: "Assisted onboarding & QR flyer PDF", icon: HandHelping },
    { path: "/onboarding", label: t.screens.onboarding.title, desc: t.screens.onboarding.subtitle, icon: SlidersHorizontal },
    { path: "/profile", label: t.nav.profile, desc: "Rider profile & account", icon: User },
    { path: "/settings", label: t.nav.settings, desc: "Theme, language & privacy", icon: Settings },
    { path: "/login", label: t.nav.login, desc: "Switch or sign in to account", icon: LogIn },
  ];

  const activeKey = primaryTabs.some((tab) => tab.path === location.pathname)
    ? location.pathname
    : moreItems.some((m) => m.path === location.pathname)
      ? "more"
      : location.pathname === "/"
        ? "brand"
        : "more";

  const placePill = useCallback(
    (stretchFrom?: HTMLElement | null) => {
      const tabs = tabsRef.current;
      const pill = pillRef.current;
      if (!tabs || !pill) return;
      if (activeKey === "brand") {
        gsap.set(pill, { opacity: 0 });
        return;
      }
      const to = tabs.querySelector<HTMLElement>(`[data-tab="${activeKey}"]`);
      if (!to) {
        gsap.set(pill, { opacity: 0 });
        return;
      }
      gsap.set(pill, { opacity: 1 });
      if (!stretchFrom || reduceMotion) {
        gsap.set(pill, { x: to.offsetLeft, width: to.offsetWidth, scaleY: 1 });
        return;
      }
      const left = Math.min(stretchFrom.offsetLeft, to.offsetLeft);
      const right = Math.max(
        stretchFrom.offsetLeft + stretchFrom.offsetWidth,
        to.offsetLeft + to.offsetWidth
      );
      gsap
        .timeline({ defaults: { overwrite: "auto" } })
        .to(pill, { x: left, width: right - left, scaleY: 0.86, duration: 0.18, ease: "power2.in" })
        .to(pill, { x: to.offsetLeft, width: to.offsetWidth, scaleY: 1, duration: 0.6, ease: "elastic.out(1, .6)" });
    },
    [activeKey, reduceMotion]
  );

  const prevKeyRef = useRef(activeKey);
  useLayoutEffect(() => {
    const tabs = tabsRef.current;
    const from =
      prevKeyRef.current !== activeKey && prevKeyRef.current !== "brand"
        ? tabs?.querySelector<HTMLElement>(`[data-tab="${prevKeyRef.current}"]`)
        : null;
    placePill(from);
    prevKeyRef.current = activeKey;
  }, [activeKey, placePill]);

  useEffect(() => {
    const tabs = tabsRef.current;
    if (!tabs) return;
    const ro = new ResizeObserver(() => placePill());
    ro.observe(tabs);
    document.fonts?.ready.then(() => placePill());
    return () => ro.disconnect();
  }, [placePill]);

  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const menu = moreRef.current;
    if (menu && !reduceMotion) {
      gsap.fromTo(
        menu,
        { opacity: 0, y: -8, scale: 0.95, filter: "blur(8px)" },
        { opacity: 1, y: 0, scale: 1, filter: "blur(0px)", duration: 0.35, ease: "back.out(1.6)" }
      );
      gsap.fromTo(
        menu.querySelectorAll("[role=menuitem]"),
        { opacity: 0, x: 10 },
        { opacity: 1, x: 0, duration: 0.28, stagger: 0.03, delay: 0.04 }
      );
    }
    const down = (e: PointerEvent) => {
      if (!menu?.contains(e.target as Node) && !moreBtnRef.current?.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMoreOpen(false);
        moreBtnRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [moreOpen, reduceMotion]);

  const isStandaloneInsights = location.pathname === "/insights";
  const studioPhoto =
    "https://cdn.21st.dev/assets/mirror/ea/ea9270b3b7246283219ac52fa77a1213e9d1efb285d76348d3620609ba6cefa7.jpg";

  return (
    <div
      className={`ixd${liquid ? " liquid" : ""}${reduceMotion ? " reduce" : ""}`}
      data-theme={theme}
    >
      <LiquidTurbulenceFilter />
      <img
        className="ixd-bg-photo"
        src={studioPhoto}
        alt=""
        aria-hidden="true"
      />
      <div className="ixd-backdrop" aria-hidden="true" />

      <div className="page">
        <header className="ixd-top">
          <Link to="/" className="brand mr-auto">
            <img
              src="/logo.jpg"
              alt="KamaiSetu Logo"
              className="h-9 w-9 shrink-0 rounded-xl border border-[var(--line)] object-cover shadow-sm"
            />
            <span className="grid leading-tight">
              <span>{t.brand.name}</span>
              <small
                className="text-[10px] font-medium normal-case tracking-normal"
                style={{ color: "var(--muted)" }}
              >
                Workspace
              </small>
            </span>
          </Link>

          <nav className="ixd-nav" aria-label="Main navigation">
            <div className="tabs" ref={tabsRef}>
              <span className="pill" ref={pillRef} aria-hidden="true" />
              {primaryTabs.map((tab) => {
                const Icon = tab.icon;
                const current = location.pathname === tab.path;
                return (
                  <Link
                    key={tab.path}
                    to={tab.path}
                    data-tab={tab.path}
                    aria-current={current ? "page" : undefined}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{tab.label}</span>
                  </Link>
                );
              })}
              <button
                ref={moreBtnRef}
                type="button"
                data-tab="more"
                aria-haspopup="menu"
                aria-expanded={moreOpen}
                aria-controls={menuId}
                aria-current={activeKey === "more" ? "page" : undefined}
                onClick={() => setMoreOpen((o) => !o)}
              >
                <MoreHorizontal className="h-4 w-4" />
                <span>More</span>
              </button>
            </div>

            {moreOpen && (
              <div
                className="ixd-more max-h-[72vh] overflow-y-auto"
                id={menuId}
                ref={moreRef}
                role="menu"
                aria-label="All tools & options"
              >
                <div className="mb-1 flex items-center justify-between px-2.5 py-1.5">
                  <b className="text-sm">All Tools & Options</b>
                  <button
                    type="button"
                    aria-label="Close menu"
                    onClick={() => setMoreOpen(false)}
                    className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg hover:bg-[var(--inner)]"
                    style={{ color: "var(--muted)" }}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="space-y-0.5">
                  {moreItems.map((item) => {
                    const Icon = item.icon;
                    const active = location.pathname === item.path;
                    return (
                      <button
                        key={item.path}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreOpen(false);
                          navigate(item.path);
                        }}
                        className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-[var(--inner)]"
                        style={
                          active
                            ? { background: "var(--raised)", boxShadow: "inset 0 0 0 1px var(--line)" }
                            : undefined
                        }
                      >
                        <span
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px]"
                          style={{
                            background: "var(--inner)",
                            boxShadow: "inset 0 0 0 1px var(--line)",
                            color: "var(--mint)",
                          }}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="grid min-w-0">
                          <b className="truncate text-[13px] font-bold">{item.label}</b>
                          <small className="truncate text-[11px]" style={{ color: "var(--muted)" }}>
                            {item.desc}
                          </small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </nav>

          <div className="flex items-center gap-2">
            {onSelectLang && (
              <label className="hidden items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--inner)] px-2.5 py-1 text-xs font-semibold sm:inline-flex">
                <Languages className="h-3.5 w-3.5 text-[var(--mint)]" />
                <select
                  aria-label="Language"
                  value={lang}
                  onChange={(e) => onSelectLang(e.target.value as SupportedLang)}
                  className="bg-transparent text-xs font-semibold outline-none"
                >
                  {SUPPORTED_LANGUAGES.map((item) => (
                    <option key={item.code} value={item.code} className="text-black">
                      {item.nativeLabel}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button
              type="button"
              className="icon-btn"
              aria-label="Listen to this screen"
              onClick={() => {
                const heading = document.querySelector("main h1")?.textContent || t.brand.name;
                speakText(`${heading}. ${t.brand.tagline}`, getSpeechLocale(lang));
              }}
            >
              <Volume2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label={theme === "dark" ? "Switch to light glass theme" : "Switch to dark glass theme"}
              onClick={toggleTheme}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <ConnectionBanner retryLabel={t.health.retry} />

        <main className={isStandaloneInsights ? "" : "ixd-stage ixd-view"}>
          {["/dashboard", "/earnings", "/expenses", "/reports"].includes(location.pathname) && (
            <div className="mb-3 flex justify-end">
              <Link
                to="/privacy-centre"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--mint)]/40 bg-[var(--inner)] px-3 py-1 text-xs font-semibold"
                style={{ color: "var(--mint)" }}
              >
                <Lock className="h-3 w-3" />
                <span>Private &amp; Locked</span>
              </Link>
            </div>
          )}
          {children}
        </main>

        <footer className="ixd-footer">
          <span>{t.brand.name} · {t.brand.tagline}</span>
          <a
            href="https://unsplash.com/photos/e0oJLc5FYsg"
            target="_blank"
            rel="noreferrer"
          >
            Photo by GoodLifeConstruction
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </footer>
      </div>
    </div>
  );
}
