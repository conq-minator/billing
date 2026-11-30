import { getEnv, getGeminiApiKeys } from "@/config/env";

/**
 * Returns true when Gemini is usable either via a direct API key or a configured proxy URL.
 */
export function hasGeminiAccess(): boolean {
  const env = getEnv();
  return getGeminiApiKeys().length > 0 || Boolean(env.GEMINI_PROXY_URL);
}

/**
 * Invokes Gemini generateContent directly using rotated API keys, or falls back to
 * GEMINI_PROXY_URL when no local API key is present.
 */
export async function callGeminiGenerateContent(
  model: string,
  payload: Record<string, unknown>,
  timeoutMs = 8000,
  onAttemptFailed?: (status: number, body: string, apiKey: string) => void
): Promise<Response> {
  const keys = getGeminiApiKeys();
  const env = getEnv();

  if (keys.length > 0) {
    let lastRes: Response | null = null;
    for (const apiKey of keys.slice(0, 2)) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
        body: JSON.stringify(payload),
      });

      if (res.ok) return res;
      lastRes = res;
      if (onAttemptFailed) {
        const errText = await res.clone().text();
        onAttemptFailed(res.status, errText, apiKey);
      }
    }
    if (lastRes) return lastRes;
  }

  if (env.GEMINI_PROXY_URL) {
    const base = env.GEMINI_PROXY_URL.replace(/\/+$/, "");
    const res = await fetch(`${base}/api/gemini-proxy`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(timeoutMs + 2000),
      body: JSON.stringify({ model, body: payload }),
    });
    if (!res.ok && onAttemptFailed) {
      const errText = await res.clone().text();
      onAttemptFailed(res.status, errText, "proxy");
    }
    return res;
  }

  throw new Error("No GEMINI_API_KEY or GEMINI_PROXY_URL configured");
}
