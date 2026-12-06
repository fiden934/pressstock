import type { Context } from "hono";
import type { AppEnv } from "../types";
import { actor, nowIso, uid } from "./utils";

export async function all<T>(db: D1Database, sql: string, ...params: unknown[]): Promise<T[]> {
  const stmt = params.length ? db.prepare(sql).bind(...params) : db.prepare(sql);
  const result = await stmt.all<T>();
  return result.results ?? [];
}

export async function first<T>(db: D1Database, sql: string, ...params: unknown[]): Promise<T | null> {
  const stmt = params.length ? db.prepare(sql).bind(...params) : db.prepare(sql);
  return stmt.first<T>();
}

export async function run(db: D1Database, sql: string, ...params: unknown[]) {
  const stmt = params.length ? db.prepare(sql).bind(...params) : db.prepare(sql);
  return stmt.run();
}

export async function nextRefNo(db: D1Database, key: string, prefix: string) {
  // Single-statement increment avoids the read-then-write race between
  // concurrent document postings. D1 supports SQLite's RETURNING clause.
  const row = await db
    .prepare(
      `INSERT INTO settings (key, value) VALUES (?, '1')
       ON CONFLICT(key) DO UPDATE SET value = CAST(CAST(settings.value AS INTEGER) + 1 AS TEXT)
       RETURNING value`,
    )
    .bind(key)
    .first<{ value: string }>();
  const next = Number(row?.value ?? 1);
  return `${prefix}/${String(next).padStart(3, "0")}`;
}

export interface MovementInput {
  itemId: string;
  storeId: string;
  movementType: string;
  qtyIn?: number;
  qtyOut?: number;
  unitPrice?: number;
  referenceType?: string | null;
  referenceId?: string | null;
  referenceNo?: string | null;
  departmentId?: string | null;
  counterpartyStoreId?: string | null;
  remarks?: string | null;
  createdBy: string;
  createdAt?: string;
}

/**
 * Builds the append-only ledger entries and the materialised balance updates
 * for a set of stock movements. Callers add these statements to a D1 batch so
 * the document header, lines, ledger and balances commit atomically.
 */
export function movementStatements(db: D1Database, movements: MovementInput[]) {
  const statements: D1PreparedStatement[] = [];
  for (const m of movements) {
    const qtyIn = m.qtyIn ?? 0;
    const qtyOut = m.qtyOut ?? 0;
    const delta = qtyIn - qtyOut;
    const at = m.createdAt ?? nowIso();
    statements.push(
      db
        .prepare(
          `INSERT INTO stock_ledger
            (id, item_id, store_id, movement_type, qty_in, qty_out, unit_price,
             reference_type, reference_id, reference_no, department_id,
             counterparty_store_id, remarks, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          uid(),
          m.itemId,
          m.storeId,
          m.movementType,
          qtyIn,
          qtyOut,
          m.unitPrice ?? 0,
          m.referenceType ?? null,
          m.referenceId ?? null,
          m.referenceNo ?? null,
          m.departmentId ?? null,
          m.counterpartyStoreId ?? null,
          m.remarks ?? null,
          m.createdBy,
          at,
        ),
    );
    statements.push(
      db
        .prepare(
          `INSERT INTO stock_balance (item_id, store_id, qty, updated_at)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(item_id, store_id)
           DO UPDATE SET qty = stock_balance.qty + excluded.qty, updated_at = excluded.updated_at`,
        )
        .bind(m.itemId, m.storeId, delta, at),
    );
  }
  return statements;
}

export async function audit(
  c: Context<AppEnv>,
  action: string,
  entity: string,
  entityId: string | null,
  details?: Record<string, unknown>,
) {
  const user = c.get("user");
  const ip =
    c.req.header("CF-Connecting-IP") ??
    c.req.header("X-Forwarded-For") ??
    c.req.header("X-Real-IP") ??
    null;
  await c.env.DB.prepare(
    `INSERT INTO audit_logs (id, actor_id, actor_name, action, entity, entity_id, details, ip, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      uid(),
      user?.id ?? null,
      user?.name ?? "System",
      action,
      entity,
      entityId,
      details ? JSON.stringify(details) : null,
      ip,
      nowIso(),
    )
    .run();
}

export async function stockAt(db: D1Database, itemId: string, storeId: string) {
  const row = await first<{ qty: number }>(
    db,
    "SELECT qty FROM stock_balance WHERE item_id = ? AND store_id = ?",
    itemId,
    storeId,
  );
  return Number(row?.qty ?? 0);
}
