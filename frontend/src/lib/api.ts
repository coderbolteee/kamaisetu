export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  environment: string;
  timestamp: string;
}

export interface RiderProfile {
  user_id: string;
  email: string;
  full_name: string;
  city: string;
  preferred_language: "en" | "hi";
  onboarding_completed: boolean;
  updated_at: string;
}

export interface PlatformItem {
  id: string;
  slug: string;
  name: string;
  is_active: boolean;
  sort_order: number;
}

export const FRIENDLY_CONNECTION_ERROR =
  "Server se connect nahi ho paya. Dobara koshish karein / Could not reach the server. Try again.";
export const FRIENDLY_CONFIG_ERROR =
  "Server ka pata (VITE_API_BASE_URL) missing ya galat hai. / API address (VITE_API_BASE_URL) is missing or invalid.";

export function resolveApiBaseUrl(
  raw: string | undefined = import.meta.env.VITE_API_BASE_URL
): { url: string | null; error: string | null } {
  const trimmed = raw?.trim().replace(/\/+$/, "") || "";
  if (!trimmed) {
    return { url: null, error: FRIENDLY_CONFIG_ERROR };
  }
  if (!/^https?:\/\/.+/i.test(trimmed)) {
    return { url: null, error: FRIENDLY_CONFIG_ERROR };
  }
  return { url: trimmed, error: null };
}

type ConnectionListener = (errorMsg: string | null) => void;
const connectionListeners = new Set<ConnectionListener>();
let currentConnectionError: string | null = null;

export function subscribeConnectionError(listener: ConnectionListener): () => void {
  connectionListeners.add(listener);
  listener(currentConnectionError);
  return () => {
    connectionListeners.delete(listener);
  };
}

export function setGlobalConnectionError(msg: string | null): void {
  if (currentConnectionError === msg) return;
  currentConnectionError = msg;
  for (const listener of connectionListeners) {
    listener(msg);
  }
}

export function toFriendlyError(err: unknown, status?: number): string {
  if (status === 401 || status === 403) {
    return "Session khatam ho gaya hai, kripya dobara login karein. / Please sign in again.";
  }
  if (status === 404) {
    return "Yeh jaankari nahi mili. / Requested record was not found.";
  }
  if (status === 429) {
    return "Bahut zyada requests bheji gayi. Ek minute baad try karein. / Too many requests. Please wait a minute.";
  }
  if (status && status >= 500) {
    return "Server mein abhi dikkat hai. Thodi der baad koshish karein. / Server is having trouble. Please try again shortly.";
  }

  const raw = err instanceof Error ? err.message : typeof err === "string" ? err : "";
  const lower = raw.toLowerCase();

  if (
    !raw ||
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("load failed") ||
    lower.includes("err_connection") ||
    lower.includes("econnrefused")
  ) {
    return FRIENDLY_CONNECTION_ERROR;
  }

  // Strip raw technical errors / stack traces
  if (
    lower.includes("traceback") ||
    lower.includes("syntaxerror") ||
    lower.includes("typeerror") ||
    lower.includes("referenceerror") ||
    lower.includes("http ")
  ) {
    return FRIENDLY_CONNECTION_ERROR;
  }

  return raw;
}

const DEFAULT_RETRY_DELAYS_MS = [400, 800, 1600];

