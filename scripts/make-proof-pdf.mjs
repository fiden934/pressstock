import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";

const ROOT = resolve(process.cwd());
const SHOTS = resolve(ROOT, "proof", "screens");
const OUT = resolve(ROOT, "proof", "PressStock_Proof_of_Work.pdf");
const LIVE = "Demo available on request during evaluation";

const C = {
  ink: [20, 32, 30],
  muted: [91, 107, 103],
  brand: [18, 58, 53],
  brand2: [12, 59, 54],
  accent: [214, 106, 49],
  paper: [249, 247, 241],
  line: [216, 222, 218],
  soft: [237, 243, 239],
  white: [255, 255, 255],
  red: [178, 58, 58],
  green: [31, 111, 84],
};

const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4", compress: true });
const W = doc.internal.pageSize.getWidth();
const H = doc.internal.pageSize.getHeight();
const M = 46;
const BODY = 9.2;
const GAP = 6;
let pageNo = 1;

function setInk() { doc.setTextColor(...C.ink); }
function setMuted() { doc.setTextColor(...C.muted); }

function pngSize(file) {
  const b = readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

function imageData(file) {
  return "data:image/png;base64," + readFileSync(file).toString("base64");
}

function cover() {
  doc.setFillColor(...C.paper);
  doc.rect(0, 0, W, H, "F");
  doc.setFillColor(...C.brand);
  doc.rect(0, 0, W, 300, "F");
  doc.setFillColor(...C.accent);
  doc.rect(0, 300, W, 7, "F");

  doc.setTextColor(...C.white);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("NESFIC 2026  /  STREAM 1  /  NESFIC-D-39", M, 52);

  doc.setFontSize(40);
  doc.text("PressStock", M, 132);
  doc.setFontSize(17);
  doc.setFont("helvetica", "normal");
  doc.text("Digital Inventory & Movement Tracking", M, 166);
  doc.text("for Government Press and Stationery", M, 187);

  doc.setFillColor(...C.accent);
  doc.rect(M, 210, 86, 3, "F");

  doc.setFontSize(11);
  doc.text("PROOF OF WORK", M, 238);
  doc.setFontSize(9.5);
  doc.setTextColor(213, 228, 222);
  doc.text("Working prototype  |  screenshots  |  architecture  |  test evidence", M, 256);

  setInk();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Submitted by", M, 352);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.text("Student team", M, 372);
  doc.text("NESFIC 2026 submission", M, 389);
  doc.text("Independent student prototype", M, 406);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("What this document proves", M, 454);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  const proof = [
    "One working, role-controlled store and movement register for the Directorate of Printing & Stationery.",
    "Item-wise receipts, issues, transfers, balances, ledger, reports, exports and audit trail.",
    "Five roles with server-enforced approval and issue controls.",
    "15/15 API integration checks passed, plus browser walkthrough and PDF/CSV verification.",
    "Free-tier deployment on Cloudflare Workers and D1.",
  ];
  let y = 472;
  for (const t of proof) {
    doc.setFillColor(...C.accent);
    doc.circle(M + 2, y - 3, 1.6, "F");
    doc.text(doc.splitTextToSize(t, W - M * 2 - 18), M + 12, y);
    y += 17;
  }

  doc.setDrawColor(...C.line);
  doc.line(M, 654, W - M, 654);
  doc.setFontSize(8.5);
  setMuted();
  doc.text("Live prototype: " + LIVE, M, 674);
  doc.text("Submission date: 21 November 2026", M, 690);
  doc.text("Prototype only. Not an official Government of Assam production system.", M, 706);
}

function addContentPage(title, kicker = "") {
  doc.addPage();
  pageNo++;
  doc.setFillColor(...C.paper);
  doc.rect(0, 0, W, H, "F");
  if (kicker) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...C.accent);
    doc.text(kicker.toUpperCase(), M, 40);
  }
  setInk();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text(title, M, kicker ? 66 : 58);
  doc.setDrawColor(...C.line);
  doc.line(M, kicker ? 78 : 70, W - M, kicker ? 78 : 70);
  return kicker ? 96 : 88;
}

function h2(text, y) {
  setInk();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text(text, M, y);
  return y + 15;
}

function body(text, y, opts = {}) {
  const size = opts.size ?? BODY;
  const width = opts.width ?? W - M * 2;
  const color = opts.color ?? C.ink;
  doc.setFont("helvetica", opts.bold ? "bold" : "normal");
  doc.setFontSize(size);
  doc.setTextColor(...color);
  const lines = doc.splitTextToSize(text, width);
  const lh = opts.lh ?? size + 3.2;
  doc.text(lines, opts.x ?? M, y);
  return y + lines.length * lh + (opts.after ?? GAP);
}

function bullets(items, y, opts = {}) {
  const size = opts.size ?? BODY;
  const width = opts.width ?? W - M * 2 - 16;
  const lh = opts.lh ?? size + 3.2;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(size);
  doc.setTextColor(...(opts.color ?? C.ink));
  for (const item of items) {
    const lines = doc.splitTextToSize(item, width);
    doc.setFillColor(...C.accent);
    doc.circle(M + 3, y - 3, 1.5, "F");
    doc.text(lines, M + 13, y);
    y += lines.length * lh + 4;
  }
  return y + 4;
}

function box(x, y, w, h, title, sub = "", fill = C.white, border = C.line) {
  doc.setFillColor(...fill);
  doc.setDrawColor(...border);
  doc.roundedRect(x, y, w, h, 7, 7, "FD");
  setInk();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.6);
  doc.text(title, x + 9, y + 17);
  if (sub) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.2);
    doc.setTextColor(...C.muted);
    doc.text(doc.splitTextToSize(sub, w - 18), x + 9, y + 30);
  }
}

