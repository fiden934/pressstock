import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../types";
import { all, audit, first } from "../lib/db";
import { can } from "../lib/permissions";
import { fail, isUniqueError, nowIso, uid } from "../lib/utils";

const master = new Hono<AppEnv>();

master.get("/meta", async (c) => {
  const [stores, categories, departments, suppliers, items] = await Promise.all([
    all(c.env.DB, "SELECT id, code, name, location, active FROM stores WHERE active = 1 ORDER BY name"),
    all(c.env.DB, "SELECT id, name, description FROM categories ORDER BY name"),
    all(c.env.DB, "SELECT id, code, name, contact FROM departments ORDER BY name"),
    all(c.env.DB, "SELECT id, name, contact, address, active FROM suppliers WHERE active = 1 ORDER BY name"),
    all(
      c.env.DB,
      `SELECT i.id, i.code, i.name, i.unit, i.unit_price AS unitPrice, i.reorder_level AS reorderLevel,
              i.category_id AS categoryId, c.name AS categoryName
       FROM items i LEFT JOIN categories c ON c.id = i.category_id
       WHERE i.active = 1 ORDER BY i.name`,
    ),
  ]);
  return c.json({ stores, categories, departments, suppliers, items, year: new Date().getFullYear() });
});

/* ------------------------------- Stores ------------------------------- */

const storeSchema = z.object({
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(200),
  location: z.string().trim().max(300).optional().nullable(),
  active: z.coerce.number().int().min(0).max(1).optional(),
});

master.get("/stores", async (c) => {
  const rows = await all(
    c.env.DB,
    `SELECT s.id, s.code, s.name, s.location, s.active,
            (SELECT COUNT(*) FROM stock_balance b WHERE b.store_id = s.id AND b.qty > 0) AS itemCount,
            COALESCE((SELECT SUM(b.qty * i.unit_price) FROM stock_balance b JOIN items i ON i.id = b.item_id WHERE b.store_id = s.id), 0) AS stockValue
     FROM stores s ORDER BY s.name`,
  );
  return c.json({ data: rows });
});

master.post("/stores", async (c) => {
  if (!can.manageMaster(c.get("user").role)) return fail(c, 403, "Only an administrator can manage stores.");
  const parsed = storeSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "Please check the store details.");
  const id = uid();
  try {
    await c.env.DB.prepare("INSERT INTO stores (id, code, name, location, active) VALUES (?, ?, ?, ?, ?)")
      .bind(id, parsed.data.code.toUpperCase(), parsed.data.name, parsed.data.location ?? null, parsed.data.active ?? 1)
      .run();
  } catch (err) {
    if (isUniqueError(err)) return fail(c, 409, "That store code is already in use.");
    throw err;
  }
  await audit(c, "store.create", "store", id, parsed.data);
  return c.json({ store: await first(c.env.DB, "SELECT * FROM stores WHERE id = ?", id) }, 201);
});

master.patch("/stores/:id", async (c) => {
  if (!can.manageMaster(c.get("user").role)) return fail(c, 403, "Only an administrator can manage stores.");
  const parsed = storeSchema.partial().safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "Please check the store details.");
  const id = c.req.param("id");
  const body = parsed.data;
  const fields: string[] = [];
  const params: unknown[] = [];
  for (const [column, value] of Object.entries({
    code: body.code?.toUpperCase(),
    name: body.name,
    location: body.location,
    active: body.active,
  })) {
    if (value !== undefined) {
      fields.push(`${column} = ?`);
      params.push(value);
    }
  }
  if (!fields.length) return c.json({ ok: true });
  try {
    await c.env.DB.prepare(`UPDATE stores SET ${fields.join(", ")} WHERE id = ?`).bind(...params, id).run();
  } catch (err) {
    if (isUniqueError(err)) return fail(c, 409, "That store code is already in use.");
    throw err;
  }
  await audit(c, "store.update", "store", id, body as Record<string, unknown>);
  return c.json({ ok: true });
});

/* ----------------------------- Categories ----------------------------- */

const categorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(400).optional().nullable(),
});

master.get("/categories", async (c) => {
  const rows = await all(
    c.env.DB,
    `SELECT c.id, c.name, c.description,
            (SELECT COUNT(*) FROM items i WHERE i.category_id = c.id AND i.active = 1) AS itemCount
     FROM categories c ORDER BY c.name`,
  );
  return c.json({ data: rows });
});

master.post("/categories", async (c) => {
  if (!can.manageMaster(c.get("user").role)) return fail(c, 403, "Only an administrator can manage categories.");
  const parsed = categorySchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "Please check the category details.");
  const id = uid();
  try {
    await c.env.DB.prepare("INSERT INTO categories (id, name, description) VALUES (?, ?, ?)")
      .bind(id, parsed.data.name, parsed.data.description ?? null)
      .run();
  } catch (err) {
    if (isUniqueError(err)) return fail(c, 409, "That category already exists.");
    throw err;
  }
  await audit(c, "category.create", "category", id, parsed.data);
  return c.json({ ok: true, id }, 201);
});

