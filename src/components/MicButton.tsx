"use client";

import { Mic, MicOff, Sparkles, Volume2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { getDict } from "@/i18n";
import { useBillStore } from "@/store/bill";
import { ReplaySttAdapter } from "@/voice/adapters/replay";
import { RecorderSttAdapter } from "@/voice/adapters/recorder";
import type { SttAdapter } from "@/voice/adapters/types";
import { playActivationChime, playDoneChime } from "@/voice/chime";
import { isTtsSpeaking, prewarmTts, speakReadback } from "@/voice/tts";

export type MicMode = "auto" | "tap" | "hold";
type AutoPhase = "off" | "standby" | "awake";

const WAKE_WORD_RE =
  /\b(?:hey\s+|ok\s+|boli\s+)?(quote|coat|kote|koat|kyote|start)\b/i;

function stripWakePrefix(text: string): string {
  return text
    .replace(
      /^.*?\b(?:hey\s+|ok\s+|boli\s+)?(?:quote|coat|kote|koat|kyote|start)\b[,.:!\s-]*/i,
      ""
    )
    .trim();
}

function getSupportedMimeType(): string {
  if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) {
    return "";
  }
  if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
    return "audio/webm;codecs=opus";
  }
  if (MediaRecorder.isTypeSupported("audio/webm")) {
    return "audio/webm";
  }
  if (MediaRecorder.isTypeSupported("audio/ogg;codecs=opus")) {
    return "audio/ogg;codecs=opus";
  }
  return "";
}

