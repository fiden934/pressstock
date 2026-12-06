import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../types";
import { all, audit, first, movementStatements, nextRefNo, stockAt } from "../lib/db";
import { can } from "../lib/permissions";
import { fail, nowIso, paging, pageMeta, uid } from "../lib/utils";

const transfers = new Hono<AppEnv>();

const baseSelect = `
  SELECT t.id, t.ref_no AS refNo, t.from_store_id AS fromStoreId, fs.name AS fromStoreName,
         t.to_store_id AS toStoreId, ts.name AS toStoreName, t.status, t.remarks,
         cu.name AS createdByName, du.name AS dispatchedByName, t.dispatched_at AS dispatchedAt,
         ru.name AS receivedByName, t.received_at AS receivedAt, t.created_at AS createdAt,
         (SELECT COUNT(*) FROM transfer_lines tl WHERE tl.transfer_id = t.id) AS lineCount,
         (SELECT COALESCE(SUM(tl.qty), 0) FROM transfer_lines tl WHERE tl.transfer_id = t.id) AS totalQty
  FROM transfers t
  JOIN stores fs ON fs.id = t.from_store_id
  JOIN stores ts ON ts.id = t.to_store_id
  LEFT JOIN users cu ON cu.id = t.created_by
  LEFT JOIN users du ON du.id = t.dispatched_by
  LEFT JOIN users ru ON ru.id = t.received_by
`;

transfers.get("/", async (c) => {
  const { page, pageSize, offset } = paging(c, 15);
  const status = c.req.query("status") ?? "";
  const where: string[] = [];
  const params: unknown[] = [];
  if (status && status !== "all") {
    where.push("t.status = ?");
    params.push(status);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const data = await all(
    c.env.DB,
    `${baseSelect} ${whereSql} ORDER BY CASE t.status WHEN 'pending' THEN 0 WHEN 'dispatched' THEN 1 ELSE 2 END, t.created_at DESC LIMIT ? OFFSET ?`,
    ...params,
    pageSize,
    offset,
  );
  const count = await first<{ c: number }>(c.env.DB, `SELECT COUNT(*) AS c FROM transfers t ${whereSql}`, ...params);
  return c.json({ data, ...pageMeta(Number(count?.c ?? 0), page, pageSize) });
});

transfers.get("/:id", async (c) => {
  const id = c.req.param("id");
  const header = await first<{ fromStoreId: string }>(c.env.DB, `${baseSelect} WHERE t.id = ?`, id);
  if (!header) return fail(c, 404, "Transfer not found.");
  const lines = await all(
    c.env.DB,
    `SELECT tl.id, tl.item_id AS itemId, it.code AS itemCode, it.name AS itemName, it.unit, tl.qty,
            COALESCE(b.qty, 0) AS available
     FROM transfer_lines tl
     JOIN items it ON it.id = tl.item_id
     LEFT JOIN stock_balance b ON b.item_id = tl.item_id AND b.store_id = ?
     WHERE tl.transfer_id = ? ORDER BY it.name`,
    header.fromStoreId,
    id,
  );
  return c.json({ transfer: { ...header, lines } });
});

const createSchema = z.object({
  fromStoreId: z.string().uuid(),
  toStoreId: z.string().uuid(),
  remarks: z.string().trim().max(500).optional().nullable(),
  lines: z
    .array(
      z.object({
        itemId: z.string().uuid(),
        qty: z.coerce.number().positive().max(1_000_000),
      }),
    )
    .min(1, "Add at least one item.")
    .max(40, "A transfer can contain at most 40 item lines."),
});

transfers.post("/", async (c) => {
  if (!can.createTransfer(c.get("user").role)) return fail(c, 403, "You do not have permission to create transfers.");
  const parsed = createSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "Please check the transfer details.", parsed.error.issues.map((i) => i.message));
  const body = parsed.data;
  if (body.fromStoreId === body.toStoreId) return fail(c, 400, "Source and destination stores must be different.");

  const from = await first<{ name: string }>(c.env.DB, "SELECT name FROM stores WHERE id = ? AND active = 1", body.fromStoreId);
  const to = await first<{ name: string }>(c.env.DB, "SELECT name FROM stores WHERE id = ? AND active = 1", body.toStoreId);
  if (!from || !to) return fail(c, 400, "Select valid source and destination stores.");

  const id = uid();
  const refNo = await nextRefNo(c.env.DB, "seq_transfer", `DPS/TRF/${new Date().getFullYear()}`);
  const createdAt = nowIso();
  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `INSERT INTO transfers (id, ref_no, from_store_id, to_store_id, status, remarks, created_by, created_at)
       VALUES (?, ?, ?, ?, 'pending', ?, ?, ?)`,
    ).bind(id, refNo, body.fromStoreId, body.toStoreId, body.remarks ?? null, c.get("user").id, createdAt),
  ];
  for (const line of body.lines) {
    statements.push(
      c.env.DB.prepare("INSERT INTO transfer_lines (id, transfer_id, item_id, qty) VALUES (?, ?, ?, ?)").bind(
        uid(),
        id,
        line.itemId,
        line.qty,
      ),
    );
  }
  await c.env.DB.batch(statements);
  await audit(c, "transfer.create", "transfer", id, { refNo, from: from.name, to: to.name, lines: body.lines.length });
  return c.json({ id, refNo }, 201);
});

