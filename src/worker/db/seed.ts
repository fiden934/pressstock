import { movementStatements, type MovementInput } from "../lib/db";

const ADMIN_HASH =
  "pbkdf2$10000$os9si/lZMspDWs55TL7Rqw==$X6Xwud2RuCCSTUSRGzz7Ny3/tK1s8PdISG38BYkiECY=";
const MANAGER_HASH =
  "pbkdf2$10000$LNHIsk+tfHNcRwOvByZ6Pw==$/4Fpr8CZDDnrPNVj2g2MYWwzEa1XBQ1+YT+nVYAea1w=";
const APPROVER_HASH =
  "pbkdf2$10000$h9UGxcGVYNrETxYjdCooQA==$rlUm9dT4WKFrAmKW7O8MiEvHlHKE57JwkcfE3GjM/WM=";
const ISSUER_HASH =
  "pbkdf2$10000$NYYiHJNzmIP7kwtqZ+xtPg==$hZ1LY8XUxxnMc0EAvT6Nyklhh8r0+qSeWtK5uF7z/6w=";
const AUDITOR_HASH =
  "pbkdf2$10000$1/ASeFKF42mePX5YDqnkEw==$R4+9nKBmX53cd0Bz7TxRCBZvtMvDgdj2KXUo0tqxdnY=";

interface SeedItem {
  key: string;
  code: string;
  name: string;
  category: string;
  unit: string;
  reorder: number;
  price: number;
  description: string;
}

const ITEMS: SeedItem[] = [
  { key: "a4", code: "PAP-A4-75", name: "A4 Copier Paper 75 GSM", category: "paper", unit: "Ream", reorder: 200, price: 320, description: "White copier paper for office use and forms." },
  { key: "a3", code: "PAP-A3-80", name: "A3 Copier Paper 80 GSM", category: "paper", unit: "Ream", reorder: 150, price: 560, description: "A3 paper for gazettes, maps and large-format printing." },
  { key: "maplitho", code: "PAP-MAP-70", name: "Maplitho Paper 70 GSM", category: "paper", unit: "Ream", reorder: 150, price: 410, description: "Book and register printing paper." },
  { key: "kraft", code: "PAP-KRF-01", name: "Kraft Paper Roll", category: "paper", unit: "Roll", reorder: 60, price: 900, description: "Brown kraft roll for packing and covers." },
  { key: "filecover", code: "STA-FC-01", name: "File Cover (Kraft)", category: "stationery", unit: "Piece", reorder: 500, price: 12, description: "Standard government file cover." },
  { key: "boxfile", code: "STA-BF-01", name: "Box File", category: "stationery", unit: "Piece", reorder: 200, price: 65, description: "Laminated box file for record storage." },
  { key: "register", code: "FRM-REG-200", name: "Register 200 Pages", category: "forms", unit: "Piece", reorder: 150, price: 95, description: "Hard-bound office register, 200 pages." },
  { key: "carbon", code: "STA-CAR-01", name: "Carbon Paper", category: "stationery", unit: "Pack", reorder: 90, price: 180, description: "A4 carbon paper, pack of 100 sheets." },
  { key: "envelope", code: "STA-ENV-A4", name: "Envelope A4", category: "stationery", unit: "Pack", reorder: 100, price: 140, description: "A4 official envelope, pack of 50." },
  { key: "ballpen", code: "STA-BP-BL", name: "Ball Pen — Blue", category: "stationery", unit: "Box", reorder: 80, price: 240, description: "Blue ball pens, box of 50." },
  { key: "pencil", code: "STA-PEN-HB", name: "Pencil HB", category: "stationery", unit: "Box", reorder: 50, price: 150, description: "HB pencils, box of 100." },
  { key: "pins", code: "STA-PIN-10", name: "Stapler Pins No. 10", category: "stationery", unit: "Box", reorder: 120, price: 35, description: "No. 10 stapler pins, box of 20 packets." },
  { key: "glue", code: "STA-GLU-01", name: "Glue Stick", category: "stationery", unit: "Piece", reorder: 90, price: 45, description: "25 g glue stick for paper." },
  { key: "printerink", code: "CON-INK-BK", name: "Printer Ink — Black", category: "consumables", unit: "Bottle", reorder: 45, price: 850, description: "Black ink bottle for office printers." },
  { key: "toner", code: "CON-TON-01", name: "Toner Cartridge", category: "consumables", unit: "Piece", reorder: 15, price: 3200, description: "Laser printer toner cartridge." },
  { key: "offsetink", code: "CON-OFF-BK", name: "Offset Printing Ink — Black", category: "consumables", unit: "Kg", reorder: 40, price: 620, description: "Black offset ink for the government press." },
  { key: "blanket", code: "CON-BLW-01", name: "Blanket Wash", category: "consumables", unit: "Litre", reorder: 25, price: 480, description: "Press blanket cleaning solvent." },
  { key: "gum", code: "CON-GUM-01", name: "Gum Arabic", category: "consumables", unit: "Kg", reorder: 35, price: 300, description: "Binding and lithography gum." },
  { key: "wire", code: "SPR-WIR-01", name: "Stitching Wire", category: "spares", unit: "Kg", reorder: 35, price: 210, description: "Book stitching wire." },
  { key: "cloth", code: "SPR-CLT-01", name: "Binding Cloth", category: "spares", unit: "Metre", reorder: 120, price: 180, description: "Book binding cloth." },
];

