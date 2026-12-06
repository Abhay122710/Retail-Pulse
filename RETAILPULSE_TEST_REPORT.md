# RetailPulse — Technical Verification, Security & Regression Test Report

**Verification Date**: 2026-12-06  
**Baseline Commit**: `d287838` (Checkpoint branch: `backup/pre-srs-updates`)

---

## 1. Test Suite & Build Results Summary

| Check / Suite | Command | Final Observed Result | Scope & Notes |
|---|---|---|---|
| **Backend Connector Build** | `npm.cmd --prefix retail-pulse-connector run build` | **Passed (0 errors)** | Compiles TypeScript (`tsc`) and copies `schema.postgres.sql` into `dist/models/`. |
| **Node Connector Test Suite** | `npm.cmd --prefix retail-pulse-connector test` (`tsx --test tests/*.test.ts`) | **88 passed, 0 failed** (16 suites, ~4.06 s) | Covers extraction reliability (`A1`), ingestion API, security audit, auth/RBAC/x-api-key (`SRS-06`), SQLite persistence, 5-dim Data Trust Score, forecasting/inventory/anomaly engines, reports INR/CSV, segmentation, and checkout sync (`SRS-01..06`). All temp DBs cleaned; primary `retail_pulse.db` & `retail_pulse.json` unpolluted. |
| **Python ML & AI Test Suite** | `npm.cmd run test:python` (`pytest -v retailpulse-ml`) | **36 passed, 0 failed** (~5.46 s) | Covers forecasting holdout evaluation (MAPE/sMAPE/MAE/RMSE), SQLite `DataLoader`, inventory zero-demand `days_until_stockout=None`, multi-dim anomaly detection (`TRAFFIC_VOLUME`, `CONVERSION_RATE`, `EVENT_PATTERN`), simulation engine, FastAPI integration, and AI prompt-injection/read-only SQL/PII redaction guardrails. Only 1 upstream `StarletteDeprecationWarning` (`httpx`), 0 application warnings. |
| **Unified Frontend SPA Build** | `RetailPulse` + `Site1` + `TechMart` + `node build-vercel.js` | **Passed (0 errors)** | Unified bundle written cleanly to `dist/` (`/` Dashboard, `/shoppulse/` ShopPulse, `/techmart/` TechMart). |
| **Security Dependency Audit** | `npm audit --json` (all 4 JS packages) | **0 vulnerabilities** (`critical: 0, high: 0, moderate: 0, low: 0`) | Audited `retail-pulse-connector`, `RetailPulse`, `Site1`, `TechMart`. |

---

## 2. Controlled SRS Performance & Scalability Benchmark (10,039 SQLite WAL Events)

Executed via `scratch/run_perf_benchmark.mjs` against production-compiled Express Connector (`:5001` with `RATE_LIMIT_BYPASS_OFF=1`) + FastAPI Python ML (`:8001`) backed by an isolated copy of `retail_pulse.db`:

| Benchmark ID | Endpoint / Operation | SRS NFR Target | Measured Result | Status |
|---|---|---|---|---|
| **NFR-P1** | `POST /api/events` latency (150 sequential requests) | p95 `<= 200 ms` | **p50 = `2.22 ms`, p95 = `4.12 ms`**, max = `24.48 ms` | **PASS** |
| **NFR-P2** | `GET /api/summary` & `GET /api/insights` across `10,039` stored events (15 reqs each) | p95 `<= 500 ms` | `/summary`: **p50 = `74.96 ms`, p95 = `91.82 ms`**<br>`/insights`: **p50 = `184.37 ms`, p95 = `256.18 ms`** | **PASS** |
| **NFR-P4** | `POST /api/extract` full batch extraction (`10,039` records) | `<= 5,000 ms` | **`1,631.71 ms` (`1.63 s`)** | **PASS** |
| **NFR-P6** | Sustained event ingestion throughput | `>= 50 events/sec` | **`371.9 events/sec`** | **PASS** |
| **NFR-P7** | `GET /api/pipeline/monitoring` (Trust Score across `10,039` events) | p95 `<= 500 ms` | **p50 = `179.68 ms`, p95 = `224.72 ms`** | **PASS** |
| **Concurrency** | 20 simultaneous identical `ORDER_CREATED` requests | Partial-unique dedup (`1` order inserted) | `20` clean JSON responses without SQLite `SQLITE_BUSY` failures | **PASS** |

