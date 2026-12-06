/**
 * Reset the local Wrangler D1 database. The worker will recreate the schema
 * and reseed the demo data on the next request.
 *
 * Stop `wrangler dev` first on Windows so the SQLite file is not locked.
 */
import { rmSync } from "node:fs";
import { resolve } from "node:path";

const state = resolve(process.cwd(), ".wrangler", "state");
try {
  rmSync(state, { recursive: true, force: true });
  console.log("Local Wrangler state removed. Restart `npm run dev` to reseed demo data.");
} catch (err) {
  console.error("Could not remove the local state directory. Stop wrangler dev and try again.");
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
}
