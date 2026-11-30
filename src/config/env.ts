import { z } from "zod";

const EnvSchema = z.object({
  DATABASE_URL: z.string().optional().default(""),
  LLM_PROVIDER: z
    .enum(["auto", "gemini", "groq", "anthropic", "fixture"])
    .default("auto"),
  GEMINI_API_KEY: z.string().optional().default(""),
  GEMINI_API_KEY_2: z.string().optional().default(""),
  GEMINI_API_KEY_3: z.string().optional().default(""),
  GEMINI_PROXY_URL: z.string().optional().default(""),
  GEMINI_MODEL: z.string().default("gemini-3.5-flash-lite"),
  GEMINI_STT_MODEL: z.string().default("gemini-3.5-transcribe"),
  GEMINI_TTS_MODEL: z.string().default("gemini-3.8-flash-lite-tts"),
  GROQ_API_KEY: z.string().optional().default(""),
  GROQ_LLM_MODEL: z.string().default("llama-3.3-70b-versatile"),
  GROQ_STT_MODEL: z.string().default("whisper-large-v3-turbo"),
  ANTHROPIC_API_KEY: z.string().optional().default(""),
  LLM_MODEL: z.string().default("claude-opus-5-5"),
  LLM_MODE: z.enum(["live", "fixture"]).default("live"),
  STT_PROVIDER: z
    .enum(["auto", "gemini", "groq", "webspeech", "replay"])
    .default("auto"),
  TTS_PROVIDER: z.enum(["auto", "gemini", "browser"]).default("auto"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  DEFAULT_LANG_PRIMARY: z.enum(["en", "hi", "bn"]).default("en"),
  DEFAULT_LANG_SECONDARY: z.enum(["en", "hi", "bn"]).default("hi"),
  DEMO_MODE: z
    .string()
    .optional()
    .transform((v) => v !== "false"),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export type EffectiveLlmProvider = "gemini" | "groq" | "anthropic" | "fixture";
export type EffectiveSttProvider = "gemini" | "groq" | "webspeech" | "replay";

export type RuntimeConfig = AppEnv & {
  effectiveLlmMode: "live" | "fixture";
  effectiveLlmProvider: EffectiveLlmProvider;
  effectiveSttProvider: EffectiveSttProvider;
  effectiveTtsProvider: "gemini" | "browser";
  fallbackReasons: string[];
};

let cachedConfig: RuntimeConfig | null = null;
let generatedEnv: Record<string, string> = {};
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  generatedEnv = require("./generated-env.json");
} catch {}

function getRawEnv(key: string): string | undefined {
  const isRealValue = (val: string | undefined): val is string =>
    Boolean(val && val !== "build_placeholder");
  if (isRealValue(process.env[key])) return process.env[key];
  if (isRealValue(generatedEnv[key])) return generatedEnv[key];
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getCloudflareContext } = require("@opennextjs/cloudflare");
    const cf = getCloudflareContext?.();
    const cfEnv = cf?.env;
    if (cfEnv) {
      // Sync all Cloudflare environment variables to process.env
      for (const [k, v] of Object.entries(cfEnv)) {
        if (typeof v === "string" && !process.env[k]) {
          process.env[k] = v;
        }
      }
      if (typeof cfEnv[key] === "string") {
        return cfEnv[key];
      }
    }
  } catch {}
  return undefined;
}

