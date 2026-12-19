# Project Rules & Workflow

1. Work through `PROMPTS.md` (and `docs/PROMPTS.md` if present) in order, one prompt at a time.
2. After each prompt, run the build and tests and check its "Done when" line. Fix failures before continuing.
3. Then update `docs/PROGRESS.md` (prompt number, pass or fail, what changed, open bugs, blockers, next step) and make a Git commit named `"Prompt N done"`.
4. When resuming, read `docs/PROGRESS.md` and `git status` first, finish any half-done prompt and continue from there. Never start over or redo completed prompts.
5. If the same bug survives 3 attempts, log it in `docs/PROGRESS.md` and continue with work that does not depend on it.
6. If something needs the user (API keys, Supabase login, running SQL in the dashboard, GitHub or deployment approval), write exact instructions under `BLOCKED` in `docs/PROGRESS.md`, skip to work that does not depend on it, and come back to it later.
7. Never delete the project, reset Git history, print or commit secrets, or deploy without user approval.
8. Never fake integrations with Zomato, Swiggy, Blinkit, Zepto or Rapido, and never claim access to their orders, demand or surge data.

# Engineering Rules (follow in every task)

1. **Stack:** React + TypeScript + Vite, Tailwind CSS, Framer Motion, Recharts, Leaflet with OpenStreetMap, Lucide icons; Python FastAPI REST API; Supabase (PostgreSQL + Auth); Tesseract OCR (English and Hindi) behind a swappable interface; ReportLab.
2. **Money Math:** All money maths lives in one tested backend engine. Store money as integer paise.
3. **i18n:** UI text comes from translation files (Hindi and English), never hard-coded.
4. **Completeness & States:** Every button works, forms validate, data persists, charts use stored or clearly labelled demo data, and every screen has loading, empty and error states.
5. **Secrets:** Secrets only in environment variables, never in frontend code. Provide `.env.example` files.
6. **Honesty & Compliance:** Never fake integrations with delivery platforms or claim access to their orders, demand or surge. Never auto-accept or reject orders.
7. **Quality Gate:** Do not finish a task with failing tests or build errors.
