import Anthropic from "@anthropic-ai/sdk";
import { zodToJsonSchema } from "zod-to-json-schema";
import fs from "node:fs";
import path from "node:path";
import { LLM_TIMEOUT_MS } from "@/config/constants";
import { getEnv, getGeminiApiKeys } from "@/config/env";
import { normalizeText } from "@/engine/normalize";
import type { Bill, Lang, Question } from "@/engine/types";
import {
  IntentSchema,
  MultimodalVoiceTurnSchema,
  type Intent,
  type MultimodalVoiceTurn,
} from "./intent.schema";
import {
  buildRequestContext,
  MULTIMODAL_VOICE_PROMPT,
  STATIC_SYSTEM_PROMPT,
} from "./prompt";

let fixtureMap: Record<string, Intent> | null = null;

function loadFixtures(): Record<string, Intent> {
  if (fixtureMap) return fixtureMap;
  fixtureMap = {};
  const dir = path.join(process.cwd(), "tests", "fixtures", "intents");
  if (!fs.existsSync(dir)) return fixtureMap;

  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith(".json")) continue;
    try {
      const raw = JSON.parse(
        fs.readFileSync(path.join(dir, file), "utf-8")
      ) as Record<string, unknown>;
      for (const [key, val] of Object.entries(raw)) {
        const parsed = IntentSchema.safeParse(val);
        if (parsed.success) {
          fixtureMap[normalizeText(key)] = parsed.data;
        }
      }
    } catch {
      // Ignore malformed fixture files
    }
  }
  return fixtureMap;
}

export function clearFixtureCache(): void {
  fixtureMap = null;
}

export function lookupFixtureIntent(transcript: string): Intent | null {
  const map = loadFixtures();
  const key = normalizeText(transcript);
  return map[key] ?? null;
}

const UNKNOWN_INTENT: Intent = {
  intent: "UNKNOWN",
  items: [],
  target_line: null,
  changes: null,
  discount: null,
  customer: null,
  payment: null,
  query: null,
  answer: null,
  language: "hinglish",
  confidence: 0,
};

async function parseWithGemini(
  model: string,
  userContent: string,
  preferredKey?: string
): Promise<Intent> {
  const allKeys = preferredKey
    ? [preferredKey, ...getGeminiApiKeys().filter((k) => k !== preferredKey)]
    : getGeminiApiKeys();

  const modelsToTry = [
    model && !model.includes("2.5") ? model : "gemini-3.5-flash-lite",
    "gemini-3.5-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-3.5-flash",
    "gemini-flash-latest",
  ].filter(Boolean);
  const uniqueModels = [...new Set(modelsToTry)];

  let lastError: Error | null = null;
  const keysToTry = allKeys.slice(0, 2);
  for (const apiKey of keysToTry) {
    for (const candidateModel of uniqueModels.slice(0, 3)) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          candidateModel
        )}:generateContent?key=${encodeURIComponent(apiKey)}`;

        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(5000),
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: STATIC_SYSTEM_PROMPT }],
            },
            contents: [
              {
                role: "user",
                parts: [{ text: userContent }],
              },
            ],
            generationConfig: {
              temperature: 0,
              maxOutputTokens: 1024,
              responseMimeType: "application/json",
            },
          }),
        });

        if (!res.ok) {
          const errText = await res.text();
          console.warn(`Gemini API error ${res.status}:`, errText);
          if (res.status === 429) {
            console.warn(`Gemini LLM model ${candidateModel} rate-limited (${res.status}), trying next model...`);
            continue;
          }
          continue;
        }

        const data = (await res.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) return UNKNOWN_INTENT;

        const parsed = IntentSchema.safeParse(JSON.parse(rawText));
        return parsed.success ? parsed.data : UNKNOWN_INTENT;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
      }
    }
  }

  throw lastError ?? new Error("Gemini LLM call failed across all keys");
}

async function parseWithGroq(
  apiKey: string,
  model: string,
  userContent: string
): Promise<Intent> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(LLM_TIMEOUT_MS),
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: 512,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: STATIC_SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`Groq LLM API ${res.status}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const rawText = data.choices?.[0]?.message?.content;
  if (!rawText) return UNKNOWN_INTENT;

  const parsed = IntentSchema.safeParse(JSON.parse(rawText));
  return parsed.success ? parsed.data : UNKNOWN_INTENT;
}

