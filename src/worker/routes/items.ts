import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../types";
import { all, audit, first, movementStatements, nextRefNo, stockAt } from "../lib/db";
import { can } from "../lib/permissions";
import { fail, isUniqueError, nowIso, paging, pageMeta, uid } from "../lib/utils";

const items = new Hono<AppEnv>();

const itemSchema = z.object({
  code: z.string().trim().max(40).optional().nullable(),
  name: z.string().trim().min(2).max(200),
  categoryId: z.string().uuid().nullable().optional(),
  unit: z.string().trim().min(1).max(30),
  reorderLevel: z.coerce.number().min(0).max(1_000_000),
  unitPrice: z.coerce.number().min(0).max(100_000_000),
  description: z.string().trim().max(500).optional().nullable(),
  active: z.coerce.number().int().min(0).max(1).optional(),
});

async function generateItemCode(db: D1Database) {
  const row = await first<{ c: number }>(db, "SELECT COUNT(*) AS c FROM items");
  return `ITM-${String(Number(row?.c ?? 0) + 1).padStart(3, "0")}`;
}

items.get("/", async (c) => {
  const { page, pageSize, offset } = paging(c, 20);
  const search = (c.req.query("search") ?? "").trim();
  const categoryId = c.req.query("categoryId") ?? "";
  const status = c.req.query("status") ?? "active";

  const where: string[] = [];
  const params: unknown[] = [];
  if (search) {
    where.push("(i.name LIKE ? OR i.code LIKE ?)");
    params.push(`%${search}%`, `%${search}%`);
  }
  if (categoryId) {
    where.push("i.category_id = ?");
    params.push(categoryId);
  }
  if (status === "active") where.push("i.active = 1");
  if (status === "inactive") where.push("i.active = 0");
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const data = await all(
    c.env.DB,
    `SELECT i.id, i.code, i.name, i.category_id AS categoryId, c.name AS categoryName,
            i.unit, i.reorder_level AS reorderLevel, i.unit_price AS unitPrice,
            i.description, i.active, i.created_at AS createdAt,
            COALESCE(b.qty, 0) AS totalStock
     FROM items i
     LEFT JOIN categories c ON c.id = i.category_id
     LEFT JOIN (SELECT item_id, SUM(qty) AS qty FROM stock_balance GROUP BY item_id) b ON b.item_id = i.id
     ${whereSql}
     ORDER BY i.active DESC, i.name ASC
     LIMIT ? OFFSET ?`,
    ...params,
    pageSize,
    offset,
  );

  const count = await first<{ c: number }>(
    c.env.DB,
    `SELECT COUNT(*) AS c FROM items i ${whereSql}`,
    ...params,
  );
  return c.json({ data, ...pageMeta(Number(count?.c ?? 0), page, pageSize) });
});

items.get("/:id", async (c) => {
  const id = c.req.param("id");
  const item = await first(
    c.env.DB,
    `SELECT i.id, i.code, i.name, i.category_id AS categoryId, c.name AS categoryName,
            i.unit, i.reorder_level AS reorderLevel, i.unit_price AS unitPrice,
            i.description, i.active, i.created_at AS createdAt
     FROM items i LEFT JOIN categories c ON c.id = i.category_id
     WHERE i.id = ?`,
    id,
  );
  if (!item) return fail(c, 404, "Item not found.");

  const stockByStore = await all(
    c.env.DB,
    `SELECT s.id AS storeId, s.name AS storeName, COALESCE(b.qty, 0) AS qty
     FROM stores s LEFT JOIN stock_balance b ON b.store_id = s.id AND b.item_id = ?
     WHERE s.active = 1 ORDER BY s.name`,
    id,
  );

  const recent = await all(
    c.env.DB,
    `SELECT l.id, l.movement_type AS movementType, l.qty_in AS qtyIn, l.qty_out AS qtyOut,
            l.reference_no AS referenceNo, l.remarks, l.created_at AS createdAt, u.name AS createdByName
     FROM stock_ledger l LEFT JOIN users u ON u.id = l.created_by
     WHERE l.item_id = ? ORDER BY l.created_at DESC LIMIT 12`,
    id,
  );

  return c.json({ item, stockByStore, recent });
});

