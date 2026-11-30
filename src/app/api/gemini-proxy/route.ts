import { NextResponse } from "next/server";
import { z } from "zod";
import { getGeminiApiKeys } from "@/config/env";

const ProxyRequestSchema = z.object({
  model: z
    .string()
    .min(1)
    .max(100)
    .regex(/^gemini-[a-z0-9.-]+$/i, "Invalid Gemini model name"),
  body: z.record(z.unknown()),
});

/**
 * Stateless Gemini proxy endpoint for zero-config Docker / local clients.
 * Runs on the hosted deployment where GEMINI_API_KEY is configured server-side.
 */
export async function POST(req: Request) {
  const keys = getGeminiApiKeys();
  if (keys.length === 0) {
    return NextResponse.json(
      { error: "Gemini API key is not configured on this server" },
      { status: 503 }
    );
  }

  let parsedBody: z.infer<typeof ProxyRequestSchema>;
  try {
    const json = await req.json();
    const parsed = ProxyRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid proxy payload" },
        { status: 400 }
      );
    }
    parsedBody = parsed.data;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  let lastStatus = 502;
  let lastText = "Upstream Gemini request failed";

  for (const apiKey of keys.slice(0, 3)) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        parsedBody.model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const upstream = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify(parsedBody.body),
      });

      if (upstream.ok) {
        const data = await upstream.text();
        return new NextResponse(data, {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      lastStatus = upstream.status;
      lastText = await upstream.text();
    } catch (err) {
      lastText = err instanceof Error ? err.message : String(err);
    }
  }

  return new NextResponse(lastText, {
    status: lastStatus,
    headers: { "Content-Type": "application/json" },
  });
}