export function getEnv(): RuntimeConfig {
  // Only use cached config if it was successfully resolved without fallbacks
  if (cachedConfig && cachedConfig.fallbackReasons.length === 0) {
    return cachedConfig;
  }

  const parsed = EnvSchema.parse({
    DATABASE_URL: getRawEnv("DATABASE_URL"),
    LLM_PROVIDER: getRawEnv("LLM_PROVIDER"),
    GEMINI_API_KEY: getRawEnv("GEMINI_API_KEY"),
    GEMINI_API_KEY_2: getRawEnv("GEMINI_API_KEY_2"),
    GEMINI_API_KEY_3: getRawEnv("GEMINI_API_KEY_3"),
    GEMINI_PROXY_URL: getRawEnv("GEMINI_PROXY_URL"),
    GEMINI_MODEL: getRawEnv("GEMINI_MODEL"),
    GEMINI_STT_MODEL: getRawEnv("GEMINI_STT_MODEL"),
    GEMINI_TTS_MODEL: getRawEnv("GEMINI_TTS_MODEL"),
    GROQ_API_KEY: getRawEnv("GROQ_API_KEY"),
    GROQ_LLM_MODEL: getRawEnv("GROQ_LLM_MODEL"),
    GROQ_STT_MODEL: getRawEnv("GROQ_STT_MODEL"),
    ANTHROPIC_API_KEY: getRawEnv("ANTHROPIC_API_KEY"),
    LLM_MODEL: getRawEnv("LLM_MODEL"),
    LLM_MODE: getRawEnv("LLM_MODE"),
    STT_PROVIDER: getRawEnv("STT_PROVIDER"),
    TTS_PROVIDER: getRawEnv("TTS_PROVIDER"),
    NEXT_PUBLIC_APP_URL: getRawEnv("NEXT_PUBLIC_APP_URL"),
    DEFAULT_LANG_PRIMARY: getRawEnv("DEFAULT_LANG_PRIMARY"),
    DEFAULT_LANG_SECONDARY: getRawEnv("DEFAULT_LANG_SECONDARY"),
    DEMO_MODE: getRawEnv("DEMO_MODE"),
  });

  const fallbackReasons: string[] = [];

  const hasGemini = Boolean(
    parsed.GEMINI_API_KEY ||
      parsed.GEMINI_API_KEY_2 ||
      parsed.GEMINI_API_KEY_3 ||
      parsed.GEMINI_PROXY_URL
  );

  // Resolve LLM provider (Gemini > Groq > Anthropic > Fixture)
  let effectiveLlmProvider: EffectiveLlmProvider = "fixture";
  let effectiveLlmMode = parsed.LLM_MODE;

  if (effectiveLlmMode === "fixture" || parsed.LLM_PROVIDER === "fixture") {
    effectiveLlmMode = "fixture";
    effectiveLlmProvider = "fixture";
  } else if (parsed.LLM_PROVIDER === "gemini" && hasGemini) {
    effectiveLlmProvider = "gemini";
  } else if (parsed.LLM_PROVIDER === "groq" && parsed.GROQ_API_KEY) {
    effectiveLlmProvider = "groq";
  } else if (parsed.LLM_PROVIDER === "anthropic" && parsed.ANTHROPIC_API_KEY) {
    effectiveLlmProvider = "anthropic";
  } else if (parsed.LLM_PROVIDER === "auto") {
    if (hasGemini) effectiveLlmProvider = "gemini";
    else if (parsed.GROQ_API_KEY) effectiveLlmProvider = "groq";
    else if (parsed.ANTHROPIC_API_KEY) effectiveLlmProvider = "anthropic";
    else if (parsed.DEMO_MODE) {
      effectiveLlmMode = "fixture";
      effectiveLlmProvider = "fixture";
      fallbackReasons.push(
        "No GEMINI_API_KEY / GROQ_API_KEY / ANTHROPIC_API_KEY: using fixture LLM mode"
      );
    } else {
      throw new Error("An LLM API key is required when DEMO_MODE=false");
    }
  } else if (parsed.DEMO_MODE) {
    effectiveLlmMode = "fixture";
    effectiveLlmProvider = "fixture";
    fallbackReasons.push(
      `Missing key for LLM_PROVIDER=${parsed.LLM_PROVIDER}: using fixture LLM mode`
    );
  }

  // Resolve STT provider (Gemini Multi-Key > Groq Whisper > WebSpeech)
  let effectiveSttProvider: EffectiveSttProvider = "webspeech";
  if (parsed.STT_PROVIDER === "replay") {
    effectiveSttProvider = "replay";
  } else if (parsed.STT_PROVIDER === "webspeech") {
    effectiveSttProvider = "webspeech";
  } else if (parsed.STT_PROVIDER === "groq" && parsed.GROQ_API_KEY) {
    effectiveSttProvider = "groq";
  } else if (parsed.STT_PROVIDER === "gemini" && hasGemini) {
    effectiveSttProvider = "gemini";
  } else if (parsed.STT_PROVIDER === "auto") {
    if (hasGemini) effectiveSttProvider = "gemini";
    else if (parsed.GROQ_API_KEY) effectiveSttProvider = "groq";
    else {
      effectiveSttProvider = "webspeech";
      fallbackReasons.push(
        "No GEMINI_API_KEY / GROQ_API_KEY: using Web Speech STT fallback"
      );
    }
  } else if (parsed.DEMO_MODE) {
    effectiveSttProvider = "webspeech";
    fallbackReasons.push(
      `Missing key for STT_PROVIDER=${parsed.STT_PROVIDER}: using Web Speech STT fallback`
    );
  }

  let effectiveTtsProvider: "gemini" | "browser" = "browser";
  if (parsed.TTS_PROVIDER === "gemini" && hasGemini) {
    effectiveTtsProvider = "gemini";
  } else if (parsed.TTS_PROVIDER === "auto") {
    effectiveTtsProvider = hasGemini ? "gemini" : "browser";
  }

  if (!parsed.DATABASE_URL) {
    fallbackReasons.push("DATABASE_URL empty: using local PGlite");
  }

  cachedConfig = {
    ...parsed,
    effectiveLlmMode,
    effectiveLlmProvider,
    effectiveSttProvider,
    effectiveTtsProvider,
    fallbackReasons,
  };
  return cachedConfig;
}

export function getGeminiApiKeys(): string[] {
  const env = getEnv();
  const raw = [
    env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_2,
    process.env.GEMINI_API_KEY_3,
  ];
  const keys = raw
    .flatMap((k) => (k ? k.split(",") : []))
    .map((k) => k?.trim())
    .filter((k): k is string => Boolean(k && k.length > 5 && !k.includes(",")));
  return [...new Set(keys)];
}

export function resetEnvCache(): void {
  cachedConfig = null;
}
