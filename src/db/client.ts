import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite, PgliteDatabase } from "drizzle-orm/pglite";
import { drizzle as drizzleNeon, NeonDatabase } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePg, NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool as NeonPool } from "@neondatabase/serverless";
import { Pool as PgPool } from "pg";
import * as schema from "./schema";

export type AppDb =
  | PgliteDatabase<typeof schema>
  | NeonDatabase<typeof schema>
  | NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  __boliDb?: AppDb;
  __boliPglite?: PGlite;
  __boliPgPool?: NeonPool | PgPool;
};

let generatedDbEnv: Record<string, string> = {};
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  generatedDbEnv = require("../config/generated-env.json");
} catch {}

export function getDb(): AppDb {
  let databaseUrl = process.env.DATABASE_URL?.trim() || generatedDbEnv.DATABASE_URL?.trim();
  if (!databaseUrl) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { getCloudflareContext } = require("@opennextjs/cloudflare");
      const cfEnv = getCloudflareContext?.()?.env;
      databaseUrl = cfEnv?.DATABASE_URL?.trim();
      if (databaseUrl) {
        process.env.DATABASE_URL = databaseUrl;
      }
    } catch {}
  }

  // If already connected to Neon pool, reuse it
  if (globalForDb.__boliDb && globalForDb.__boliPgPool) {
    return globalForDb.__boliDb;
  }

  if (databaseUrl) {
    if (globalForDb.__boliPglite) {
      globalForDb.__boliPglite = undefined;
      globalForDb.__boliDb = undefined;
    }
    if (databaseUrl.includes("neon.tech")) {
      const pool = new NeonPool({ connectionString: databaseUrl });
      globalForDb.__boliPgPool = pool;
      globalForDb.__boliDb = drizzleNeon(pool, { schema });
    } else {
      const pool = new PgPool({
        connectionString: databaseUrl,
        ssl: databaseUrl.includes("localhost") ? false : { rejectUnauthorized: false },
      });
      globalForDb.__boliPgPool = pool;
      globalForDb.__boliDb = drizzlePg(pool, { schema });
    }
    return globalForDb.__boliDb;
  }

  if (globalForDb.__boliDb) return globalForDb.__boliDb;

  const dataDir = process.env.PGLITE_DIR || "./.pglite";
  globalForDb.__boliPglite = new PGlite(dataDir);
  globalForDb.__boliDb = drizzlePglite(globalForDb.__boliPglite, { schema });
  return globalForDb.__boliDb;
}

export async function createMemoryDb(): Promise<{
  db: PgliteDatabase<typeof schema>;
  client: PGlite;
}> {
  const client = new PGlite();
  const db = drizzlePglite(client, { schema });
  return { db, client };
}

export async function closeDb(): Promise<void> {
  if (globalForDb.__boliPgPool) {
    await globalForDb.__boliPgPool.end();
    globalForDb.__boliPgPool = undefined;
  }
  if (globalForDb.__boliPglite) {
    await globalForDb.__boliPglite.close();
    globalForDb.__boliPglite = undefined;
  }
  globalForDb.__boliDb = undefined;
}
