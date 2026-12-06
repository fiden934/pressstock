import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../types";
import { all, audit, first, movementStatements, nextRefNo, stockAt } from "../lib/db";
import { can } from "../lib/permissions";
import { fail, isoDate, nowIso, paging, pageMeta, uid } from "../lib/utils";

const indents = new Hono<AppEnv>();

const baseSelect = `
  SELECT i.id, i.ref_no AS refNo, i.department_id AS departmentId, d.name AS departmentName,
         i.store_id AS storeId, st.name AS storeName, i.requested_by_name AS requestedByName,
         i.purpose, i.priority, i.status, ru.name AS requestedByUserName,
         au.name AS approvedByName, i.approved_at AS approvedAt, i.rejection_reason AS rejectionReason,
         i.created_at AS createdAt,
         (SELECT COUNT(*) FROM indent_lines il WHERE il.indent_id = i.id) AS lineCount,
         (SELECT COALESCE(SUM(il.qty_requested), 0) FROM indent_lines il WHERE il.indent_id = i.id) AS totalRequested
  FROM indents i
  LEFT JOIN departments d ON d.id = i.department_id
  LEFT JOIN stores st ON st.id = i.store_id
  LEFT JOIN users ru ON ru.id = i.requested_by
  LEFT JOIN users au ON au.id = i.approved_by
`;