master.patch("/categories/:id", async (c) => {
  if (!can.manageMaster(c.get("user").role)) return fail(c, 403, "Only an administrator can manage categories.");
  const parsed = categorySchema.partial().safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "Please check the category details.");
  const id = c.req.param("id");
  const body = parsed.data;
  const fields: string[] = [];
  const params: unknown[] = [];
  for (const [column, value] of Object.entries({ name: body.name, description: body.description })) {
    if (value !== undefined) {
      fields.push(`${column} = ?`);
      params.push(value);
    }
  }
  if (fields.length) {
    await c.env.DB.prepare(`UPDATE categories SET ${fields.join(", ")} WHERE id = ?`).bind(...params, id).run();
    await audit(c, "category.update", "category", id, body as Record<string, unknown>);
  }
  return c.json({ ok: true });
});

/* ----------------------------- Departments ---------------------------- */

const departmentSchema = z.object({
  code: z.string().trim().max(20).optional().nullable(),
  name: z.string().trim().min(2).max(200),
  contact: z.string().trim().max(200).optional().nullable(),
});

master.get("/departments", async (c) => {
  const rows = await all(
    c.env.DB,
    `SELECT d.id, d.code, d.name, d.contact,
            (SELECT COUNT(*) FROM indents i WHERE i.department_id = d.id) AS indentCount
     FROM departments d ORDER BY d.name`,
  );
  return c.json({ data: rows });
});

master.post("/departments", async (c) => {
  if (!can.manageMaster(c.get("user").role)) return fail(c, 403, "Only an administrator can manage departments.");
  const parsed = departmentSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "Please check the department details.");
  const id = uid();
  try {
    await c.env.DB.prepare("INSERT INTO departments (id, code, name, contact) VALUES (?, ?, ?, ?)")
      .bind(id, parsed.data.code ?? null, parsed.data.name, parsed.data.contact ?? null)
      .run();
  } catch (err) {
    if (isUniqueError(err)) return fail(c, 409, "That department already exists.");
    throw err;
  }
  await audit(c, "department.create", "department", id, parsed.data);
  return c.json({ ok: true, id }, 201);
});

master.patch("/departments/:id", async (c) => {
  if (!can.manageMaster(c.get("user").role)) return fail(c, 403, "Only an administrator can manage departments.");
  const parsed = departmentSchema.partial().safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "Please check the department details.");
  const id = c.req.param("id");
  const body = parsed.data;
  const fields: string[] = [];
  const params: unknown[] = [];
  for (const [column, value] of Object.entries({ code: body.code, name: body.name, contact: body.contact })) {
    if (value !== undefined) {
      fields.push(`${column} = ?`);
      params.push(value);
    }
  }
  if (fields.length) {
    await c.env.DB.prepare(`UPDATE departments SET ${fields.join(", ")} WHERE id = ?`).bind(...params, id).run();
    await audit(c, "department.update", "department", id, body as Record<string, unknown>);
  }
  return c.json({ ok: true });
});

/* ------------------------------ Suppliers ----------------------------- */

const supplierSchema = z.object({
  name: z.string().trim().min(2).max(200),
  contact: z.string().trim().max(200).optional().nullable(),
  address: z.string().trim().max(400).optional().nullable(),
  active: z.coerce.number().int().min(0).max(1).optional(),
});

master.get("/suppliers", async (c) => {
  const rows = await all(
    c.env.DB,
    `SELECT s.id, s.name, s.contact, s.address, s.active,
            (SELECT COUNT(*) FROM receipts r WHERE r.supplier_id = s.id) AS receiptCount,
            COALESCE((SELECT SUM(r.total_value) FROM receipts r WHERE r.supplier_id = s.id), 0) AS totalSupplied
     FROM suppliers s ORDER BY s.name`,
  );
  return c.json({ data: rows });
});

master.post("/suppliers", async (c) => {
  if (!can.manageMaster(c.get("user").role)) return fail(c, 403, "Only an administrator can manage suppliers.");
  const parsed = supplierSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "Please check the supplier details.");
  const id = uid();
  await c.env.DB.prepare("INSERT INTO suppliers (id, name, contact, address, active) VALUES (?, ?, ?, ?, ?)")
    .bind(id, parsed.data.name, parsed.data.contact ?? null, parsed.data.address ?? null, parsed.data.active ?? 1)
    .run();
  await audit(c, "supplier.create", "supplier", id, parsed.data);
  return c.json({ ok: true, id }, 201);
});

master.patch("/suppliers/:id", async (c) => {
  if (!can.manageMaster(c.get("user").role)) return fail(c, 403, "Only an administrator can manage suppliers.");
  const parsed = supplierSchema.partial().safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "Please check the supplier details.");
  const id = c.req.param("id");
  const body = parsed.data;
  const fields: string[] = [];
  const params: unknown[] = [];
  for (const [column, value] of Object.entries({
    name: body.name,
    contact: body.contact,
    address: body.address,
    active: body.active,
  })) {
    if (value !== undefined) {
      fields.push(`${column} = ?`);
      params.push(value);
    }
  }
  if (fields.length) {
    await c.env.DB.prepare(`UPDATE suppliers SET ${fields.join(", ")} WHERE id = ?`).bind(...params, id).run();
    await audit(c, "supplier.update", "supplier", id, body as Record<string, unknown>);
  }
  return c.json({ ok: true });
});

master.get("/health", (c) => c.json({ ok: true, service: "pressstock", time: nowIso() }));

export default master;