---

## 3. End-to-End Browser CDP & Visual UI Verification (`docs/screenshots/final/`)

Executed against live local full stack (`dist/` on `:5173`, Express Connector on `:5000`, FastAPI ML on `:8000`) via Chrome DevTools Protocol (`scratch/run_e2e_and_screenshots.mjs`):

| Verification Area | Observed Evidence | Status |
|---|---|---|
| **Zero Console / Runtime Errors** | `console_errors_count: 0` across Dashboard, Forecast, Methodology accordion, Reports, AI Insights, Settings, `/shoppulse/`, `/techmart/`, 390px mobile, 768px tablet, and Dark Mode. | **PASS** |
| **No Hardcoded / Fake Metrics** | Inspected DOM & screenshots: removed fake `6.4%`, `14.8%`, `56.7%`, and `"100% Operational"`; observed genuine holdout `Validation MAPE: 26% • sMAPE: 20.6%` and `MAE: ₹9,533`. | **PASS** |
| **Live Mode & Trust Score Integration** | Footer & Settings confirmed `Live API Mode`, `Python ML (ETS)`, `2 Connected` (`SP: 357 events`, `TM: 143 events`), and computed backend `Trust 80.4/100 (Good)` rising to `80.7/100` after checkout (`E2E JSON`). | **PASS** |
| **End-to-End Checkout Sync** | Completed ShopPulse checkout in headless Chrome + demo trigger -> Dashboard revenue incremented live from **`₹13,98,228` (`217` orders)** to **`₹14,02,357` (`218` orders)** and ShopPulse revenue updated from `₹4,77,847` (`136` orders) to `₹4,81,976` (`137` orders). | **PASS** |
| **Dashboard <-> Reports Parity** | Overview KPIs (`₹13,98,228`, `217`, `₹6,443`, `252`) matched Reports Performance Audit cards (`₹13,98,228`, `217`, `₹6,443`, `252`) to the exact rupee in `₹` INR. | **PASS** |
| **Responsive & Dark Mode** | Mobile `390x844` horizontal overflow delta = `0 px`; tablet `768x1024` = `-6 px` (`<= 0`); Dark Mode (`09_dark_mode.png`) rendered cleanly with full contrast. | **PASS** |
| **Visual UI Fidelity (`baseline` vs `final`)** | Compared `docs/screenshots/baseline/*` vs `docs/screenshots/final/*`: zero unapproved nav tabs, buttons, cards, modals, or styling deviations. | **PASS** |

---

## 4. Bug & Fix Register (Closed)