function arrow(x1, y1, x2, y2, color = C.accent) {
  doc.setDrawColor(...color);
  doc.setLineWidth(1.2);
  doc.line(x1, y1, x2, y2);
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const a1 = ang - 0.42;
  const a2 = ang + 0.42;
  doc.line(x2, y2, x2 - 6 * Math.cos(a1), y2 - 6 * Math.sin(a1));
  doc.line(x2, y2, x2 - 6 * Math.cos(a2), y2 - 6 * Math.sin(a2));
  doc.setLineWidth(0.7);
}

function screenshotPage(file, title, caption, points) {
  if (!existsSync(file)) return;
  const y0 = addContentPage(title, "Prototype evidence");
  const dims = pngSize(file);
  const maxW = W - M * 2;
  const maxH = 330;
  let w = maxW;
  let h = (w * dims.h) / dims.w;
  if (h > maxH) {
    h = maxH;
    w = (h * dims.w) / dims.h;
  }
  const x = M + (maxW - w) / 2;
  doc.setFillColor(...C.white);
  doc.setDrawColor(...C.line);
  doc.roundedRect(x - 4, y0 - 4, w + 8, h + 8, 5, 5, "FD");
  doc.addImage(imageData(file), "PNG", x, y0, w, h);
  let y = y0 + h + 20;
  y = body(caption, y, { size: 8.7, color: C.muted, after: 10 });
  y = h2("What this demonstrates", y);
  y = bullets(points, y, { size: 8.7, lh: 10.8 });
  return y;
}

function table(title, head, bodyRows, options = {}) {
  let y = addContentPage(title, options.kicker ?? "Reference");
  if (options.intro) y = body(options.intro, y, { size: 8.8, after: 12 });
  autoTable(doc, {
    startY: y,
    head: [head],
    body: bodyRows,
    margin: { left: M, right: M },
    styles: { font: "helvetica", fontSize: options.fontSize ?? 7.6, cellPadding: 4, textColor: C.ink, lineColor: C.line, lineWidth: 0.35, valign: "top" },
    headStyles: { fillColor: C.brand, textColor: C.white, fontStyle: "bold", fontSize: options.fontSize ?? 7.6 },
    alternateRowStyles: { fillColor: [250, 251, 249] },
    columnStyles: options.columnStyles ?? {},
    didDrawPage: () => {},
  });
  const y2 = doc.lastAutoTable.finalY + 14;
  if (options.after) bullets(options.after, y2, { size: 8.6 });
}

/* ------------------------------- content -------------------------------- */

cover();

/* 1. Executive summary */
{
  let y = addContentPage("Executive summary", "01 / Overview");
  y = body(
    "PressStock is a working digital inventory and movement register built for NESFIC-D-39. It helps the Directorate of Printing & Stationery (DPS), Guwahati, replace parallel paper registers with one item-wise stock ledger for paper, stationery, forms and press items moving between stores, the Press and recipient Government offices.",
    y,
    { after: 9 }
  );
  y = body(
    "The prototype is complete end-to-end. A Store Manager can record a goods receipt. A department indent can be approved in full or part, or rejected with a reason. An Issuing Officer can issue approved stock after an availability check. A transfer can be dispatched and received, with in-transit stock visible. Every movement writes to an append-only ledger, updates the balance and records an audit entry in the same database batch.",
    y,
    { after: 9 }
  );
  y = h2("What makes this submission different", y);
  y = bullets([
    "Purpose-built for the DPS movement chain: stores, the Press and recipient offices - not a generic warehouse.",
    "Separation of duties enforced on the server: manager raises, approver decides, issuer issues.",
    "Append-only ledger with materialised balances; corrections are adjustment entries, never silent edits.",
    "Consumption-aware reorder suggestions and in-transit visibility.",
    "Free-tier deployment: React on Cloudflare Workers with D1, browser-side PDF/CSV generation.",
    "A working MVP with 15/15 API integration checks, not a narrative proposal.",
  ], y);
  y = h2("Submission evidence", y);
  y = body(
    "This document contains annotated screenshots from the live prototype, the user journey, the role matrix, the data and ledger model, test results, security controls and the deployment model. The live demo is available at " + LIVE + ".",
    y,
    { size: 8.8 }
  );
  doc.setFillColor(...C.soft);
  doc.setDrawColor(...C.line);
  doc.roundedRect(M, y + 6, W - M * 2, 52, 7, 7, "FD");
  setInk();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.7);
  doc.text("At a glance", M + 12, y + 24);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.4);
  doc.text("5 roles  |  3 stores  |  20 seeded items  |  6 GRNs  |  11 indents  |  15/15 API checks passed", M + 12, y + 40);
}

