# KamaiSetu Build Progress

| # | Prompt | Status | Date |
|---|--------|--------|------|
| 1 | Rules and project setup | passed | 2026-12-16 |
| 2 | Database, login and privacy | passed | 2026-12-16 |
| 3 | Design system and app shell | passed | 2026-12-16 |
| 4 | Onboarding and calculation engine | passed | 2026-12-16 |
| 5 | Earnings and screenshot OCR | passed | 2026-12-16 |
| 6 | Expenses, dashboard and daily card | passed | 2026-12-16 |
| 7 | Order Profitability Advisor (hero feature) | passed | 2026-12-16 |
| 8 | Dead-mile and waiting-time detector | passed | 2026-12-16 |
| 9 | Petrol vs EV simulator | passed | 2026-12-16 |
| 10 | Monthly PDF report | passed | 2026-12-16 |
| 11 | Heatmap and best shift advisor | passed | 2026-12-16 |
| 12 | AI assistant and Hindi | passed | 2026-12-16 |
| 13 | Landing page and polish | passed | 2026-12-16 |
| 14 | Testing, security, deployment and final audit | passed | 2026-12-16 |

## Current step
All 14 prompts completed and verified.

## What changed (Prompt 14)
- Added `GET /api/account/export` (JSON data export) and `DELETE /api/account` (full account data deletion) in `backend/app/api/routes_privacy.py`, wired into `SettingsPage.tsx`.
- Added end-to-end integration test `backend/tests/test_e2e_flow.py` covering onboarding -> OCR upload & correction -> expense & session -> dashboard -> Order Check -> PDF report download -> AI assistant -> data export -> account deletion.
- Created `backend/Dockerfile` (Python 3.12 + `tesseract-ocr`, `tesseract-ocr-eng`, `tesseract-ocr-hin`, `fonts-noto-core`) and `frontend/vercel.json`.
- Updated `README.md` with exact local run, environment variable, and Vercel/Render/Supabase deployment steps.

## Final Completion Checklist
1. All 14 prompts show `passed`: **PASS**
2. Full flow verified (`test_e2e_flow.py` + `App.test.tsx`): **PASS** (`33` backend tests passed, `3` frontend tests passed, `tsc -b && vite build` 0 errors)
3. Every calculation covered by unit tests and hand-checked examples: **PASS** (`test_calc_engine.py`, `test_order_check.py`, `test_leaks.py`, `test_ev_simulator.py`)
4. Two accounts cannot see each other's data: **PASS** (`test_auth_isolation.py` + Supabase RLS in `0002_rls_policies.sql`)
5. No secrets in repository and `.env` ignored by Git: **PASS** (`.gitignore` excludes `.env`, `*.db`)
6. Hindi and English work across every screen: **PASS** (`en.ts`, `hi.ts`, language toggle in header/sidebar/settings)
7. `README.md` and `docs/ARCHITECTURE.md` contain exact run and deployment steps: **PASS**

## Open bugs
None.

## Live Browser QA (2026-12-16)
- **Passed:** Landing (`API Connected`), One-Click Judge Demo (60 days loaded), Dashboard (`Daily`/`Weekly`/`Monthly` + Recharts + Daily Profit Card), Earnings (120 demo rows + platform/source filters), Expenses & Work Sessions, Order Check (Green `Profitable`, Yellow `Low profit`, Red `Loss-making`, Edit Details drawer, Save to History), Leak Detector, Heatmap (Leaflet OSM + Indore zones + filters + Real Aggregates privacy threshold), EV Simulator, Reports (`KamaiSetu_Report_2026-12.pdf` downloaded), AI Assistant (grounded reply), Profile, Hindi (`हिन्दी`) toggle, and `360x780` mobile layout (`0` horizontal overflow, bottom bar + drawer working).
- **Fixed:** Polished Leak Detector's Shift Road Timeline bar (`initial={false}` + clearer segment contrast) so segments render immediately and visibly.
- **Needs Owner Keys / Supabase:** Live Supabase Auth, RLS database persistence, optional live LLM key, and Vercel/Render deployment still require the owner steps below.

