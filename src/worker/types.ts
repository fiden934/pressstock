import type { SessionUser } from "../shared/types";

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
}

export interface Variables {
  user: SessionUser;
  sessionId: string;
}

export type AppEnv = {
  Bindings: Env;
  Variables: Variables;
};