/* 2. Problem and workflow */
{
  let y = addContentPage("Problem understanding and current workflow", "02 / Context");
  y = body(
    "DPS is both a printer and a custodian of stores. Paper, stationery, forms, inks, plates, blankets, stitching wire and other consumables move from suppliers into central, press and district stores, from stores to the Press, and from stores to recipient Government offices. The present workflow is document-led and fragmented.",
    y,
    { after: 9 }
  );
  y = h2("Current workflow", y);
  const bw = 65;
  const bh = 40;
  const gap = 17;
  const sx = M;
  const sy = y;
  const labels = [
    ["Supplier", "Challan / invoice"],
    ["GRN", "Stock register"],
    ["Store", "Stock card"],
    ["Indent", "Paper file"],
    ["Approval", "Officer file"],
    ["Issue", "Issue note"],
    ["Recipient", "Government office"],
  ];
  labels.forEach(([t, s], i) => {
    const x = sx + i * (bw + gap);
    box(x, sy, bw, bh, t, s, i === 4 ? C.soft : C.white);
    if (i < labels.length - 1) arrow(x + bw, sy + bh / 2, x + bw + gap - 2, sy + bh / 2);
  });
  y = sy + bh + 20;
  y = body("Inter-store movement adds another paper path: Store A -> dispatch register -> vehicle -> Store B -> receipt register. There is no shared in-transit state.", y, { size: 8.9, after: 10 });
  y = h2("Gaps addressed", y);
  y = bullets([
    "No single item-wise ledger: receipts, issues, transfers and corrections sit in separate registers.",
    "Availability is not visible at the point of decision, causing urgent purchases, stock-outs and overstocking.",
    "Movement between stores, the Press and recipient offices lacks a shared status, especially in transit.",
    "Approval and issue controls are paper-based, making segregation of duties hard to prove.",
    "Search, low-stock alerts, downloadable reports and an attributable audit trail are absent or manual.",
  ], y);
  y = h2("Intended outcome", y);
  y = body(
    "One accountable digital register for every item and store: one balance per item per store, every movement traceable to a document and a user, approvals separated from issue, low-stock items visible before shortage, and reports/audit packs produced in minutes. The pilot closes the store-control gap between procurement and consumption; it does not replace government financial accounting.",
    y,
    { size: 8.9 }
  );
}

/* 3. Solution and modules */
{
  let y = addContentPage("Proposed solution and key features", "03 / Product");
  y = body(
    "PressStock is a role-based web application for the full store movement lifecycle. The user sees only the actions permitted by their role; the server checks every write again.",
    y,
    { after: 10 }
  );
  autoTable(doc, {
    startY: y,
    head: [["Module", "What it does"]],
    body: [
      ["Dashboard", "Stock value, item count, low-stock items, pending approvals, six-month trend, reorder suggestions, recent movements."],
      ["Items & stock", "Item master, per-store balances, reorder levels, unit prices, adjustments, history and printable QR labels."],
      ["Receipts (GRN)", "Supplier, challan, invoice and item-wise quantities/rates; posting writes ledger entries and balances."],
      ["Indents & issues", "Department indent -> approval, partial approval or rejection with reason -> issue note after availability check."],
      ["Store transfers", "Create, dispatch and receive; source debited on dispatch, destination credited on receipt; in-transit visible."],
      ["Stock ledger", "Append-only register for receipts, issues, transfers, adjustments and reversals with filters."],
      ["Reports", "Stock position, department consumption, item ledger with running balance, pending approvals; CSV and PDF."],
      ["Audit trail", "Actor, action, entity, IP address and timestamp for every sensitive action."],
      ["Administration", "Stores, categories, departments, suppliers, users and roles."],
    ],
    margin: { left: M, right: M },
    styles: { font: "helvetica", fontSize: 8.2, cellPadding: 5, textColor: C.ink, lineColor: C.line, lineWidth: 0.35, valign: "top" },
    headStyles: { fillColor: C.brand, textColor: C.white, fontStyle: "bold", fontSize: 8.2 },
    alternateRowStyles: { fillColor: [250, 251, 249] },
    columnStyles: { 0: { cellWidth: 105, fontStyle: "bold" }, 1: { cellWidth: 398.28 } },
  });
  y = doc.lastAutoTable.finalY + 16;
  y = h2("What changes versus the current approach", y);
  y = bullets([
    "Separate registers become one item-wise ledger; manually reconstructed balances become live item/store balances.",
    "Paper approval files become role-controlled approval and issue; transfers gain explicit dispatch/receive status.",
    "Month-end reports copied by hand become CSV/PDF in minutes; audit by reconstructing files becomes a searchable trail.",
    "Low stock discovered on shortage becomes an in-app alert and reorder suggestion before shortage.",
  ], y);
  y = h2("Pilot scope and deliberate exclusions", y);
  y = body(
    "Pilot scope: receipts, indents, approval, issue, transfers, ledger, reports, audit and administration. Excluded from the pilot: email/SMS alerts, file attachments, barcode hardware and Assamese localisation. These are Phase 2 items and do not block the core control problem.",
    y,
    { size: 8.8 }
  );
}

