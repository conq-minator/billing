import { NextResponse } from "next/server";
import { getEnv, getGeminiApiKeys } from "@/config/env";

export async function POST(req: Request) {
  const env = getEnv();

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const rawLang = String(formData.get("lang") ?? "en");
    const lang: "en" | "hi" | "bn" =
      rawLang === "bn" ? "bn" : rawLang === "hi" ? "hi" : "en";
    const langHint =
      lang === "bn"
        ? "The audio is in Bengali or Bengali/English."
        : lang === "hi"
        ? "The audio is in Hindi or Hinglish."
        : "The audio is in Indian English, Hindi, or Bengali.";
    if (!file || !(file instanceof Blob)) {
      return NextResponse.json({ error: "Missing audio file" }, { status: 400 });
    }

    const arrayBuf = await file.arrayBuffer();
    const audioBuf = Buffer.from(arrayBuf);
    const isWav =
      (file.type || "").includes("wav") ||
      (audioBuf.length >= 4 && audioBuf.toString("ascii", 0, 4) === "RIFF");

    // Helper: transcribe with Groq whisper-large-v3-turbo
    const transcribeWithGroq = async (): Promise<string | null> => {
      if (!env.GROQ_API_KEY) return null;
      try {
        const upstream = new FormData();
        upstream.append("file", file, isWav ? "audio.wav" : "audio.webm");
        upstream.append("model", env.GROQ_STT_MODEL || "whisper-large-v3-turbo");
        upstream.append(
          "prompt",
          "Indian kirana store billing in English, Hinglish, Hindi, or Bengali: Aashirvaad atta, toor dal, Maggi, Amul doodh, Surf Excel, chawal, jeera, Kurkure, kilo, gram, packet, rupaye, bas, UPI, cash, udhaar."
        );

        const res = await fetch(
          "https://api.groq.com/openai/v1/audio/transcriptions",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${env.GROQ_API_KEY}`,
            },
            body: upstream,
            signal: AbortSignal.timeout(4000),
          }
        );

        if (res.ok) {
          const data = (await res.json()) as { text?: string };
          return (data.text ?? "").trim();
        }
      } catch (e) {
        console.warn("Groq STT transcription failed:", e);
      }
      return null;
    };

    // If Groq is preferred provider, attempt Groq first
    if (env.effectiveSttProvider === "groq" && env.GROQ_API_KEY) {
      const groqTranscript = await transcribeWithGroq();
      if (groqTranscript !== null) {
        return NextResponse.json({ transcript: groqTranscript, modelUsed: "groq-stt" });
      }
    }

    // Try Gemini STT across all configured API keys (GEMINI_API_KEY, GEMINI_API_KEY_2, GEMINI_API_KEY_3)
    const geminiKeys = getGeminiApiKeys();
    if (geminiKeys.length > 0) {
      const base64Audio = audioBuf.toString("base64");
      
      let mimeType = file.type || "audio/webm";
      if (isWav || mimeType.includes("wav")) mimeType = "audio/wav";
      else if (mimeType.includes("webm")) mimeType = "audio/webm";
      else if (mimeType.includes("mp4") || mimeType.includes("m4a")) mimeType = "audio/mp4";
      else if (mimeType.includes("ogg")) mimeType = "audio/ogg";

      const candidateModels = [
        env.GEMINI_STT_MODEL,
        "gemini-3.5-transcribe",
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash",
      ].filter(Boolean);
      const modelsToTry = [
        ...new Set([
          ...(env.GEMINI_STT_MODEL ? [env.GEMINI_STT_MODEL] : []),
          "gemini-3.5-transcribe",
          "gemini-3.5-flash-lite",
          "gemini-3.5-flash",
        ]),
      ].slice(0, 2);

      let lastErrorMsg = "";
      for (const key of geminiKeys.slice(0, 2)) {
        for (const model of modelsToTry) {
          try {
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
              model
            )}:generateContent?key=${encodeURIComponent(key)}`;

            const res = await fetch(url, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              signal: AbortSignal.timeout(4000),
              body: JSON.stringify({
                contents: [
                  {
                    role: "user",
                    parts: [
                      {
                        text: `Transcribe this Indian kirana store billing audio. ${langHint} Return ONLY the spoken words, nothing else.`,
                      },
                      { inlineData: { mimeType, data: base64Audio } },
                    ],
                  },
                ],
                generationConfig: {
                  temperature: 0,
                },
              }),
            });

            if (!res.ok) {
              lastErrorMsg = await res.text();
              console.warn(`Gemini STT key/model ${model} failed (${res.status}): ${lastErrorMsg.slice(0, 120)}`);
              // Try next model or next key
              continue;
            }

            const data = (await res.json()) as {
              candidates?: Array<{
                content?: {
                  parts?: Array<{
                    text?: string;
                    audioTranscription?: { text?: string };
                  }>;
                };
              }>;
            };

            const part = data.candidates?.[0]?.content?.parts?.[0];
            const transcript = (
              part?.text ||
              part?.audioTranscription?.text ||
              ""
            ).trim();

            return NextResponse.json({ transcript, modelUsed: model });
          } catch (err) {
            lastErrorMsg = err instanceof Error ? err.message : String(err);
            console.warn(`Gemini STT model ${model} threw error:`, lastErrorMsg);
          }
        }
      }

      // If Gemini STT fails or rate-limited on all keys, fallback to Groq STT
      const groqFallback = await transcribeWithGroq();
      if (groqFallback !== null) {
        return NextResponse.json({ transcript: groqFallback, modelUsed: "groq-fallback" });
      }

      return NextResponse.json(
        { error: "Gemini STT failed on all candidate models/keys", details: lastErrorMsg },
        { status: 502 }
      );
    }

    // If no Gemini key, try Groq directly
    const fallbackTranscript = await transcribeWithGroq();
    if (fallbackTranscript !== null) {
      return NextResponse.json({ transcript: fallbackTranscript, modelUsed: "groq-stt" });
    }

    return NextResponse.json(
      { error: "No server STT provider configured (GEMINI_API_KEY / GROQ_API_KEY missing)" },
      { status: 503 }
    );
  } catch (err) {
    console.error("POST /api/stt/session error:", err);
    return NextResponse.json({ error: "STT proxy failed" }, { status: 500 });
  }
}
