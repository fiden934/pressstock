import { Hono } from "hono";
import type { AppEnv } from "../types";
import { all, first } from "../lib/db";
import { fail, isoDate, nowIso } from "../lib/utils";

const reports = new Hono<AppEnv>();

reports.get("/stock", async (c) => {
  const search = (c.req.query("search") ?? "").trim();
  const categoryId = c.req.query("categoryId") ?? "";
  const storeId = c.req.query("storeId") ?? "";

  const where: string[] = ["i.active = 1"];
  const params: unknown[] = [];
  if (search) {
    where.push("(i.name LIKE ? OR i.code LIKE ?)");
    params.push(`%${search}%`, `%${search}%`);
  }
  if (categoryId) {
    where.push("i.category_id = ?");
    params.push(categoryId);
  }
  if (storeId) {
    where.push("EXISTS (SELECT 1 FROM stock_balance b2 WHERE b2.item_id = i.id AND b2.store_id = ? AND b2.qty <> 0)");
    params.push(storeId);
  }

  const stores = await all<{ id: string; name: string; code: string }>(
    c.env.DB,
    "SELECT id, name, code FROM stores WHERE active = 1 ORDER BY name",
  );
  const balances = await all<{ itemId: string; storeId: string; qty: number }>(
    c.env.DB,
    "SELECT item_id AS itemId, store_id AS storeId, qty FROM stock_balance",
  );
  const balanceMap = new Map<string, number>();
  for (const b of balances) balanceMap.set(`${b.itemId}|${b.storeId}`, Number(b.qty));

  const rows = await all<{
    itemId: string;
    code: string;
    name: string;
    categoryName: string | null;
    unit: string;
    unitPrice: number;
    reorderLevel: number;
    totalStock: number;
  }>(
    c.env.DB,
    `SELECT i.id AS itemId, i.code, i.name, c.name AS categoryName, i.unit,
            i.unit_price AS unitPrice, i.reorder_level AS reorderLevel,
            COALESCE((SELECT SUM(b.qty) FROM stock_balance b WHERE b.item_id = i.id), 0) AS totalStock
     FROM items i LEFT JOIN categories c ON c.id = i.category_id
     WHERE ${where.join(" AND ")}
     ORDER BY i.name`,
    ...params,
  );

  const data = rows.map((r) => {
    const storeQty: Record<string, number> = {};
    let total = 0;
    for (const s of stores) {
      const qty = balanceMap.get(`${r.itemId}|${s.id}`) ?? 0;
      storeQty[s.id] = qty;
      total += qty;
    }
    const totalStock = Number(r.totalStock ?? total);
    return {
      ...r,
      totalStock,
      stockValue: totalStock * Number(r.unitPrice),
      status: totalStock <= 0 ? "out" : totalStock <= Number(r.reorderLevel) ? "low" : "ok",
      stores: storeQty,
    };
  });

  const totalValue = data.reduce((sum, r) => sum + r.stockValue, 0);
  return c.json({
    data,
    stores,
    summary: {
      items: data.length,
      lowStock: data.filter((r) => r.status === "low").length,
      outOfStock: data.filter((r) => r.status === "out").length,
      totalValue,
      generatedAt: nowIso(),
    },
  });
});

reports.get("/consumption", async (c) => {
  const from = c.req.query("from") ?? "";
  const to = c.req.query("to") ?? "";
  const departmentId = c.req.query("departmentId") ?? "";
  const where: string[] = [];
  const params: unknown[] = [];
  if (from) {
    where.push("iss.issue_date >= ?");
    params.push(isoDate(from));
  }
  if (to) {
    where.push("iss.issue_date <= ?");
    params.push(isoDate(to));
  }
  if (departmentId) {
    where.push("i.department_id = ?");
    params.push(departmentId);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const data = await all(
    c.env.DB,
    `SELECT d.id AS departmentId, d.name AS departmentName,
            COUNT(DISTINCT iss.id) AS indentCount,
            COALESCE(SUM(il.qty), 0) AS qty,
            COALESCE(SUM(il.qty * il.unit_price), 0) AS value
     FROM issues iss
     JOIN indents i ON i.id = iss.indent_id
     JOIN departments d ON d.id = i.department_id
     JOIN issue_lines il ON il.issue_id = iss.id
     ${whereSql}
     GROUP BY d.id, d.name
     ORDER BY value DESC, qty DESC`,
    ...params,
  );
  return c.json({ data, generatedAt: nowIso() });
});

reports.get("/item-ledger", async (c) => {
  const itemId = c.req.query("itemId") ?? "";
  if (!itemId) return fail(c, 400, "Select an item.");
  const storeId = c.req.query("storeId") ?? "";
  const from = c.req.query("from") ?? "";
  const to = c.req.query("to") ?? "";

  const item = await first(
    c.env.DB,
    `SELECT i.id, i.code, i.name, i.unit, i.reorder_level AS reorderLevel, i.unit_price AS unitPrice,
            c.name AS categoryName
     FROM items i LEFT JOIN categories c ON c.id = i.category_id WHERE i.id = ?`,
    itemId,
  );
  if (!item) return fail(c, 404, "Item not found.");

  const where: string[] = ["l.item_id = ?"];
  const params: unknown[] = [itemId];
  if (storeId) {
    where.push("l.store_id = ?");
    params.push(storeId);
  }
  if (from) {
    where.push("l.created_at >= ?");
    params.push(isoDate(from));
  }
  if (to) {
    where.push("l.created_at <= ?");
    params.push(isoDate(to));
  }

  const entries = await all<{
    id: string;
    storeName: string;
    movementType: string;
    qtyIn: number;
    qtyOut: number;
    referenceNo: string | null;
    remarks: string | null;
    createdByName: string | null;
    createdAt: string;
  }>(
    c.env.DB,
    `SELECT l.id, st.name AS storeName, l.movement_type AS movementType, l.qty_in AS qtyIn,
            l.qty_out AS qtyOut, l.reference_no AS referenceNo, l.remarks,
            u.name AS createdByName, l.created_at AS createdAt
     FROM stock_ledger l JOIN stores st ON st.id = l.store_id LEFT JOIN users u ON u.id = l.created_by
     WHERE ${where.join(" AND ")}
     ORDER BY l.created_at ASC, l.id ASC`,
    ...params,
  );

  let running = 0;
  const data = entries.map((e) => {
    running += Number(e.qtyIn) - Number(e.qtyOut);
    return { ...e, balance: running };
  });

  return c.json({ item, data, storeId: storeId || null, generatedAt: nowIso() });
});

reports.get("/pending", async (c) => {
  const data = await all(
    c.env.DB,
    `SELECT i.id, i.ref_no AS refNo, d.name AS departmentName, st.name AS storeName,
            i.purpose, i.priority, i.created_at AS createdAt,
            CAST(julianday('now') - julianday(i.created_at) AS INTEGER) AS ageDays,
            (SELECT COUNT(*) FROM indent_lines il WHERE il.indent_id = i.id) AS lineCount
     FROM indents i JOIN departments d ON d.id = i.department_id JOIN stores st ON st.id = i.store_id
     WHERE i.status = 'pending' ORDER BY i.created_at ASC`,
  );
  return c.json({ data, generatedAt: nowIso() });
});

export default reports;