transfers.post("/:id/dispatch", async (c) => {
  if (!can.dispatchTransfer(c.get("user").role)) return fail(c, 403, "You do not have permission to dispatch transfers.");
  const id = c.req.param("id");
  const transfer = await first<{
    status: string;
    refNo: string;
    fromStoreId: string;
    toStoreId: string;
    fromName: string;
    toName: string;
  }>(
    c.env.DB,
    `SELECT t.status, t.ref_no AS refNo, t.from_store_id AS fromStoreId, t.to_store_id AS toStoreId,
            fs.name AS fromName, ts.name AS toName
     FROM transfers t JOIN stores fs ON fs.id = t.from_store_id JOIN stores ts ON ts.id = t.to_store_id
     WHERE t.id = ?`,
    id,
  );
  if (!transfer) return fail(c, 404, "Transfer not found.");
  if (transfer.status !== "pending") return fail(c, 409, "Only a pending transfer can be dispatched.");

  const lines = await all<{ itemId: string; itemName: string; unit: string; qty: number }>(
    c.env.DB,
    `SELECT tl.item_id AS itemId, it.name AS itemName, it.unit, tl.qty
     FROM transfer_lines tl JOIN items it ON it.id = tl.item_id WHERE tl.transfer_id = ?`,
    id,
  );
  const shortages: string[] = [];
  for (const line of lines) {
    const available = await stockAt(c.env.DB, line.itemId, transfer.fromStoreId);
    if (available < Number(line.qty)) shortages.push(`${line.itemName}: required ${line.qty} ${line.unit}, available ${available}`);
  }
  if (shortages.length) {
    return fail(c, 400, "Stock is insufficient at the source store.", shortages);
  }

  const at = nowIso();
  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare(
      "UPDATE transfers SET status = 'dispatched', dispatched_by = ?, dispatched_at = ? WHERE id = ?",
    ).bind(c.get("user").id, at, id),
  ];
  for (const line of lines) {
    statements.push(
      ...movementStatements(c.env.DB, [
        {
          itemId: line.itemId,
          storeId: transfer.fromStoreId,
          movementType: "transfer_out",
          qtyOut: Number(line.qty),
          referenceType: "transfer",
          referenceId: id,
          referenceNo: transfer.refNo,
          counterpartyStoreId: transfer.toStoreId,
          remarks: `Dispatched to ${transfer.toName}`,
          createdBy: c.get("user").id,
          createdAt: at,
        },
      ]),
    );
  }
  await c.env.DB.batch(statements);
  await audit(c, "transfer.dispatch", "transfer", id, { refNo: transfer.refNo, to: transfer.toName });
  return c.json({ ok: true });
});

transfers.post("/:id/receive", async (c) => {
  if (!can.receiveTransfer(c.get("user").role)) return fail(c, 403, "You do not have permission to receive transfers.");
  const id = c.req.param("id");
  const transfer = await first<{
    status: string;
    refNo: string;
    fromStoreId: string;
    toStoreId: string;
    fromName: string;
    toName: string;
  }>(
    c.env.DB,
    `SELECT t.status, t.ref_no AS refNo, t.from_store_id AS fromStoreId, t.to_store_id AS toStoreId,
            fs.name AS fromName, ts.name AS toName
     FROM transfers t JOIN stores fs ON fs.id = t.from_store_id JOIN stores ts ON ts.id = t.to_store_id
     WHERE t.id = ?`,
    id,
  );
  if (!transfer) return fail(c, 404, "Transfer not found.");
  if (transfer.status !== "dispatched") return fail(c, 409, "Only a dispatched transfer can be received.");

  const lines = await all<{ itemId: string; qty: number }>(
    c.env.DB,
    "SELECT item_id AS itemId, qty FROM transfer_lines WHERE transfer_id = ?",
    id,
  );
  const at = nowIso();
  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare(
      "UPDATE transfers SET status = 'received', received_by = ?, received_at = ? WHERE id = ?",
    ).bind(c.get("user").id, at, id),
  ];
  for (const line of lines) {
    statements.push(
      ...movementStatements(c.env.DB, [
        {
          itemId: line.itemId,
          storeId: transfer.toStoreId,
          movementType: "transfer_in",
          qtyIn: Number(line.qty),
          referenceType: "transfer",
          referenceId: id,
          referenceNo: transfer.refNo,
          counterpartyStoreId: transfer.fromStoreId,
          remarks: `Received from ${transfer.fromName}`,
          createdBy: c.get("user").id,
          createdAt: at,
        },
      ]),
    );
  }
  await c.env.DB.batch(statements);
  await audit(c, "transfer.receive", "transfer", id, { refNo: transfer.refNo, from: transfer.fromName });
  return c.json({ ok: true });
});

transfers.post("/:id/cancel", async (c) => {
  if (!can.createTransfer(c.get("user").role)) return fail(c, 403, "You do not have permission to cancel transfers.");
  const id = c.req.param("id");
  const transfer = await first<{ status: string; refNo: string }>(
    c.env.DB,
    "SELECT status, ref_no AS refNo FROM transfers WHERE id = ?",
    id,
  );
  if (!transfer) return fail(c, 404, "Transfer not found.");
  if (transfer.status !== "pending") return fail(c, 409, "Only a pending transfer can be cancelled.");
  await c.env.DB.prepare("UPDATE transfers SET status = 'cancelled' WHERE id = ?").bind(id).run();
  await audit(c, "transfer.cancel", "transfer", id, { refNo: transfer.refNo });
  return c.json({ ok: true });
});

export default transfers;