export async function fetchWithRetry(
  url: string,
  options: RequestInit,
  maxRetries = 3,
  delaysMs: number[] = DEFAULT_RETRY_DELAYS_MS
): Promise<Response> {
  const method = (options.method || "GET").toUpperCase();
  const attempts = method === "GET" ? Math.max(1, maxRetries) : 1;

  let lastError: unknown = null;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const response = await fetch(url, options);
      // Retry 502/503/504 transient gateway errors on GET
      if (method === "GET" && response.status >= 502 && response.status <= 504 && attempt < attempts - 1) {
        const waitMs = delaysMs[attempt] ?? delaysMs[delaysMs.length - 1] ?? 400;
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }
      return response;
    } catch (err) {
      lastError = err;
      if (attempt < attempts - 1) {
        const waitMs = delaysMs[attempt] ?? delaysMs[delaysMs.length - 1] ?? 400;
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error(FRIENDLY_CONNECTION_ERROR);
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
  config: { reportConnectionFailure?: boolean; retries?: number } = {}
): Promise<T> {
  const { url: baseUrl, error: configError } = resolveApiBaseUrl();
  if (!baseUrl || configError) {
    if (config.reportConnectionFailure !== false) {
      setGlobalConnectionError(configError || FRIENDLY_CONFIG_ERROR);
    }
    throw new Error(configError || FRIENDLY_CONFIG_ERROR);
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  let response: Response;
  try {
    response = await fetchWithRetry(
      `${baseUrl}${path}`,
      {
        ...options,
        headers: { ...headers, ...(options.headers as Record<string, string> | undefined) },
      },
      config.retries ?? 3
    );
  } catch (err) {
    const friendly = toFriendlyError(err);
    if (config.reportConnectionFailure !== false) {
      setGlobalConnectionError(friendly);
    }
    throw new Error(friendly);
  }

  setGlobalConnectionError(null);

  if (!response.ok) {
    let detail = "";
    try {
      const errData = (await response.json()) as { detail?: string };
      if (errData.detail) detail = errData.detail;
    } catch {
      // ignore non-json error body
    }
    throw new Error(toFriendlyError(detail, response.status));
  }
  return (await response.json()) as T;
}

export function fetchHealth(): Promise<HealthResponse> {
  return apiRequest<HealthResponse>("/api/health", {}, null, {
    reportConnectionFailure: false,
    retries: 1,
  });
}

export function fetchPlatforms(): Promise<{ platforms: PlatformItem[] }> {
  return apiRequest<{ platforms: PlatformItem[] }>("/api/platforms");
}

export function fetchMe(token: string): Promise<{ user: { user_id: string; email: string }; profile: RiderProfile }> {
  return apiRequest("/api/me", {}, token);
}

export function updateProfile(
  token: string,
  payload: {
    full_name: string;
    city: string;
    preferred_language: "en" | "hi";
    onboarding_completed?: boolean;
  }
): Promise<{ profile: RiderProfile }> {
  return apiRequest(
    "/api/profile",
    { method: "PUT", body: JSON.stringify(payload) },
    token
  );
}

export type VehicleType = "petrol_bike" | "electric_scooter" | "electric_bike";

export interface VehicleSettings {
  vehicle_type: VehicleType;
  petrol_mileage_km_per_l: number;
  petrol_price_paise_per_l: number;
  electricity_price_paise_per_kwh: number;
  ev_efficiency_km_per_kwh: number;
  daily_working_hours: number;
  daily_km: number;
  monthly_maintenance_paise: number;
  monthly_mobile_data_paise: number;
  working_days_per_month: number;
  min_desired_hourly_paise: number;
  updated_at?: string;
}

export interface FuelStatus {
  city: string;
  petrol_price_paise_per_l: number;
  source: "manual" | "live";
  is_live: boolean;
  last_updated_at: string;
}

export interface ProfitSummary {
  gross_paise: number;
  energy_paise: number;
  energy_source: "actual" | "estimated";
  maintenance_paise: number;
  data_paise: number;
  other_expenses_paise: number;
  total_expenses_paise: number;
  operating_profit_paise: number;
  net_hourly_paise: number | null;
  expense_pct: number;
  daily_profit_paise: number;
  monthly_projected_profit_paise: number;
  waiting_opportunity_cost_paise: number;
}

export function fetchVehicleSettings(token: string): Promise<{
  vehicle: VehicleSettings;
  language: "en" | "hi";
  onboarding_completed: boolean;
  fuel_status: FuelStatus;
}> {
  return apiRequest("/api/vehicle", {}, token);
}

export function saveVehicleSettings(
  token: string,
  payload: VehicleSettings & { language: "en" | "hi" }
): Promise<{ vehicle: VehicleSettings; daily_cost_preview: ProfitSummary }> {
  return apiRequest(
    "/api/vehicle",
    { method: "PUT", body: JSON.stringify(payload) },
    token
  );
}

export function calculatePreview(payload: {
  gross_paise: number;
  work_km: number;
  online_hours: number;
  idle_hours: number;
  vehicle: VehicleSettings & { language: "en" | "hi" };
}): Promise<{ summary: ProfitSummary }> {
  return apiRequest("/api/calculate-preview", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export type PlatformSlug = "zomato" | "swiggy" | "blinkit" | "zepto" | "rapido" | "independent";
export type EarningSource = "ocr" | "manual" | "edited";

export interface EarningRecord {
  id: string;
  user_id?: string;
  platform_slug: PlatformSlug;
  record_date: string;
  gross_paise: number;
  incentives_paise: number;
  bonuses_paise: number;
  other_payout_paise: number;
  completed_orders: number;
  source: EarningSource;
  is_demo?: boolean;
  notes: string;
}

export interface OcrUploadResponse {
  screenshot_id: string;
  is_duplicate: boolean;
  duplicate_reasons: string[];
  tesseract_available: boolean;
  extracted: {
    platform_slug: PlatformSlug;
    record_date: string;
    gross_paise: number;
    incentives_paise: number;
    bonuses_paise: number;
    other_payout_paise: number;
    completed_orders: number;
    confidence: Record<string, number>;
  };
}

export function fetchEarningsSummary(
  token: string,
  platform = "all",
  source = "all"
): Promise<{
  records: EarningRecord[];
  totals: { daily_paise: number; weekly_paise: number; monthly_paise: number; total_paise: number };
  by_platform: Record<string, number>;
}> {
  return apiRequest(
    `/api/earnings/summary/overview?platform=${encodeURIComponent(platform)}&source=${encodeURIComponent(source)}`,
    {},
    token
  );
}

export function createEarning(
  token: string,
  payload: Omit<EarningRecord, "id" | "user_id">
): Promise<{ record: EarningRecord }> {
  return apiRequest("/api/earnings", { method: "POST", body: JSON.stringify(payload) }, token);
}

export function updateEarning(
  token: string,
  id: string,
  payload: Omit<EarningRecord, "id" | "user_id" | "source">
): Promise<{ record: EarningRecord }> {
  return apiRequest(`/api/earnings/${id}`, { method: "PUT", body: JSON.stringify(payload) }, token);
}

export function deleteEarning(token: string, id: string): Promise<{ deleted: boolean }> {
  return apiRequest(`/api/earnings/${id}`, { method: "DELETE" }, token);
}

export function duplicateEarning(token: string, id: string): Promise<{ record: EarningRecord }> {
  return apiRequest(`/api/earnings/${id}/duplicate`, { method: "POST" }, token);
}

export async function uploadOcrScreenshot(
  token: string,
  file: File
): Promise<OcrUploadResponse> {
  const { url: baseUrl, error: configError } = resolveApiBaseUrl();
  if (!baseUrl || configError) {
    setGlobalConnectionError(configError || FRIENDLY_CONFIG_ERROR);
    throw new Error(configError || FRIENDLY_CONFIG_ERROR);
  }
  const form = new FormData();
  form.append("file", file);
  let res: Response;
  try {
    res = await fetchWithRetry(`${baseUrl}/api/earnings/ocr-upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
  } catch (err) {
    const friendly = toFriendlyError(err);
    setGlobalConnectionError(friendly);
    throw new Error(friendly);
  }
  setGlobalConnectionError(null);
  if (!res.ok) {
    let detail = "";
    try {
      const err = (await res.json()) as { detail?: string };
      if (err.detail) detail = err.detail;
    } catch {
      // ignore
    }
    throw new Error(toFriendlyError(detail, res.status));
  }
  return (await res.json()) as OcrUploadResponse;
}

export function confirmOcrScreenshot(
  token: string,
  payload: Omit<EarningRecord, "id" | "user_id" | "source"> & {
    screenshot_id: string;
    was_edited: boolean;
    keep_image: boolean;
  }
): Promise<{ record: EarningRecord; image_deleted: boolean }> {
  return apiRequest("/api/earnings/ocr-confirm", { method: "POST", body: JSON.stringify(payload) }, token);
}

export type ExpenseCategory = "fuel" | "charging" | "maintenance" | "data" | "other";

export interface ExpenseRecord {
  id: string;
  expense_date: string;
  category: ExpenseCategory;
  amount_paise: number;
  litres?: number;
  notes: string;
  is_demo?: boolean;
}

export interface SessionRecord {
  id: string;
  session_date: string;
  online_minutes: number;
  active_minutes: number;
  restaurant_wait_minutes: number;
  dark_store_wait_minutes: number;
  travel_without_order_minutes: number;
  work_km: number;
  empty_return_km: number;
  distance_source?: "measured" | "from_fuel" | "estimated";
  is_demo?: boolean;
}

export interface ExplanationItem {
  title: string;
  formula: string;
  source_label: string;
  is_estimate: boolean;
}

export interface DashboardResponse {
  period: "daily" | "weekly" | "monthly";
  start_date: string;
  end_date: string;
  summary: ProfitSummary;
  online_minutes: number;
  active_minutes: number;
  idle_minutes: number;
  work_km: number;
  platform_totals: Record<string, number>;
  best_platform: { platform_slug: string; gross_paise: number; is_estimate: boolean } | null;
  per_platform_profit_is_estimate: boolean;
  days_active: number;
  chart_series: Array<{
    date: string;
    label: string;
    gross_rupees: number;
    expenses_rupees: number;
    profit_rupees: number;
  }>;
  daily_card: {
    date: string;
    summary: ProfitSummary;
    online_minutes: number;
    idle_minutes: number;
    platform_totals: Record<string, number>;
    best_platform: { platform_slug: string; gross_paise: number; is_estimate: boolean } | null;
    whatsapp_status: { sent: boolean; configured: boolean; detail: string };
  };
  has_demo_data: boolean;
  explanations?: Record<string, ExplanationItem>;
  cost_breakdown?: {
    per_100_rupees: number;
    fuel_paise: number;
    maintenance_paise: number;
    data_paise: number;
    other_paise: number;
  };
  period_comparison?: {
    prev_start_date: string;
    prev_end_date: string;
    fuel_diff_paise: number;
    profit_diff_paise: number;
    profit_diff_rupees: number;
    fuel_comparison_text: string;
  };
}

export function fetchExpenses(token: string): Promise<{ records: ExpenseRecord[] }> {
  return apiRequest("/api/expenses", {}, token);
}

export function createExpense(
  token: string,
  payload: Omit<ExpenseRecord, "id" | "is_demo">
): Promise<{ record: ExpenseRecord }> {
  return apiRequest("/api/expenses", { method: "POST", body: JSON.stringify(payload) }, token);
}

export function updateExpense(
  token: string,
  id: string,
  payload: Omit<ExpenseRecord, "id" | "is_demo">
): Promise<{ record: ExpenseRecord }> {
  return apiRequest(`/api/expenses/${id}`, { method: "PUT", body: JSON.stringify(payload) }, token);
}

export function deleteExpense(token: string, id: string): Promise<{ deleted: boolean }> {
  return apiRequest(`/api/expenses/${id}`, { method: "DELETE" }, token);
}

export function fetchSessions(token: string): Promise<{ records: SessionRecord[] }> {
  return apiRequest("/api/sessions", {}, token);
}

export function createSession(
  token: string,
  payload: Omit<SessionRecord, "id" | "is_demo">
): Promise<{ record: SessionRecord }> {
  return apiRequest("/api/sessions", { method: "POST", body: JSON.stringify(payload) }, token);
}

export function deleteSession(token: string, id: string): Promise<{ deleted: boolean }> {
  return apiRequest(`/api/sessions/${id}`, { method: "DELETE" }, token);
}

export function fetchDashboard(
  token: string,
  period: "daily" | "weekly" | "monthly"
): Promise<DashboardResponse> {
  return apiRequest(`/api/dashboard?period=${period}`, {}, token);
}

export function loadDemoData(token: string): Promise<{ loaded_days: number }> {
  return apiRequest("/api/demo/load", { method: "POST" }, token);
}

export function clearDemoData(token: string): Promise<{ removed_records: number }> {
  return apiRequest("/api/demo/clear", { method: "DELETE" }, token);
}

export interface OrderCheckPayload {
  platform_slug: PlatformSlug;
  payout_paise: number;
  pickup_km: number;
  delivery_km: number;
  return_km: number;
  delivery_minutes: number;
  return_minutes: number;
  extra_cost_paise: number;
  vehicle_type: VehicleType;
  petrol_mileage_km_per_l: number;
  petrol_price_paise_per_l: number;
  electricity_price_paise_per_kwh: number;
  ev_efficiency_km_per_kwh: number;
  monthly_maintenance_paise: number;
  working_days_per_month: number;
  daily_km: number;
  min_desired_hourly_paise: number;
}

export interface OrderCheckResult {
  payout_paise: number;
  pickup_km: number;
  delivery_km: number;
  return_km: number;
  total_km: number;
  delivery_minutes: number;
  return_minutes: number;
  total_minutes: number;
  energy_cost_paise: number;
  maintenance_cost_paise: number;
  extra_cost_paise: number;
  operating_cost_paise: number;
  profit_paise: number;
  hourly_profit_paise: number | null;
  verdict: "green" | "yellow" | "red";
  reason: string;
}

export function evaluateOrderCheck(
  payload: OrderCheckPayload
): Promise<{ result: OrderCheckResult; disclaimer: string }> {
  return apiRequest("/api/order-check/evaluate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function saveOrderCheck(
  token: string,
  payload: OrderCheckPayload
): Promise<{ record: OrderCheckResult & { id: string; platform_slug: PlatformSlug; created_at: string }; result: OrderCheckResult }> {
  return apiRequest(
    "/api/order-check/save",
    { method: "POST", body: JSON.stringify(payload) },
    token
  );
}

export function fetchOrderCheckHistory(token: string): Promise<{
  records: Array<OrderCheckResult & { id: string; platform_slug: PlatformSlug; created_at: string }>;
}> {
  return apiRequest("/api/order-check/history", {}, token);
}

export interface LeakAnalysis {
  online_minutes: number;
  active_minutes: number;
  idle_minutes: number;
  unpaid_waiting_minutes: number;
  restaurant_wait_minutes: number;
  dark_store_wait_minutes: number;
  travel_without_order_minutes: number;
  work_km: number;
  empty_return_km: number;
  active_pct: number;
  idle_pct: number;
  waiting_pct: number;
  dead_mile_fuel_cost_paise: number;
  opportunity_cost_paise: number;
  hourly_rate_used_paise: number;
  hourly_rate_source: "historical" | "assumed";
  insights: string[];
}

export function fetchLeaksSummary(token: string): Promise<{
  analysis: LeakAnalysis;
  sessions: SessionRecord[];
}> {
  return apiRequest("/api/leaks/summary", {}, token);
}

export function analyzeLeakSession(
  token: string,
  payload: {
    session_date: string;
    online_minutes: number;
    active_minutes: number;
    restaurant_wait_minutes: number;
    dark_store_wait_minutes: number;
    travel_without_order_minutes: number;
    work_km: number;
    empty_return_km: number;
    save_session: boolean;
  }
): Promise<{ analysis: LeakAnalysis; session: SessionRecord | null }> {
  return apiRequest("/api/leaks/analyze", { method: "POST", body: JSON.stringify(payload) }, token);
}

export interface EvOptionBreakdown {
  option_key: "current_petrol" | "electric_scooter" | "rented_ev" | "owned_ev";
  energy_paise: number;
  rental_paise: number;
  maintenance_paise: number;
  battery_paise: number;
  total_monthly_paise: number;
  upfront_paise: number;
  monthly_savings_paise: number;
  annual_savings_paise: number;
  breaks_even: boolean;
  break_even_months: number | null;
}

export interface EvComparisonResult {
  monthly_km: number;
  options: EvOptionBreakdown[];
  best_option_key: string;
  insight: string;
}

export function comparePetrolVsEv(payload: {
  monthly_km: number;
  petrol_mileage_km_per_l: number;
  petrol_price_paise_per_l: number;
  petrol_maintenance_paise: number;
  ev_efficiency_km_per_kwh: number;
  electricity_price_paise_per_kwh: number;
  ev_maintenance_paise: number;
  ev_battery_monthly_paise: number;
  ev_rental_monthly_paise: number;
  owned_ev_upfront_paise: number;
}): Promise<{ result: EvComparisonResult }> {
  return apiRequest("/api/ev-simulator/compare", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export interface MonthlyReportPreview {
  rider_name: string;
  report_month: string;
  start_date: string;
  end_date: string;
  incentives_paise: number;
  bonuses_paise: number;
  includes_demo: boolean;
  disclaimer: string;
  summary: ProfitSummary;
  online_minutes: number;
  platform_totals: Record<string, number>;
}

export interface MonthlyReportHistoryItem {
  id: string;
  report_month: string;
  total_gross_paise: number;
  total_expenses_paise: number;
  operating_profit_paise: number;
  net_hourly_paise: number | null;
  includes_demo: boolean;
  created_at: string;
}

export function fetchReportPreview(token: string, month: string): Promise<MonthlyReportPreview> {
  return apiRequest(`/api/reports/preview?month=${encodeURIComponent(month)}`, {}, token);
}

export function fetchReportHistory(token: string): Promise<{ reports: MonthlyReportHistoryItem[] }> {
  return apiRequest("/api/reports/history", {}, token);
}

export async function downloadReportPdf(token: string, month: string): Promise<Blob> {
  const { url: baseUrl, error: configError } = resolveApiBaseUrl();
  if (!baseUrl || configError) {
    setGlobalConnectionError(configError || FRIENDLY_CONFIG_ERROR);
    throw new Error(configError || FRIENDLY_CONFIG_ERROR);
  }
  let res: Response;
  try {
    res = await fetchWithRetry(
      `${baseUrl}/api/reports/download?month=${encodeURIComponent(month)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
  } catch (err) {
    const friendly = toFriendlyError(err);
    setGlobalConnectionError(friendly);
    throw new Error(friendly);
  }
  setGlobalConnectionError(null);
  if (!res.ok) throw new Error(toFriendlyError("", res.status));
  return await res.blob();
}

export interface WeeklySummaryReport {
  rider_name: string;
  start_date: string;
  end_date: string;
  disclaimer: string;
  summary: ProfitSummary;
  online_minutes: number;
}

export function fetchWeeklySummary(token: string): Promise<WeeklySummaryReport> {
  return apiRequest("/api/reports/weekly", {}, token);
}

export async function downloadReportCsv(token: string, month: string): Promise<Blob> {
  const { url: baseUrl, error: configError } = resolveApiBaseUrl();
  if (!baseUrl || configError) {
    setGlobalConnectionError(configError || FRIENDLY_CONFIG_ERROR);
    throw new Error(configError || FRIENDLY_CONFIG_ERROR);
  }
  const res = await fetchWithRetry(
    `${baseUrl}/api/reports/csv?month=${encodeURIComponent(month)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) throw new Error(toFriendlyError("", res.status));
  return await res.blob();
}

export interface HeatmapZone {
  zone_code: string;
  zone_name: string;
  lat: number;
  lng: number;
  is_simulated: boolean;
  real_stats_available: boolean;
  observation_count?: number;
  distinct_rider_count?: number;
  avg_net_hourly_paise: number | null;
  avg_earnings_paise: number | null;
  avg_distance_km: number | null;
  avg_fuel_cost_paise: number | null;
  avg_wait_minutes: number | null;
}

export function fetchHeatmapZones(params: {
  mode: "simulated" | "real";
  platform: string;
  time_slot: string;
  vehicle_type: string;
  date?: string;
}): Promise<{
  mode: "simulated" | "real";
  city: string;
  zones: HeatmapZone[];
  insights: string[];
  notice: string;
}> {
  const qs = new URLSearchParams({
    mode: params.mode,
    platform: params.platform,
    time_slot: params.time_slot,
    vehicle_type: params.vehicle_type,
    ...(params.date ? { date: params.date } : {}),
  });
  return apiRequest(`/api/heatmap/zones?${qs.toString()}`);
}

export function fetchHeatmapConsent(token: string): Promise<{ opt_in: boolean }> {
  return apiRequest("/api/heatmap/consent", {}, token);
}

export function updateHeatmapConsent(token: string, opt_in: boolean): Promise<{ opt_in: boolean }> {
  return apiRequest("/api/heatmap/consent", { method: "PUT", body: JSON.stringify({ opt_in }) }, token);
}

export function withdrawHeatmapContributions(token: string): Promise<{ withdrawn: boolean; deleted_count: number }> {
  return apiRequest("/api/heatmap/contributions", { method: "DELETE" }, token);
}

export function askAssistant(
  token: string,
  question: string,
  language: "auto" | "en" | "hi" | "hinglish" = "auto"
): Promise<{ answer: string; language: string; numbers_used: string[] }> {
  return apiRequest(
    "/api/assistant/ask",
    { method: "POST", body: JSON.stringify({ question, language }) },
    token
  );
}

export interface WhatIfResult {
  before: {
    daily_profit_paise: number;
    monthly_profit_paise: number;
    daily_energy_paise: number;
  };
  after: {
    daily_profit_paise: number;
    monthly_profit_paise: number;
    daily_energy_paise: number;
  };
  daily_diff_paise: number;
  monthly_diff_paise: number;
  is_estimate: boolean;
}

export function runWhatIfSimulation(
  token: string,
  payload: {
    petrol_price_delta_rupees: number;
    mileage_delta_km_per_l: number;
    hours_delta: number;
    switch_to_ev: boolean;
  }
): Promise<WhatIfResult> {
  return apiRequest(
    "/api/assistant/what-if",
    { method: "POST", body: JSON.stringify(payload) },
    token
  );
}

export interface WeeklyInsights {
  week: string;
  has_data: boolean;
  baatein: string[];
}

export function fetchWeeklyInsights(token: string): Promise<WeeklyInsights> {
  return apiRequest("/api/assistant/insights", {}, token);
}

export function startJudgeDemoSession(): Promise<{
  access_token: string;
  user: { id: string; email: string };
}> {
  return apiRequest("/api/demo/judge-session", { method: "POST" });
}

export async function exportAccountData(token: string): Promise<Blob> {
  const { url: baseUrl, error: configError } = resolveApiBaseUrl();
  if (!baseUrl || configError) {
    setGlobalConnectionError(configError || FRIENDLY_CONFIG_ERROR);
    throw new Error(configError || FRIENDLY_CONFIG_ERROR);
  }
  let res: Response;
  try {
    res = await fetchWithRetry(`${baseUrl}/api/account/export`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch (err) {
    const friendly = toFriendlyError(err);
    setGlobalConnectionError(friendly);
    throw new Error(friendly);
  }
  setGlobalConnectionError(null);
  if (!res.ok) throw new Error(toFriendlyError("", res.status));
  return await res.blob();
}

export function deleteAccountData(token: string): Promise<{ deleted: boolean; removed_records: number }> {
  return apiRequest("/api/account", { method: "DELETE" }, token);
}

// --- Prompt 17: Shift Button, Odometer OCR, Monthly Auto-Update ---
export interface ActiveShiftState {
  active: {
    user_id: string;
    session_date: string;
    start_time_ist: string;
    odometer_start: number | null;
  } | null;
  elapsed_minutes: number;
  needs_14h_reminder: boolean;
}

export interface MonthlySuggestion {
  month: string;
  days_worked: number;
  avg_hours_per_day: number;
  avg_km_per_day: number;
  actual_maintenance_paise: number;
  actual_data_paise: number;
  real_operating_profit_paise: number;
  can_suggest_update: boolean;
  suggestion_text: string;
}

export function fetchActiveShift(token: string): Promise<ActiveShiftState> {
  return apiRequest("/api/shifts/active", {}, token);
}

export function startShift(
  token: string,
  payload: { start_time_ist?: string; odometer_start?: number | null }
): Promise<{ active: NonNullable<ActiveShiftState["active"]> }> {
  return apiRequest("/api/shifts/start", { method: "POST", body: JSON.stringify(payload) }, token);
}

export function endShift(
  token: string,
  payload: { end_time_ist?: string; odometer_start?: number | null; odometer_end?: number | null; fuel_litres?: number | null }
): Promise<{ session: SessionRecord; ask_day_end_earning: boolean }> {
  return apiRequest("/api/shifts/end", { method: "POST", body: JSON.stringify(payload) }, token);
}

export async function readOdometerPhoto(
  token: string,
  file: File
): Promise<{ digits: number | null; tesseract_available: boolean; photo_stored: boolean }> {
  const { url: baseUrl, error: configError } = resolveApiBaseUrl();
  if (!baseUrl || configError) {
    throw new Error(configError || FRIENDLY_CONFIG_ERROR);
  }
  const form = new FormData();
  form.append("file", file);
  const res = await fetchWithRetry(`${baseUrl}/api/shifts/odometer-ocr`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  if (!res.ok) throw new Error(toFriendlyError("", res.status));
  return (await res.json()) as { digits: number | null; tesseract_available: boolean; photo_stored: boolean };
}

export function fetchMonthlySuggestion(token: string, month: string): Promise<MonthlySuggestion> {
  return apiRequest(`/api/shifts/monthly-suggestion?month=${encodeURIComponent(month)}`, {}, token);
}

export function respondMonthlySuggestion(
  token: string,
  month: string,
  accept: boolean
): Promise<{ updated: boolean; stats: MonthlySuggestion }> {
  return apiRequest(
    "/api/shifts/monthly-suggestion/respond",
    { method: "POST", body: JSON.stringify({ month, accept }) },
    token
  );
}

// --- Prompt 20: Order Accuracy, Personal Advisor & Notification Preferences ---
export interface AdvisorSummary {
  advisor_ready: boolean;
  distinct_days: number;
  best_slot: string | null;
  best_hourly_paise: number | null;
  confidence: string;
  advisor_message: string;
  wait_tip: string;
  daily_goal: {
    today_gross_paise: number;
    goal_paise: number;
    progress_pct: number;
    plan_text: string;
  };
}

export interface NotificationPrefs {
  enabled: boolean;
  permission_granted: boolean;
  reminder_time: string;
  quiet_start: string;
  quiet_end: string;
}

export function markOrderOutcome(
  token: string,
  orderId: string,
  took_order: boolean,
  actual_profit_paise: number | null
): Promise<{ record: Record<string, unknown> }> {
  return apiRequest(
    `/api/order-check/${orderId}/outcome`,
    { method: "PUT", body: JSON.stringify({ took_order, actual_profit_paise }) },
    token
  );
}

export function fetchOrderAccuracy(token: string): Promise<{
  compared_count: number;
  accuracy_pct: number | null;
  message: string;
}> {
  return apiRequest("/api/order-check/accuracy", {}, token);
}

export function fetchAdvisorSummary(token: string): Promise<AdvisorSummary> {
  return apiRequest("/api/advisor/summary", {}, token);
}

export function fetchNotificationPrefs(token: string): Promise<{
  preferences: NotificationPrefs;
  sent_today: number;
  daily_limit: number;
  vapid_configured: boolean;
}> {
  return apiRequest("/api/notifications/preferences", {}, token);
}

export function saveNotificationPrefs(
  token: string,
  payload: NotificationPrefs
): Promise<{ preferences: NotificationPrefs }> {
  return apiRequest(
    "/api/notifications/preferences",
    { method: "PUT", body: JSON.stringify(payload) },
    token
  );
}

// --- Prompt 22: Privacy Centre, Referrals, Sahayak ---
export interface PrivacyPreferences {
  analytics_opt_in: boolean;
  heatmap_opt_in: boolean;
  voice_opt_in: boolean;
  sahayak_assisted: boolean;
}

export function fetchPrivacyPreferences(token: string): Promise<PrivacyPreferences> {
  return apiRequest("/api/privacy/preferences", {}, token);
}

export function updatePrivacyPreferences(
  token: string,
  payload: Partial<Pick<PrivacyPreferences, "analytics_opt_in" | "heatmap_opt_in" | "voice_opt_in">>
): Promise<PrivacyPreferences> {
  return apiRequest(
    "/api/privacy/preferences",
    { method: "PUT", body: JSON.stringify(payload) },
    token
  );
}

export interface ReferralStats {
  code: string;
  invite_link: string;
  friends_joined: number;
  already_redeemed_code: string | null;
  rewards_enabled: boolean;
}

export function fetchMyReferral(token: string): Promise<ReferralStats> {
  return apiRequest("/api/referrals/me", {}, token);
}

export function redeemReferralCode(
  token: string,
  code: string
): Promise<{ redeemed: boolean; message: string }> {
  return apiRequest(
    "/api/referrals/redeem",
    { method: "POST", body: JSON.stringify({ code }) },
    token
  );
}

export function completeSahayakSetup(
  token: string,
  payload: {
    preferred_language: string;
    vehicle_type: string;
    daily_km: number;
    working_days_per_month: number;
    min_desired_hourly_paise: number;
    rider_consented: boolean;
  }
): Promise<{ completed: boolean; helper_access_retained: boolean; message: string }> {
  return apiRequest(
    "/api/sahayak/setup",
    { method: "POST", body: JSON.stringify(payload) },
    token
  );
}

export async function downloadSahayakFlyerPdf(): Promise<Blob> {
  const { url: baseUrl, error: configError } = resolveApiBaseUrl();
  if (!baseUrl || configError) {
    setGlobalConnectionError(configError || FRIENDLY_CONFIG_ERROR);
    throw new Error(configError || FRIENDLY_CONFIG_ERROR);
  }
  const res = await fetchWithRetry(`${baseUrl}/api/sahayak/flyer.pdf`, {});
  if (!res.ok) throw new Error(toFriendlyError("", res.status));
  return await res.blob();
}
