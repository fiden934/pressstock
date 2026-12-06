import type { Context } from "hono";
import type { AppEnv } from "../types";

export function paging(c: Context<AppEnv>, defaultSize = 15) {
  const page = Math.max(1, Number(c.req.query("page") ?? 1) || 1);
  const raw = Number(c.req.query("pageSize") ?? defaultSize) || defaultSize;
  const pageSize = Math.min(100, Math.max(1, raw));
  return { page, pageSize, offset: (page - 1) * pageSize };
}

export function pageMeta(total: number, page: number, pageSize: number) {
  return {
    total,
    page,
    pageSize,
    pages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export function fail(c: Context<AppEnv>, status: number, message: string, extra?: unknown) {
  return c.json({ error: message, ...(extra ? { details: extra } : {}) }, status as 400);
}

export function nowIso() {
  return new Date().toISOString();
}

export function isoDate(value: string) {
  const raw = value.length <= 10 ? `${value}T06:00:00.000Z` : value;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? nowIso() : date.toISOString();
}

export function uid() {
  return crypto.randomUUID();
}

export function actor(c: Context<AppEnv>) {
  return c.get("user");
}

export function isUniqueError(err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  return /UNIQUE constraint failed/i.test(msg);
}