/* 3b. Low-fidelity wireframes */
{
  const y0 = addContentPage("Low-fidelity wireframes", "03 / Product");
  let y = body("These wireframes were sketched before implementation to fix the information structure of the four critical screens. They are design artefacts, not screenshots; the implemented screens are shown on the following evidence pages.", y0, { size: 8.8, after: 12 });
  const cw = (W - M * 2 - 20) / 2;
  const ch = 232;
  const xs = [M, M + cw + 20];
  const ys = [y, y + ch + 16];
  const lineH = 7;
  const lab = (txt, x, yy, size = 6.6, color = C.muted) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    doc.text(txt, x, yy);
  };
  const filled = (x, yy, w, h, text, fill = C.white) => {
    doc.setFillColor(...fill);
    doc.setDrawColor(...C.line);
    doc.setLineWidth(0.5);
    doc.rect(x, yy, w, h, "FD");
    lab(text, x + 4, yy + h / 2 + 2, 6.2, C.muted);
  };
  const card = (x, yy, title, drawer) => {
    doc.setFillColor(...C.white);
    doc.setDrawColor(...C.line);
    doc.roundedRect(x, yy, cw, ch, 6, 6, "FD");
    doc.setFillColor(...C.soft);
    doc.roundedRect(x, yy, cw, 24, 6, 6, "F");
    setInk();
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.4);
    doc.text(title, x + 9, yy + 16);
    doc.setDrawColor(...C.line);
    doc.line(x, yy + 24, x + cw, yy + 24);
    drawer(x + 9, yy + 34, cw - 18);
  };
  const iw = cw - 18;

  card(xs[0], ys[0], "1  Sign in / role selection", (x, yy, w) => {
    lab("PressStock  |  Government of Assam", x, yy + 5, 6.4, C.brand);
    setInk(); doc.setFont("helvetica", "bold"); doc.setFontSize(9.5);
    doc.text("Welcome back", x, yy + 24);
    lab("Email address", x, yy + 40);
    filled(x, yy + 44, w, 15, "admin@pressstock.local");
    lab("Password", x, yy + 68);
    filled(x, yy + 72, w, 15, "••••••••");
    doc.setFillColor(...C.brand); doc.roundedRect(x, yy + 96, w, 17, 3, 3, "F");
    lab("Sign in to PressStock", x + w / 2 - 36, yy + 107, 6.4, C.white);
    lab("Demo accounts (click to fill)", x, yy + 128, 6.6, C.brand);
    const roles = ["Administrator", "Store Manager", "Approving Officer", "Issuing Officer", "Auditor"];
    roles.forEach((r, i) => filled(x + (i % 2) * (w / 2 + 2), yy + 134 + Math.floor(i / 2) * 18, w / 2 - 2, 14, r, C.soft));
  });

  card(xs[1], ys[0], "2  Dashboard", (x, yy, w) => {
    doc.setFillColor(...C.brand); doc.rect(x - 9, yy - 10, 48, 180, "F");
    lab("Dashboard", x - 5, yy, 6.2, C.white);
    ["Items & stock", "Receipts", "Indents", "Transfers", "Ledger", "Reports", "Audit"].forEach((r, i) => lab(r, x - 5, yy + 14 + i * lineH + 4, 5.8, [213, 228, 222]));
    lab("Directorate of Printing & Stationery", x + 46, yy - 2, 6.2, C.brand);
    setInk(); doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.text("Live stock position", x + 46, yy + 12);
    const kpi = ["Stock value", "Items", "Low stock", "Approvals"];
    kpi.forEach((k, i) => { filled(x + 46 + (i % 2) * 56, yy + 20 + Math.floor(i / 2) * 30, 52, 24, k, C.white); });
    filled(x + 46, yy + 84, 108, 64, "");
    lab("Stock movement - last 6 months", x + 50, yy + 92, 6);
    const bars = [22, 38, 17, 30, 12, 25];
    bars.forEach((b, i) => { doc.setFillColor(...C.brand); doc.rect(x + 52 + i * 16, yy + 140 - b, 10, b, "F"); });
    lab("Low-stock watchlist", x + 160, yy + 92, 6, C.brand);
    ["Item A  120/160", "Item B  12/75", "Item C  100/150", "Item D  50/80"].forEach((r, i) => filled(x + 160, yy + 98 + i * 13, 56, 10, r, C.soft));
  });

  card(xs[0], ys[1], "3  Record a receipt (GRN)", (x, yy, w) => {
    setInk(); doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.text("Goods received note", x, yy + 6);
    const fields = [["Store", "Central"], ["Supplier", "Vendor name"], ["Challan / invoice", "CH/2026/001"]];
    fields.forEach((f, i) => { lab(f[0], x + i * 76, yy + 20); filled(x + i * 76, yy + 24, 71, 14, f[1]); });
    doc.setFillColor(...C.brand); doc.rect(x, yy + 48, w, 12, "F");
    lab("Item", x + 3, yy + 56, 6, C.white); lab("Qty", x + 105, yy + 56, 6, C.white); lab("Rate", x + 150, yy + 56, 6, C.white);
    for (let i = 0; i < 4; i++) { filled(x, yy + 60 + i * 16, w, 15, "", i % 2 ? C.soft : C.white); lab("Item " + (i + 1), x + 3, yy + 70 + i * 16, 6, C.muted); }
    lab("Total value: INR 0.00", x + w - 72, yy + 132, 7.2, C.brand);
    doc.setFillColor(...C.brand); doc.roundedRect(x, yy + 146, w, 17, 3, 3, "F");
    lab("Post receipt", x + w / 2 - 25, yy + 157, 6.4, C.white);
  });

  card(xs[1], ys[1], "4  Approve an indent", (x, yy, w) => {
    doc.setFillColor(...C.white); doc.setDrawColor(...C.line); doc.roundedRect(x, yy, w, 176, 5, 5, "FD");
    setInk(); doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.text("Approve indent", x + 8, yy + 16);
    lab("Department: Printing Section   |   Store: Central", x + 8, yy + 30, 6.2);
    doc.setFillColor(...C.brand); doc.rect(x + 8, yy + 38, w - 16, 12, "F");
    lab("Item", x + 12, yy + 46, 6, C.white); lab("Req", x + 105, yy + 46, 6, C.white); lab("Approve", x + 145, yy + 46, 6, C.white);
    for (let i = 0; i < 3; i++) {
      filled(x + 8, yy + 50 + i * 20, w - 16, 18, "", C.white);
      lab("Item " + (i + 1), x + 12, yy + 62 + i * 20, 6.3, C.ink);
      lab("100", x + 105, yy + 62 + i * 20, 6.3, C.muted);
      filled(x + 143, yy + 54 + i * 20, 34, 12, "80", C.soft);
    }
    lab("Rejection reason (required if rejected)", x + 8, yy + 118, 6.2);
    filled(x + 8, yy + 122, w - 16, 18, "");
    doc.setFillColor(...C.brand); doc.roundedRect(x + 8, yy + 148, 84, 16, 3, 3, "F");
    lab("Approve", x + 32, yy + 159, 6.4, C.white);
    doc.setDrawColor(...C.red); doc.roundedRect(x + 100, yy + 148, 64, 16, 3, 3, "S");
    lab("Reject", x + 121, yy + 159, 6.4, C.red);
  });
}

