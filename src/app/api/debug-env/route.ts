import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  let cfEnvKeys: string[] = [];
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getCloudflareContext } = require("@opennextjs/cloudflare");
    const cf = getCloudflareContext?.();
    if (cf?.env) {
      cfEnvKeys = Object.keys(cf.env);
    }
  } catch (err: unknown) {
    cfEnvKeys = ["ERROR: " + (err instanceof Error ? err.message : String(err))];
  }

  const procEnvKeys = Object.keys(process.env);

  return NextResponse.json({
    cfEnvKeys,
    procEnvKeys,
  });
}