export function MicButton({
  sttProvider: defaultSttProvider,
  ttsProvider,
}: {
  sttProvider: "gemini" | "groq" | "webspeech" | "replay";
  ttsProvider: "gemini" | "browser";
}) {
  const {
    lang,
    micState,
    setMicState,
    setPartialTranscript,
    setOnReadback,
    submitTranscript,
  } = useBillStore();
  const dict = getDict(lang);

  const [micMode, setMicMode] = useState<MicMode>("tap");
  const [autoPhase, setAutoPhase] = useState<AutoPhase>("off");

  // Shared refs for single-shot Tap / Hold mode
  const adapterRef = useRef<SttAdapter | null>(null);
  const pointerDownTimeRef = useRef<number>(0);
  const isHoldingRef = useRef<boolean>(false);
  const wasListeningOnDownRef = useRef<boolean>(false);

  // Refs for Auto Mode (5s MediaRecorder + VAD + Wake Word "Quote")
  const autoRunningRef = useRef<boolean>(false);
  const autoAwakeRef = useRef<boolean>(false);
  const autoStreamRef = useRef<MediaStream | null>(null);
  const autoAudioCtxRef = useRef<AudioContext | null>(null);
  const autoRecorderRef = useRef<MediaRecorder | null>(null);
  const autoTickTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendingFragmentRef = useRef<string>("");
  const rollingTranscriptRef = useRef<string>("");
  const langRef = useRef(lang);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    setOnReadback((text, rLang) => {
      void speakReadback(text, rLang, ttsProvider);
    });
    prewarmTts(ttsProvider);
    return () => setOnReadback(undefined);
  }, [setOnReadback, ttsProvider]);

  const stopAutoMode = useCallback(() => {
    autoRunningRef.current = false;
    autoAwakeRef.current = false;
    setAutoPhase("off");
    pendingFragmentRef.current = "";
    rollingTranscriptRef.current = "";
    setPartialTranscript("");

    if (autoTickTimerRef.current) {
      clearInterval(autoTickTimerRef.current);
      autoTickTimerRef.current = null;
    }
    if (
      autoRecorderRef.current &&
      autoRecorderRef.current.state !== "inactive"
    ) {
      try {
        autoRecorderRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    autoRecorderRef.current = null;

    if (autoStreamRef.current) {
      for (const track of autoStreamRef.current.getTracks()) {
        track.stop();
      }
      autoStreamRef.current = null;
    }
    if (autoAudioCtxRef.current) {
      void autoAudioCtxRef.current.close().catch(() => {});
      autoAudioCtxRef.current = null;
    }
    setMicState("idle");
  }, [setMicState, setPartialTranscript]);

  // Ensure mic resources clean up on unmount
  useEffect(() => {
    return () => {
      if (autoRunningRef.current) {
        stopAutoMode();
      }
    };
  }, [stopAutoMode]);

  const processAutoChunkBlob = useCallback(
    async (blob: Blob) => {
      if (!autoRunningRef.current || blob.size < 400) return;

      const form = new FormData();
      form.append("file", blob, "chunk.webm");
      form.append("lang", langRef.current);

      let transcript = "";
      try {
        const res = await fetch("/api/stt/session", {
          method: "POST",
          body: form,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { transcript?: string };
        transcript = (data.transcript ?? "").trim();
      } catch {
        return;
      }

      // Filter trivial punctuation or non-speech artifacts
      if (!transcript || /^[.,!?\s-]+$/.test(transcript)) return;
      if (!autoRunningRef.current) return;

      // 1. Standby phase: wait for wake word "Quote"
      if (!autoAwakeRef.current) {
        if (WAKE_WORD_RE.test(transcript)) {
          playActivationChime();
          autoAwakeRef.current = true;
          setAutoPhase("awake");
          rollingTranscriptRef.current = "";
          pendingFragmentRef.current = "";

          const remainder = stripWakePrefix(transcript);
          if (!remainder) {
            setPartialTranscript('Wake word "Quote" heard — listening...');
            return;
          }
          transcript = remainder;
        } else {
          return;
        }
      }

      // 2. Awake phase: keep live transcript alive and stitch incomplete 5s segments
      rollingTranscriptRef.current = [rollingTranscriptRef.current, transcript]
        .filter(Boolean)
        .join(" ")
        .trim();
      setPartialTranscript(rollingTranscriptRef.current);

      const combined = [pendingFragmentRef.current, transcript]
        .filter(Boolean)
        .join(" ")
        .trim();

      const linesBefore = useBillStore.getState().bill?.lines.length ?? 0;
      const hadActiveBill = linesBefore > 0;
      const billIdBefore = useBillStore.getState().bill?.id;

      const accepted = await submitTranscript(
        combined,
        rollingTranscriptRef.current
      );

      if (!autoRunningRef.current) return;

      const stateAfter = useBillStore.getState();
      const billRotated =
        hadActiveBill &&
        stateAfter.bill?.id !== billIdBefore &&
        (stateAfter.bill?.lines.length ?? 0) === 0;

      if (billRotated) {
        // Bill completed & rotated to a fresh bill -> return cleanly to standby for next customer
        playDoneChime();
        pendingFragmentRef.current = "";
        rollingTranscriptRef.current = "";
        autoAwakeRef.current = false;
        setAutoPhase("standby");
        setMicState("listening");
        return;
      }

      if (accepted) {
        pendingFragmentRef.current = "";
      } else {
        // Incomplete split phrase across 5s boundary -> retain tail for next 5s chunk
        pendingFragmentRef.current = combined.slice(-140);
      }

      if (autoRunningRef.current) {
        setMicState("listening");
      }
    },
    [setMicState, setPartialTranscript, submitTranscript]
  );

  const startAutoMode = useCallback(async () => {
    if (autoRunningRef.current) return;

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      useBillStore.setState({
        toast:
          "Audio capture requires localhost or HTTPS in this browser. You can also type below.",
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      autoStreamRef.current = stream;
      autoRunningRef.current = true;
      autoAwakeRef.current = false;
      pendingFragmentRef.current = "";
      rollingTranscriptRef.current = "";
      setAutoPhase("standby");
      setMicState("listening");

      // Web Audio RMS amplitude monitor (VAD) so silent 5s windows aren't sent
      let analyser: AnalyserNode | null = null;
      let sampleBuf: Float32Array<ArrayBuffer> | null = null;
      try {
        const Ctor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (Ctor) {
          const ctx = new Ctor();
          autoAudioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          analyser = ctx.createAnalyser();
          analyser.fftSize = 1024;
          src.connect(analyser);
          sampleBuf = new Float32Array(analyser.fftSize);
        }
      } catch {
        // Proceed without RMS VAD if AudioContext creation fails
      }

      const mimeType = getSupportedMimeType();
      let hadSpeech = true; // default true if analyser unavailable
      let chunkStartedAt = Date.now();
      let lastSpeechAt = Date.now();
      let chunkStopping = false;

      const spawnChunkRecorder = () => {
        if (!autoRunningRef.current || !autoStreamRef.current) return;

        const chunks: BlobPart[] = [];
        const recorder = mimeType
          ? new MediaRecorder(autoStreamRef.current, { mimeType })
          : new MediaRecorder(autoStreamRef.current);

        const wasSpeechCaptured = () => hadSpeech;

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };

        recorder.onstop = () => {
          const capturedSpeech = wasSpeechCaptured();
          const actualMime = recorder.mimeType || "audio/webm";
          const blob = new Blob(chunks, { type: actualMime });

          if (autoRunningRef.current) {
            chunkStopping = false;
            spawnChunkRecorder();
          }

          if (capturedSpeech && blob.size > 400) {
            void processAutoChunkBlob(blob);
          }
        };

        hadSpeech = analyser === null;
        chunkStartedAt = Date.now();
        lastSpeechAt = Date.now();
        autoRecorderRef.current = recorder;
        recorder.start(250);
      };

      spawnChunkRecorder();

      autoTickTimerRef.current = setInterval(() => {
        if (!autoRunningRef.current || chunkStopping) return;

        const now = Date.now();
        if (analyser && sampleBuf && !isTtsSpeaking()) {
          analyser.getFloatTimeDomainData(sampleBuf);
          let sumSq = 0;
          for (let i = 0; i < sampleBuf.length; i++) {
            sumSq += sampleBuf[i] * sampleBuf[i];
          }
          const rms = Math.sqrt(sumSq / sampleBuf.length);
          if (rms > 0.015) {
            hadSpeech = true;
            lastSpeechAt = now;
          }
        }

        const elapsed = now - chunkStartedAt;
        const silenceGap = now - lastSpeechAt;

        // Flush cleanly:
        // 1) If user spoke >= 1.8s and paused naturally for 1.2s
        const naturalPauseFlush = hadSpeech && elapsed >= 1800 && silenceGap >= 1200;
        // 2) At 5s interval: flush immediately if silent or small breath pause, or wait up to 6.2s so mid-word doesn't split
        const intervalFlush =
          elapsed >= 5000 &&
          (!hadSpeech || silenceGap >= 300 || elapsed >= 6200);

        if (naturalPauseFlush || intervalFlush) {
          chunkStopping = true;
          if (
            autoRecorderRef.current &&
            autoRecorderRef.current.state !== "inactive"
          ) {
            try {
              autoRecorderRef.current.stop();
            } catch {
              chunkStopping = false;
            }
          }
        }
      }, 120);
    } catch (err) {
      stopAutoMode();
      const msg = err instanceof Error ? err.message : "Microphone access failed";
      useBillStore.setState({
        toast:
          msg.includes("Permission") || msg.includes("NotAllowed")
            ? "Microphone permission denied. Please allow mic access in your browser."
            : `Auto Mic error: ${msg}`,
      });
    }
  }, [processAutoChunkBlob, setMicState, stopAutoMode]);

  const activateAutoNow = () => {
    if (!autoRunningRef.current) return;
    playActivationChime();
    autoAwakeRef.current = true;
    setAutoPhase("awake");
    setPartialTranscript("Listening — speak items now...");
  };

  function getSingleShotAdapter(): SttAdapter {
    // Always prefer MediaRecorder (Gemini / Groq) over Firefox WebSpeech so Firefox never shows local speech download prompts
    if (defaultSttProvider === "replay") {
      return new ReplaySttAdapter();
    }
    const provider = defaultSttProvider === "groq" ? "groq" : "gemini";
    const rec = new RecorderSttAdapter(provider);
    if (rec.isSupported()) return rec;
    return new ReplaySttAdapter();
  }

  const startSingleShot = async () => {
    if (micState !== "idle") return;
    const adapter = getSingleShotAdapter();
    adapterRef.current = adapter;
    setMicState("listening");

    try {
      await adapter.start(lang, {
        onPartial: (t) => setPartialTranscript(t),
        onFinal: async (t) => {
          setMicState("idle");
          await submitTranscript(t);
        },
        onError: (err) => {
          setMicState("idle");
          const msg = String(err || "");
          if (
            msg.includes("empty_transcript") ||
            msg.includes("empty_recording")
          ) {
            useBillStore.setState({
              toast:
                lang === "bn"
                  ? "Kono kotha shona jaayni. Spashto bhabe bolun."
                  : "No speech recognized. Speak clearly into the microphone.",
            });
          } else if (
            msg.includes("permission") ||
            msg.includes("NotAllowed") ||
            msg.includes("denied")
          ) {
            useBillStore.setState({
              toast:
                "Microphone permission denied. Click the lock/mic icon in your browser address bar to allow access.",
            });
          } else if (msg.includes("not supported") || msg.includes("insecure")) {
            useBillStore.setState({
              toast:
                "Audio recording requires HTTPS or localhost. You can also type items directly.",
            });
          } else {
            useBillStore.setState({ toast: `Voice error: ${msg}` });
          }
        },
      });
    } catch (e) {
      setMicState("idle");
      useBillStore.setState({
        toast: e instanceof Error ? e.message : "Failed to start microphone",
      });
    }
  };

  const stopSingleShot = async () => {
    if (micState !== "listening") return;
    try {
      await adapterRef.current?.stop();
    } catch {
      // Ignore stop errors
    } finally {
      setMicState("idle");
    }
  };

  const handleModeChange = (nextMode: MicMode) => {
    if (autoRunningRef.current) {
      stopAutoMode();
    } else if (micState === "listening") {
      void stopSingleShot();
    }
    setMicMode(nextMode);
  };

  const handlePointerDown = () => {
    pointerDownTimeRef.current = Date.now();
    wasListeningOnDownRef.current = micState === "listening";

    if (micMode !== "hold") return;
    if (micState === "idle") {
      isHoldingRef.current = true;
      void startSingleShot();
    }
  };

  const handlePointerUp = () => {
    if (micMode !== "hold") return;
    const duration = Date.now() - pointerDownTimeRef.current;
    if (duration > 350 && isHoldingRef.current && micState === "listening") {
      isHoldingRef.current = false;
      void stopSingleShot();
    } else {
      isHoldingRef.current = false;
    }
  };

  const handleClick = () => {
    if (micMode === "auto") {
      if (autoRunningRef.current) {
        stopAutoMode();
      } else {
        void startAutoMode();
      }
      return;
    }

    if (micMode === "tap") {
      if (micState === "listening") {
        void stopSingleShot();
      } else if (micState === "idle") {
        void startSingleShot();
      }
      return;
    }

    // Hold mode quick tap fallback
    if (wasListeningOnDownRef.current && micState === "listening") {
      void stopSingleShot();
    }
  };

  const isAutoAwake = micMode === "auto" && autoPhase === "awake";
  const isAutoStandby = micMode === "auto" && autoPhase === "standby";

  return (
    <div className="flex flex-col items-center gap-2.5 pt-1">
      {/* Mic Trigger */}
      <div className="relative">
        {(micState === "listening" || isAutoAwake) && (
          <span
            className={`absolute -inset-3.5 rounded-full opacity-40 animate-ping ${
              isAutoAwake
                ? "bg-emerald-400"
                : isAutoStandby
                  ? "bg-sky-400"
                  : "bg-red-400"
            }`}
          />
        )}

        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onClick={handleClick}
          data-testid="mic-button"
          className={`relative flex h-24 w-24 items-center justify-center rounded-full shadow-xl transition-all duration-200 select-none active:scale-95 ${
            isAutoAwake
              ? "bg-emerald-600 text-white ring-4 ring-emerald-300 shadow-emerald-500/30 animate-pulse"
              : isAutoStandby
                ? "bg-sky-600 text-white ring-4 ring-sky-200 shadow-sky-500/20"
                : micState === "listening"
                  ? "bg-red-600 text-white ring-4 ring-red-300 shadow-red-500/30 animate-pulse"
                  : micState === "processing"
                    ? "bg-amber-500 text-white"
                    : "bg-orange-600 text-white hover:bg-orange-700 shadow-orange-500/20"
          }`}
          aria-label={dict.counter.holdToTalk}
        >
          {micState === "listening" || isAutoAwake || isAutoStandby ? (
            <MicOff className="h-10 w-10" />
          ) : (
            <Mic className="h-10 w-10" />
          )}
        </button>
      </div>

      {/* Status & Quick Standby Override */}
      <div className="flex flex-col items-center gap-1.5 text-center">
        <span className="text-xs font-medium text-stone-700">
          {isAutoAwake ? (
            <span className="text-emerald-700 font-semibold flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-600 animate-ping" />
              Active (5s rolling) · Speak items or say &quot;Finish&quot;
            </span>
          ) : isAutoStandby ? (
            <span className="text-sky-700 font-semibold flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-sky-500 animate-pulse" />
              Standby · Say &quot;Quote&quot; to start listening
            </span>
          ) : micState === "listening" ? (
            <span className="text-red-600 font-semibold flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-red-600 animate-ping" />
              Listening... Speak items (Tap again to finish)
            </span>
          ) : micState === "processing" ? (
            <span className="text-amber-600 font-semibold">
              Processing speech with Gemini...
            </span>
          ) : (
            <span className="text-stone-600">
              {micMode === "auto"
                ? 'Tap mic to turn on Auto Mode (Wake word: "Quote")'
                : micMode === "tap"
                  ? "Tap mic to speak, tap again when done"
                  : "Hold mic while speaking, release when done"}
            </span>
          )}
        </span>

        {isAutoStandby && (
          <button
            type="button"
            onClick={activateAutoNow}
            className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 transition"
          >
            <Volume2 className="h-3 w-3" />
            <span>Activate Now without &quot;Quote&quot;</span>
          </button>
        )}

        {/* Dropdown Mode Selector & Gemini Voice Badge */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
          <select
            aria-label="Voice input mode"
            data-testid="mic-mode-select"
            value={micMode}
            onChange={(e) => handleModeChange(e.target.value as MicMode)}
            className="min-h-[34px] rounded-xl border border-stone-200 bg-white px-2.5 text-xs font-semibold text-stone-800 shadow-2xs focus:border-orange-500 focus:outline-none"
          >
            <option value="tap">Tap to Speak</option>
            <option value="hold">Hold to Talk</option>
            <option value="auto">Auto (Wake: &quot;Quote&quot; · 5s)</option>
          </select>

          <span className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-stone-600 shadow-2xs">
            <Sparkles className="h-3 w-3 text-orange-500" />
            <span>Gemini STT · Kore Voice</span>
          </span>
        </div>
      </div>
    </div>
  );
}
