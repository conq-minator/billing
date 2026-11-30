import { NextResponse } from "next/server";
import { z } from "zod";
import { getEnv, getGeminiApiKeys } from "@/config/env";

const TtsSchema = z.object({
  text: z.string().min(1).max(400),
  lang: z.enum(["hi", "bn", "en"]).default("en"),
});

// Cache rate-limited TTS models for 8 seconds
const ttsCooldownUntil = new Map<string, number>();

function wrapPcm16AsWav(pcm: Buffer, sampleRate = 24000, channels = 1): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * channels * 2;
  const blockAlign = channels * 2;
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(16, 34); // bits per sample
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

export async function POST(req: Request) {
  const env = getEnv();

  try {
    const body = await req.json();
    const parsed = TtsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid TTS payload" }, { status: 400 });
    }

    const geminiKeys = getGeminiApiKeys();
    if (geminiKeys.length > 0) {
      const candidateModels = [
        "gemini-3.8-flash-tts",
        env.GEMINI_TTS_MODEL && !env.GEMINI_TTS_MODEL.includes("2.5")
          ? env.GEMINI_TTS_MODEL
          : "gemini-3.8-flash-lite-tts",
      ].filter(Boolean);
      const uniqueModels = [...new Set(candidateModels)].slice(0, 2);
      const now = Date.now();

      for (const key of geminiKeys.slice(0, 2)) {
        for (const model of uniqueModels) {
          const cooldownKey = `${key.slice(-6)}_${model}`;
          const until = ttsCooldownUntil.get(cooldownKey) ?? 0;
          if (until > now) continue;

          try {
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
              model
            )}:generateContent?key=${encodeURIComponent(key)}`;

            const res = await fetch(url, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              signal: AbortSignal.timeout(6000),
              body: JSON.stringify({
                contents: [{ role: "user", parts: [{ text: parsed.data.text }] }],
                generationConfig: {
                  responseModalities: ["AUDIO"],
                  speechConfig: {
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName: "Kore" },
                    },
                  },
                },
              }),
            });

            if (!res.ok) {
              const errBody = await res.text();
              console.warn(`Gemini TTS model ${model} failed (${res.status}): ${errBody.slice(0, 150)}`);
              if (res.status === 429) {
                ttsCooldownUntil.set(cooldownKey, now + 60 * 1000);
              }
              continue;
            }

            const data = (await res.json()) as {
              candidates?: Array<{
                content?: {
                  parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }>;
                };
              }>;
            };
            const inline = data.candidates?.[0]?.content?.parts?.[0]?.inlineData;
            if (!inline?.data) {
              continue;
            }

            let buf: Buffer = Buffer.from(inline.data, "base64");
            let contentType = inline.mimeType || "audio/wav";

            // Convert raw linear PCM (audio/l16) to browser-playable WAV
            if (/l16|pcm/i.test(contentType)) {
              const rateMatch = contentType.match(/rate=(\d+)/i);
              const chMatch = contentType.match(/channels=(\d+)/i);
              const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
              const channels = chMatch ? Number(chMatch[1]) : 1;
              buf = wrapPcm16AsWav(buf, sampleRate, channels);
              contentType = "audio/wav";
            }

            return new NextResponse(new Uint8Array(buf), {
              status: 200,
              headers: {
                "Content-Type": contentType,
                "Cache-Control": "public, max-age=86400",
                "X-TTS-Source": "gemini-kore",
              },
            });
          } catch (err) {
            console.warn(`Gemini TTS model ${model} error:`, err);
          }
        }
      }
    }

    // When Gemini TTS cloud quota is exhausted or rate-limited on free tier,
    // return 503 so client-side smoothly falls back to browser synthesis
    return NextResponse.json(
      { error: "Gemini TTS quota exceeded or unavailable; client will use Web Speech fallback", fallback: "browser" },
      { status: 503 }
    );
  } catch (err) {
    console.error("POST /api/tts error:", err);
    return NextResponse.json({ error: "TTS failed" }, { status: 500 });
  }
}
