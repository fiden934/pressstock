import { Hono } from "hono";
import type { AppEnv } from "../types";
import { all, first } from "../lib/db";
import { isoDate, paging, pageMeta } from "../lib/utils";

const ledger = new Hono<AppEnv>();

function buildFilters(c: Parameters<typeof paging>[0]) {
  const where: string[] = [];
  const params: unknown[] = [];
  const itemId = c.req.query("itemId") ?? "";
  const storeId = c.req.query("storeId") ?? "";
  const movementType = c.req.query("movementType") ?? "";
  const from = c.req.query("from") ?? "";
  const to = c.req.query("to") ?? "";
  const search = (c.req.query("search") ?? "").trim();

  if (itemId) {
    where.push("l.item_id = ?");
    params.push(itemId);
  }
  if (storeId) {
    where.push("l.store_id = ?");
    params.push(storeId);
  }
  if (movementType) {
    where.push("l.movement_type = ?");
    params.push(movementType);
  }
  if (from) {
    where.push("l.created_at >= ?");
    params.push(isoDate(from));
  }
  if (to) {
    where.push("l.created_at <= ?");
    params.push(isoDate(to));
  }
  if (search) {
    where.push("(it.name LIKE ? OR it.code LIKE ? OR l.reference_no LIKE ? OR l.remarks LIKE ?)");
    params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }
  return { whereSql: where.length ? `WHERE ${where.join(" AND ")}` : "", params };
}

const selectSql = `
  SELECT l.id, l.item_id AS itemId, it.code AS itemCode, it.name AS itemName, it.unit,
         l.store_id AS storeId, st.name AS storeName, l.movement_type AS movementType,
         l.qty_in AS qtyIn, l.qty_out AS qtyOut, l.unit_price AS unitPrice,
         l.reference_type AS referenceType, l.reference_no AS referenceNo,
         d.name AS departmentName, cs.name AS counterpartyStoreName,
         l.remarks, u.name AS createdByName, l.created_at AS createdAt
  FROM stock_ledger l
  JOIN items it ON it.id = l.item_id
  JOIN stores st ON st.id = l.store_id
  LEFT JOIN departments d ON d.id = l.department_id
  LEFT JOIN stores cs ON cs.id = l.counterparty_store_id
  LEFT JOIN users u ON u.id = l.created_by
`;

ledger.get("/", async (c) => {
  const exporting = c.req.query("export") === "1";
  const { page, pageSize, offset } = paging(c, exporting ? 5000 : 20);
  const { whereSql, params } = buildFilters(c);
  const limit = exporting ? 5000 : pageSize;

  const data = await all(
    c.env.DB,
    `${selectSql} ${whereSql} ORDER BY l.created_at DESC, l.id DESC LIMIT ? OFFSET ?`,
    ...params,
    limit,
    exporting ? 0 : offset,
  );
  const count = await first<{ c: number }>(
    c.env.DB,
    `SELECT COUNT(*) AS c FROM stock_ledger l JOIN items it ON it.id = l.item_id ${whereSql}`,
    ...params,
  );
  return c.json({ data, ...pageMeta(Number(count?.c ?? 0), page, limit) });
});

ledger.get("/recent", async (c) => {
  const data = await all(c.env.DB, `${selectSql} ORDER BY l.created_at DESC LIMIT 8`);
  return c.json({ data });
});

export default ledger;
