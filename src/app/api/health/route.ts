import { NextResponse } from "next/server";
import { getEnv } from "@/config/env";
import { getDb } from "@/db/client";

export const dynamic = "force-dynamic";

export async function GET() {
  const env = getEnv();
  let dbStatus = "untested";
  let dbError = null;

  try {
    const db = getDb();
    await db.execute("SELECT 1 as connected");
    dbStatus = "connected";
  } catch (err: unknown) {
    dbStatus = "failed";
    dbError = err instanceof Error ? err.message : String(err);
  }

  return NextResponse.json({
    status: "ok",
    hasDatabaseUrl: Boolean(env.DATABASE_URL),
    databaseUrlPrefix: env.DATABASE_URL ? env.DATABASE_URL.substring(0, 20) + "..." : null,
    hasGeminiKey: Boolean(env.GEMINI_API_KEY),
    geminiKeyPrefix: env.GEMINI_API_KEY ? env.GEMINI_API_KEY.substring(0, 8) + "..." : null,
    effectiveLlm: env.effectiveLlmProvider,
    effectiveStt: env.effectiveSttProvider,
    effectiveTts: env.effectiveTtsProvider,
    fallbackReasons: env.fallbackReasons,
    dbStatus,
    dbError,
  });
}
