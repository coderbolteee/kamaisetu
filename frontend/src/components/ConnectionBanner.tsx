import { AlertCircle, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  fetchHealth,
  resolveApiBaseUrl,
  setGlobalConnectionError,
  subscribeConnectionError,
} from "../lib/api";

export function ConnectionBanner({ retryLabel = "Retry" }: { retryLabel?: string }) {
  const location = useLocation();
  const [connError, setConnError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    const unsub = subscribeConnectionError(setConnError);
    const { error: cfgErr } = resolveApiBaseUrl();
    if (cfgErr) {
      setGlobalConnectionError(cfgErr);
    }
    return unsub;
  }, []);

  // Landing page and its live demo must work without the backend
  if (location.pathname === "/" || !connError) {
    return null;
  }

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await fetchHealth();
      setGlobalConnectionError(null);
      window.dispatchEvent(new CustomEvent("kamaisetu:retry"));
    } catch {
      // keep friendly error banner visible
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div
      role="alert"
      className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E63946]/40 bg-[#E63946]/10 px-4 py-3 text-sm text-[#14213D] dark:text-white"
    >
      <div className="flex items-center gap-2.5">
        <AlertCircle className="h-5 w-5 shrink-0 text-[#E63946]" />
        <span className="font-medium">{connError}</span>
      </div>
      <button
        type="button"
        onClick={() => void handleRetry()}
        disabled={retrying}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#14213D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1e325c] disabled:opacity-50 dark:bg-[#20C997] dark:text-[#14213D]"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${retrying ? "animate-spin" : ""}`} />
        <span>{retryLabel}</span>
      </button>
    </div>
  );
}
