import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../types";
import { all, audit, first, movementStatements, nextRefNo } from "../lib/db";
import { can } from "../lib/permissions";
import { fail, nowIso, paging, pageMeta, uid } from "../lib/utils";

const receipts = new Hono<AppEnv>();

function isoDate(value: string) {
  const raw = value.length <= 10 ? `${value}T06:00:00.000Z` : value;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? nowIso() : date.toISOString();
}

receipts.get("/", async (c) => {
  const { page, pageSize, offset } = paging(c, 15);
  const search = (c.req.query("search") ?? "").trim();
  const storeId = c.req.query("storeId") ?? "";
  const from = c.req.query("from") ?? "";
  const to = c.req.query("to") ?? "";

  const where: string[] = [];
  const params: unknown[] = [];
  if (search) {
    where.push("(r.ref_no LIKE ? OR r.challan_no LIKE ? OR r.invoice_no LIKE ? OR s.name LIKE ?)");
    params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (storeId) {
    where.push("r.store_id = ?");
    params.push(storeId);
  }
  if (from) {
    where.push("r.received_date >= ?");
    params.push(isoDate(from));
  }
  if (to) {
    where.push("r.received_date <= ?");
    params.push(isoDate(to));
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const data = await all(
    c.env.DB,
    `SELECT r.id, r.ref_no AS refNo, r.supplier_id AS supplierId, s.name AS supplierName,
            r.store_id AS storeId, st.name AS storeName, r.received_date AS receivedDate,
            r.challan_no AS challanNo, r.invoice_no AS invoiceNo, r.remarks,
            r.total_value AS totalValue, u.name AS createdByName, r.created_at AS createdAt,
            (SELECT COUNT(*) FROM receipt_lines rl WHERE rl.receipt_id = r.id) AS lineCount,
            (SELECT COALESCE(SUM(qty), 0) FROM receipt_lines rl WHERE rl.receipt_id = r.id) AS totalQty
     FROM receipts r
     LEFT JOIN suppliers s ON s.id = r.supplier_id
     LEFT JOIN stores st ON st.id = r.store_id
     LEFT JOIN users u ON u.id = r.created_by
     ${whereSql}
     ORDER BY r.received_date DESC, r.created_at DESC
     LIMIT ? OFFSET ?`,
    ...params,
    pageSize,
    offset,
  );

  const count = await first<{ c: number }>(
    c.env.DB,
    `SELECT COUNT(*) AS c FROM receipts r LEFT JOIN suppliers s ON s.id = r.supplier_id ${whereSql}`,
    ...params,
  );
  return c.json({ data, ...pageMeta(Number(count?.c ?? 0), page, pageSize) });
});

receipts.get("/:id", async (c) => {
  const id = c.req.param("id");
  const header = await first(
    c.env.DB,
    `SELECT r.id, r.ref_no AS refNo, r.supplier_id AS supplierId, s.name AS supplierName,
            s.address AS supplierAddress, s.contact AS supplierContact,
            r.store_id AS storeId, st.name AS storeName, r.received_date AS receivedDate,
            r.challan_no AS challanNo, r.invoice_no AS invoiceNo, r.remarks,
            r.total_value AS totalValue, u.name AS createdByName, r.created_at AS createdAt
     FROM receipts r
     LEFT JOIN suppliers s ON s.id = r.supplier_id
     LEFT JOIN stores st ON st.id = r.store_id
     LEFT JOIN users u ON u.id = r.created_by
     WHERE r.id = ?`,
    id,
  );
  if (!header) return fail(c, 404, "Receipt not found.");

  const lines = await all(
    c.env.DB,
    `SELECT rl.id, rl.item_id AS itemId, i.code AS itemCode, i.name AS itemName, i.unit,
            rl.qty, rl.unit_price AS unitPrice, (rl.qty * rl.unit_price) AS lineTotal
     FROM receipt_lines rl JOIN items i ON i.id = rl.item_id
     WHERE rl.receipt_id = ? ORDER BY i.name`,
    id,
  );
  return c.json({ receipt: { ...header, lines } });
});

const receiptSchema = z.object({
  supplierId: z.string().uuid().nullable().optional(),
  storeId: z.string().uuid(),
  receivedDate: z.string().min(4).max(40),
  challanNo: z.string().trim().max(100).optional().nullable(),
  invoiceNo: z.string().trim().max(100).optional().nullable(),
  remarks: z.string().trim().max(500).optional().nullable(),
  lines: z
    .array(
      z.object({
        itemId: z.string().uuid(),
        qty: z.coerce.number().positive().max(1_000_000),
        unitPrice: z.coerce.number().min(0).max(100_000_000),
      }),
    )
    .min(1, "Add at least one item.")
    .max(30, "A receipt can contain at most 30 item lines."),
});

receipts.post("/", async (c) => {
  if (!can.recordReceipt(c.get("user").role)) return fail(c, 403, "You do not have permission to record receipts.");
  const parsed = receiptSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return fail(c, 400, "Please check the receipt details.", parsed.error.issues.map((i) => i.message));
  }
  const body = parsed.data;
  const actor = c.get("user");

  const store = await first<{ id: string; name: string }>(c.env.DB, "SELECT id, name FROM stores WHERE id = ? AND active = 1", body.storeId);
  if (!store) return fail(c, 400, "Select a valid store.");

  const itemRows = await all<{ id: string; name: string; unit: string }>(
    c.env.DB,
    `SELECT id, name, unit FROM items WHERE active = 1 AND id IN (${body.lines.map(() => "?").join(",")})`,
    ...body.lines.map((l) => l.itemId),
  );
  const itemMap = new Map(itemRows.map((i) => [i.id, i]));
  if (itemMap.size !== new Set(body.lines.map((l) => l.itemId)).size) {
    return fail(c, 400, "One or more selected items are invalid or inactive.");
  }

  const id = uid();
  const year = new Date(isoDate(body.receivedDate)).getFullYear();
  const refNo = await nextRefNo(c.env.DB, "seq_receipt", `DPS/GRN/${year}`);
  const totalValue = body.lines.reduce((sum, l) => sum + l.qty * l.unitPrice, 0);
  const createdAt = nowIso();

  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `INSERT INTO receipts (id, ref_no, supplier_id, store_id, received_date, challan_no, invoice_no, remarks, total_value, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      id,
      refNo,
      body.supplierId ?? null,
      body.storeId,
      isoDate(body.receivedDate),
      body.challanNo ?? null,
      body.invoiceNo ?? null,
      body.remarks ?? null,
      totalValue,
      actor.id,
      createdAt,
    ),
  ];

  for (const line of body.lines) {
    const item = itemMap.get(line.itemId)!;
    statements.push(
      c.env.DB.prepare(
        "INSERT INTO receipt_lines (id, receipt_id, item_id, qty, unit_price) VALUES (?, ?, ?, ?, ?)",
      ).bind(uid(), id, line.itemId, line.qty, line.unitPrice),
    );
    statements.push(
      ...movementStatements(c.env.DB, [
        {
          itemId: line.itemId,
          storeId: body.storeId,
          movementType: "receipt",
          qtyIn: line.qty,
          unitPrice: line.unitPrice,
          referenceType: "receipt",
          referenceId: id,
          referenceNo: refNo,
          remarks: body.challanNo ? `Received against challan ${body.challanNo}` : `Received into ${store.name}`,
          createdBy: actor.id,
          createdAt,
        },
      ]),
    );
    void item;
  }

  await c.env.DB.batch(statements);
  await audit(c, "receipt.create", "receipt", id, { refNo, store: store.name, lines: body.lines.length, totalValue });
  return c.json({ id, refNo }, 201);
});

export default receipts;
