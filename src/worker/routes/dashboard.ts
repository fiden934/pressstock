import { Hono } from "hono";
import type { AppEnv } from "../types";
import { all, first } from "../lib/db";
import { nowIso } from "../lib/utils";

const dashboard = new Hono<AppEnv>();

dashboard.get("/", async (c) => {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const ninetyDaysAgo = new Date(now.getTime() - 90 * 86_400_000).toISOString();
  const chartStart = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const chartStartIso = chartStart.toISOString();

  const [
    totalItems,
    totalStockValue,
    lowStockCount,
    pendingApprovals,
    receiptsThisMonth,
    issuesThisMonth,
    activeStores,
    lowStock,
    recentMovements,
    monthlyRaw,
    pending,
    storeSummary,
    categorySummary,
    topConsumed,
  ] = await Promise.all([
    first<{ c: number }>(c.env.DB, "SELECT COUNT(*) AS c FROM items WHERE active = 1"),
    first<{ v: number }>(
      c.env.DB,
      "SELECT COALESCE(SUM(b.qty * i.unit_price), 0) AS v FROM stock_balance b JOIN items i ON i.id = b.item_id",
    ),
    first<{ c: number }>(
      c.env.DB,
      `SELECT COUNT(*) AS c FROM items i
       WHERE i.active = 1 AND i.reorder_level > 0
         AND COALESCE((SELECT SUM(b.qty) FROM stock_balance b WHERE b.item_id = i.id), 0) <= i.reorder_level`,
    ),
    first<{ c: number }>(c.env.DB, "SELECT COUNT(*) AS c FROM indents WHERE status = 'pending'"),
    first<{ c: number }>(c.env.DB, "SELECT COUNT(*) AS c FROM receipts WHERE received_date >= ?", monthStart),
    first<{ c: number }>(c.env.DB, "SELECT COUNT(*) AS c FROM issues WHERE issue_date >= ?", monthStart),
    first<{ c: number }>(c.env.DB, "SELECT COUNT(*) AS c FROM stores WHERE active = 1"),
    all<{
      itemId: string;
      code: string;
      name: string;
      unit: string;
      categoryName: string | null;
      totalStock: number;
      reorderLevel: number;
      unitPrice: number;
      avgMonthlyUse: number;
    }>(
      c.env.DB,
      `WITH bal AS (SELECT item_id, SUM(qty) AS qty FROM stock_balance GROUP BY item_id),
            usage AS (
              SELECT item_id, SUM(qty_out) AS qty FROM stock_ledger
              WHERE movement_type = 'issue' AND created_at >= ? GROUP BY item_id
            )
       SELECT i.id AS itemId, i.code, i.name, i.unit, c.name AS categoryName,
              COALESCE(bal.qty, 0) AS totalStock, i.reorder_level AS reorderLevel,
              i.unit_price AS unitPrice, COALESCE(usage.qty, 0) / 3.0 AS avgMonthlyUse
       FROM items i
       LEFT JOIN categories c ON c.id = i.category_id
       LEFT JOIN bal ON bal.item_id = i.id
       LEFT JOIN usage ON usage.item_id = i.id
       WHERE i.active = 1 AND i.reorder_level > 0 AND COALESCE(bal.qty, 0) <= i.reorder_level
       ORDER BY (COALESCE(bal.qty, 0) * 1.0 / NULLIF(i.reorder_level, 0)) ASC, i.name
       LIMIT 8`,
      ninetyDaysAgo,
    ),
    all(
      c.env.DB,
      `SELECT l.id, l.item_id AS itemId, it.code AS itemCode, it.name AS itemName, it.unit,
              l.store_id AS storeId, st.name AS storeName, l.movement_type AS movementType,
              l.qty_in AS qtyIn, l.qty_out AS qtyOut, l.unit_price AS unitPrice,
              l.reference_type AS referenceType, l.reference_no AS referenceNo,
              d.name AS departmentName, cs.name AS counterpartyStoreName, l.remarks,
              u.name AS createdByName, l.created_at AS createdAt
       FROM stock_ledger l
       JOIN items it ON it.id = l.item_id
       JOIN stores st ON st.id = l.store_id
       LEFT JOIN departments d ON d.id = l.department_id
       LEFT JOIN stores cs ON cs.id = l.counterparty_store_id
       LEFT JOIN users u ON u.id = l.created_by
       ORDER BY l.created_at DESC, l.id DESC LIMIT 10`,
    ),
    all<{ m: string; receipts: number; issues: number }>(
      c.env.DB,
      `SELECT substr(created_at, 1, 7) AS m,
              SUM(CASE WHEN movement_type = 'receipt' THEN qty_in ELSE 0 END) AS receipts,
              SUM(CASE WHEN movement_type = 'issue' THEN qty_out ELSE 0 END) AS issues
       FROM stock_ledger
       WHERE created_at >= ? AND movement_type IN ('receipt', 'issue')
       GROUP BY m ORDER BY m`,
      chartStartIso,
    ),
    all(
      c.env.DB,
      `SELECT i.id, i.ref_no AS refNo, d.name AS departmentName, st.name AS storeName,
              i.purpose, i.priority, i.created_at AS createdAt,
              (SELECT COUNT(*) FROM indent_lines il WHERE il.indent_id = i.id) AS lineCount
       FROM indents i JOIN departments d ON d.id = i.department_id JOIN stores st ON st.id = i.store_id
       WHERE i.status = 'pending' ORDER BY i.created_at ASC LIMIT 5`,
    ),
    all(
      c.env.DB,
      `SELECT s.id AS storeId, s.name AS storeName, COUNT(DISTINCT b.item_id) AS items,
              COALESCE(SUM(b.qty), 0) AS qty,
              COALESCE(SUM(b.qty * i.unit_price), 0) AS value
       FROM stores s
       LEFT JOIN stock_balance b ON b.store_id = s.id
       LEFT JOIN items i ON i.id = b.item_id
       WHERE s.active = 1 GROUP BY s.id, s.name ORDER BY value DESC`,
    ),
    all(
      c.env.DB,
      `SELECT COALESCE(c.name, 'Uncategorised') AS category,
              COALESCE(SUM(b.qty), 0) AS qty,
              COALESCE(SUM(b.qty * i.unit_price), 0) AS value
       FROM items i
       LEFT JOIN categories c ON c.id = i.category_id
       LEFT JOIN stock_balance b ON b.item_id = i.id
       WHERE i.active = 1 GROUP BY COALESCE(c.name, 'Uncategorised') ORDER BY value DESC`,
    ),
    all(
      c.env.DB,
      `SELECT i.id AS itemId, i.code, i.name, i.unit,
              SUM(l.qty_out) AS qty, SUM(l.qty_out * l.unit_price) AS value
       FROM stock_ledger l JOIN items i ON i.id = l.item_id
       WHERE l.movement_type = 'issue' AND l.created_at >= ?
       GROUP BY i.id, i.code, i.name, i.unit ORDER BY qty DESC LIMIT 5`,
      ninetyDaysAgo,
    ),
  ]);

  const monthKeys: { key: string; label: string }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    monthKeys.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleDateString("en-IN", { month: "short" }),
    });
  }
  const monthlyMap = new Map(monthlyRaw.map((r) => [r.m, r]));
  const monthlySeries = monthKeys.map((m) => ({
    month: m.label,
    receipts: Number(monthlyMap.get(m.key)?.receipts ?? 0),
    issues: Number(monthlyMap.get(m.key)?.issues ?? 0),
  }));

  const lowStockRows = lowStock.map((r) => {
    const avg = Number(r.avgMonthlyUse);
    const suggested = Math.max(Number(r.reorderLevel) * 2 - Number(r.totalStock), avg * 2);
    return {
      ...r,
      totalStock: Number(r.totalStock),
      reorderLevel: Number(r.reorderLevel),
      avgMonthlyUse: Number(avg.toFixed(1)),
      suggestedReorder: Math.max(0, Math.ceil(suggested)),
    };
  });

  return c.json({
    kpis: {
      totalItems: Number(totalItems?.c ?? 0),
      totalStockValue: Number(totalStockValue?.v ?? 0),
      lowStockCount: Number(lowStockCount?.c ?? 0),
      pendingApprovals: Number(pendingApprovals?.c ?? 0),
      receiptsThisMonth: Number(receiptsThisMonth?.c ?? 0),
      issuesThisMonth: Number(issuesThisMonth?.c ?? 0),
      activeStores: Number(activeStores?.c ?? 0),
    },
    lowStock: lowStockRows,
    recentMovements,
    monthlySeries,
    pendingApprovals: pending,
    storeSummary,
    categorySummary,
    topConsumed,
    generatedAt: nowIso(),
  });
});

export default dashboard;