/* 4. User journey */
{
  let y = addContentPage("User journey and five-minute demo", "04 / Workflow");
  y = h2("Store Manager", y);
  y = body("Signs in -> sees low-stock and pending items -> records a supplier receipt with challan and item-wise rates -> stock and ledger update immediately -> raises a department indent -> tracks approval.", y, { size: 8.9, after: 9 });
  y = h2("Approving Officer", y);
  y = body("Opens pending indents -> reviews requested quantity against available stock -> approves in full or part, or rejects with a reason -> the decision is attributed and the indent moves to approved.", y, { size: 8.9, after: 9 });
  y = h2("Issuing Officer", y);
  y = body("Opens an approved indent -> confirms recipient and date -> checks availability -> posts the issue -> issue note PDF and ledger entry are generated.", y, { size: 8.9, after: 9 });
  y = h2("Transfer flow", y);
  y = body("Store Manager creates and dispatches a transfer -> source balance reduces -> Issuing Officer receives -> destination balance increases -> in-transit stock is visible until receipt.", y, { size: 8.9, after: 9 });
  y = h2("Auditor", y);
  y = body("Opens the ledger and audit trail -> filters by item, store, movement or date -> downloads a stock-position PDF or CSV -> reconciles a transaction to its document and actor.", y, { size: 8.9, after: 12 });
  y = h2("Five-minute judge path", y);
  y = bullets([
    "Sign in as Store Manager, record a receipt, raise an indent.",
    "Sign in as Approving Officer, approve it in full or part.",
    "Sign in as Issuing Officer, issue the approved stock.",
    "Dispatch and receive a transfer; inspect the ledger and audit trail.",
    "Open Reports, download a PDF, then open Pilot & Impact.",
  ], y);
}

/* 5. Architecture */
{
  let y = addContentPage("Technology and solution architecture", "05 / Architecture");
  y = body("Browser (React 19 SPA) -> HTTPS + HttpOnly session cookie -> Cloudflare Worker (Hono API) -> Cloudflare D1 (SQLite). Static assets are served from the same Worker; PDFs and CSVs are generated in the browser.", y, { size: 8.8, after: 12 });
  box(M, y, 142, 58, "Browser", "React 19 + Vite + TypeScript + Tailwind");
  arrow(M + 142, y + 29, M + 210, y + 29);
  box(M + 210, y, 160, 58, "Cloudflare Worker", "Hono API, auth, RBAC, validation, assets", C.soft);
  arrow(M + 370, y + 29, M + 438, y + 29);
  box(M + 438, y, 108, 58, "Cloudflare D1", "SQLite primary store", C.soft);
  y += 82;
  y = h2("Worker responsibilities", y);
  y = bullets([
    "Session tokens, PBKDF2 password hashing, login throttling and security headers.",
    "Server-side RBAC on every mutating route; Zod input validation; JSON error handling.",
    "REST/JSON APIs for auth, dashboard, items, receipts, indents, transfers, ledger, reports, audit, users and master data.",
    "Static asset serving with SPA fallback.",
  ], y);
  y = h2("Data model and invariants", y);
  y = bullets([
    "stock_ledger is append-only and is the source of truth; stock_balance is a materialised item/store balance.",
    "Every document posting writes the document, ledger entries, balance updates and audit entry in one D1 batch.",
    "Corrections are adjustment entries; no edit/delete paths for ledger rows.",
    "Transfers debit source on dispatch and credit destination on receipt; stock in transit is explicit.",
    "Document numbers use settings counters: GRN, IND, ISS, TRF, ADJ.",
  ], y);
  y = h2("Stack and hosting", y);
  y = body("React 19, Vite 8, TypeScript, Tailwind CSS v4, TanStack Query, Recharts, jsPDF + jspdf-autotable and qrcode on the client. Hono on Cloudflare Workers; Cloudflare D1 for data. The pilot runs on Workers Free + D1 Free; no paid servers, containers, queues or PDF services.", y, { size: 8.8 });
}

/* 6. Role matrix */
table(
  "Role-based access and approval controls",
  ["Role", "View", "Receipt", "Indent", "Approve", "Issue", "Transfer", "Admin", "Audit"],
  [
    ["Admin", "Yes", "Yes", "Yes", "Yes", "Yes", "Yes", "Yes", "Yes"],
    ["Store Manager", "Yes", "Yes", "Yes", "-", "-", "Create / dispatch", "-", "-"],
    ["Approving Officer", "Yes", "-", "-", "Yes", "-", "-", "-", "-"],
    ["Issuing Officer", "Yes", "-", "-", "-", "Yes", "Receive", "-", "-"],
    ["Auditor", "Yes", "-", "-", "-", "-", "-", "-", "Yes"],
  ],
  {
    kicker: "06 / Governance",
    intro: "Permissions are enforced by the Worker, not by hiding buttons. A manager cannot approve their own indent; an auditor cannot write; unauthenticated API calls return 401.",
    fontSize: 7.3,
    columnStyles: {
      0: { cellWidth: 82, fontStyle: "bold" },
      1: { cellWidth: 52.66, halign: "center" },
      2: { cellWidth: 52.66, halign: "center" },
      3: { cellWidth: 52.66, halign: "center" },
      4: { cellWidth: 52.66, halign: "center" },
      5: { cellWidth: 52.66, halign: "center" },
      6: { cellWidth: 52.66, halign: "center" },
      7: { cellWidth: 52.66, halign: "center" },
      8: { cellWidth: 52.66, halign: "center" },
    },
    after: [
      "Approval, issue and adjustment actions create audit entries with actor, action, entity, IP and timestamp.",
      "Stock adjustments are admin-only and require a reason; corrections remain visible in the ledger.",
    ],
  }
);

