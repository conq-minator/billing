"use client";

import { create } from "zustand";
import type { Bill, Lang, LedgerCard, Question } from "@/engine/types";
import type { TapCommand } from "@/db/repo/utteranceService";
import { drainUtteranceQueue, enqueueUtterance } from "@/lib/offlineQueue";

export type ShopInfo = {
  id: string;
  name: string;
  address: string;
  phone: string;
  upiVpa: string;
  gstin: string | null;
};

type BillState = {
  bill: Bill | null;
  shop: ShopInfo | null;
  todayTotal: number;
  lang: Lang;
  pendingQuestion: Question | null;
  clarify: { transcript: string; suggestion?: string } | null;
  queryResult: LedgerCard | null;
  readbackText: string | null;
  toast: string | null;
  partialTranscript: string;
  finalTranscript: string;
  micState: "idle" | "listening" | "processing";
  handsFree: boolean;
  clientSeq: number;
  isOffline: boolean;
  loading: boolean;
  onReadback?: (text: string, lang: Lang) => void;

  init: (billId?: string) => Promise<void>;
  setLang: (lang: Lang) => void;
  setHandsFree: (v: boolean) => void;
  setMicState: (s: "idle" | "listening" | "processing") => void;
  setPartialTranscript: (t: string) => void;
  setOnReadback: (fn: ((text: string, lang: Lang) => void) | undefined) => void;
  clearToast: () => void;
  clearClarify: () => void;
  submitTranscript: (text: string, recentContext?: string) => Promise<boolean>;
  submitAudioTurn: (
    blob: Blob,
    opts?: { recentContext?: string; mode?: "auto" | "local"; keepListening?: boolean }
  ) => Promise<{
    ok: boolean;
    transcript: string;
    billRotated: boolean;
    clarify: boolean;
  }>;
  replayOfflineQueue: () => Promise<void>;
  sendCommand: (cmd: TapCommand) => Promise<void>;
  newBill: (opts?: { keepFeedback?: boolean }) => Promise<void>;
};

