import { MotionConfig } from "framer-motion";
import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { LiquidShell } from "./components/LiquidShell";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Card, Skeleton, ToastProvider } from "./components/ui";
import GlassyDashboardDemo from "./components/ui/glassy-dashboard-demo";
import { InsightsDashboard } from "./components/ui/liquid-glass-insights-dashboard";
import { AccessibilityProvider } from "./context/AccessibilityContext";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider, useTheme } from "./context/ThemeContext";
import { SUPPORTED_LANGUAGES, getTranslations, type SupportedLang } from "./i18n";
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
} from "./pages/AuthPages";
import { EarningsPage } from "./pages/EarningsPage";
import { ExpensesPage } from "./pages/ExpensesPage";
import { LandingScreen } from "./pages/LandingScreen";
import { OnboardingPage } from "./pages/OnboardingPage";
import { OrderCheckPage } from "./pages/OrderCheckPage";
import { ProfilePage } from "./pages/ProfilePage";
import { SettingsPage } from "./pages/SettingsPage";
import { PrivacyCentrePage } from "./pages/PrivacyCentrePage";
import { ReferralsPage } from "./pages/ReferralsPage";
import { AwarenessPage } from "./pages/AwarenessPage";
import { SahayakPage } from "./pages/SahayakPage";
import { NotFoundPage, PrivacyPolicyPage, TermsPage } from "./pages/LegalAndErrorPages";
import { trackPageView } from "./lib/telemetry";

// Lazy-load heavier chart & map routes for faster initial load on mobile
const DashboardPage = lazy(() =>
  import("./pages/DashboardPage").then((m) => ({ default: m.DashboardPage }))
);
const LeakDetectorPage = lazy(() =>
  import("./pages/LeakDetectorPage").then((m) => ({ default: m.LeakDetectorPage }))
);
const HeatmapPage = lazy(() =>
  import("./pages/HeatmapPage").then((m) => ({ default: m.HeatmapPage }))
);
const EvSimulatorPage = lazy(() =>
  import("./pages/EvSimulatorPage").then((m) => ({ default: m.EvSimulatorPage }))
);
const ReportsPage = lazy(() =>
  import("./pages/ReportsPage").then((m) => ({ default: m.ReportsPage }))
);
const AssistantPage = lazy(() =>
  import("./pages/AssistantPage").then((m) => ({ default: m.AssistantPage }))
);

function RouteFallback() {
  return (
    <Card size="standard">
      <Skeleton className="h-8 w-1/3" />
      <Skeleton className="mt-4 h-48 w-full" />
    </Card>
  );
}

function detectDefaultLang(): SupportedLang {
  try {
    const saved = localStorage.getItem("kamaisetu_lang") as SupportedLang | null;
    if (saved && SUPPORTED_LANGUAGES.some((l) => l.code === saved)) return saved;
    if (typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("hi")) {
      return "hi";
    }
  } catch {
    // ignore
  }
  return "en";
}

export function AppContent() {
  const [lang, setLang] = useState<SupportedLang>(detectDefaultLang);
  const { theme } = useTheme();
  const t = getTranslations(lang);
  const location = useLocation();

  useEffect(() => {
    trackPageView(location.pathname);
  }, [location.pathname]);

  const handleSetLang = (next: SupportedLang) => {
    setLang(next);
    try {
      localStorage.setItem("kamaisetu_lang", next);
    } catch {
      // ignore
    }
  };

  return (
    <Routes>
      <Route path="/glassy-dashboard" element={<GlassyDashboardDemo />} />
      <Route
        path="*"
        element={
          <LiquidShell t={t} lang={lang} onSelectLang={handleSetLang}>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<LandingScreen t={t} lang={lang} onSelectLang={handleSetLang} />} />
          <Route path="/login" element={<LoginPage t={t} />} />
          <Route path="/register" element={<RegisterPage t={t} />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage t={t} />} />
          <Route path="/reset-password" element={<ResetPasswordPage t={t} />} />
          <Route
            path="/onboarding"
            element={<OnboardingPage t={t} lang={lang} onLangChange={handleSetLang} />}
          />
          <Route path="/dashboard" element={<DashboardPage t={t} />} />
          <Route path="/earnings" element={<EarningsPage t={t} />} />
          <Route path="/expenses" element={<ExpensesPage t={t} />} />
          <Route path="/order-check" element={<OrderCheckPage t={t} />} />
          <Route path="/leak-detector" element={<LeakDetectorPage t={t} />} />
          <Route path="/heatmap" element={<HeatmapPage t={t} />} />
          <Route path="/ev-simulator" element={<EvSimulatorPage t={t} />} />
          <Route path="/reports" element={<ReportsPage t={t} />} />
          <Route path="/assistant" element={<AssistantPage t={t} />} />
          <Route path="/privacy-centre" element={<PrivacyCentrePage t={t} />} />
          <Route path="/referrals" element={<ReferralsPage t={t} />} />
          <Route path="/awareness" element={<AwarenessPage t={t} />} />
          <Route path="/sahayak" element={<SahayakPage t={t} />} />
          <Route
            path="/settings"
            element={
              <SettingsPage
                t={t}
                lang={lang}
                onSelectLang={handleSetLang}
              />
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage t={t} onLangChange={handleSetLang} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/insights"
            element={
              <div className="-mx-5 -mt-4 overflow-hidden rounded-[28px]">
                <InsightsDashboard theme={theme} brand="KamaiSetu Insights" />
              </div>
            }
          />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </LiquidShell>
        }
      />
    </Routes>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AccessibilityProvider>
          <ToastProvider>
            <BrowserRouter>
              <AuthProvider>
                <ErrorBoundary>
                  <AppContent />
                </ErrorBoundary>
              </AuthProvider>
            </BrowserRouter>
          </ToastProvider>
        </AccessibilityProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
