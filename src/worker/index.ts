import { Hono } from "hono";
import { logger } from "hono/logger";
import type { AppEnv } from "./types";
import { readSessionUser } from "./lib/auth";
import { ensureDatabase } from "./db/init";
import authRoutes from "./routes/auth";
import dashboardRoutes from "./routes/dashboard";
import itemRoutes from "./routes/items";
import masterRoutes from "./routes/master";
import receiptRoutes from "./routes/receipts";
import indentRoutes from "./routes/indents";
import transferRoutes from "./routes/transfers";
import ledgerRoutes from "./routes/ledger";
import reportRoutes from "./routes/reports";
import auditRoutes from "./routes/audit";
import userRoutes from "./routes/users";

const app = new Hono<AppEnv>();

app.use("*", logger());
app.use("*", async (c, next) => {
  await next();
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
  c.header("Referrer-Policy", "strict-origin-when-cross-origin");
  c.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  c.header(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  );
  if (new URL(c.req.url).protocol === "https:") {
    c.header("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
});

app.use("/api/*", async (c, next) => {
  await ensureDatabase(c.env.DB);
  const path = c.req.path;
  if (path === "/api/health" || path === "/api/auth/login") return next();

  const user = await readSessionUser(c);
  if (!user) return c.json({ error: "Authentication required. Please sign in." }, 401);
  c.set("user", user);
  await next();
});

app.route("/api/auth", authRoutes);
app.route("/api/dashboard", dashboardRoutes);
app.route("/api/items", itemRoutes);
app.route("/api/receipts", receiptRoutes);
app.route("/api/indents", indentRoutes);
app.route("/api/transfers", transferRoutes);
app.route("/api/ledger", ledgerRoutes);
app.route("/api/reports", reportRoutes);
app.route("/api/audit", auditRoutes);
app.route("/api/users", userRoutes);
app.route("/api", masterRoutes);

app.all("*", async (c) => {
  if (c.req.path.startsWith("/api/")) return c.json({ error: "API route not found." }, 404);
  return c.env.ASSETS.fetch(c.req.raw);
});

app.onError((err, c) => {
  console.error("Unhandled error", err);
  return c.json({ error: err instanceof Error ? err.message : "Unexpected server error." }, 500);
});

export default app;