indents.get("/", async (c) => {
  const { page, pageSize, offset } = paging(c, 15);
  const status = c.req.query("status") ?? "";
  const search = (c.req.query("search") ?? "").trim();
  const departmentId = c.req.query("departmentId") ?? "";

  const where: string[] = [];
  const params: unknown[] = [];
  if (status && status !== "all") {
    where.push("i.status = ?");
    params.push(status);
  }
  if (departmentId) {
    where.push("i.department_id = ?");
    params.push(departmentId);
  }
  if (search) {
    where.push("(i.ref_no LIKE ? OR d.name LIKE ? OR i.purpose LIKE ?)");
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const data = await all(
    c.env.DB,
    `${baseSelect} ${whereSql} ORDER BY CASE i.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, i.created_at DESC LIMIT ? OFFSET ?`,
    ...params,
    pageSize,
    offset,
  );
  const count = await first<{ c: number }>(
    c.env.DB,
    `SELECT COUNT(*) AS c FROM indents i LEFT JOIN departments d ON d.id = i.department_id ${whereSql}`,
    ...params,
  );
  return c.json({ data, ...pageMeta(Number(count?.c ?? 0), page, pageSize) });
});

indents.get("/:id", async (c) => {
  const id = c.req.param("id");
  const header = await first<{ storeId: string; status: string }>(
    c.env.DB,
    `${baseSelect} WHERE i.id = ?`,
    id,
  );
  if (!header) return fail(c, 404, "Indent not found.");

  const lines = await all(
    c.env.DB,
    `SELECT il.id, il.item_id AS itemId, it.code AS itemCode, it.name AS itemName, it.unit,
            il.qty_requested AS qtyRequested, il.qty_approved AS qtyApproved, il.qty_issued AS qtyIssued,
            COALESCE(b.qty, 0) AS available
     FROM indent_lines il
     JOIN items it ON it.id = il.item_id
     LEFT JOIN stock_balance b ON b.item_id = il.item_id AND b.store_id = ?
     WHERE il.indent_id = ? ORDER BY it.name`,
    header.storeId,
    id,
  );

  const issue = await first<{ id: string; refNo: string }>(
    c.env.DB,
    "SELECT id, ref_no AS refNo FROM issues WHERE indent_id = ? ORDER BY created_at DESC LIMIT 1",
    id,
  );

  return c.json({
    indent: { ...header, lines, issueId: issue?.id ?? null, issueRefNo: issue?.refNo ?? null },
  });
});

const createSchema = z.object({
  departmentId: z.string().uuid(),
  storeId: z.string().uuid(),
  requestedByName: z.string().trim().max(200).optional().nullable(),
  purpose: z.string().trim().max(500).optional().nullable(),
  priority: z.enum(["normal", "urgent"]).default("normal"),
  lines: z
    .array(
      z.object({
        itemId: z.string().uuid(),
        qtyRequested: z.coerce.number().positive().max(1_000_000),
      }),
    )
    .min(1, "Add at least one item.")
    .max(30, "An indent can contain at most 30 item lines."),
});

indents.post("/", async (c) => {
  if (!can.createIndent(c.get("user").role)) return fail(c, 403, "You do not have permission to raise an indent.");
  const parsed = createSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "Please check the indent details.", parsed.error.issues.map((i) => i.message));
  const body = parsed.data;

  const dept = await first<{ name: string }>(c.env.DB, "SELECT name FROM departments WHERE id = ?", body.departmentId);
  const store = await first<{ name: string }>(c.env.DB, "SELECT name FROM stores WHERE id = ? AND active = 1", body.storeId);
  if (!dept) return fail(c, 400, "Select a valid department.");
  if (!store) return fail(c, 400, "Select a valid store.");

  const id = uid();
  const refNo = await nextRefNo(c.env.DB, "seq_indent", `DPS/IND/${new Date().getFullYear()}`);
  const createdAt = nowIso();
  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `INSERT INTO indents (id, ref_no, department_id, store_id, requested_by_name, purpose, priority, status, requested_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
    ).bind(
      id,
      refNo,
      body.departmentId,
      body.storeId,
      body.requestedByName ?? "Section Officer",
      body.purpose ?? null,
      body.priority,
      c.get("user").id,
      createdAt,
    ),
  ];
  for (const line of body.lines) {
    statements.push(
      c.env.DB.prepare(
        "INSERT INTO indent_lines (id, indent_id, item_id, qty_requested, qty_approved, qty_issued) VALUES (?, ?, ?, ?, 0, 0)",
      ).bind(uid(), id, line.itemId, line.qtyRequested),
    );
  }
  await c.env.DB.batch(statements);
  await audit(c, "indent.create", "indent", id, { refNo, department: dept.name, lines: body.lines.length });
  return c.json({ id, refNo }, 201);
});

const approveSchema = z.object({
  lines: z
    .array(
      z.object({
        id: z.string().uuid(),
        qtyApproved: z.coerce.number().min(0).max(1_000_000),
      }),
    )
    .optional(),
});

indents.post("/:id/approve", async (c) => {
  if (!can.approveIndent(c.get("user").role)) return fail(c, 403, "Only an approving officer can approve indents.");
  const id = c.req.param("id");
  const parsed = approveSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "Please check the approval quantities.");

  const indent = await first<{ status: string; refNo: string }>(
    c.env.DB,
    "SELECT status, ref_no AS refNo FROM indents WHERE id = ?",
    id,
  );
  if (!indent) return fail(c, 404, "Indent not found.");
  if (indent.status !== "pending") return fail(c, 409, "Only a pending indent can be approved.");

  const lines = await all<{ id: string; qtyRequested: number }>(
    c.env.DB,
    "SELECT id, qty_requested AS qtyRequested FROM indent_lines WHERE indent_id = ?",
    id,
  );
  if (!lines.length) return fail(c, 400, "This indent has no items.");

  const approvals = new Map((parsed.data.lines ?? []).map((l) => [l.id, l.qtyApproved]));
  const approvedAt = nowIso();
  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare(
      "UPDATE indents SET status = 'approved', approved_by = ?, approved_at = ?, rejection_reason = NULL WHERE id = ?",
    ).bind(c.get("user").id, approvedAt, id),
  ];
  let approvedTotal = 0;
  for (const line of lines) {
    const qty = approvals.get(line.id) ?? Number(line.qtyRequested);
    if (qty > Number(line.qtyRequested)) {
      return fail(c, 400, "Approved quantity cannot exceed the requested quantity.");
    }
    approvedTotal += qty;
    statements.push(
      c.env.DB.prepare("UPDATE indent_lines SET qty_approved = ? WHERE id = ? AND indent_id = ?").bind(
        qty,
        line.id,
        id,
      ),
    );
  }
  if (approvedTotal <= 0) return fail(c, 400, "Approve at least one item quantity.");

  await c.env.DB.batch(statements);
  await audit(c, "indent.approve", "indent", id, { refNo: indent.refNo, approvedTotal });
  return c.json({ ok: true });
});

const rejectSchema = z.object({ reason: z.string().trim().min(3).max(500) });

indents.post("/:id/reject", async (c) => {
  if (!can.approveIndent(c.get("user").role)) return fail(c, 403, "Only an approving officer can reject indents.");
  const parsed = rejectSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "Please provide a rejection reason (at least 3 characters).");

  const id = c.req.param("id");
  const indent = await first<{ status: string; refNo: string }>(
    c.env.DB,
    "SELECT status, ref_no AS refNo FROM indents WHERE id = ?",
    id,
  );
  if (!indent) return fail(c, 404, "Indent not found.");
  if (indent.status !== "pending") return fail(c, 409, "Only a pending indent can be rejected.");

  await c.env.DB.prepare(
    "UPDATE indents SET status = 'rejected', approved_by = ?, approved_at = ?, rejection_reason = ? WHERE id = ?",
  )
    .bind(c.get("user").id, nowIso(), parsed.data.reason, id)
    .run();
  await audit(c, "indent.reject", "indent", id, { refNo: indent.refNo, reason: parsed.data.reason });
  return c.json({ ok: true });
});

const issueSchema = z.object({
  issuedTo: z.string().trim().max(200).optional().nullable(),
  issueDate: z.string().min(4).max(40).optional(),
  remarks: z.string().trim().max(500).optional().nullable(),
});

indents.post("/:id/issue", async (c) => {
  if (!can.issueIndent(c.get("user").role)) return fail(c, 403, "Only an issuing officer can issue stock.");
  const id = c.req.param("id");
  const parsed = issueSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "Please check the issue details.");

  const indent = await first<{
    id: string;
    status: string;
    refNo: string;
    storeId: string;
    storeName: string;
    departmentId: string;
    departmentName: string;
  }>(
    c.env.DB,
    `SELECT i.id, i.status, i.ref_no AS refNo, i.store_id AS storeId, st.name AS storeName,
            i.department_id AS departmentId, d.name AS departmentName
     FROM indents i JOIN stores st ON st.id = i.store_id JOIN departments d ON d.id = i.department_id
     WHERE i.id = ?`,
    id,
  );
  if (!indent) return fail(c, 404, "Indent not found.");
  if (indent.status !== "approved") return fail(c, 409, "Only an approved indent can be issued.");

  const lines = await all<{
    id: string;
    itemId: string;
    itemName: string;
    unit: string;
    qtyApproved: number;
    unitPrice: number;
  }>(
    c.env.DB,
    `SELECT il.id, il.item_id AS itemId, it.name AS itemName, it.unit,
            il.qty_approved AS qtyApproved, it.unit_price AS unitPrice
     FROM indent_lines il JOIN items it ON it.id = il.item_id
     WHERE il.indent_id = ? AND il.qty_approved > 0 ORDER BY it.name`,
    id,
  );
  if (!lines.length) return fail(c, 400, "This indent has no approved quantities to issue.");

  const shortages: string[] = [];
  for (const line of lines) {
    const available = await stockAt(c.env.DB, line.itemId, indent.storeId);
    if (available < Number(line.qtyApproved)) {
      shortages.push(`${line.itemName}: approved ${line.qtyApproved} ${line.unit}, available ${available}`);
    }
  }
  if (shortages.length) {
    return fail(c, 400, "Stock is insufficient at this store. Reduce the approved quantity or transfer stock first.", shortages);
  }

  const issueId = uid();
  const issueDate = isoDate(parsed.data.issueDate ?? new Date().toISOString());
  const issueRefNo = await nextRefNo(c.env.DB, "seq_issue", `DPS/ISS/${new Date(issueDate).getFullYear()}`);
  const totalValue = lines.reduce((sum, l) => sum + Number(l.qtyApproved) * Number(l.unitPrice), 0);
  const issuedTo = parsed.data.issuedTo?.trim() || indent.departmentName;
  const actor = c.get("user");

  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `INSERT INTO issues (id, ref_no, indent_id, store_id, issued_to, issue_date, remarks, total_value, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      issueId,
      issueRefNo,
      indent.id,
      indent.storeId,
      issuedTo,
      issueDate,
      parsed.data.remarks ?? "Issued against approved indent.",
      totalValue,
      actor.id,
      issueDate,
    ),
  ];

  for (const line of lines) {
    statements.push(
      c.env.DB.prepare(
        "INSERT INTO issue_lines (id, issue_id, item_id, qty, unit_price) VALUES (?, ?, ?, ?, ?)",
      ).bind(uid(), issueId, line.itemId, line.qtyApproved, line.unitPrice),
    );
    statements.push(
      ...movementStatements(c.env.DB, [
        {
          itemId: line.itemId,
          storeId: indent.storeId,
          movementType: "issue",
          qtyOut: Number(line.qtyApproved),
          unitPrice: Number(line.unitPrice),
          referenceType: "issue",
          referenceId: issueId,
          referenceNo: issueRefNo,
          departmentId: indent.departmentId,
          remarks: `Issued to ${issuedTo}`,
          createdBy: actor.id,
          createdAt: issueDate,
        },
      ]),
    );
    statements.push(
      c.env.DB.prepare("UPDATE indent_lines SET qty_issued = qty_approved WHERE id = ?").bind(line.id),
    );
  }

  statements.push(c.env.DB.prepare("UPDATE indents SET status = 'issued' WHERE id = ?").bind(indent.id));
  await c.env.DB.batch(statements);
  await audit(c, "indent.issue", "indent", indent.id, {
    refNo: indent.refNo,
    issueRefNo,
    issuedTo,
    lines: lines.length,
    totalValue,
  });
  return c.json({ ok: true, issueId, issueRefNo });
});

indents.post("/:id/cancel", async (c) => {
  if (!can.createIndent(c.get("user").role)) return fail(c, 403, "You do not have permission to cancel indents.");
  const id = c.req.param("id");
  const indent = await first<{ status: string; refNo: string }>(
    c.env.DB,
    "SELECT status, ref_no AS refNo FROM indents WHERE id = ?",
    id,
  );
  if (!indent) return fail(c, 404, "Indent not found.");
  if (!["pending", "approved"].includes(indent.status)) {
    return fail(c, 409, "Only pending or approved indents can be cancelled.");
  }
  await c.env.DB.prepare("UPDATE indents SET status = 'cancelled' WHERE id = ?").bind(id).run();
  await audit(c, "indent.cancel", "indent", id, { refNo: indent.refNo });
  return c.json({ ok: true });
});

export default indents;
