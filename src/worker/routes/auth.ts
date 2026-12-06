import { Hono } from "hono";
import { z } from "zod";
import type { Role } from "../../shared/types";
import type { AppEnv } from "../types";
import {
  createSession,
  destroySession,
  hashPassword,
  verifyPassword,
} from "../lib/auth";
import { audit } from "../lib/db";
import { fail } from "../lib/utils";

const auth = new Hono<AppEnv>();

const loginSchema = z.object({
  email: z.string().min(3).max(200),
  password: z.string().min(1).max(200),
});

const failures = new Map<string, { count: number; resetAt: number }>();

function tooManyAttempts(key: string) {
  const entry = failures.get(key);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    failures.delete(key);
    return false;
  }
  return entry.count >= 8;
}

function recordFailure(key: string) {
  const entry = failures.get(key);
  if (!entry || Date.now() > entry.resetAt) {
    failures.set(key, { count: 1, resetAt: Date.now() + 15 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}

auth.post("/login", async (c) => {
  const parsed = loginSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "Enter a valid email address and password.");

  const email = parsed.data.email.trim().toLowerCase();
  const ip = c.req.header("CF-Connecting-IP") ?? c.req.header("X-Forwarded-For") ?? "local";
  const key = `${email}|${ip}`;
  if (tooManyAttempts(key)) {
    return fail(c, 429, "Too many failed attempts. Please try again after 15 minutes.");
  }

  const user = await c.env.DB.prepare(
    "SELECT id, name, email, password_hash, role, designation, active FROM users WHERE lower(email) = ?",
  )
    .bind(email)
    .first<{
      id: string;
      name: string;
      email: string;
      password_hash: string;
      role: Role;
      designation: string | null;
      active: number;
    }>();

  if (!user || !(await verifyPassword(parsed.data.password, user.password_hash))) {
    recordFailure(key);
    return fail(c, 401, "Invalid email or password.");
  }
  if (!user.active) return fail(c, 403, "This account has been deactivated. Contact the administrator.");

  failures.delete(key);
  await createSession(c, user.id);

  const sessionUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    designation: user.designation,
  };
  c.set("user", sessionUser);
  await audit(c, "auth.login", "user", user.id, { email: user.email });

  return c.json({ user: sessionUser });
});

auth.get("/me", async (c) => {
  return c.json({ user: c.get("user") });
});

auth.post("/logout", async (c) => {
  await audit(c, "auth.logout", "user", c.get("user").id);
  await destroySession(c);
  return c.json({ ok: true });
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(200),
});

auth.post("/change-password", async (c) => {
  const parsed = changePasswordSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "New password must be at least 8 characters.");

  const user = c.get("user");
  const row = await c.env.DB.prepare("SELECT password_hash FROM users WHERE id = ?")
    .bind(user.id)
    .first<{ password_hash: string }>();
  if (!row || !(await verifyPassword(parsed.data.currentPassword, row.password_hash))) {
    return fail(c, 400, "Your current password is incorrect.");
  }

  const hash = await hashPassword(parsed.data.newPassword);
  await c.env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?").bind(hash, user.id).run();
  await c.env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id).run();
  await createSession(c, user.id);
  await audit(c, "auth.password_change", "user", user.id);
  return c.json({ ok: true });
});

export default auth;