async function parseWithAnthropic(
  apiKey: string,
  model: string,
  userContent: string
): Promise<{ intent: Intent; cacheReadTokens: number }> {
  const client = new Anthropic({
    apiKey,
    timeout: LLM_TIMEOUT_MS,
    maxRetries: 0,
  });

  const jsonSchema = zodToJsonSchema(IntentSchema, {
    $refStrategy: "none",
  });

  const requestBody = {
    model,
    max_tokens: 512,
    system: [
      {
        type: "text",
        text: STATIC_SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
    ],
    messages: [{ role: "user", content: userContent }],
    output_config: {
      effort: "low",
      format: {
        type: "json_schema",
        schema: jsonSchema,
      },
    },
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const response = await client.messages.create(requestBody as any);
  if (response.stop_reason !== "end_turn") {
    return { intent: UNKNOWN_INTENT, cacheReadTokens: 0 };
  }

  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    return { intent: UNKNOWN_INTENT, cacheReadTokens: 0 };
  }

  const parsed = IntentSchema.safeParse(JSON.parse(textBlock.text));
  const usage = response.usage as unknown as {
    cache_read_input_tokens?: number;
  };

  return {
    intent: parsed.success ? parsed.data : UNKNOWN_INTENT,
    cacheReadTokens: usage?.cache_read_input_tokens ?? 0,
  };
}

export async function parseWithLlm(params: {
  transcript: string;
  lang: Lang;
  bill: Bill;
  pendingQuestion?: Question | null;
  customerNames: string[];
  recentContext?: string;
}): Promise<{ intent: Intent; cacheReadTokens: number; fromFixture: boolean }> {
  const env = getEnv();

  if (env.effectiveLlmMode === "fixture" || env.effectiveLlmProvider === "fixture") {
    const hit = lookupFixtureIntent(params.transcript);
    return {
      intent: hit ?? UNKNOWN_INTENT,
      cacheReadTokens: 0,
      fromFixture: true,
    };
  }

  const userContent = buildRequestContext(params);

  if (env.effectiveLlmProvider === "gemini") {
    try {
      const intent = await parseWithGemini(
        env.GEMINI_MODEL,
        userContent,
        env.GEMINI_API_KEY
      );
      return { intent, cacheReadTokens: 0, fromFixture: false };
    } catch (err) {
      if (env.GROQ_API_KEY) {
        console.warn("Gemini LLM failed across all keys, falling back to Groq LLaMA:", err);
        const intent = await parseWithGroq(
          env.GROQ_API_KEY,
          env.GROQ_LLM_MODEL,
          userContent
        );
        return { intent, cacheReadTokens: 0, fromFixture: false };
      }
      throw err;
    }
  }

  if (env.effectiveLlmProvider === "groq") {
    const intent = await parseWithGroq(
      env.GROQ_API_KEY,
      env.GROQ_LLM_MODEL,
      userContent
    );
    return { intent, cacheReadTokens: 0, fromFixture: false };
  }

  const anthropicRes = await parseWithAnthropic(
    env.ANTHROPIC_API_KEY,
    env.LLM_MODEL,
    userContent
  );
  return { ...anthropicRes, fromFixture: false };
}

export async function parseAudioTurnWithGemini(params: {
  base64Audio: string;
  mimeType: string;
  lang: Lang;
  bill: Bill;
  pendingQuestion?: Question | null;
  customerNames: string[];
  recentContext?: string;
}): Promise<MultimodalVoiceTurn> {
  const geminiKeys = getGeminiApiKeys();
  if (geminiKeys.length === 0) {
    throw new Error("No GEMINI_API_KEY configured");
  }
  const env = getEnv();

  const contextJson = buildRequestContext({
    transcript: "<audio attached>",
    lang: params.lang,
    bill: params.bill,
    pendingQuestion: params.pendingQuestion,
    customerNames: params.customerNames,
    recentContext: params.recentContext,
  });

  const modelsToTry = [
    env.GEMINI_MODEL && !env.GEMINI_MODEL.includes("2.5")
      ? env.GEMINI_MODEL
      : "gemini-3.5-flash-lite",
    "gemini-3.5-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-3.5-flash",
    "gemini-flash-latest",
  ].filter(Boolean);
  const uniqueModels = [...new Set(modelsToTry)];

  let lastError: Error | null = null;
  const keysToTry = geminiKeys.slice(0, 2);
  for (const apiKey of keysToTry) {
    for (const candidateModel of uniqueModels.slice(0, 3)) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          candidateModel
        )}:generateContent?key=${encodeURIComponent(apiKey)}`;

        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(8000),
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: MULTIMODAL_VOICE_PROMPT }],
            },
            contents: [
              {
                role: "user",
                parts: [
                  { text: contextJson },
                  {
                    inlineData: {
                      mimeType: params.mimeType,
                      data: params.base64Audio,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0,
              maxOutputTokens: 1024,
              responseMimeType: "application/json",
            },
          }),
        });

        if (!res.ok) {
          const errText = await res.text();
          console.warn(`Gemini audio-turn model ${candidateModel} failed (${res.status}):`, errText.slice(0, 120));
          if (res.status === 429) {
            console.warn(`Gemini audio-turn model rate-limited (429), trying fallback model...`);
            continue;
          }
          continue;
        }

        const data = (await res.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) {
          return { transcript: "", intent: UNKNOWN_INTENT };
        }

        const jsonParsed = JSON.parse(rawText);
        const parsed = MultimodalVoiceTurnSchema.safeParse(jsonParsed);
        if (parsed.success) {
          return parsed.data;
        }

        const transcript =
          typeof jsonParsed?.transcript === "string" ? jsonParsed.transcript : "";
        const fallbackIntent = IntentSchema.safeParse(
          jsonParsed?.intent ?? jsonParsed
        );
        return {
          transcript,
          intent: fallbackIntent.success ? fallbackIntent.data : UNKNOWN_INTENT,
        };
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
      }
    }
  }

  throw lastError ?? new Error("Gemini multimodal audio turn failed across all keys");
}
