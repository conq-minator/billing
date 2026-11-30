const fs = require("node:fs");
const path = require("node:path");

const envKeys = [
  "DATABASE_URL",
  "GEMINI_API_KEY",
  "GEMINI_API_KEY_2",
  "GEMINI_API_KEY_3",
  "GEMINI_PROXY_URL",
  "GEMINI_MODEL",
  "GEMINI_STT_MODEL",
  "GEMINI_TTS_MODEL",
  "GROQ_API_KEY",
  "GROQ_LLM_MODEL",
  "GROQ_STT_MODEL",
  "ANTHROPIC_API_KEY",
  "LLM_PROVIDER",
  "LLM_MODE",
  "STT_PROVIDER",
  "TTS_PROVIDER",
  "DEFAULT_LANG_PRIMARY",
  "DEFAULT_LANG_SECONDARY",
  "DEFAULT_LAND_SECONDARY",
  "DEMO_MODE",
  "NEXT_PUBLIC_APP_URL",
];

try {
  const envData = {};
  for (const key of envKeys) {
    const val = process.env[key];
    if (val && typeof val === "string" && val.trim().length > 0) {
      envData[key] = val.trim();
    }
  }

  // Handle common typo in dashboard key name
  if (envData["DEFAULT_LAND_SECONDARY"] && !envData["DEFAULT_LANG_SECONDARY"]) {
    envData["DEFAULT_LANG_SECONDARY"] = envData["DEFAULT_LAND_SECONDARY"];
  }

  const outPath = path.join(__dirname, "..", "src", "config", "generated-env.json");
  fs.writeFileSync(outPath, JSON.stringify(envData, null, 2), "utf-8");
  console.log(`[build-env] Injected ${Object.keys(envData).length} environment variables into generated-env.json`);
} catch (e) {
  console.warn("[build-env] Warning: Could not write generated-env.json:", e);
}
