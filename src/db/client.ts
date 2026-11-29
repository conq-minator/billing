import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite, PgliteDatabase } from "drizzle-orm/pglite";
import { drizzle as drizzleNeon, NeonDatabase } from "drizzle-orm/neon-serverless";
import { Pool } from "@neondatabase/serverless";
import * as schema from "./schema";

export type AppDb =
  | PgliteDatabase<typeof schema>
  | NeonDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  __boliDb?: AppDb;
  __boliPglite?: PGlite;
  __boliPgPool?: Pool;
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
    globalForDb.__boliPgPool = new Pool({ connectionString: databaseUrl });
    globalForDb.__boliDb = drizzleNeon(globalForDb.__boliPgPool, { schema });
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