| Bug ID | Module | Issue | Fix Implemented | Retest Result |
|---|---|---|---|---|
| **BUG-01** | `RetailPulse/src/services/dataStore.ts` | Filtered for `ORDER_PLACED` instead of `ORDER_CREATED`. | Standardized `ORDER_CREATED` deduplicated by `order_id` net of `ORDER_CANCELLED` (+ `ORDER_PLACED` compat). | **Closed (Verified E2E)** |
| **BUG-02** | `TechMart/src/services/connectorTracker.ts` | `localStorage` bridge omitted TechMart field mappings (`user_code`, `sku`, `item_title`, `department`, `transaction_id`, `units`, `net_value`, `payment_channel`). | Normalized TechMart fields into canonical `localStorage` payload matching `TechMartAdapter.ts`. | **Closed (Verified Unit/Build)** |
| **BUG-03** | `RetailPulse/src/pages/*` | Pages read `unifiedDataStore` synchronously and bypassed live Backend/ML APIs. | Connected Dashboard, Forecast, Reports, AI Insights, and Settings through `DashboardContext` / `retailPulseApiService` with automatic Browser Bus fallback. | **Closed (Verified E2E `Live API Mode`)** |
| **BUG-04** | `Site1` & `TechMart` `connectorTracker.ts` | Client generated local `EVT-...` without sending it over HTTP; `trackOrderCreated` omitted purchased SKU/qty metadata. | Unified `event_id` across Bus & HTTP; attached purchased SKU, category, and quantity metadata on checkouts. | **Closed (Verified E2E)** |
| **BUG-05** | `retail-pulse-connector` persistence | `JSONDatabase` rewrote `retail_pulse.json` per request; test suites mutated primary JSON file. | Replaced with transactional `SQLiteDatabase` (`node:sqlite` WAL + `schema.postgres.sql` + 70-SKU catalog) and test DB isolation. | **Closed (`88/88` Node tests)** |
| **BUG-06** | `RetailPulse` forecasting | Hardcoded `mape: 6.4`, `baselineMape: 14.8`, `56.7%`, and misleading model label. | Replaced with real chronological holdout OLS/ETS evaluation across Python, Express, and `dataStore.ts`. | **Closed (Verified in UI & Python tests)** |
| **BUG-07** | `retailPulseApiService.ts` & `ReportService` | Frontend `downloadCsv()` lacked formula neutralization; backend used `$` and double-counted `CHECKOUT_COMPLETED`. | Added CWE-1236 formula neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`), converted currency to `₹` INR, and deduplicated orders. | **Closed (Verified Reports Parity & Unit tests)** |
| **BUG-08** | Auth, Trust Score, Anomalies, AI Guardrails | Missing RBAC/HMAC auth & `x-api-key` verification; partial 2-dim Trust Score; missing traffic/conversion anomalies; AI `$` formatting & SQL/PII checks. | Implemented HMAC-SHA256 + `scrypt` Auth/RBAC, `x-api-key`, 5-dim `DataTrustService`, 7-metric explainable anomalies, `validate_read_only_sql()`, `sanitize_output()`, and `₹` alignment. | **Closed (Verified `SRS-01..06` & Pytest)** |
| **BUG-09** | `retailpulse-ml/.venv` | Broken virtualenv pointing to uninstalled Python 3.11 binary. | Recreated `.venv` on Python 3.12.10 with `requirements.txt` + `httpx`. | **Closed (`36/36` Python tests)** |

---

## 5. Final Screenshot Inventory (`docs/screenshots/final/`)

- `01_dashboard.png` — Combined KPI overview (`₹13,98,228`, `217` orders), 30-day sales trend, ShopPulse vs TechMart comparison, Top-Selling Products, `Live API • Trust 80.4/100` footer (`1920x1080`)
- `02_forecast.png` — Revenue forecasting with real holdout MAPE (`26%`), sMAPE (`20.6%`), MAE (`₹9,533`) (`1920x1080`)
- `02b_forecast_methodology.png` — Expanded Methodology & Evidence disclosure panel (`1920x1080`)
- `03_reports.png` — Audited Executive Business Report reconciled to `₹13,98,228` / `217` orders (`1920x1080`)
- `04_ai_insights.png` — Structured 4-stage AI Business Insights with Empirical Drivers & Stockout action (`1920x1080`)
- `05_settings.png` — Settings & Data Pipeline (`Live API Mode`, `Python ML (ETS)`, `Trust 80.4/100 (Good)`, `Model MAPE: 26%`) (`1920x1080`)
- `06_shoppulse.png` — ShopPulse storefront connected to Connector port 5000 (`1920x1080`)
- `07_techmart.png` — TechMart electronics marketplace (`1920x1080`)
- `08_mobile_390px.png` — Responsive 390px mobile layout showing post-checkout live update (`₹14,02,357`, `218` orders, `0px` horizontal overflow, `Trust 80.7/100`)
- `09_dark_mode.png` — Dark mode Dashboard verification (`₹14,02,357`, `218` orders) (`1920x1080`)