## BLOCKED (Owner-Only Manual Actions)
1. **Run Supabase SQL Migrations:** In Supabase Dashboard -> SQL Editor, run in order:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_rls_policies.sql`
   - `supabase/migrations/0003_seed_platforms.sql`
2. **Fill `.env` files:** Copy `backend/.env.example` -> `backend/.env` and `frontend/.env.example` -> `frontend/.env` with your Supabase keys (and optional `LLM_API_KEY` in `backend/.env` only).
3. **GitHub & Deployment Approval:** Push to GitHub and approve deployment to Render (`backend/Dockerfile`) and Vercel (`frontend/`).
4. **Device Testing:** Test on a phone and laptop in English and Hindi.
5. **Web Push VAPID Keys & Scheduled Job (Prompt 20):**
   - Generate VAPID keys (e.g. `npx web-push generate-vapid-keys`) and add `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` to `backend/.env`.
   - Schedule a cron job (e.g. Render Cron Job every 30 min) to call `POST /api/notifications/send-reminder` for opted-in riders.
6. **Launch Readiness Owner Actions (Prompt 23):**
   - In Supabase Auth settings, turn **Confirm email** ON and set the live **Site URL** before public launch.
   - Add optional keys to `.env` if desired: `LLM_API_KEY`, `VITE_ANALYTICS_KEY`, `VITE_SENTRY_DSN` / `SENTRY_DSN`, and `REFERRAL_REWARDS_ENABLED=true` (only if funding rewards).
   - Check Supabase plan backup coverage and run `.\scripts\backup_db.ps1` regularly.
   - Have native speakers review Marathi, Gujarati, Tamil, Telugu, Kannada, and Bengali translations (`docs/TRANSLATION_STATUS.md`).
   - Have a lawyer review `/privacy` and `/terms` before public launch.
   - Replace any secret key that was ever pasted into a chat.

COMPLETE

## Phase 2 (Fixes & Enhancements)

| # | Prompt | Status | Date |
|---|--------|--------|------|
| 15 | Stability and clear errors | passed | 2026-12-19 |
| 16 | Simple rider experience | passed | 2026-12-19 |
| 17 | Shift button, odometer photo and monthly auto-update | passed | 2026-12-19 |
| 18 | Financial transparency | passed | 2026-12-19 |
| 19 | Digital accessibility (voice-first, regional languages, visual onboarding) | passed | 2026-12-19 |
| 20 | Smart work decisions | passed | 2026-12-19 |
| 21 | AI-powered assistance | passed | 2026-12-19 |
| 22 | Trust and adoption | passed | 2026-12-19 |
| 23 | Launch readiness | passed | 2026-12-19 |

### Launch Readiness Audit (Prompt 23 — All 15 Items)
| # | Audit Item | Status | Evidence |
|---|------------|--------|----------|
| 1 | Real login, logout, password reset | pass | `AuthPages.tsx` + `AuthContext.tsx` (Supabase Auth + friendly errors) |
| 2 | Email verification "check your email" screen | pass | `RegisterPage` displays `"Check your email / अपना ईमेल जांचें"` banner |
| 3 | Loading, empty, and error states on every screen | pass | Checked across all pages (`Skeleton`, empty states, `ConnectionBanner`, `Toast`) |
| 4 | Form validation with friendly messages | pass | Client & Pydantic validation on all forms (`AuthPages`, `Earnings`, `Expenses`, `OrderCheck`, `Profile`) |
| 5 | Rate limiting (login, sign-up, reset, OCR, PDF, assistant) | pass | `checkAuthRateLimit` (`AuthPages`), `ocr_upload_limiter`, `pdf_rate_limiter`, `assistant_rate_limiter` + `assistant_daily_limiter`, `referral_rate_limiter` (`test_launch_readiness.py`) |
| 6 | Row Level Security isolation tests | pass | `test_auth_isolation.py` + `supabase/migrations/0002_rls_policies.sql` |
| 7 | Secret scan (frontend src, dist bundle, git history) | pass | Zero service-role or secret keys found in `frontend/src` or `frontend/dist/assets` |
| 8 | Mobile layout at 360px width | pass | Verified in Live Browser QA (0 overflow) + responsive Tailwind classes across new pages |
| 9 | Custom 404 & ErrorBoundary with Back to Dashboard | pass | `NotFoundPage` (`*` route) + `ErrorBoundary` (`launchReadiness.test.tsx`) |
| 10 | Opt-in privacy-friendly analytics (`VITE_ANALYTICS_KEY`) | pass | `frontend/src/lib/telemetry.ts` (`isAnalyticsAllowed`, off without consent) |
| 11 | Error tracking with scrubbed PII/earnings (`VITE_SENTRY_DSN`) | pass | `scrubSensitiveData` + `reportErrorSafely` (`launchReadiness.test.tsx`) |
| 12 | Draft Privacy Policy & Terms in Hindi and English | pass | `/privacy` & `/terms` in `LegalAndErrorPages.tsx` marked draft for legal review |
| 13 | Delete my account + data export | pass | `ProfilePage.tsx` & `PrivacyCentrePage.tsx` (`/api/account/export` & `DELETE /api/account`, tested in `test_e2e_flow.py`) |
| 14 | Database backups script & README docs | pass | `scripts/backup_db.ps1` + `README.md` backup & launch checklist |
| 15 | End-to-end onboarding to dashboard & PDF test | pass | `OnboardingPage.test.tsx` + `backend/tests/test_e2e_flow.py` |

### What Changed (Prompt 23)
- Added `ocr_upload_limiter` (`backend/app/api/routes_earnings.py`) and `pdf_rate_limiter` (`backend/app/api/routes_reports.py`), plus client-side `checkAuthRateLimit` and `"Check your email / अपना ईमेल जांचें"` verification banner (`frontend/src/pages/AuthPages.tsx`).
- Added `frontend/src/lib/telemetry.ts` (opt-in `VITE_ANALYTICS_KEY` + scrubbed `VITE_SENTRY_DSN`), `frontend/src/components/ErrorBoundary.tsx`, `frontend/src/pages/LegalAndErrorPages.tsx` (`404`, `/privacy`, `/terms`), `scripts/backup_db.ps1`, and updated `App.tsx`, `.env.example` files, and `README.md`.
- Added `backend/tests/test_launch_readiness.py` and `frontend/src/launchReadiness.test.tsx`.
- Verified: **47/47** backend pytest passed, **19/19** frontend vitest passed, `vite build` passed, and secret scan returned 0 matches.

FIXES COMPLETE

### What Changed (Prompt 22)
- Added `backend/app/api/routes_trust.py` and `repository.py` tables/methods: Privacy Centre preferences (`analytics_opt_in`, `heatmap_opt_in` synced with `zone_consent`, `voice_opt_in`), personal Referral codes/links with 1-per-account + anti-self-referral + rate limits and `REFERRAL_REWARDS_ENABLED=false` default, Sahayak assisted setup (`helper_access_retained: false`), and `GET /api/sahayak/flyer.pdf` with a real `QrCodeWidget` QR code.
- Added `PrivacyCentrePage.tsx` (`/privacy-centre`), `ReferralsPage.tsx` (`/referrals` with `wa.me` WhatsApp share + Web Share API), `AwarenessPage.tsx` (`/awareness` with voice-readable cards + no-PII Gross-vs-Real PNG generator), `SahayakPage.tsx` (`/sahayak`), and Lock badge (`Private & Locked`) on earnings screens in `AppShell.tsx`.
- Added `backend/tests/test_trust_adoption.py`. Verified: 46/46 backend pytest passed, 15/15 frontend vitest passed, `vite build` passed.

### What Changed (Prompt 21)
- Updated `backend/app/services/assistant_service.py` & `backend/app/api/routes_assistant.py`: added `numbers_used` citation list (`"yeh numbers use hue"`), legal/tax/loan refusal, prompt-injection system guard, 50/day limit + `max_tokens: 220`, `POST /api/assistant/what-if` (using `calc_engine.compute_period_profit`), and `GET /api/assistant/insights` (cached weekly `"3 baatein"`).
- Upgraded `frontend/src/pages/AssistantPage.tsx` with Mic voice input (`MicConsentModal`), TTS reply + Hands-free toggle, `"yeh numbers use hue"` badges, `"What if? (Agar... to?)"` sliders + Recharts before/after chart, and `"Is Hafte ki 3 Baatein"` insights card.
- Verified: 43/43 backend pytest passed, 15/15 frontend vitest passed, `vite build` passed.

### What Changed (Prompt 20)
- Added `PUT /api/order-check/{id}/outcome` (`"Maine yeh order liya"`), `GET /api/order-check/accuracy`, `GET /api/advisor/summary` (silent `< 14` days or `< 3` shifts/slot, daily goal ring + waiting tip), and `/api/notifications/preferences` + `/api/notifications/send-reminder` (permission + quiet hours + max 2/day) in `backend/app/api/routes_advisor.py`.
- Added PWA `frontend/public/manifest.webmanifest` and `frontend/public/sw.js` (with `"काम शुरू करो / Start"` & `"काम खत्म / End"` notification actions).
- Updated `OrderCheckPage.tsx` (preset payout/distance buttons + `"Maine yeh order liya"` + accuracy readout), `DashboardPage.tsx` (Daily Goal Progress Ring + Today's Plan + Personal Shift Advisor), and `SettingsPage.tsx` (Shift Reminders UI).
- Verified with `pytest` (`41 passed`, including `test_advisor_reminders.py`), `vitest` (`15 passed`), and `vite build`.

### What Changed (Prompt 19)
- Added 8-language framework (`hi`, `en`, `mr`, `gu`, `ta`, `te`, `kn`, `bn`) with Hindi/English fallback (`frontend/src/i18n/index.ts`), native-script picker on Landing/Sidebar/Settings, and `docs/TRANSLATION_STATUS.md` (marking regional translations as `needs native review`).
- Added voice command parser (`frontend/src/lib/voiceCommands.ts`), `MicConsentModal.tsx` (never records or stores audio), and global "Listen" button in `AppShell.tsx` & `OrderCheckPage.tsx`.
- Added 4-card SVG `VisualWalkthrough.tsx` (with Skip + Replay in Settings) and `AccessibilityContext.tsx` (text size `normal`/`large`/`xlarge` + high-contrast sunlight mode).
- Verified with `pytest` (`38 passed`), `vitest` (`15 passed`, including `accessibility.test.tsx`), and `vite build`.

### What Changed (Prompt 18)
- Added `explanations` (formula + visible source labels: `measured`, `from screenshot (OCR)`, `typed by you`, `estimated`, `edited`), `cost_breakdown` (`"₹100 mein se ₹X kharcha"`), and `period_comparison` (WoW/MoM fuel/profit delta) to `/api/dashboard` (`backend/app/api/routes_dashboard.py`).
- Added `GET /api/reports/weekly` and `GET /api/reports/csv` (`backend/app/api/routes_reports.py`) matching dashboard totals and carrying the exact disclaimer.
- Updated `DashboardPage.tsx` with tap-to-explain `"How was this calculated?"` sheet and `"Where does my money go?"` card; updated `ReportsPage.tsx` with Weekly Summary card, CSV download, and Family-Safe PNG Summary generator (no platform/personal IDs).
- Verified with `pytest` (`38 passed`, including `test_transparency.py`), `vitest` (`10 passed`), and `vite build`.

### What Changed (Prompt 17)
- Added IST shift tracking (`shift_ist_date`, midnight-crossing attribution to start IST day), `validate_odometer_pair`, and 4-level `resolve_daily_distance` (`measured` > `from_fuel` > `estimated`) in `backend/app/core/calc_engine.py`.
- Added digits-only `extract_odometer_digits` in `backend/app/services/ocr_service.py` (never stores photo).
- Added `/api/shifts/active`, `/api/shifts/start`, `/api/shifts/end`, `/api/shifts/{id}/times`, `/api/shifts/odometer-ocr`, `/api/shifts/monthly-suggestion`, `/api/shifts/monthly-suggestion/respond` (`backend/app/api/routes_shifts.py`) with `vehicle_snapshots` history and `>= 7` days guard.
- Built `ShiftTrackerCard.tsx` on `DashboardPage.tsx` (big Start/End shift button, 14h reminder, optional odometer photo + voice readout + `"Sahi hai?"`, day-end quick earning buttons, monthly auto-update Yes/No card) and fuel `litres` input on `ExpensesPage.tsx`.
- Verified with `pytest` (`37 passed`), `vitest` (`10 passed`), and `vite build`.

### What Changed (Prompt 16)
- Added browser TTS ("Listen") & speech recognition ("Speak") helper (`frontend/src/lib/speech.ts`) and `WhatIsThis` plain-language help sheet (`frontend/src/components/ui/HelpSheet.tsx`).
- Updated `frontend/src/i18n/en.ts`, `frontend/src/i18n/hi.ts`, and `DashboardPage.tsx` with plain rider-friendly terms (`Asli Kamai`, `Gaadi ka Kharcha`, `App Payout`).
- Defaulted app language to Hindi when browser language is Hindi (`detectDefaultLang` in `App.tsx`).
- Redesigned `OnboardingPage.tsx` into a 7-question + summary tap-first wizard with popular bike picker, preset buttons + `+/-` steppers, `"I don't know"` skips/estimates, friendly checks, and daily cost summary.
- Verified with `pytest` (`33 passed`), `vitest` (`10 passed`, including `OnboardingPage.test.tsx`), and `vite build`.

### What Changed (Prompt 15)
- Updated `frontend/src/lib/api.ts`: reads API URL strictly from `VITE_API_BASE_URL`, retries GET requests up to 3 attempts with increasing delays (`400ms`, `800ms`, `1600ms`), and normalizes network/auth/validation/server errors into plain Hindi + English messages.
- Updated `frontend/src/components/ui/Toast.tsx`: shows only 1 error pop-up at a time and merges identical errors.
- Added `frontend/src/components/ConnectionBanner.tsx` inside `AppShell.tsx` (hidden on landing `/`, shown with Retry button on app screens).
- Updated `frontend/.env.example`, `frontend/vite.config.ts`, and `README.md` (documenting local backend port `8001` when `8000` is blocked on Windows).
- Verified with `pytest` (`33 passed`), `vitest` (`8 passed`, including `api.test.tsx`), and `vite build`.
