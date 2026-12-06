import { Hono } from "hono";
import type { AppEnv } from "../types";
import { all, first } from "../lib/db";
import { can } from "../lib/permissions";
import { fail, isoDate, paging, pageMeta } from "../lib/utils";

const auditRoutes = new Hono<AppEnv>();

auditRoutes.use("*", async (c, next) => {
  if (!can.viewAudit(c.get("user").role)) return fail(c, 403, "You do not have permission to view the audit trail.");
  await next();
});

auditRoutes.get("/", async (c) => {
  const { page, pageSize, offset } = paging(c, 25);
  const search = (c.req.query("search") ?? "").trim();
  const action = c.req.query("action") ?? "";
  const from = c.req.query("from") ?? "";
  const to = c.req.query("to") ?? "";

  const where: string[] = [];
  const params: unknown[] = [];
  if (search) {
    where.push("(actor_name LIKE ? OR action LIKE ? OR entity LIKE ? OR details LIKE ?)");
    params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (action) {
    where.push("action LIKE ?");
    params.push(`${action}%`);
  }
  if (from) {
    where.push("created_at >= ?");
    params.push(isoDate(from));
  }
  if (to) {
    where.push("created_at <= ?");
    params.push(isoDate(to));
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const data = await all(
    c.env.DB,
    `SELECT id, actor_id AS actorId, actor_name AS actorName, action, entity,
            entity_id AS entityId, details, ip, created_at AS createdAt
     FROM audit_logs ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    ...params,
    pageSize,
    offset,
  );
  const count = await first<{ c: number }>(c.env.DB, `SELECT COUNT(*) AS c FROM audit_logs ${whereSql}`, ...params);
  return c.json({ data, ...pageMeta(Number(count?.c ?? 0), page, pageSize) });
});

auditRoutes.get("/actions", async (c) => {
  const data = await all<{ action: string; c: number }>(
    c.env.DB,
    "SELECT action, COUNT(*) AS c FROM audit_logs GROUP BY action ORDER BY c DESC",
  );
  return c.json({ data });
});

export default auditRoutes;