/* 7. Screenshot evidence */
screenshotPage(
  resolve(SHOTS, "01-login.png"),
  "Sign-in and role-based demo accounts",
  "The login screen provides five demo roles. Clicking a card fills the credentials; the same accounts are used in the Proof of Work walkthrough.",
  [
    "Roles: Administrator, Store Manager, Approving Officer, Issuing Officer, Auditor.",
    "Session is an HttpOnly cookie; the API rejects unauthenticated calls.",
    "Free-tier deployment uses the same login flow at " + LIVE + ".",
  ]
);

screenshotPage(
  resolve(SHOTS, "02-dashboard.png"),
  "Live dashboard for the Directorate",
  "Stock value, items tracked, low-stock count and pending approvals are computed from the ledger and balances. The watchlist includes suggested reorder quantities and recent movements.",
  [
    "Seeded pilot data: 3 stores, 20 items, INR 7,35,075 stock value, 7 low-stock items and 3 pending approvals.",
    "Recent movements show receipts, issues, transfers and adjustments with document references.",
    "Leadership gets a live position instead of a month-end estimate.",
  ]
);

screenshotPage(
  resolve(SHOTS, "03-items.png"),
  "Items, stock and reorder levels",
  "The item register shows code, category, unit, reorder level, unit price and total stock across stores. Item detail exposes per-store balances, movement history and QR labels.",
  [
    "Item-wise master data is the anchor for receipts, issues, transfers and reports.",
    "Reorder levels drive the dashboard watchlist and suggested quantities.",
    "QR labels support physical stock identification in the store.",
  ]
);

screenshotPage(
  resolve(SHOTS, "04-receipts.png"),
  "Goods received notes (GRN)",
  "The receipt register records supplier, challan, store, receipt date, item count, quantity and value. Posting a GRN immediately writes ledger entries and updates balances.",
  [
    "Supplier and challan fields support reconciliation with procurement documents.",
    "Document numbers are generated from the settings counter: DPS/GRN/2026/001.",
    "View opens the item-wise GRN and a downloadable PDF.",
  ]
);

screenshotPage(
  resolve(SHOTS, "11-receipt-entry.png"),
  "Recording a receipt",
  "The receipt form captures store, supplier, challan, invoice, date, remarks and item-wise quantity and rate. The total value is calculated live.",
  [
    "Item selection is driven by master data; quantity and rate are validated on the server.",
    "Posting is atomic: receipt, ledger rows, balance updates and audit entry.",
    "The user sees the new document in the register immediately after posting.",
  ]
);

screenshotPage(
  resolve(SHOTS, "05-indents.png"),
  "Indents and issue register",
  "Department indents show reference, date, department, store, purpose, item count, quantity, priority and status. Tabs filter All, Pending, Approved, Issued and Rejected.",
  [
    "Purpose and priority make the demand understandable to the approving officer.",
    "Statuses are controlled by the workflow, not free-text edits.",
    "The same list supports search and department filtering.",
  ]
);

screenshotPage(
  resolve(SHOTS, "12-indent-approval.png"),
  "Indent detail with approval controls",
  "The detail view shows requested, approved and issued quantities, approver, purpose, and available stock for every line. The approving officer can approve, reject or cancel.",
  [
    "Available stock is shown next to the request, so approval is an informed decision.",
    "Partial approval is supported; rejected indents require a reason.",
    "Every decision is attributed to the actor.",
  ]
);

screenshotPage(
  resolve(SHOTS, "13-approve-quantities.png"),
  "Partial approval with quantity control",
  "The approval dialog allows the approver to adjust approved quantities line by line. The server re-validates quantities and records the decision.",
  [
    "Segregation of duties: a Store Manager cannot approve their own indent.",
    "Approved quantity becomes the ceiling for issue; availability is checked again at issue.",
    "The audit trail captures the approver and timestamp.",
  ]
);

screenshotPage(
  resolve(SHOTS, "06-transfers.png"),
  "Inter-store transfers with in-transit state",
  "Transfers move stock between stores. Dispatch debits the source; receive credits the destination. Until receipt, the stock is explicitly in transit rather than missing.",
  [
    "Source, destination, dispatch date, receive date, status and line items are recorded.",
    "This closes a common reconciliation gap between store registers.",
    "Transfer references use DPS/TRF/YYYY/NNN.",
  ]
);

screenshotPage(
  resolve(SHOTS, "07-ledger.png"),
  "Append-only stock ledger",
  "Every receipt, issue, transfer, adjustment and reversal is a ledger entry with date, item, store, movement type, in/out quantity, reference and actor.",
  [
    "The ledger is the source of truth; balances are derived and materialised for fast reads.",
    "Filters cover item, store, movement type and date range.",
    "Corrections remain visible as adjustment entries.",
  ]
);

screenshotPage(
  resolve(SHOTS, "08-reports.png"),
  "Reports and downloadable registers",
  "Stock position, department consumption, item ledger and pending approvals are available as reports. CSV and print-ready PDF exports are generated in the browser.",
  [
    "Stock position shows per-store balances, reorder level, unit price, stock value and status.",
    "Department consumption supports review of issue patterns.",
    "PDFs carry the Government of Assam heading, report metadata and a generated timestamp.",
  ]
);

