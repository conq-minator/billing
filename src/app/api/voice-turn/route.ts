import { NextResponse } from "next/server";
import { getEnv, getGeminiApiKeys } from "@/config/env";
import { getDb } from "@/db/client";
import { getTodaySalesTotal } from "@/db/repo/bills";
import {
  processAudioTurn,
  processUtterance,
} from "@/db/repo/utteranceService";
import { DEMO_SHOP_ID } from "@/db/seed";
import type { Lang } from "@/engine/types";

export async function POST(req: Request) {
  const env = getEnv();

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const billId = String(formData.get("billId") ?? "").trim();
    const rawLang = String(formData.get("lang") ?? "en");
    const lang: Lang =
      rawLang === "bn" ? "bn" : rawLang === "hi" ? "hi" : "en";
    const clientSeqRaw = formData.get("clientSeq");
    const clientSeq =
      clientSeqRaw !== null && clientSeqRaw !== ""
        ? Number(clientSeqRaw)
        : undefined;
    const recentContext =
      String(formData.get("recentContext") ?? "").trim() || undefined;

    if (!file || !(file instanceof Blob) || !billId) {
      return NextResponse.json(
        { error: "Missing audio file or billId" },
        { status: 400 }
      );
    }

    const arrayBuf = await file.arrayBuffer();
    const audioBuf = Buffer.from(arrayBuf);
    const isWav =
      (file.type || "").includes("wav") ||
      (audioBuf.length >= 4 && audioBuf.toString("ascii", 0, 4) === "RIFF");

    let mimeType = file.type || "audio/webm";
    if (isWav || mimeType.includes("wav")) mimeType = "audio/wav";
    else if (mimeType.includes("webm")) mimeType = "audio/webm";
    else if (mimeType.includes("mp4") || mimeType.includes("m4a"))
      mimeType = "audio/mp4";
    else if (mimeType.includes("ogg")) mimeType = "audio/ogg";

    const db = getDb();
    const geminiKeys = getGeminiApiKeys();

    // 1. Primary Engine: Multimodal Gemini Audio -> Intent (with triple key rotation)
    if (geminiKeys.length > 0) {
      try {
        const result = await processAudioTurn(db, {
          billId,
          base64Audio: audioBuf.toString("base64"),
          mimeType,
          lang,
          clientSeq,
          recentContext,
        });
        const todayTotal =
          result.bill.status === "final"
            ? await getTodaySalesTotal(db, DEMO_SHOP_ID)
            : undefined;
        return NextResponse.json({
          ...result,
          todayTotal,
          engine: "gemini-cloud",
        });
      } catch (geminiErr) {
        console.warn(
          "Gemini voice-turn failed, trying Groq fallback:",
          geminiErr
        );
      }
    }

    // 2. High-speed Fallback: Groq Whisper Large v3 Turbo + Router Engine
    if (env.GROQ_API_KEY) {
      try {
        const upstream = new FormData();
        upstream.append("file", file, isWav ? "audio.wav" : "audio.webm");
        upstream.append("model", env.GROQ_STT_MODEL);
        upstream.append(
          "prompt",
          "Indian kirana store items in English, Hinglish, Hindi, Bengali: atta, dal, maggi, doodh, milk, surf, chawal, jeera, Kurkure, kilo, packet, rupaye, bas, done."
        );

        const groqRes = await fetch(
          "https://api.groq.com/openai/v1/audio/transcriptions",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${env.GROQ_API_KEY}`,
            },
            body: upstream,
            signal: AbortSignal.timeout(3500),
          }
        );

        if (groqRes.ok) {
          const groqData = (await groqRes.json()) as { text?: string };
          const transcript = (groqData.text ?? "").trim();
          if (transcript) {
            const result = await processUtterance(db, {
              billId,
              transcript,
              lang,
              clientSeq,
              recentContext,
            });
            const todayTotal =
              result.bill.status === "final"
                ? await getTodaySalesTotal(db, DEMO_SHOP_ID)
                : undefined;
            return NextResponse.json({
              ...result,
              transcript,
              todayTotal,
              engine: "groq-whisper-fallback",
            });
          }
        }
      } catch (groqErr) {
        console.warn("Groq STT fallback error:", groqErr);
      }
    }

    return NextResponse.json(
      { error: "Voice turn failed: Gemini and Groq backends unavailable" },
      { status: 502 }
    );
  } catch (err) {
    console.error("POST /api/voice-turn error:", err);
    return NextResponse.json(
      { error: "Failed to process voice turn" },
      { status: 500 }
    );
  }
}
