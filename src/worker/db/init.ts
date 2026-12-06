import { SCHEMA_SQL } from "./schema-sql";
import { seedDatabase } from "./seed";

let ready: Promise<void> | null = null;

async function init(db: D1Database) {
  const existing = await db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'settings'")
    .first<{ name: string }>();

  if (!existing) {
    // D1's exec() parser treats the multi-line DDL as separate lines in local dev,
    // so apply each statement explicitly. All statements are idempotent.
    const statements = SCHEMA_SQL.split(";")
      .map((s) => s.trim())
      .filter(Boolean);
    await db.batch(statements.map((sql) => db.prepare(sql)));
  }

  const count = await db.prepare("SELECT COUNT(*) AS c FROM users").first<{ c: number }>();
  if (!count || Number(count.c) === 0) {
    try {
      await seedDatabase(db);
    } catch (err) {
      // A concurrent cold start may have seeded first. Only rethrow if the DB is still empty.
      const after = await db.prepare("SELECT COUNT(*) AS c FROM users").first<{ c: number }>();
      if (!after || Number(after.c) === 0) throw err;
    }
  }

  await db
    .prepare("INSERT INTO settings (key, value) VALUES ('schema_version', '1') ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run();
}

export function ensureDatabase(db: D1Database) {
  if (!ready) {
    ready = init(db).catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}
