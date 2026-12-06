import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../types";
import { all, audit, first } from "../lib/db";
import { hashPassword } from "../lib/auth";
import { can } from "../lib/permissions";
import { fail, isUniqueError, nowIso, uid } from "../lib/utils";

const users = new Hono<AppEnv>();

users.use("*", async (c, next) => {
  if (!can.manageUsers(c.get("user").role)) return fail(c, 403, "Only an administrator can manage users.");
  await next();
});

users.get("/", async (c) => {
  const data = await all(
    c.env.DB,
    `SELECT id, name, email, role, designation, active, created_at AS createdAt
     FROM users ORDER BY active DESC, name`,
  );
  return c.json({ data });
});

const createSchema = z.object({
  name: z.string().trim().min(2).max(200),
  email: z.string().trim().min(5).max(200),
  password: z.string().min(8).max(200),
  role: z.enum(["admin", "manager", "approver", "issuer", "auditor"]),
  designation: z.string().trim().max(200).optional().nullable(),
});

users.post("/", async (c) => {
  const parsed = createSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return fail(c, 400, "Please check the user details. Password must be at least 8 characters.", parsed.error.issues.map((i) => i.message));
  }
  const body = parsed.data;
  const email = body.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(c, 400, "Enter a valid email address.");

  const id = uid();
  try {
    await c.env.DB.prepare(
      "INSERT INTO users (id, name, email, password_hash, role, designation, active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)",
    )
      .bind(id, body.name, email, await hashPassword(body.password), body.role, body.designation ?? null, nowIso())
      .run();
  } catch (err) {
    if (isUniqueError(err)) return fail(c, 409, "A user with that email already exists.");
    throw err;
  }
  await audit(c, "user.create", "user", id, { email, role: body.role });
  return c.json({ id }, 201);
});

const updateSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  role: z.enum(["admin", "manager", "approver", "issuer", "auditor"]).optional(),
  designation: z.string().trim().max(200).optional().nullable(),
  active: z.coerce.number().int().min(0).max(1).optional(),
  password: z.string().min(8).max(200).optional(),
});

users.patch("/:id", async (c) => {
  const id = c.req.param("id");
  const parsed = updateSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "Please check the user details.");
  const target = await first<{ id: string; name: string; email: string; role: string; active: number }>(
    c.env.DB,
    "SELECT id, name, email, role, active FROM users WHERE id = ?",
    id,
  );
  if (!target) return fail(c, 404, "User not found.");

  const body = parsed.data;
  const me = c.get("user");
  if (id === me.id && body.active === 0) return fail(c, 400, "You cannot deactivate your own account.");
  if (id === me.id && body.role && body.role !== "admin") {
    return fail(c, 400, "You cannot remove your own administrator role.");
  }

  const fields: string[] = [];
  const params: unknown[] = [];
  for (const [column, value] of Object.entries({
    name: body.name,
    role: body.role,
    designation: body.designation,
    active: body.active,
  })) {
    if (value !== undefined) {
      fields.push(`${column} = ?`);
      params.push(value);
    }
  }
  if (body.password) {
    fields.push("password_hash = ?");
    params.push(await hashPassword(body.password));
  }
  if (fields.length) {
    await c.env.DB.prepare(`UPDATE users SET ${fields.join(", ")} WHERE id = ?`).bind(...params, id).run();
  }
  if (body.password || body.active === 0) {
    await c.env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(id).run();
  }
  await audit(c, "user.update", "user", id, {
    name: body.name,
    role: body.role,
    active: body.active,
    passwordReset: Boolean(body.password),
  });
  return c.json({ ok: true });
});

export default users;
