# KamaiSetu (कमाईसेतु) — Architecture

> **Tagline:** *"Har Kamai Ka Asli Hisaab."*
> **Purpose:** Financial co-pilot for Indian gig delivery partners (Zomato, Swiggy, Blinkit, Zepto, Rapido, and independent delivery) bridging the gap between gross app payouts and real take-home profit.

---

## 1. High-Level System Architecture

```
+-------------------------------------------------------------------+
|                        Frontend (Vercel)                          |
|  React 18+ / TypeScript / Vite / Tailwind CSS / Framer Motion     |
|  Recharts / Leaflet + OpenStreetMap / Lucide Icons / i18n (EN/HI) |
+---------------------------------+---------------------------------+
                                  | HTTPS REST (JSON + JWT Bearer)
                                  v
+-------------------------------------------------------------------+
|                     Backend API (Render / Docker)                 |
|  Python FastAPI                                                   |
|  - Auth verification (Supabase JWT)                               |
|  - Calculation Engine (all money math in integer paise)           |
|  - Swappable OCR Service (Tesseract EN+HI)                        |
|  - ReportLab PDF Generator (embedded Devanagari/INR fonts)        |
|  - Swappable LLM Assistant (computed summary -> explanation only) |
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|                    Data & Auth (Supabase)                         |
|  PostgreSQL with Row Level Security (RLS) + Supabase Auth         |
+-------------------------------------------------------------------+
```

---

## 2. Core Architectural Rules

1. **Single Source of Truth for Money Math:** All financial calculations (gross, fuel/EV energy cost, maintenance, mobile data, operating profit, net hourly rate, dead-mile cost, EV break-even) live in one tested Python backend engine. Money is stored and computed in **integer paise** (`1 INR = 100 paise`) to prevent floating-point rounding errors.
2. **No Fake Platform Integrations:** KamaiSetu never claims live access to Zomato, Swiggy, Blinkit, Zepto, or Rapido APIs, orders, demand, or surge data, and never auto-accepts or rejects orders.
3. **Privacy & Row Level Security (RLS):** Every user-owned table in Supabase enforces RLS (`auth.uid() = user_id`). The backend verifies the Supabase JWT and derives `user_id` strictly from the verified token, never from request bodies.
4. **Swappable Interfaces:**
   - **OCR Engine:** Abstracted behind a Python protocol/interface with Tesseract (`eng+hin`) as the default implementation.
   - **LLM Provider:** Abstracted behind a swappable provider interface; receives only backend-computed structured summaries so it never invents numbers.
   - **Fuel Price Provider:** Configurable manual fuel price (with last updated date) and an optional live price provider interface.
   - **Notification Provider:** Prepared interface for future authorised WhatsApp Business API integration.
5. **Bilingual First (English & Hindi):** All UI strings live in translation files (`en`, `hi`), formatted with Indian digit grouping (`en-IN`), `DD/MM/YYYY` dates, and `IST` (`Asia/Kolkata`).

---

## 3. Repository Layout

```
KamaiSetu/
├── AGENTS.md                 # Engineering & workflow rules
├── PROMPTS.md                # 14-prompt build specification
├── README.md                 # Local setup, run, and deployment commands
├── docs/
│   ├── ARCHITECTURE.md       # System design (this file)
│   └── PROGRESS.md           # Prompt-by-prompt build tracker
├── supabase/
│   └── migrations/           # Ordered PostgreSQL + RLS migrations (Prompt 2+)
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI app, CORS, health & API routers
│   │   ├── core/             # Config, security, calculation engine
│   │   ├── api/              # Route handlers
│   │   ├── services/         # OCR, PDF, LLM, fuel price interfaces
│   │   └── schemas/          # Pydantic request/response models
│   ├── tests/                # Pytest unit & API tests
│   ├── requirements.txt
│   ├── Dockerfile            # Production container with Tesseract (eng+hin)
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── components/       # Reusable UI ("The Rider's Meter" design system)
    │   ├── pages/            # Route screens
    │   ├── i18n/             # English & Hindi translation dictionaries
    │   ├── lib/              # API client, Supabase client, formatters
    │   └── hooks/            # Custom React hooks
    ├── package.json
    ├── vite.config.ts
    └── .env.example
```

---

## 4. Planned Backend API Modules

| Module | Prefix | Responsibility |
|--------|--------|----------------|
| Health | `/api/health` | Service status, version, environment check |
| Auth & Profile | `/api/profile` | Rider profile, vehicle settings, preferences |
| Earnings & OCR | `/api/earnings` | Manual entry, screenshot upload + OCR, duplicate detection, history |
| Expenses & Sessions | `/api/expenses`, `/api/sessions` | Fuel/charging/maintenance/data/other, work hours & idle time |
| Dashboard | `/api/dashboard` | Aggregated profit, hourly rate, daily card, demo data toggle |
| Order Check | `/api/order-check` | Real-time order profitability & history |
| Leak Detector | `/api/leaks` | Idle time, waiting time, dead-mile & opportunity cost |
| EV Simulator | `/api/ev-simulator` | Petrol vs owned/rented EV comparison & break-even |
| Reports | `/api/reports` | ReportLab monthly PDF generation & history |
| Heatmap | `/api/heatmap` | Simulated Indore zones + privacy-thresholded aggregates |
| Assistant | `/api/assistant` | Computed summary + swappable LLM Q&A in EN/HI/Hinglish |

---

## 5. Deployment Targets (Prepared in Prompt 14)

- **Frontend:** Vercel (static Vite build)
- **Backend:** Render (Docker container with Python 3.12+ and `tesseract-ocr` + `tesseract-ocr-hin`)
- **Database & Auth:** Supabase (PostgreSQL + Auth + RLS)
