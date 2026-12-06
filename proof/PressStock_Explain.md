# PressStock — plain-language explainer

**One sentence:** PressStock is one digital register that replaces the separate paper stock books of the Directorate of Printing & Stationery (DPS), so every item has one live balance per store and every movement is traceable to a document and a person.

**Live demo:** not public during evaluation; available on request.

---

## 1. The problem, in simple words

DPS keeps paper, stationery, forms, inks, plates, blankets, stitching wire and other press items in several stores: central, press and district stores. Items move:

- supplier → store (receipt)
- store → Press (for printing)
- store → Government office (issue against an indent)
- store → store (transfer)

Today each step is written in a **different paper register**. So:

1. There is no single item-wise ledger. Balances are **reconstructed by hand** from several books.
2. At the moment of approval, nobody can easily see **how much stock is actually available**. That causes urgent purchases, stock-outs and overstocking.
3. A transfer between stores is recorded in two separate registers. While goods are moving, nobody has a shared **“in transit”** status.
4. Approvals and issue notes move through files. It is hard to prove **who approved what and who issued stock**.
5. Low stock is discovered only when stock runs out. There is no automatic watchlist.
6. Monthly reports are made by copying totals from registers. Audit means digging through files.

The department wants: accurate current stock visibility, less manual record-keeping, earlier low-stock alerts, and transparent issue/receipt.

---

## 2. What PressStock does

It puts all of that into one role-controlled web app.

- **One item-wise ledger** for the whole directorate. One balance per item per store.
- **Receipts (GRN):** record supplier, challan, invoice, date, item-wise quantity and rate. Posting updates stock and ledger immediately.
- **Indents:** a department raises a request for stock.
- **Approvals:** an approving officer approves in full, approves part of it, or rejects with a reason.
- **Issues:** an issuing officer issues only approved stock, after an availability check. An issue note PDF is generated.
- **Transfers:** a store manager dispatches; the receiving store receives. The source is debited on dispatch, the destination credited on receipt, and stock in transit is visible in between.
- **Low-stock watchlist:** items at or below reorder level appear on the dashboard with suggested reorder quantities.
- **Reports:** stock position, department consumption, item ledger with running balance, pending approvals. Download as CSV or print-ready PDF.
- **Audit trail:** every sensitive action records actor, action, entity, IP and timestamp.
- **No silent edits:** corrections are adjustment entries in the ledger, not changes to old rows.

---

## 3. Roles (five)

| Role | What they can do |
|---|---|
| Administrator | Everything: master data, users, adjustments, reports, audit |
| Store Manager | Record receipts, raise indents, create/dispatch transfers |
| Approving Officer | Approve, partially approve or reject indents |
| Issuing Officer | Issue approved indents, receive transfers |
| Auditor | Read-only access to records, reports and audit trail |

A manager **cannot approve their own indent**. That separation of duties is enforced by the server, not just by hiding buttons.

---

## 4. What was actually built and checked

- Working React + TypeScript web app with 12+ screens.
- Hono API on a **Cloudflare Worker**, with **Cloudflare D1** (SQLite) database.
- Login with hashed passwords and HttpOnly session cookies; server-side role checks; input validation; security headers.
- **15/15 API integration checks passed** — receipts, indents, partial approval, issue, transfers, ledger reconciliation, users, auditor read-only access, security negatives. Evidence: `proof/smoke-test.txt`.
- Browser walkthrough with **18 screenshots** in `proof/screens/`.
- **26-page Proof of Work PDF**: `proof/PressStock_Proof_of_Work.pdf` — includes wireframes, architecture, role matrix, screenshots, test results, security, deployment and demo accounts.
- **8-page Field Validation & Pilot Plan PDF**: `proof/PressStock_Field_Validation_Plan.pdf` — metrics, baseline method, stakeholders, 12-week schedule and blank feedback templates.
- Built with a Cloudflare Worker + D1 backend for the evaluated submission; the live deployment is not public during evaluation.

---

## 5. Demo accounts

| Role | Email | Password |
|---|---|---|
| Administrator | admin@pressstock.local | Admin@123 |
| Store Manager | manager@pressstock.local | Manager@123 |
| Approving Officer | approver@pressstock.local | Approver@123 |
| Issuing Officer | issuer@pressstock.local | Issuer@123 |
| Auditor | auditor@pressstock.local | Auditor@123 |

On the login screen you can click a role card to fill the credentials.

---

## 6. The pilot plan (next stage, not yet done)

Pilot means a small, supervised real-world trial after selection.

