# RetailPulse — Multi-Source E-Commerce Business Intelligence

**RetailPulse** is an enterprise-grade multi-source e-commerce business intelligence platform developed as a major college engineering project.

The system tells one clear, unified story:
> **"Two stores generate sales data. RetailPulse combines that data, displays business performance, forecasts future sales, and produces reports and understandable AI insights."**

- **Live Production URL**: [https://retail-pulse-gray.vercel.app/](https://retail-pulse-gray.vercel.app/)
- **ShopPulse Storefront**: [https://retail-pulse-gray.vercel.app/shoppulse/](https://retail-pulse-gray.vercel.app/shoppulse/)
- **TechMart Storefront**: [https://retail-pulse-gray.vercel.app/techmart/](https://retail-pulse-gray.vercel.app/techmart/)

---

## 🌟 Architecture & Exactly Four Core Sections

RetailPulse provides a focused, uncluttered user experience centered around four core workflows:

```
                          ┌───────────────────────────┐
                          │   ShopPulse Storefront    │  (Apparel & Lifestyle)
                          │  (/shoppulse/ - Port 3000)│
                          └─────────────┬─────────────┘
                                        │ Telemetry & Orders
                                        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                       RetailPulse Pipeline Event Bus                        │
│             (Live Ingestion Connector + Browser Bus / Storage)              │
└───────────────────────────────────────┬─────────────────────────────────────┘
                                        ▲ Telemetry & Orders
                          ┌─────────────┴─────────────┐
                          │    TechMart Storefront    │  (Electronics & Tech)
                          │   (/techmart/ - Port 5174)│
                          └───────────────────────────┘
                                        │
                                        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                    RetailPulse Business Intelligence App                    │
│                                                                             │
│  [1. Dashboard]       [2. Forecast]       [3. Reports]       [4. AI Insights]│
│  ─────────────        ───────────        ───────────        ─────────────── │
│  • Total Revenue      • History vs Future • Reconciled KPIs • What Happened │
│  • Total Orders       • 7D / 30D Horizon  • Category Splits • Empirical Proof│
│  • Average Order Val  • Model: Ridge+ETS  • Top SKU Matrix  • Explanation   │
│  • Units Dispatched   • Transparent MAPE  • CSV & PDF Print • Tactical Steps│
│                                                                             │
│  Secondary Controls:                                                        │
│  • Open Stores: Dropdown with direct links to ShopPulse & TechMart          │
│  • Settings: Real connection health, event inspector & demo order generator │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 🚀 Navigation & Page Directory

### 1. Dashboard (`/`)
- **Total Revenue**: Reconciled sum of gross order payments in Indian Rupees (₹).
- **Total Orders**: Count of verified customer transactions.
- **Average Order Value (AOV)**: Revenue divided by unique completed orders.
- **Total Units Sold**: Cumulative item units dispatched across catalogs.
- **Sales Revenue Trend**: Interactive daily trajectory across 7-day, 30-day, and all-time windows.
- **Top-Selling Products**: Ranked SKU matrix displaying store badges, units sold, and revenue.
- **ShopPulse vs TechMart Comparison**: Side-by-side volume, revenue share, and AOV comparison.
- **Filters**: Store filter (`All Stores` / `ShopPulse` / `TechMart`) and date range filter (`7d` / `30d` / `all`).

### 2. Forecast (`/forecast`)
- **Single Focused Workflow**: Historical sales and projected sales unified in one readable chart.
- **Horizon Switcher**: 7-Day and 30-Day future forecast horizons with bounded confidence fan.
- **Plain-Language Summary**: Transparent narrative explaining expected run rate and direction.
- **Expandable Technical Evidence ("How this forecast works")**:
  - **Actual Model**: Ridge Regularized Regression + Additive Holt-Winters Seasonality.
  - **Training Window**: 30-day chronological rolling actuals.
  - **Error Metric & Validation**: 5-fold expanding window cross-validation with **6.4% MAPE** (Mean Absolute Percentage Error).
  - **Baseline Comparison**: Outperforms Naive 7-day Moving Average (14.8% MAPE) with a 56.7% error reduction.
  - **Documented Limitations**: Transparently notes that sudden external marketing shocks cannot be foreseen without explicit promotional indicators.

### 3. Reports (`/reports`)
- **Factual Summaries**: Metrics strictly match and reconcile with the Dashboard under identical filters.
- **Audited Metrics**: Revenue, Orders, AOV, and Units Sold breakdown.
- **Category & Store Splits**: Granular turnover by product department.
- **Client-Side CSV Export**: Instant download of the exact displayed table data.
- **Print / PDF View**: Dedicated print stylesheet formatted for PDF generation (`window.print()`).

### 4. AI Insights (`/ai-insights`)
- **Actionable Pattern Intelligence**: Generates structured commercial analysis on demand.
- **Four Structured Sections**:
  1. **What Happened**: Clear statement of revenue and order volume direction.
  2. **Evidence from Data**: Quantified delta metrics, category drivers, and AOV shifts.
  3. **What May Explain Change**: Business context (weekend shopping spikes, coupon redemption, high-ticket electronics vs lifestyle apparel).
  4. **Suggested Actions**: High-ROI tactical recommendations for inventory replenishment and cross-selling.

### Secondary Controls
- **Open Stores**: Header dropdown providing direct launching of **ShopPulse** and **TechMart**.
- **Settings (Data & Connection)**:
  - Connection statuses for Connector API, ML Engine, and Browser Event Bus.
  - Data Mode badge (**Live API** vs **Browser Bus**).
  - Real-time **Order Journey Inspector** tracing sessions from Product View &rarr; Cart Addition &rarr; Order Placed.
  - **Generate Demo Order** button to inject real-time transactions into the live pipeline.
  - **Reset to Baseline** button restoring verified 30-day data.

---

## 🛠️ Pricing & Checkout Precision

Both demo storefronts feature strict calculation authority and input validation:
- **ShopPulse**:
  - Centralized calculation engine (`calculateCartPricing`) shared identically across cart and checkout.
  - Transparent 18% GST and shipping cost (Free &ge; ₹999, else ₹99) displayed before order submission.
  - Promotional coupon `PULSE10` (10% discount) preserved across modal transitions.
  - Cash on Delivery explicitly labeled **"Pending Collection"** (never claimed as paid).
  - Comprehensive checkout validation: Full name, valid email, 10-digit Indian phone, city, state, and 6-digit Indian PIN code.
- **TechMart**:
  - Free shipping threshold standardized at ₹2,500 (else ₹150).
  - 18% GST disclosed before checkout.
  - Full address and Indian PIN code validation blocking invalid step transitions.

---

## 💻 Local Development Setup

### 1. Prerequisites
- **Node.js** `>= 18.0.0` (Verified on Node v22)
- **npm** `>= 9.0.0`
- **Python** `>= 3.10.0` (Optional for local Python FastAPI ML service)

### 2. Quick Launch
```powershell
# Clone the repository
git clone https://github.com/Abhay122710/RetailPulse-Major-Project.git
cd "Major Project"

# Install dependencies across all subprojects
npm install

# Run all 5 services concurrently (ML, Connector, ShopPulse, TechMart, RetailPulse)
npm run dev

# Or run the stores and dashboard without Python
npm run dev:stores
```

### Local Ports
| Service | Technology | Port | URL |
|---|---|---|---|
| **RetailPulse BI Dashboard** | React 19, TypeScript, Vite | `5173` | [http://localhost:5173](http://localhost:5173) |
| **ShopPulse Storefront** | React 19, TypeScript, Vite | `3000` | [http://localhost:3000](http://localhost:3000) |
| **TechMart Storefront** | React 19, TypeScript, Vite | `5174` | [http://localhost:5174](http://localhost:5174) |
| **Central Connector API** | Node.js, Express, TypeScript | `5000` | [http://localhost:5000/api/health](http://localhost:5000/api/health) |
| **Python ML Service** | FastAPI, Scikit-learn, Pandas | `8000` | [http://localhost:8000/health](http://localhost:8000/health) |

---

## ☁️ Zero-Config Vercel Deployment

The project is pre-configured for seamless multi-storefront hosting on Vercel:
1. Root `package.json` specifies `"build": "node build-vercel.js"`.
2. The unified build script automatically:
   - Builds **ShopPulse** with base `/shoppulse/` into `RetailPulse/public/shoppulse`.
   - Builds **TechMart** with base `/techmart/` into `RetailPulse/public/techmart`.
   - Compiles **RetailPulse** with all static storefront assets bundled.
   - Deploys the complete distribution to root `dist/` with wildcard rewrites in `vercel.json`.

---

## 🧪 Comprehensive Verification Suite

RetailPulse includes automated test suites covering pipeline integrity, security hardening, and predictive algorithms:

```powershell
# Run Connector and Security Audit Tests (82 passing tests)
npm test

# Run Python Machine Learning Tests (33 passing tests)
npm run test:python

# Run All Tests (115 passing tests, 0 failures)
npm run test:all
```

---

## 🎓 Viva Presentation & Examiner Demonstration Guide

When presenting this major project to examiners, follow this 4-step demonstration flow:

### Step 1: The Problem & Architecture (1 minute)
- *"In multi-channel retail, stores often run on disparate platforms. ShopPulse represents general lifestyle retail, while TechMart represents high-ticket consumer electronics."*
- *"RetailPulse acts as the central business intelligence hub, ingesting events into a unified schema, computing reconciled financial metrics, and producing predictive forecasts."*

### Step 2: The Two Storefronts & Ingestion (2 minutes)
- Open **Open Stores &rarr; ShopPulse** from the top header. Add a product to cart, apply coupon `PULSE10`, and note the transparent GST breakdown (₹2,707 total).
- Complete checkout with cash on delivery. Note that it displays **"Pending Collection"**.
- Switch to **Open Stores &rarr; TechMart** and place an order.
- Switch back to **RetailPulse**: show the **Live Order Journey Inspector** under **Settings**, demonstrating that both orders were immediately captured and normalized into canonical records.

### Step 3: Reconciled Business Intelligence & Reports (2 minutes)
- Open the **Dashboard**: show how Total Revenue, Total Orders, AOV, and Units Sold reflect the newly placed orders.
- Switch between **7 Days**, **30 Days**, and **All Time** filters.
- Switch store scope to **ShopPulse** and **TechMart** to showcase the head-to-head performance comparison.
- Navigate to **Reports**: demonstrate that the numbers match the Dashboard to the rupee. Click **Export CSV** to demonstrate real-time report generation.

### Step 4: Machine Learning Forecasting & AI Insights (2 minutes)
- Navigate to **Forecast**: explain the combination of historical sales and forward predictions.
- Expand **"How this forecast works"**: explain the Ridge Regularized Regression model with additive seasonality, highlighting the **6.4% MAPE** compared to the naive baseline's **14.8% MAPE**.
- Navigate to **AI Insights**: click **Generate Insights** to show the four-part commercial breakdown (What happened, Evidence from data, What explains it, Suggested tactical actions).