items.post("/", async (c) => {
  if (!can.manageMaster(c.get("user").role)) return fail(c, 403, "Only an administrator can add items.");
  const parsed = itemSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "Please check the item details.", parsed.error.issues.map((i) => i.message));

  const body = parsed.data;
  const id = uid();
  const code = body.code?.trim() || (await generateItemCode(c.env.DB));
  try {
    await c.env.DB.prepare(
      `INSERT INTO items (id, code, name, category_id, unit, reorder_level, unit_price, description, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(id, code, body.name, body.categoryId ?? null, body.unit, body.reorderLevel, body.unitPrice, body.description ?? null, body.active ?? 1, nowIso())
      .run();
  } catch (err) {
    if (isUniqueError(err)) return fail(c, 409, `Item code "${code}" is already in use.`);
    throw err;
  }
  await audit(c, "item.create", "item", id, { code, name: body.name });
  const item = await first(c.env.DB, "SELECT * FROM items WHERE id = ?", id);
  return c.json({ item }, 201);
});

items.patch("/:id", async (c) => {
  if (!can.manageMaster(c.get("user").role)) return fail(c, 403, "Only an administrator can edit items.");
  const parsed = itemSchema.partial().safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "Please check the item details.", parsed.error.issues.map((i) => i.message));

  const id = c.req.param("id");
  const existing = await first(c.env.DB, "SELECT * FROM items WHERE id = ?", id);
  if (!existing) return fail(c, 404, "Item not found.");

  const body = parsed.data;
  const fields: string[] = [];
  const params: unknown[] = [];
  const map: Record<string, unknown> = {
    code: body.code?.trim(),
    name: body.name,
    category_id: body.categoryId,
    unit: body.unit,
    reorder_level: body.reorderLevel,
    unit_price: body.unitPrice,
    description: body.description,
    active: body.active,
  };
  for (const [column, value] of Object.entries(map)) {
    if (value !== undefined) {
      fields.push(`${column} = ?`);
      params.push(value);
    }
  }
  if (!fields.length) return c.json({ item: existing });

  try {
    await c.env.DB.prepare(`UPDATE items SET ${fields.join(", ")} WHERE id = ?`)
      .bind(...params, id)
      .run();
  } catch (err) {
    if (isUniqueError(err)) return fail(c, 409, "That item code is already in use.");
    throw err;
  }
  await audit(c, "item.update", "item", id, body as Record<string, unknown>);
  const item = await first(c.env.DB, "SELECT * FROM items WHERE id = ?", id);
  return c.json({ item });
});

const adjustSchema = z.object({
  storeId: z.string().uuid(),
  qty: z.coerce.number().refine((n) => n !== 0, "Quantity cannot be zero."),
  reason: z.string().trim().min(3).max(500),
});

items.post("/:id/adjust", async (c) => {
  if (!can.adjustStock(c.get("user").role)) return fail(c, 403, "Only an administrator can post a stock adjustment.");
  const parsed = adjustSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "Please check the adjustment details.", parsed.error.issues.map((i) => i.message));

  const itemId = c.req.param("id");
  const item = await first<{ id: string; name: string; unit: string; unit_price: number }>(
    c.env.DB,
    "SELECT id, name, unit, unit_price FROM items WHERE id = ?",
    itemId,
  );
  if (!item) return fail(c, 404, "Item not found.");

  const available = await stockAt(c.env.DB, itemId, parsed.data.storeId);
  if (parsed.data.qty < 0 && available + parsed.data.qty < 0) {
    return fail(c, 400, `Adjustment would make stock negative. Available: ${available} ${item.unit}.`);
  }

  const year = new Date().getFullYear();
  const refNo = await nextRefNo(c.env.DB, "seq_adjustment", `DPS/ADJ/${year}`);
  const positive = parsed.data.qty > 0;
  const statements = movementStatements(c.env.DB, [
    {
      itemId,
      storeId: parsed.data.storeId,
      movementType: positive ? "adjustment_in" : "adjustment_out",
      qtyIn: positive ? parsed.data.qty : 0,
      qtyOut: positive ? 0 : Math.abs(parsed.data.qty),
      unitPrice: Number(item.unit_price),
      referenceType: "adjustment",
      referenceNo: refNo,
      remarks: parsed.data.reason,
      createdBy: c.get("user").id,
    },
  ]);
  await c.env.DB.batch(statements);
  await audit(c, "stock.adjust", "item", itemId, {
    refNo,
    storeId: parsed.data.storeId,
    qty: parsed.data.qty,
    reason: parsed.data.reason,
  });
  return c.json({ ok: true, refNo });
});

export default items;