export const useBillStore = create<BillState>((set, get) => ({
  bill: null,
  shop: null,
  todayTotal: 0,
  lang: "en",
  pendingQuestion: null,
  clarify: null,
  queryResult: null,
  readbackText: null,
  toast: null,
  partialTranscript: "",
  finalTranscript: "",
  micState: "idle",
  handsFree: false,
  clientSeq: 0,
  isOffline: false,
  loading: true,
  onReadback: undefined,

  init: async (billId?: string) => {
    set({ loading: true });
    try {
      let data: { bill: Bill; shop: ShopInfo; todayTotal?: number } | null = null;
      if (billId) {
        const res = await fetch(`/api/bills/${encodeURIComponent(billId)}`, {
          cache: "no-store",
        });
        if (res.ok) {
          data = await res.json();
        }
      }
      if (!data) {
        const res = await fetch("/api/bills?mode=active", { cache: "no-store" });
        if (!res.ok) throw new Error("Failed to load active bill");
        data = await res.json();
      }
      if (!data) throw new Error("Failed to load bill");
      set({
        bill: data.bill,
        shop: data.shop,
        todayTotal: data.todayTotal ?? 0,
        clientSeq: data.bill?.clientSeq ?? 0,
        loading: false,
      });
    } catch {
      set({ loading: false, toast: "Failed to load bill" });
    }
  },

  setLang: (lang) => set({ lang }),
  setHandsFree: (handsFree) => set({ handsFree }),
  setMicState: (micState) => set({ micState }),
  setPartialTranscript: (partialTranscript) => set({ partialTranscript }),
  setOnReadback: (onReadback) => set({ onReadback }),
  clearToast: () => set({ toast: null }),
  clearClarify: () => set({ clarify: null }),

  submitTranscript: async (text: string, recentContext?: string) => {
    const trimmed = text.trim();
    if (!trimmed) return false;

    const { bill, lang, clientSeq, onReadback } = get();
    if (!bill) return false;

    const nextSeq = clientSeq + 1;
    set({
      micState: "processing",
      partialTranscript: "",
      finalTranscript: trimmed,
      clarify: null,
      clientSeq: nextSeq,
    });

    try {
      const res = await fetch("/api/utterance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          billId: bill.id,
          transcript: trimmed,
          lang,
          clientSeq: nextSeq,
          recentContext,
        }),
      });
      if (!res.ok) throw new Error("Utterance failed");
      const data = await res.json();

      const isFinished =
        data.intentName === "FINISH_BILL" &&
        !data.question &&
        (data.bill?.lines?.length ?? 0) > 0;

      set({
        bill: data.bill,
        todayTotal: data.todayTotal ?? get().todayTotal,
        pendingQuestion: data.question ?? null,
        clarify: data.clarify ?? null,
        queryResult: data.queryResult ?? null,
        readbackText: data.readback?.text ?? null,
        toast: isFinished
          ? `Bill #${String(data.bill.billNo).padStart(4, "0")} saved · New bill started`
          : (data.toast ?? null),
        micState: "idle",
        isOffline: false,
      });

      if (data.readback?.text && onReadback) {
        onReadback(data.readback.text, data.readback.lang ?? lang);
      }

      if (isFinished) {
        await get().newBill({ keepFeedback: true });
      }

      return !data.clarify;
    } catch {
      await enqueueUtterance({
        id: `${bill.id}:${nextSeq}`,
        billId: bill.id,
        transcript: trimmed,
        lang,
        clientSeq: nextSeq,
        createdAt: Date.now(),
      }).catch(() => {});
      set({
        micState: "idle",
        isOffline: true,
        toast: lang === "bn" ? "Offline — queue kora holo" : "Connecting... queued",
      });
      return false;
    }
  },

  submitAudioTurn: async (
    blob: Blob,
    opts?: { recentContext?: string; mode?: "auto" | "local"; keepListening?: boolean }
  ) => {
    const { bill, lang, clientSeq, onReadback } = get();
    if (!bill) {
      return { ok: false, transcript: "", billRotated: false, clarify: false };
    }

    const nextSeq = clientSeq + 1;
    set({
      micState: opts?.keepListening ? "listening" : "processing",
      clarify: null,
      clientSeq: nextSeq,
    });

    try {
      const form = new FormData();
      form.append("file", blob, blob.type.includes("wav") ? "audio.wav" : "audio.webm");
      form.append("billId", bill.id);
      form.append("lang", lang);
      form.append("clientSeq", String(nextSeq));
      if (opts?.recentContext) form.append("recentContext", opts.recentContext);
      if (opts?.mode) form.append("mode", opts.mode);

      const res = await fetch("/api/voice-turn", {
        method: "POST",
        body: form,
      });
      if (!res.ok) throw new Error("Voice turn failed");
      const data = await res.json();

      const transcript = String(data.transcript ?? "").trim();
      if (!transcript && !data.bill) {
        if (!opts?.keepListening) set({ micState: "idle" });
        return { ok: false, transcript: "", billRotated: false, clarify: false };
      }

      const isFinished =
        data.intentName === "FINISH_BILL" &&
        !data.question &&
        (data.bill?.lines?.length ?? 0) > 0;

      set({
        bill: data.bill ?? bill,
        todayTotal: data.todayTotal ?? get().todayTotal,
        pendingQuestion: data.question ?? null,
        clarify: data.clarify ?? null,
        queryResult: data.queryResult ?? null,
        finalTranscript: transcript || get().finalTranscript,
        readbackText: data.readback?.text ?? get().readbackText,
        toast: isFinished
          ? `Bill #${String(data.bill.billNo).padStart(4, "0")} saved · New bill started`
          : (data.toast ?? null),
        micState: opts?.keepListening ? "listening" : "idle",
        isOffline: false,
      });

      if (data.readback?.text && onReadback) {
        // Trigger Kore audio playback asynchronously so UI updates immediately (~1.5s)
        void onReadback(data.readback.text, data.readback.lang ?? lang);
      }

      if (isFinished) {
        await get().newBill({ keepFeedback: true });
      }

      return {
        ok: Boolean(transcript && !data.clarify),
        transcript,
        billRotated: isFinished,
        clarify: Boolean(data.clarify),
      };
    } catch {
      set({
        micState: opts?.keepListening ? "listening" : "idle",
        toast: "Voice request failed — retrying or try typing below",
      });
      return { ok: false, transcript: "", billRotated: false, clarify: false };
    }
  },

  replayOfflineQueue: async () => {
    await drainUtteranceQueue(async (item) => {
      try {
        const res = await fetch("/api/utterance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            billId: item.billId,
            transcript: item.transcript,
            lang: item.lang,
            clientSeq: item.clientSeq,
          }),
        });
        if (!res.ok) return false;
        const data = await res.json();
        set({ bill: data.bill, todayTotal: data.todayTotal ?? get().todayTotal, isOffline: false });
        return true;
      } catch {
        return false;
      }
    });
  },

  sendCommand: async (cmd: TapCommand) => {
    const { bill, lang, onReadback } = get();
    if (!bill) return;

    try {
      const res = await fetch(`/api/bills/${bill.id}/commands`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...cmd, lang }),
      });
      if (!res.ok) throw new Error("Command failed");
      const data = await res.json();

      const isFinished =
        cmd.type === "finish" &&
        !data.question &&
        (data.bill?.lines?.length ?? 0) > 0;

      set({
        bill: data.bill,
        todayTotal: data.todayTotal ?? get().todayTotal,
        pendingQuestion: data.question ?? null,
        readbackText: data.readback?.text ?? null,
        toast: isFinished
          ? `Bill #${String(data.bill.billNo).padStart(4, "0")} saved · New bill started`
          : (data.toast ?? null),
      });

      if (data.readback?.text && onReadback) {
        onReadback(data.readback.text, data.readback.lang ?? lang);
      }

      if (isFinished) {
        await get().newBill({ keepFeedback: true });
      }
    } catch {
      set({
        toast: lang === "bn" ? "Abar cheshta korun" : "Dobara try karein",
      });
    }
  },

  newBill: async (opts?: { keepFeedback?: boolean }) => {
    let attempt = 0;
    while (attempt < 2) {
      try {
        const res = await fetch("/api/bills", { method: "POST" });
        if (!res.ok) throw new Error("Failed to create bill");
        const data = await res.json();
        if (typeof window !== "undefined" && window.location.search.includes("billId=")) {
          window.history.replaceState(null, "", "/");
        }
        set((state) => ({
          bill: data.bill,
          pendingQuestion: null,
          clarify: null,
          readbackText: opts?.keepFeedback ? state.readbackText : null,
          finalTranscript: opts?.keepFeedback ? state.finalTranscript : "",
          partialTranscript: "",
          clientSeq: 0,
        }));
        return;
      } catch (err) {
        attempt++;
        if (attempt >= 2) {
          console.error("newBill error:", err);
          set({ toast: "Could not start new bill. Tap New Bill to retry." });
        } else {
          await new Promise((r) => setTimeout(r, 400));
        }
      }
    }
  },
}));
