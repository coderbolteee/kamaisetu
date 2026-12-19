const SENSITIVE_KEYS = [
  "email",
  "phone",
  "password",
  "token",
  "access_token",
  "gross_paise",
  "amount_paise",
  "operating_profit_paise",
  "net_hourly_paise",
  "payout_paise",
];

export function scrubSensitiveData(payload: Record<string, unknown>): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(payload)) {
    const low = k.toLowerCase();
    if (SENSITIVE_KEYS.some((sk) => low.includes(sk))) {
      cleaned[k] = "[REDACTED]";
    } else if (v && typeof v === "object" && !Array.isArray(v)) {
      cleaned[k] = scrubSensitiveData(v as Record<string, unknown>);
    } else {
      cleaned[k] = v;
    }
  }
  return cleaned;
}

export function isAnalyticsAllowed(): boolean {
  const key = import.meta.env.VITE_ANALYTICS_KEY as string | undefined;
  if (!key || !key.trim()) return false;
  try {
    return localStorage.getItem("kamaisetu_analytics_consent") === "1";
  } catch {
    return false;
  }
}

export function trackPageView(path: string): void {
  if (!isAnalyticsAllowed()) return;
  // Privacy-friendly pageview only: no user IDs, no earnings, no query params
  const cleanPath = path.split("?")[0];
  try {
    const w = window as unknown as { plausible?: (ev: string, opts?: unknown) => void };
    if (typeof w.plausible === "function") {
      w.plausible("pageview", { props: { route: cleanPath } });
    }
  } catch {
    // ignore analytics errors
  }
}

export function reportErrorSafely(err: unknown, context: Record<string, unknown> = {}): void {
  const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined;
  if (!dsn || !dsn.trim()) return;
  const scrubbed = scrubSensitiveData(context);
  // Only dispatch when VITE_SENTRY_DSN is explicitly configured
  try {
    const w = window as unknown as {
      Sentry?: { captureException: (e: unknown, ctx?: unknown) => void };
    };
    if (w.Sentry?.captureException) {
      w.Sentry.captureException(err, { extra: scrubbed });
    }
  } catch {
    // ignore error reporting failures
  }
}