const CATEGORIES = [
  { key: "paper", name: "Paper & Boards", description: "Paper, boards and rolls used for printing" },
  { key: "stationery", name: "Stationery", description: "Office stationery and general stores" },
  { key: "forms", name: "Forms & Registers", description: "Government forms, registers and bound books" },
  { key: "consumables", name: "Printing Consumables", description: "Inks, washes and print-shop consumables" },
  { key: "spares", name: "Press Spares", description: "Binding and press maintenance items" },
];

export async function seedDatabase(db: D1Database) {
  const now = Date.now();
  const day = 86_400_000;
  const at = (daysAgo: number, hour = 10) => {
    const d = new Date(now - daysAgo * day);
    d.setHours(hour, 15, 0, 0);
    return d.toISOString();
  };
  const year = new Date().getFullYear();
  const statements: D1PreparedStatement[] = [];
  const push = (sql: string, ...params: unknown[]) => {
    statements.push(db.prepare(sql).bind(...params));
  };

  // ---------- Users ----------
  const adminId = crypto.randomUUID();
  const managerId = crypto.randomUUID();
  const approverId = crypto.randomUUID();
  const issuerId = crypto.randomUUID();
  const auditorId = crypto.randomUUID();
  const users = [
    { id: adminId, name: "Pranab Sharma", email: "admin@pressstock.local", hash: ADMIN_HASH, role: "admin", designation: "System Administrator" },
    { id: managerId, name: "Ritu Das", email: "manager@pressstock.local", hash: MANAGER_HASH, role: "manager", designation: "Store Manager, Central Store" },
    { id: approverId, name: "A. K. Baruah", email: "approver@pressstock.local", hash: APPROVER_HASH, role: "approver", designation: "Deputy Director (Stores)" },
    { id: issuerId, name: "M. Hazarika", email: "issuer@pressstock.local", hash: ISSUER_HASH, role: "issuer", designation: "Issuing Officer" },
    { id: auditorId, name: "S. Choudhury", email: "auditor@pressstock.local", hash: AUDITOR_HASH, role: "auditor", designation: "Internal Auditor" },
  ];
  for (const u of users) {
    push(
      "INSERT INTO users (id, name, email, password_hash, role, designation, active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)",
      u.id, u.name, u.email, u.hash, u.role, u.designation, at(180),
    );
  }

  // ---------- Stores ----------
  const storeIds: Record<string, string> = {
    cen: crypto.randomUUID(),
    prs: crypto.randomUUID(),
    dst: crypto.randomUUID(),
  };
  push("INSERT INTO stores (id, code, name, location, active) VALUES (?, ?, ?, ?, 1)", storeIds.cen, "CEN", "Central Store — Guwahati", "Directorate of Printing & Stationery, Guwahati");
  push("INSERT INTO stores (id, code, name, location, active) VALUES (?, ?, ?, ?, 1)", storeIds.prs, "PRS", "Press Store — Assam Government Press", "Assam Government Press, Guwahati");
  push("INSERT INTO stores (id, code, name, location, active) VALUES (?, ?, ?, ?, 1)", storeIds.dst, "DST", "District Store — Nagaon", "District Commissioner's Office, Nagaon");

  // ---------- Categories ----------
  const categoryIds: Record<string, string> = {};
  for (const c of CATEGORIES) {
    categoryIds[c.key] = crypto.randomUUID();
    push("INSERT INTO categories (id, name, description) VALUES (?, ?, ?)", categoryIds[c.key], c.name, c.description);
  }

  // ---------- Items ----------
  const itemIds: Record<string, string> = {};
  const itemByKey: Record<string, SeedItem> = {};
  for (const item of ITEMS) {
    itemIds[item.key] = crypto.randomUUID();
    itemByKey[item.key] = item;
    push(
      `INSERT INTO items (id, code, name, category_id, unit, reorder_level, unit_price, description, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      itemIds[item.key], item.code, item.name, categoryIds[item.category], item.unit, item.reorder, item.price, item.description, at(150),
    );
  }

  // ---------- Departments ----------
  const departmentIds: Record<string, string> = {
    dps: crypto.randomUUID(),
    agp: crypto.randomUUID(),
    fin: crypto.randomUUID(),
    edu: crypto.randomUUID(),
    hfw: crypto.randomUUID(),
    pwd: crypto.randomUUID(),
    rev: crypto.randomUUID(),
    tcp: crypto.randomUUID(),
  };
  const departments = [
    ["dps", "DPS", "Directorate of Printing & Stationery", "dps@assam.gov.in"],
    ["agp", "AGP", "Assam Government Press", "agp@assam.gov.in"],
    ["fin", "FIN", "Finance Department", "finance@assam.gov.in"],
    ["edu", "EDU", "Education Department", "education@assam.gov.in"],
    ["hfw", "HFW", "Health & Family Welfare", "health@assam.gov.in"],
    ["pwd", "PWD", "Public Works Department", "pwd@assam.gov.in"],
    ["rev", "REV", "Revenue & Disaster Management", "revenue@assam.gov.in"],
    ["tcp", "TCP", "Directorate of Town & Country Planning", "tcp@assam.gov.in"],
  ];
  for (const [key, code, name, contact] of departments) {
    push("INSERT INTO departments (id, code, name, contact) VALUES (?, ?, ?, ?)", departmentIds[key], code, name, contact);
  }

  // ---------- Suppliers ----------
  const supplierIds: Record<string, string> = {
    s1: crypto.randomUUID(),
    s2: crypto.randomUUID(),
    s3: crypto.randomUUID(),
    s4: crypto.randomUUID(),
    s5: crypto.randomUUID(),
  };
  const suppliers = [
    ["s1", "Assam Paper House", "+91 361 254 1180", "Fancy Bazar, Guwahati"],
    ["s2", "Brahmaputra Stationers", "+91 361 273 4402", "Paltan Bazar, Guwahati"],
    ["s3", "NE Print Supplies", "+91 361 245 8890", "Beltola, Guwahati"],
    ["s4", "Guwahati Traders", "+91 361 260 7712", "Machkhowa, Guwahati"],
    ["s5", "Kamrup Paper Mart", "+91 361 251 6634", "Adabari, Guwahati"],
  ];
  for (const [key, name, contact, address] of suppliers) {
    push("INSERT INTO suppliers (id, name, contact, address, active) VALUES (?, ?, ?, ?, 1)", supplierIds[key], name, contact, address);
  }

  // ---------- Movement helper ----------
  const addMovement = (m: MovementInput) => {
    statements.push(...movementStatements(db, [m]));
  };

  // ---------- Receipts ----------
  const receiptRows: { id: string; ref: string; supplier: string; store: string; date: string; challan: string; invoice: string; lines: { item: string; qty: number; price: number }[] }[] = [
    { id: crypto.randomUUID(), ref: `DPS/GRN/${year}/001`, supplier: "s1", store: "cen", date: at(110), challan: "APH/CH/1182", invoice: "APH/2026/4471", lines: [
      { item: "a4", qty: 400, price: 318 }, { item: "a3", qty: 120, price: 558 }, { item: "maplitho", qty: 200, price: 408 },
    ] },
    { id: crypto.randomUUID(), ref: `DPS/GRN/${year}/002`, supplier: "s2", store: "cen", date: at(92), challan: "BS/CH/0741", invoice: "BS/2026/2230", lines: [
      { item: "filecover", qty: 1200, price: 12 }, { item: "boxfile", qty: 400, price: 64 }, { item: "register", qty: 300, price: 94 }, { item: "envelope", qty: 200, price: 138 },
    ] },
    { id: crypto.randomUUID(), ref: `DPS/GRN/${year}/003`, supplier: "s3", store: "prs", date: at(75), challan: "NPS/CH/3320", invoice: "NPS/2026/8891", lines: [
      { item: "offsetink", qty: 80, price: 615 }, { item: "blanket", qty: 40, price: 476 }, { item: "gum", qty: 30, price: 298 }, { item: "wire", qty: 50, price: 208 }, { item: "cloth", qty: 100, price: 178 },
    ] },
    { id: crypto.randomUUID(), ref: `DPS/GRN/${year}/004`, supplier: "s4", store: "cen", date: at(55), challan: "GT/CH/9012", invoice: "GT/2026/1178", lines: [
      { item: "ballpen", qty: 150, price: 238 }, { item: "pencil", qty: 100, price: 148 }, { item: "pins", qty: 200, price: 34 }, { item: "glue", qty: 150, price: 44 },
    ] },
    { id: crypto.randomUUID(), ref: `DPS/GRN/${year}/005`, supplier: "s5", store: "cen", date: at(32), challan: "KPM/CH/2210", invoice: "KPM/2026/5540", lines: [
      { item: "a4", qty: 300, price: 322 }, { item: "maplitho", qty: 120, price: 412 }, { item: "kraft", qty: 50, price: 898 }, { item: "carbon", qty: 80, price: 178 },
    ] },
    { id: crypto.randomUUID(), ref: `DPS/GRN/${year}/006`, supplier: "s3", store: "prs", date: at(12), challan: "NPS/CH/3511", invoice: "NPS/2026/9024", lines: [
      { item: "printerink", qty: 40, price: 845 }, { item: "toner", qty: 12, price: 3180 }, { item: "offsetink", qty: 30, price: 620 }, { item: "wire", qty: 25, price: 212 }, { item: "blanket", qty: 15, price: 482 },
    ] },
  ];

  for (const r of receiptRows) {
    const total = r.lines.reduce((s, l) => s + l.qty * l.price, 0);
    push(
      "INSERT INTO receipts (id, ref_no, supplier_id, store_id, received_date, challan_no, invoice_no, remarks, total_value, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      r.id, r.ref, supplierIds[r.supplier], storeIds[r.store], r.date, r.challan, r.invoice, "Goods received in good condition and entered in stock register.", total, managerId, r.date,
    );
    for (const l of r.lines) {
      push("INSERT INTO receipt_lines (id, receipt_id, item_id, qty, unit_price) VALUES (?, ?, ?, ?, ?)", crypto.randomUUID(), r.id, itemIds[l.item], l.qty, l.price);
      addMovement({
        itemId: itemIds[l.item], storeId: storeIds[r.store], movementType: "receipt",
        qtyIn: l.qty, unitPrice: l.price, referenceType: "receipt", referenceId: r.id, referenceNo: r.ref,
        remarks: `Received against ${r.challan}`, createdBy: managerId, createdAt: r.date,
      });
    }
  }

  // ---------- Indents / Issues ----------
  interface SeedIndent {
    ref: string; dept: string; store: string; days: number; status: "pending" | "approved" | "rejected" | "issued";
    requestedBy: string; purpose: string; priority: "normal" | "urgent";
    lines: { item: string; qty: number }[];
    issuedDaysAgo?: number; rejectedDaysAgo?: number; rejectionReason?: string;
  }
  const indents: SeedIndent[] = [
    { ref: `DPS/IND/${year}/001`, dept: "fin", store: "cen", days: 85, status: "issued", requestedBy: managerId, purpose: "Quarterly office stationery for Finance Department", priority: "normal", issuedDaysAgo: 82, lines: [{ item: "a4", qty: 60 }, { item: "filecover", qty: 100 }, { item: "ballpen", qty: 20 }, { item: "register", qty: 30 }] },
    { ref: `DPS/IND/${year}/002`, dept: "edu", store: "cen", days: 66, status: "issued", requestedBy: managerId, purpose: "Stationery for district education office inspections", priority: "normal", issuedDaysAgo: 63, lines: [{ item: "a4", qty: 80 }, { item: "boxfile", qty: 50 }, { item: "envelope", qty: 40 }] },
    { ref: `DPS/IND/${year}/003`, dept: "agp", store: "prs", days: 45, status: "issued", requestedBy: managerId, purpose: "Consumables for annual gazette printing", priority: "urgent", issuedDaysAgo: 43, lines: [{ item: "offsetink", qty: 20 }, { item: "blanket", qty: 12 }, { item: "wire", qty: 10 }] },
    { ref: `DPS/IND/${year}/004`, dept: "hfw", store: "cen", days: 28, status: "issued", requestedBy: managerId, purpose: "Registers for district health centres", priority: "normal", issuedDaysAgo: 26, lines: [{ item: "register", qty: 40 }, { item: "glue", qty: 25 }, { item: "pencil", qty: 15 }] },
    { ref: `DPS/IND/${year}/005`, dept: "pwd", store: "cen", days: 20, status: "issued", requestedBy: managerId, purpose: "Paper and file covers for road project files", priority: "normal", issuedDaysAgo: 18, lines: [{ item: "a4", qty: 50 }, { item: "filecover", qty: 80 }] },
    { ref: `DPS/IND/${year}/006`, dept: "rev", store: "cen", days: 6, status: "approved", requestedBy: managerId, purpose: "Land record verification stationery", priority: "normal", lines: [{ item: "a4", qty: 70 }, { item: "register", qty: 25 }] },
    { ref: `DPS/IND/${year}/007`, dept: "dps", store: "cen", days: 3, status: "approved", requestedBy: managerId, purpose: "Files for directorate inspection notes", priority: "normal", lines: [{ item: "boxfile", qty: 40 }, { item: "envelope", qty: 30 }] },
    { ref: `DPS/IND/${year}/008`, dept: "hfw", store: "cen", days: 2, status: "pending", requestedBy: managerId, purpose: "Monthly stationery stock for health directorate", priority: "normal", lines: [{ item: "a4", qty: 40 }, { item: "filecover", qty: 60 }, { item: "glue", qty: 20 }] },
    { ref: `DPS/IND/${year}/009`, dept: "edu", store: "cen", days: 1, status: "pending", requestedBy: managerId, purpose: "Registers for school inspection teams", priority: "urgent", lines: [{ item: "register", qty: 35 }, { item: "ballpen", qty: 15 }] },
    { ref: `DPS/IND/${year}/010`, dept: "agp", store: "prs", days: 0, status: "pending", requestedBy: managerId, purpose: "Urgent press consumables for pending job", priority: "urgent", lines: [{ item: "offsetink", qty: 10 }, { item: "blanket", qty: 8 }] },
    { ref: `DPS/IND/${year}/011`, dept: "pwd", store: "cen", days: 15, status: "rejected", requestedBy: managerId, purpose: "Toner cartridge for central store printer", priority: "normal", rejectedDaysAgo: 14, rejectionReason: "Toner cartridges are held at the Press Store. Please raise the indent against the Press Store.", lines: [{ item: "toner", qty: 5 }] },
  ];

  indents.forEach((ind, index) => {
    const indentId = crypto.randomUUID();
    const createdAt = at(ind.days);
    const approved = ind.status !== "pending" && ind.status !== "rejected";
    const approvedAt = approved ? at(Math.max(0, ind.days - 1)) : ind.status === "rejected" ? at(ind.rejectedDaysAgo ?? ind.days - 1) : null;
    push(
      "INSERT INTO indents (id, ref_no, department_id, store_id, requested_by_name, purpose, priority, status, requested_by, approved_by, approved_at, rejection_reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      indentId, ind.ref, departmentIds[ind.dept], storeIds[ind.store], "Section Officer", ind.purpose, ind.priority, ind.status,
      ind.requestedBy, approved ? approverId : null, approvedAt, ind.rejectionReason ?? null, createdAt,
    );

    for (const l of ind.lines) {
      push(
        "INSERT INTO indent_lines (id, indent_id, item_id, qty_requested, qty_approved, qty_issued) VALUES (?, ?, ?, ?, ?, ?)",
        crypto.randomUUID(), indentId, itemIds[l.item], l.qty, approved ? l.qty : 0, ind.status === "issued" ? l.qty : 0,
      );
    }

    if (ind.status === "issued") {
      const issueId = crypto.randomUUID();
      const issueRef = `DPS/ISS/${year}/${String(index + 1).padStart(3, "0")}`;
      const issueDate = at(ind.issuedDaysAgo ?? Math.max(0, ind.days - 2));
      const total = ind.lines.reduce((s, l) => s + l.qty * itemByKey[l.item].price, 0);
      push(
        "INSERT INTO issues (id, ref_no, indent_id, store_id, issued_to, issue_date, remarks, total_value, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        issueId, issueRef, indentId, storeIds[ind.store], departments.find((d) => d[0] === ind.dept)?.[2] ?? "Government office",
        issueDate, "Issued against approved indent.", total, issuerId, issueDate,
      );
      for (const l of ind.lines) {
        push("INSERT INTO issue_lines (id, issue_id, item_id, qty, unit_price) VALUES (?, ?, ?, ?, ?)", crypto.randomUUID(), issueId, itemIds[l.item], l.qty, itemByKey[l.item].price);
        addMovement({
          itemId: itemIds[l.item], storeId: storeIds[ind.store], movementType: "issue",
          qtyOut: l.qty, unitPrice: itemByKey[l.item].price, referenceType: "issue", referenceId: issueId,
          referenceNo: issueRef, departmentId: departmentIds[ind.dept], remarks: `Issued to ${departments.find((d) => d[0] === ind.dept)?.[2]}`,
          createdBy: issuerId, createdAt: issueDate,
        });
      }
    }
  });

  // ---------- Transfers ----------
  interface SeedTransfer {
    ref: string; from: string; to: string; days: number; status: "pending" | "dispatched" | "received";
    lines: { item: string; qty: number }[]; receivedDaysAgo?: number;
  }
  const transfers: SeedTransfer[] = [
    { ref: `DPS/TRF/${year}/001`, from: "cen", to: "prs", days: 40, status: "received", receivedDaysAgo: 39, lines: [{ item: "a4", qty: 50 }, { item: "register", qty: 20 }] },
    { ref: `DPS/TRF/${year}/002`, from: "cen", to: "dst", days: 10, status: "dispatched", lines: [{ item: "a4", qty: 30 }, { item: "filecover", qty: 40 }] },
    { ref: `DPS/TRF/${year}/003`, from: "prs", to: "cen", days: 5, status: "pending", lines: [{ item: "blanket", qty: 5 }] },
  ];
  for (const t of transfers) {
    const transferId = crypto.randomUUID();
    const createdAt = at(t.days);
    const dispatchedAt = t.status === "pending" ? null : at(t.days - 1);
    const receivedAt = t.status === "received" ? at(t.receivedDaysAgo ?? t.days - 2) : null;
    push(
      "INSERT INTO transfers (id, ref_no, from_store_id, to_store_id, status, remarks, created_by, dispatched_by, dispatched_at, received_by, received_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      transferId, t.ref, storeIds[t.from], storeIds[t.to], t.status,
      t.status === "pending" ? "Inter-store transfer requested by Central Store." : "Movement between stores for replenishment.",
      managerId, t.status === "pending" ? null : managerId, dispatchedAt,
      t.status === "received" ? issuerId : null, receivedAt, createdAt,
    );
    for (const l of t.lines) {
      push("INSERT INTO transfer_lines (id, transfer_id, item_id, qty) VALUES (?, ?, ?, ?)", crypto.randomUUID(), transferId, itemIds[l.item], l.qty);
    }
    if (t.status !== "pending") {
      for (const l of t.lines) {
        addMovement({
          itemId: itemIds[l.item], storeId: storeIds[t.from], movementType: "transfer_out", qtyOut: l.qty,
          referenceType: "transfer", referenceId: transferId, referenceNo: t.ref,
          counterpartyStoreId: storeIds[t.to], remarks: "Dispatched to receiving store",
          createdBy: managerId, createdAt: dispatchedAt ?? createdAt,
        });
      }
    }
    if (t.status === "received") {
      for (const l of t.lines) {
        addMovement({
          itemId: itemIds[l.item], storeId: storeIds[t.to], movementType: "transfer_in", qtyIn: l.qty,
          referenceType: "transfer", referenceId: transferId, referenceNo: t.ref,
          counterpartyStoreId: storeIds[t.from], remarks: "Received at store",
          createdBy: issuerId, createdAt: receivedAt ?? createdAt,
        });
      }
    }
  }

  // ---------- Stock verification adjustments ----------
  addMovement({
    itemId: itemIds.a4, storeId: storeIds.cen, movementType: "adjustment_out", qtyOut: 10,
    referenceType: "adjustment", referenceNo: "ADJ/2026/001", remarks: "Stock verification: 10 reams damaged by dampness",
    createdBy: adminId, createdAt: at(7),
  });
  addMovement({
    itemId: itemIds.maplitho, storeId: storeIds.cen, movementType: "adjustment_in", qtyIn: 5,
    referenceType: "adjustment", referenceNo: "ADJ/2026/002", remarks: "Stock verification: opening balance correction",
    createdBy: adminId, createdAt: at(7),
  });

  // ---------- Audit trail ----------
  const auditRows = [
    { actor: adminId, name: "Pranab Sharma", action: "system.seed", entity: "system", entityId: null, details: "Demo data initialised", days: 150 },
    { actor: managerId, name: "Ritu Das", action: "receipt.create", entity: "receipt", entityId: receiptRows[0].id, details: `${receiptRows[0].ref} · 3 items`, days: 110 },
    { actor: approverId, name: "A. K. Baruah", action: "indent.approve", entity: "indent", entityId: null, details: "Approved DPS/IND/001", days: 84 },
    { actor: issuerId, name: "M. Hazarika", action: "indent.issue", entity: "indent", entityId: null, details: "Issued DPS/IND/001", days: 82 },
    { actor: managerId, name: "Ritu Das", action: "transfer.dispatch", entity: "transfer", entityId: null, details: "DPS/TRF/001 dispatched to Press Store", days: 40 },
    { actor: issuerId, name: "M. Hazarika", action: "transfer.receive", entity: "transfer", entityId: null, details: "DPS/TRF/001 received at Press Store", days: 39 },
    { actor: adminId, name: "Pranab Sharma", action: "stock.adjust", entity: "item", entityId: itemIds.a4, details: "A4 paper: −10 ream (dampness)", days: 7 },
    { actor: managerId, name: "Ritu Das", action: "receipt.create", entity: "receipt", entityId: receiptRows[5].id, details: `${receiptRows[5].ref} · 5 items`, days: 12 },
  ];
  for (const a of auditRows) {
    push(
      "INSERT INTO audit_logs (id, actor_id, actor_name, action, entity, entity_id, details, ip, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      crypto.randomUUID(), a.actor, a.name, a.action, a.entity, a.entityId, a.details, "127.0.0.1", at(a.days, 11),
    );
  }

  // ---------- Reference continuity ----------
  push("INSERT INTO settings (key, value) VALUES ('seq_receipt', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", String(receiptRows.length));
  push("INSERT INTO settings (key, value) VALUES ('seq_indent', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", String(indents.length));
  push("INSERT INTO settings (key, value) VALUES ('seq_issue', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", String(indents.filter((i) => i.status === "issued").length));
  push("INSERT INTO settings (key, value) VALUES ('seq_transfer', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", String(transfers.length));

  // D1 batch limits are conservative; commit in chunks while preserving order.
  for (let i = 0; i < statements.length; i += 40) {
    await db.batch(statements.slice(i, i + 40));
  }
}