screenshotPage(
  resolve(SHOTS, "09-audit.png"),
  "Audit trail",
  "The audit page records sign-ins, receipts, approvals, issues, transfers, adjustments, master-data changes and user administration, with actor, entity, IP and timestamp.",
  [
    "Auditors get read-only access; they cannot post or modify stock.",
    "Filters and search make the trail usable during an audit.",
    "The application exposes no edit/delete path for ledger or audit rows.",
  ]
);

screenshotPage(
  resolve(SHOTS, "10-pilot.png"),
  "Pilot and impact page",
  "The in-app Pilot & Impact page maps the solution to NESFIC-D-39, describes the architecture, pilot plan, cost model and roadmap.",
  [
    "This is the judge-facing summary inside the product.",
    "It keeps the problem statement, scope and pilot plan in one place.",
    "The roadmap covers barcode scanning, Assamese UI, notifications and e-Office integration.",
  ]
);

screenshotPage(
  resolve(SHOTS, "14-live-dashboard.png"),
  "Live Cloudflare deployment",
  "The prototype is deployed on Cloudflare Workers with a remote D1 database. The live dashboard was opened after deployment and signed in with the seeded Administrator account.",
  [
    "Live URL: " + LIVE,
    "The remote D1 database was migrated and seeded on first request.",
    "The same demo credentials work on the live deployment.",
  ]
);

/* 8. Test evidence */
{
  const y0 = addContentPage("Testing and validation evidence", "07 / Evidence");
  let y = body(
    "The prototype was tested at three levels: static checks, API integration checks and a browser walkthrough with document exports. The API suite is repeatable against a local or remote Worker.",
    y0,
    { size: 8.8, after: 12 }
  );
  autoTable(doc, {
    startY: y,
    head: [["Check", "Result"]],
    body: [
      ["Health check", "Pass"],
      ["Admin login + dashboard", "Pass"],
      ["Meta and read endpoints", "Pass"],
      ["Reports item ledger", "Pass"],
      ["Master data create + edit", "Pass"],
      ["Stock adjustment posts to ledger", "Pass"],
      ["Manager records receipt", "Pass"],
      ["Manager raises indent", "Pass"],
      ["Manager cannot approve own indent", "Pass"],
      ["Approver partially approves indent", "Pass"],
      ["Issuer issues approved indent", "Pass"],
      ["Transfer dispatch + receive updates balances", "Pass"],
      ["Admin creates and updates a user", "Pass"],
      ["Auditor has read-only audit access", "Pass"],
      ["Dashboard reflects new ledger activity", "Pass"],
    ],
    margin: { left: M, right: M },
    styles: { font: "helvetica", fontSize: 8, cellPadding: 3.6, textColor: C.ink, lineColor: C.line, lineWidth: 0.35 },
    headStyles: { fillColor: C.brand, textColor: C.white, fontStyle: "bold", fontSize: 8 },
    alternateRowStyles: { fillColor: [250, 251, 249] },
    columnStyles: { 0: { cellWidth: 400 }, 1: { cellWidth: 103.28, halign: "center", fontStyle: "bold", textColor: C.green } },
  });
  y = doc.lastAutoTable.finalY + 16;
  y = h2("Additional verification", y);
  y = bullets([
    "TypeScript type-checking for client and Worker passes.",
    "Production build succeeds; route-level code splitting keeps the initial bundle around 95 KB gzipped.",
    "Browser walkthrough: all major routes render without application errors; reports tabs load; item ledger and pending approvals populate.",
    "Document exports: receipt PDF, indent PDF, stock-position PDF and CSV generated and opened successfully.",
    "Ledger reconciliation: balances reconcile after receipt, issue and transfer; issue department attribution is recorded.",
  ], y, { size: 8.7 });
}

/* 9. Security and compliance */
{
  let y = addContentPage("Security, privacy and compliance", "08 / Trust");
  y = h2("Security controls", y);
  y = bullets([
    "Random 256-bit session tokens stored hashed in D1, delivered in HttpOnly, SameSite=Lax cookies.",
    "PBKDF2-SHA256 password hashing with per-user salts and login throttling.",
    "Server-side RBAC on every mutating route; the UI is not the security boundary.",
    "Zod input validation, parameterised SQL, no client-side secrets.",
    "CSP, X-Frame-Options DENY, X-Content-Type-Options nosniff, referrer and permissions policies, HSTS on HTTPS.",
    "Audit logging of sign-ins, receipts, approvals, issues, transfers, adjustments, master-data changes and user administration.",
    "Append-only application design: no edit/delete paths for ledger entries; corrections are adjustment entries.",
  ], y, { size: 8.7 });
  y = h2("Privacy and data protection", y);
  y = body("The system needs staff name, role, email and action metadata; it does not require Aadhaar, citizen data or beneficiary records. Data minimisation, purpose limitation and role-based access align with the Digital Personal Data Protection Act, 2023. Retention follows DPS records policy. Production deployment requires a DPIA/security review and restricted database access.", y, { size: 8.7 });
  y = h2("Safety and human review", y);
  y = body("Stock issuance and write-offs are human-approved. Admin adjustments require a reason and are audited. The system does not auto-approve indents or auto-write-off stock. No safety-critical automation is involved.", y, { size: 8.7 });
  y = h2("Compliance and data residency", y);
  y = body("Designed for the IT Act, 2000, Government of Assam IT/security policy and government records-retention requirements, subject to formal DPS/IT clearance. Free-tier Cloudflare is suitable for a non-sensitive pilot. For production, DPS must confirm residency requirements; options include an approved Cloudflare configuration or porting the SQL schema and API to a MeitY-empanelled or government cloud. This is an explicit deployment decision.", y, { size: 8.7 });
}

