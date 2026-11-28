import { NextResponse } from "next/server";
import { getEnv } from "@/config/env";
import { getDb } from "@/db/client";
import { getTodaySalesTotal } from "@/db/repo/bills";
import {
  processAudioTurn,
  processUtterance,
} from "@/db/repo/utteranceService";
import { DEMO_SHOP_ID } from "@/db/seed";
import type { Lang } from "@/engine/types";
import { transcribeLocalWhisper } from "@/voice/localWhisper";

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
    const mode = String(formData.get("mode") ?? "auto");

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

    // Primary ultra-fast single-shot Gemini Audio -> Intent (~1.3-1.6s)
    if (env.GEMINI_API_KEY && mode !== "local") {
      try {
        const result = await processAudioTurn(db, {
          billId,
          base64Audio: audioBuf.toString("base64"),
          mimeType,
          lang,
          clientSeq,
          recentContext,
        });
        const todayTotal = await getTodaySalesTotal(db, DEMO_SHOP_ID);
        return NextResponse.json({ ...result, todayTotal });
      } catch (geminiErr) {
        console.warn(
          "Single-shot Gemini voice-turn failed, falling back to local Whisper Tiny:",
          geminiErr
        );
      }
    }

    // Fallback (or explicit local mode): local Whisper Tiny (~41.6 MB) + fastpath/utterance engine
    if (isWav) {
      const transcript = await transcribeLocalWhisper(audioBuf, lang);
      if (!transcript.trim()) {
        return NextResponse.json({
          transcript: "",
          effects: [],
          route: "fast",
          todayTotal: await getTodaySalesTotal(db, DEMO_SHOP_ID),
        });
      }
      const result = await processUtterance(db, {
        billId,
        transcript,
        lang,
        clientSeq,
        recentContext,
      });
      const todayTotal = await getTodaySalesTotal(db, DEMO_SHOP_ID);
      return NextResponse.json({ ...result, transcript, todayTotal });
    }

    return NextResponse.json(
      { error: "Voice turn failed: no compatible STT backend" },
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