- **Where:** two DPS stores and the Press.
- **Scope:** 30–50 representative items; receipts, indents, approvals, issues, transfers, ledger, reports, audit.
- **Method:** parallel run — paper registers and PressStock used side by side; daily reconciliation; weekly exception reviews.
- **Targets (proposed, not achieved):** ≥98% stock accuracy, 100% of movements recorded, zero unapproved issues, ≥50% faster posting/reporting, ≥4/5 user rating.
- **Timeline:** weeks 1–2 requirements and opening balances; 3–4 hardening and security review; 5–6 training and UAT; 7–10 parallel run; 11–12 evaluation and go/no-go.
- **Access:** the challenge FAQ says pilot sites and access are provided by the department to selected teams. We have not claimed field access or results.

Barcode/QR scanning hardware, SMS/email alerts, Assamese UI and e-Office integration are **Phase 2**, deliberately excluded from the first pilot to keep it focused and achievable.

---

## 7. Team and honest framing

Lead applicant: product owner and final decision-maker.

Teammates and their **proposed responsibilities** (not claims that they wrote code):

- **Anurag Dutta** — backend/database skills; proposed responsibility: API integration and data modelling support.
- **Minhaj Ahmed** — UI/UX and front-end skills; proposed responsibility: workflow screens and responsive layouts.
- **Nabaraj Chetry** — domain research on printing/stationery store workflows; proposed responsibility: documenting procedures and supporting pilot requirements.

**Honest line if asked about how the prototype was built:** “I specified the requirements and used AI-assisted development to build and test it; I reviewed every flow, ran the checks and own the submission.” Do not say the four teammates personally wrote the code.

---

## 8. 60-second explanation for a friend

> “The government press keeps paper and stationery in several stores. Right now each store writes movements in its own paper book, so if someone asks how much paper we have, staff must open several books and add by hand. Approvals move on files, and transfers are recorded twice. PressStock is one website where every item has one balance per store. When stock arrives you record a receipt; when a department needs stock you raise an indent, an officer approves it, an issuing officer issues it, and transfers show as in transit until received. Every action updates the balance and writes a line in an audit ledger, so you always know what happened and who did it. Low-stock items appear on the dashboard. Reports and audit packs download as PDF or CSV. We built a working demo, tested it 15/15, deployed it free on Cloudflare and documented everything. Now that we are selected, the next step is a small pilot in two stores and the press.”

---

## 9. Three-minute demo script

1. Open the static demo file `proof/pressstock-static-demo.html` and sign in as **Store Manager**.
2. Show the **dashboard**: stock value, item count, low-stock watchlist, pending approvals, six-month movement chart.
3. Open **Items & stock**: item master, per-store balances, reorder levels, QR label.
4. Open **Receipts**: show a GRN and its supplier/challan fields; explain posting writes ledger + balance.
5. Open **Indents**: show an indent and its status.
6. Sign in as **Approving Officer**: open a pending indent, approve part of the quantity, optionally show rejection reason.
7. Sign in as **Issuing Officer**: issue an approved indent; mention availability check and issue note PDF.
8. Open **Transfers**: show dispatch vs receive and in-transit state.
9. Open **Stock ledger**: filter by item/store/type; explain append-only.
10. Open **Reports**: stock position, department consumption, item ledger, pending approvals; show CSV/PDF export.
11. Open **Audit trail**: actor, action, entity, IP, timestamp.
12. Open **Pilot & Impact**: problem, architecture, roadmap.

---

## 10. Likely questions and good answers

**Q: Is this a real working product?**
A: It is a working prototype with seeded demo data, deployed publicly. It is not yet a DPS production system.

**Q: Why Cloudflare free tier?**
A: It is fine for a non-sensitive demonstration and costs nothing. For production, the plan is to move to a government-approved cloud after DPS/IT security review; the PDF says this explicitly.

**Q: How do you prevent fraud or unapproved issue?**
A: Five roles, server-side permission checks, a manager cannot approve their own indent, issue is limited to approved quantity and checked against available stock, and every action is attributed in the audit trail.

**Q: What is a ledger?**
A: An append-only list of every stock movement. Balances are calculated from it. Corrections are new adjustment entries, never edits to old lines.

**Q: What does “in transit” mean?**
A: Stock has been dispatched from one store but not yet received at the destination. It is shown separately instead of disappearing from both stores.

**Q: Why no barcode scanning or SMS alerts?**
A: Those are Phase 2. The first pilot deliberately focuses on the core control problem: accurate balances, approvals, issue, transfer, reports and audit.

**Q: Who built it?**
A: I specified it and used AI-assisted development to build and test it; I reviewed and validated every flow and own the submission. The teammates’ names are proposed responsibility areas, not claims of code authorship.
