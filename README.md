# PressStock

**Digital Inventory & Movement Tracking for the Directorate of Printing & Stationery, Government of Assam.**

PressStock is a working prototype built for **NESFIC 2026 · Stream 1 · Problem NESFIC-D-39**. It replaces manual store registers with a role-controlled, audit-ready system for paper, stationery, forms and press items moving between stores, the Press and recipient Government offices.

> Prototype disclaimer: this is an independent NESFIC submission, not an official production system of the Government of Assam. All demo data is fictional and for evaluation only.

## 🏆 Winning application — NESFIC 2026

PressStock was selected as **one of three winners** for challenge **NESFIC-D-39: Digital Inventory & Movement Tracking for Government Press and Stationery**. Application ID: **NESFIC-S1-14247443**.

**Proof of winning:** [official NESFIC 2026 results](https://startup.assam.gov.in/nesfic26/result) → search `d-39`.

<a href="https://startup.assam.gov.in/nesfic26/result"><img src="proof/screens/18-results-d39.png" alt="Official results showing NESFIC-D-39 winners" width="720"></a>

### Prototype screenshots

| Dashboard | Items & stock | Receipt entry |
| :---: | :---: | :---: |
| ![Dashboard](proof/screens/02-dashboard.png) | ![Items](proof/screens/03-items.png) | ![Receipt entry](proof/screens/11-receipt-entry.png) |

| Indents | Partial approval | Stock ledger |
| :---: | :---: | :---: |
| ![Indents](proof/screens/05-indents.png) | ![Approval](proof/screens/13-approve-quantities.png) | ![Ledger](proof/screens/07-ledger.png) |

More screenshots are in [`proof/screens/`](proof/screens/) and in the [public landing page](https://fiden934.github.io/pressstock/).

---

## Why this fits NESFIC-D-39

The problem statement asks for a system that can:

- digitise the **inflow, stock and outflow** of paper, stationery, forms and press items;
- replace **manual stock registers** with item-wise receipts, issues, balances and transaction history;
- provide **real-time availability** of stock to store staff and officers;
- handle **movements between stores, the Press and recipient Government offices**;
- enforce **role-based access and approval controls**;
- raise **low-stock alerts** and produce **inventory reports**;
- support **search**, a complete **audit trail**, and **downloadable records**.

PressStock implements each of these as a working screen and a server-side control. The in-app **Pilot & Impact** page maps the requirements, architecture, pilot plan and evaluation criteria in a judge-ready format.

---

## Feature tour

| Area | What is implemented |
| --- | --- |
| Dashboard | Live stock value, item count, low-stock and pending-approval KPIs; 6-month receipt/issue trend; low-stock watchlist with consumption-aware reorder suggestions; recent movement feed. |
| Items & stock | Item master, per-store balances, reorder levels, unit prices, stock adjustments, QR label printing, item movement history. |
| Receipts (GRN) | Supplier, challan, invoice, item-wise quantities and rates. Posting a GRN immediately writes ledger entries and updates balances. |
| Indents & issues | Department indent → approving officer approval (full or partial) or rejection with reason → issuing officer issue note. Stock availability is checked before issue. |
| Store transfers | Create, dispatch and receive inter-store transfers. Source stock is debited on dispatch, destination credited on receipt; in-transit stock is visible. |
| Stock ledger | One append-only register for receipts, issues, transfers, adjustments and reversals, with filters by item, store, movement type and date. |
| Reports | Stock position by store, department consumption, item ledger with running balance, pending approvals. CSV and print-ready PDF exports. |
| Search | Search and filter across items, receipts, indents, transfers, ledger, reports, audit and master data. |
| Audit trail | Immutable record of sign-ins, receipts, approvals, issues, transfers, adjustments, master-data changes and user administration, with actor, IP and timestamp. |
| Administration | Stores, categories, departments, suppliers, users and roles, with least-privilege access enforced on the server. |

### Deliberately out of scope for the pilot

- File attachments (R2 may require billing setup on a new Cloudflare account).
- Email/SMS notifications (no paid email or SMS provider).
- Barcode hardware integration, QR scanning and Assamese localisation — planned for Phase 2.
- e-Office integration and statutory accounting exports — planned integrations, not claimed as complete.

---

## Demo accounts

The database is seeded automatically on the first request. All accounts use the **same credentials shown on the login screen** (click a demo card to fill the form).

| Role | Email | Password | Typical use |
| --- | --- | --- | --- |
| Administrator | `admin@pressstock.local` | `Admin@123` | Full access, master data, users, stock adjustments |
| Store Manager | `manager@pressstock.local` | `Manager@123` | Receipts, indents, transfers, reports |
| Approving Officer | `approver@pressstock.local` | `Approver@123` | Approve or reject indents, review stock |
| Issuing Officer | `issuer@pressstock.local` | `Issuer@123` | Issue approved indents, receive transfers |
| Auditor | `auditor@pressstock.local` | `Auditor@123` | Read-only records, reports, audit trail |

### Five-minute judge walkthrough

1. **Sign in as Store Manager** → *Receipts (GRN)* → record a receipt. Watch the item balance and ledger update.
2. **Raise an indent** → *Indents & Issues* → choose a department, store and item. The form shows available stock.
3. **Sign in as Approving Officer** → approve the indent in full or part, or reject it with a reason.
4. **Sign in as Issuing Officer** → issue the approved indent. Open the issue note PDF.
5. **Move stock** → *Store Transfers* → dispatch, then sign in as Issuing Officer and receive. Source and destination balances change.
6. **Check governance** → *Audit Trail* → filter recent actions. Then *Reports* → download the stock-position PDF.
7. **Review the submission** → *Pilot & Impact* for the D-39 mapping, architecture, pilot plan, cost and roadmap.

> The API smoke test creates temporary records. Run `npm run db:reset:local` after testing to restore the clean demo dataset.

---

## Architecture

```
Browser (React 19 SPA)
        │  HTTPS, HttpOnly session cookie
        ▼
Cloudflare Worker  (Hono API + static asset serving)
        │  Prepared statements, batched writes
        ▼
Cloudflare D1  (SQLite)
  ├─ stock_ledger      append-only source of truth
  ├─ stock_balance     materialised balance per item per store
  ├─ receipts / lines  GRN documents
  ├─ indents / lines   approval workflow
  ├─ issues / lines    issue notes
  ├─ transfers / lines inter-store movements
  ├─ audit_logs        immutable action history
  └─ master data       users, stores, categories, items, departments, suppliers
```

### Ledger invariants

- `stock_ledger` is **append-only**: entries are never edited or deleted.
- Every receipt, issue, transfer and adjustment writes ledger entries and updates `stock_balance` in the **same D1 batch**.
- A correction is posted as an **adjustment entry**, preserving the original paper trail.
- Transfers debit the source on dispatch and credit the destination on receipt, so stock in transit is explicit.
- Document numbers use counters in `settings` (`DPS/GRN/2026/001`, `DPS/IND/2026/001`, `DPS/ISS/2026/001`, `DPS/TRF/2026/001`, `DPS/ADJ/2026/001`).

### Stack

- **React 19 + Vite 8 + TypeScript** — responsive single-page app, route-level code splitting.
- **Tailwind CSS v4** — custom design system and Government-report typography.
- **Hono on Cloudflare Workers** — API, session auth, RBAC, security headers.
- **Cloudflare D1** — managed SQLite database.
- **TanStack Query** — server-state caching and invalidation.
- **jsPDF + jspdf-autotable** — client-side PDF registers.
- **Recharts** — dashboard and consumption charts.
- **qrcode** — printable QR item labels.

No servers, containers, paid database or paid PDF service are required.

---

## Run locally

### Prerequisites

- Node.js 20 or newer
- A Cloudflare account for deployment (not required for local development)

```bash
npm install
npm run build      # builds dist/client, required by the Worker assets binding
npm run dev        # API on http://127.0.0.1:8787, Vite on http://127.0.0.1:5173
```

Open **http://127.0.0.1:5173**. The Vite dev server proxies `/api` to Wrangler.

For a single-origin preview that matches production:

```bash
npm run build
npx wrangler dev --port 8787
# open http://127.0.0.1:8787
```

The Worker creates the schema and seeds demo data automatically on first use. No migration command is required for local development.

### Useful scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Vite + Wrangler watch mode |
| `npm run dev:api` | Wrangler API only (port 8787) |
| `npm run build` | Production client build |
| `npm run typecheck` | TypeScript checks for client and Worker |
| `npm run preview` | Build and serve with Wrangler |
| `npm run smoke` | End-to-end API smoke test (server must be running) |
| `npm run db:reset:local` | Delete local D1 state and reseed on next start |
| `npm run db:migrate:local` | Apply `migrations/0001_init.sql` to local D1 |
| `npm run db:migrate` | Apply migrations to the remote D1 database |

---

## Deploy to Cloudflare (free)

You need a Cloudflare account. Workers Free and D1 Free are sufficient for a pilot. No credit card or paid add-on is required for the configuration in this repository.

### 1. Authenticate

```bash
npx wrangler login
```

### 2. Create the D1 database

```bash
npx wrangler d1 create pressstock-db
```

Copy the printed `database_id`.

### 3. Set the database ID

Edit `wrangler.jsonc` and replace the placeholder:

```jsonc
"d1_databases": [
  {
    "binding": "DB",
    "database_name": "pressstock-db",
    "database_id": "PASTE_YOUR_REAL_DATABASE_ID_HERE",
    "migrations_dir": "migrations"
  }
]
```

### 4. Apply the schema

```bash
npm run db:migrate
```

The runtime also creates missing tables automatically, but applying the migration explicitly is recommended for production.

### 5. Build and deploy

```bash
npm run build
npm run deploy
```

Wrangler prints a URL such as `https://pressstock.<your-subdomain>.workers.dev`. Open it and sign in with a demo account. The first request seeds the demo dataset.

### 6. Optional: custom domain

In the Cloudflare dashboard, add a route or custom domain to the Worker (for example `pressstock.assam.gov.in` in a real rollout). This is optional; the `workers.dev` URL is free.

### Free-tier notes

| Resource | Free allowance used here |
| --- | --- |
| Workers requests | 100,000 per day |
| Workers CPU | 10 ms per request |
| D1 storage | 5 GB total |
| D1 reads | 5 million rows per day |
| D1 writes | 100,000 rows per day |
| Static assets | Included, free |

Design choices that keep the pilot inside these limits:

- PDFs are generated **in the browser**, not on the Worker.
- Password hashing uses PBKDF2-SHA256 with 10,000 iterations. If login CPU becomes tight, lower the iteration count or move to Workers Paid for the production rollout.
- No R2, Queues, Cron Triggers or email providers are required.
- Route-level code splitting keeps the initial download small.

For a real directorate deployment, move to Workers Paid and enable D1 read replication/backups. The free tier is intended for the pilot and evaluation.

---

## Security model

- **Sessions:** random 256-bit token, stored hashed in D1, sent as an `HttpOnly`, `SameSite=Lax` cookie.
- **Passwords:** PBKDF2-SHA256 with a per-user salt, 10,000 iterations.
- **Login throttling:** repeated failures are rate-limited per email/IP pair.
- **RBAC:** permission checks run on the server for every mutating route, not only in the UI.
- **Audit:** actor, action, entity, details, IP and timestamp for every sensitive action.
- **Headers:** CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, referrer policy and permissions policy.
- **Input validation:** every write route validates its payload with Zod.
- **No client-side secrets:** the SPA only talks to same-origin `/api` routes.

### Role matrix

| Capability | Admin | Manager | Approver | Issuer | Auditor |
| --- | :---: | :---: | :---: | :---: | :---: |
| View dashboard, stock, ledger | ✓ | ✓ | ✓ | ✓ | ✓ |
| Record receipts | ✓ | ✓ | — | — | — |
| Raise / cancel indents | ✓ | ✓ | — | — | — |
| Approve / reject indents | ✓ | — | ✓ | — | — |
| Issue approved indents | ✓ | — | — | ✓ | — |
| Create / dispatch transfers | ✓ | ✓ | — | — | — |
| Receive transfers | ✓ | ✓ | — | ✓ | — |
| Stock adjustments | ✓ | — | — | — | — |
| Master data | ✓ | — | — | — | — |
| Users & roles | ✓ | — | — | — | — |
| Audit trail | ✓ | — | — | — | ✓ |
| Reports & exports | ✓ | ✓ | ✓ | ✓ | ✓ |

---

## API overview

All routes are same-origin under `/api` and require a session unless noted.

| Route | Purpose |
| --- | --- |
| `GET /api/health` | Public health check |
| `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | Session lifecycle |
| `POST /api/auth/change-password` | Change own password |
| `GET /api/dashboard` | KPIs, trends, low-stock watchlist, recent movements |
| `GET/POST/PATCH /api/items`, `POST /api/items/:id/adjust` | Item master and stock adjustments |
| `GET/POST /api/receipts`, `GET /api/receipts/:id` | Goods received notes |
| `GET/POST /api/indents`, `GET /api/indents/:id` | Indent register |
| `POST /api/indents/:id/approve`, `/reject`, `/issue`, `/cancel` | Approval and issue workflow |
| `GET/POST /api/transfers`, `GET /api/transfers/:id` | Inter-store transfers |
| `POST /api/transfers/:id/dispatch`, `/receive`, `/cancel` | Transfer lifecycle |
| `GET /api/ledger`, `GET /api/ledger/recent` | Stock ledger |
| `GET /api/reports/stock`, `/consumption`, `/item-ledger`, `/pending` | Reports |
| `GET /api/audit`, `GET /api/audit/actions` | Audit trail |
| `GET/POST/PATCH /api/users` | User administration |
| `GET/POST/PATCH /api/stores`, `/categories`, `/departments`, `/suppliers` | Master data |
| `GET /api/meta` | Combined dropdown data |

Errors use `{ "error": "message", "details"?: string[] }` with appropriate 4xx/5xx status codes.

---

## Project structure

```
pressstock/
├─ migrations/
│  └─ 0001_init.sql          # production D1 migration
├─ public/
│  └─ favicon.svg
├─ scripts/
│  ├─ smoke.mjs              # end-to-end API test
│  └─ reset-local.mjs        # reset local D1 state
├─ src/
│  ├─ client/
│  │  ├─ components/         # Layout + UI primitives
│  │  ├─ lib/                # API client, auth context, exports, utils
│  │  ├─ pages/              # Dashboard, Items, Receipts, Indents, Transfers,
│  │  │                      # Ledger, Reports, MasterData, Users, Audit, Pilot
│  │  ├─ App.tsx             # lazy routes
│  │  └─ index.css           # Tailwind v4 theme
│  ├─ shared/                # Types, constants, permissions, demo credentials
│  └─ worker/
│     ├─ db/                 # schema SQL, auto-init, seed
│     ├─ lib/                # auth, D1 helpers, permissions, ledger helpers
│     ├─ routes/             # Hono route modules
│     └─ index.ts            # Worker entry, middleware, asset fallback
├─ wrangler.jsonc
├─ vite.config.ts
├─ tsconfig.json
├─ tsconfig.worker.json
└─ package.json
```

---

## NESFIC evaluation alignment

| Criterion | How PressStock responds |
| --- | --- |
| **Problem fit** | Built directly against NESFIC-D-39, with the stores, item types and recipient-office flows described in the statement. |
| **Innovation & merit** | Append-only ledger, materialised balances, consumption-aware reorder suggestions, in-transit visibility, QR labels and a zero-cost edge deployment. |
| **Maturity** | Complete working prototype with seeded data, five roles, end-to-end workflows, reports, audit, exports and an API smoke test. |
| **Feasibility** | One Worker and one D1 database; free-tier deployment; four-week pilot plan; no procurement of servers or licences. |
| **Impact** | Faster register reconciliation, live stock visibility, approval-backed issues and an attributable audit trail. |
| **Team & presentation** | In-app judge demo script, pilot plan, architecture, cost model, role matrix and roadmap. |

---

## Roadmap after the pilot

1. **Barcode / QR scanning** for issue and stock verification.
2. **Assamese / English UI** with a language toggle.
3. **Automated reorder workflow** using lead times and consumption thresholds.
4. **e-Office and email notifications** when stock is issued or ready for collection.
5. **D1 backups, read replication and Workers Paid** for production SLAs.
6. **Budget and procurement integration** for sanctioned indents and purchase orders.

---

## Public demo and evidence

- **Public landing page:** https://fiden934.github.io/pressstock/ — screenshots and document links.
- **Live deployment:** not public during evaluation; available to evaluators on request.
- **Offline static demo:** `proof/pressstock-static-demo.html` — open it directly in a browser; no backend required.
- **Proof of Work:** `proof/PressStock_Proof_of_Work.pdf` (26 pages: wireframes, architecture, screenshots, test results, security, deployment).
- **Field Validation & Pilot Plan:** `proof/PressStock_Field_Validation_Plan.pdf` (8 pages: metrics, stakeholders, 12-week schedule, blank feedback templates).
- **Screenshots:** `proof/screens/` (22 images).
- **API test evidence:** `proof/smoke-test.txt` (15/15 checks passed).
- **Plain-language explainer:** `proof/PressStock_Explain.md`.

The PDFs in this public repository have personal contact details removed. The files used for the NESFIC submission remain private.

---

## License and attribution

Built for NESFIC 2026 as a prototype submission. Fonts are loaded from Google Fonts (Manrope and Space Grotesk). Icons are from Lucide. The Government of Assam name and emblem are used only to describe the challenge context; this project is not an official Government publication. Released under the MIT License — see `LICENSE`.