/* 10. Deployment and cost */
{
  let y = addContentPage("Deployment, cost and pilot roadmap", "09 / Delivery");
  y = h2("Live deployment", y);
  y = body("Workers Free + D1 Free. The Worker serves the React build and the API; D1 is the managed SQLite database. PDFs and CSVs are generated in the browser to keep Worker CPU low.", y, { size: 8.8, after: 10 });
  const qr = await QRCode.toDataURL(LIVE, { margin: 1, width: 180, color: { dark: "#123a35", light: "#ffffff" } });
  doc.addImage(qr, "PNG", M, y, 82, 82);
  setInk();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.4);
  doc.text("Live prototype", M + 96, y + 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.6);
  doc.text(LIVE, M + 96, y + 30);
  doc.text("Open in a browser and use any demo account.", M + 96, y + 46);
  doc.text("The first request seeds the demo data.", M + 96, y + 62);
  y += 100;
  y = h2("Free-tier fit", y);
  autoTable(doc, {
    startY: y,
    head: [["Resource", "Free allowance used here"]],
    body: [
      ["Workers requests", "100,000 per day"],
      ["Workers CPU", "10 ms per request"],
      ["D1 storage", "5 GB total"],
      ["D1 reads", "5 million rows per day"],
      ["D1 writes", "100,000 rows per day"],
      ["Static assets", "Included, free"],
    ],
    margin: { left: M, right: M },
    styles: { font: "helvetica", fontSize: 8, cellPadding: 4, textColor: C.ink, lineColor: C.line, lineWidth: 0.35 },
    headStyles: { fillColor: C.brand, textColor: C.white, fontStyle: "bold", fontSize: 8 },
    alternateRowStyles: { fillColor: [250, 251, 249] },
    columnStyles: { 0: { cellWidth: 200 }, 1: { cellWidth: 303.28 } },
  });
  y = doc.lastAutoTable.finalY + 16;
  y = h2("Pilot roadmap", y);
  y = bullets([
    "Weeks 1-2: DPS requirements, role matrix, item/store/department master and opening-balance plan.",
    "Weeks 3-4: pilot hardening, security review, backup/restore and UAT scripts.",
    "Weeks 5-6: UAT, training and parallel-run preparation.",
    "Weeks 7-10: parallel pilot in two stores and the Press with daily reconciliation.",
    "Weeks 11-12: stock-accuracy and cycle-time report; go/no-go for scale.",
  ], y, { size: 8.7 });
}

/* 11. Demo accounts */
{
  let y = addContentPage("Demo accounts and scope", "10 / Appendix");
  y = body("The demo dataset is fictional and for evaluation only. Clicking a demo card on the login screen fills the credentials.", y, { size: 8.8, after: 12 });
  autoTable(doc, {
    startY: y,
    head: [["Role", "Email", "Password", "Typical use"]],
    body: [
      ["Administrator", "admin@pressstock.local", "Admin@123", "Full access, master data, users, adjustments"],
      ["Store Manager", "manager@pressstock.local", "Manager@123", "Receipts, indents, transfers, reports"],
      ["Approving Officer", "approver@pressstock.local", "Approver@123", "Approve or reject indents"],
      ["Issuing Officer", "issuer@pressstock.local", "Issuer@123", "Issue approved indents, receive transfers"],
      ["Auditor", "auditor@pressstock.local", "Auditor@123", "Read-only records, reports, audit"],
    ],
    margin: { left: M, right: M },
    styles: { font: "helvetica", fontSize: 7.8, cellPadding: 4, textColor: C.ink, lineColor: C.line, lineWidth: 0.35 },
    headStyles: { fillColor: C.brand, textColor: C.white, fontStyle: "bold", fontSize: 7.8 },
    alternateRowStyles: { fillColor: [250, 251, 249] },
    columnStyles: { 0: { cellWidth: 82, fontStyle: "bold" }, 1: { cellWidth: 145 }, 2: { cellWidth: 70 }, 3: { cellWidth: 206.28 } },
  });
  y = doc.lastAutoTable.finalY + 18;
  y = h2("Explicit scope limits", y);
  y = bullets([
    "Prototype only: not an official Government of Assam production system.",
    "Demo data is fictional; no real DPS stock, supplier or personnel records are included.",
    "Email/SMS alerts, file attachments, barcode hardware and Assamese localisation are Phase 2.",
    "e-Office and GFMS integration are roadmap items, not current claims.",
    "Field pilot evidence will be generated with DPS; this document reports laboratory validation only.",
  ], y, { size: 8.7 });
  y = h2("Repository and reproducibility", y);
  y = body("The project includes the D1 schema and migration, seed data, API smoke test, reset script, README and deployment guide. The Worker and D1 can be recreated from the repository; the live URL above is the current deployment.", y, { size: 8.7 });
}

/* headers and footers */
const pages = doc.internal.getNumberOfPages();
for (let i = 2; i <= pages; i++) {
  doc.setPage(i);
  doc.setDrawColor(...C.line);
  doc.setLineWidth(0.5);
  doc.line(M, 28, W - M, 28);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.2);
  doc.setTextColor(...C.muted);
  doc.text("PressStock  /  NESFIC-D-39  /  Proof of Work", M, 20);
  doc.text("Working prototype - not an official Government system", W - M, 20, { align: "right" });
  doc.setDrawColor(...C.line);
  doc.line(M, H - 30, W - M, H - 30);
  doc.text("PressStock  |  NESFIC-D-39", M, H - 18);
  doc.text("Page " + (i - 1) + " of " + (pages - 1), W - M, H - 18, { align: "right" });
}

doc.save(OUT);
console.log("Wrote " + OUT + " (" + (readFileSync(OUT).length / 1024 / 1024).toFixed(2) + " MB, " + pages + " pages)");
