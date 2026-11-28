"use client";

import { Mic, MicOff, PhoneCall, PhoneOff, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { getDict } from "@/i18n";
import { useBillStore } from "@/store/bill";
import { ReplaySttAdapter } from "@/voice/adapters/replay";
import type { SttAdapter } from "@/voice/adapters/types";
import { playActivationChime, playDoneChime } from "@/voice/chime";
import { isTtsSpeaking, prewarmTts, speakReadback } from "@/voice/tts";
import { blobToWav16k } from "@/voice/wavEncode";

export type MicMode = "call" | "tap" | "hold";
type CallPhase = "off" | "standby" | "active";

// Tolerates common Indian-English ASR variants of "Quote" ("code", "coat", "kote")
const WAKE_WORD_RE =
  /\b(?:hey\s+|ok\s+|boli\s+)?(quote|code|coat|kote|koat|kyote|start)\b/i;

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
    submitAudioTurn,
  } = useBillStore();
  const dict = getDict(lang);

  const [micMode, setMicMode] = useState<MicMode>(
    defaultSttProvider === "replay" ? "tap" : "call"
  );
  const [callPhase, setCallPhase] = useState<CallPhase>("off");
  const [requireWakeWord, setRequireWakeWord] = useState(false);
  const [forceLocalWhisper, setForceLocalWhisper] = useState(false);
  const [isHearingVoice, setIsHearingVoice] = useState(false);

  // Refs for single-shot Tap / Hold mode
  const singleRecorderRef = useRef<MediaRecorder | null>(null);
  const singleStreamRef = useRef<MediaStream | null>(null);
  const singleChunksRef = useRef<BlobPart[]>([]);
  const replayAdapterRef = useRef<SttAdapter | null>(null);
  const pointerDownTimeRef = useRef<number>(0);
  const isHoldingRef = useRef<boolean>(false);
  const wasListeningOnDownRef = useRef<boolean>(false);

  // Refs for Conversational Voice Call VAD loop
  const callRunningRef = useRef<boolean>(false);
  const callAwakeRef = useRef<boolean>(false);
  const callStreamRef = useRef<MediaStream | null>(null);
  const callAudioCtxRef = useRef<AudioContext | null>(null);
  const callRecorderRef = useRef<MediaRecorder | null>(null);
  const callVadTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const rollingContextRef = useRef<string>("");
  const langRef = useRef(lang);
  const requireWakeRef = useRef(requireWakeWord);
  const forceLocalRef = useRef(forceLocalWhisper);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    requireWakeRef.current = requireWakeWord;
  }, [requireWakeWord]);

  useEffect(() => {
    forceLocalRef.current = forceLocalWhisper;
  }, [forceLocalWhisper]);

  useEffect(() => {
    setOnReadback((text, rLang) => {
      void speakReadback(text, rLang, ttsProvider);
    });
    prewarmTts(ttsProvider);
    return () => setOnReadback(undefined);
  }, [setOnReadback, ttsProvider]);

  const stopCallMode = useCallback(() => {
    callRunningRef.current = false;
    callAwakeRef.current = false;
    setCallPhase("off");
    setIsHearingVoice(false);
    rollingContextRef.current = "";
    setPartialTranscript("");

    if (callVadTimerRef.current) {
      clearInterval(callVadTimerRef.current);
      callVadTimerRef.current = null;
    }
    if (callRecorderRef.current && callRecorderRef.current.state !== "inactive") {
      try {
        callRecorderRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    callRecorderRef.current = null;

    if (callStreamRef.current) {
      for (const track of callStreamRef.current.getTracks()) {
        track.stop();
      }
      callStreamRef.current = null;
    }
    if (callAudioCtxRef.current) {
      void callAudioCtxRef.current.close().catch(() => {});
      callAudioCtxRef.current = null;
    }
    setMicState("idle");
  }, [setMicState, setPartialTranscript]);

  useEffect(() => {
    return () => {
      if (callRunningRef.current) {
        stopCallMode();
      }
    };
  }, [stopCallMode]);

  const handleUtteranceBlob = useCallback(
    async (rawBlob: Blob) => {
      if (!callRunningRef.current || rawBlob.size < 400) return;

      const wavBlob = await blobToWav16k(rawBlob);
      if (!callRunningRef.current) return;

      // 1. Standby wake-word check (fast short clip -> "Quote" / "Code")
      if (!callAwakeRef.current) {
        try {
          const form = new FormData();
          form.append("file", wavBlob, "wake.wav");
          form.append("lang", langRef.current);
          form.append("mode", forceLocalRef.current ? "local" : "auto");
          const res = await fetch("/api/stt/session", {
            method: "POST",
            body: form,
          });
          if (!res.ok) return;
          const data = (await res.json()) as { transcript?: string };
          const text = (data.transcript ?? "").trim();
          if (!text || !WAKE_WORD_RE.test(text)) return;

          playActivationChime();
          callAwakeRef.current = true;
          setCallPhase("active");
          rollingContextRef.current = "";

          // Check if spoken items followed the wake word in the same breath
          const remainder = text
            .replace(
              /^.*?\b(?:hey\s+|ok\s+|boli\s+)?(?:quote|code|coat|kote|koat|kyote|start)\b[,.:!\s-]*/i,
              ""
            )
            .trim();
          if (!remainder) {
            setPartialTranscript("Call active — speak items naturally...");
            return;
          }
          await submitTranscript(remainder);
          return;
        } catch {
          return;
        }
      }

      // 2. Active Conversational Turn -> Single-shot Audio-to-Intent (~1.5s)
      setPartialTranscript("Understanding speech...");
      const res = await submitAudioTurn(wavBlob, {
        recentContext: rollingContextRef.current,
        mode: forceLocalRef.current ? "local" : "auto",
        keepListening: true,
      });

      if (!callRunningRef.current) return;

      if (res.transcript) {
        // Retain short immediate context ONLY if clarification was requested, preventing order repetition
        rollingContextRef.current = res.clarify ? res.transcript.trim().slice(-80) : "";
        setPartialTranscript("");
      } else {
        rollingContextRef.current = "";
        setPartialTranscript("");
      }

      if (res.billRotated) {
        playDoneChime();
        rollingContextRef.current = "";
        if (requireWakeRef.current) {
          callAwakeRef.current = false;
          setCallPhase("standby");
        }
      }
    },
    [setPartialTranscript, submitAudioTurn, submitTranscript]
  );

  const startCallMode = useCallback(async () => {
    if (callRunningRef.current) return;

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
      callStreamRef.current = stream;
      callRunningRef.current = true;

      const startAwake = !requireWakeRef.current;
      callAwakeRef.current = startAwake;
      setCallPhase(startAwake ? "active" : "standby");
      setMicState("listening");
      if (startAwake) {
        playActivationChime();
      }

      // Setup Web Audio AnalyserNode for instant local End-of-Speech VAD
      let analyser: AnalyserNode | null = null;
      let sampleBuf: Float32Array<ArrayBuffer> | null = null;
      try {
        const Ctor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (Ctor) {
          const ctx = new Ctor();
          callAudioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          analyser = ctx.createAnalyser();
          analyser.fftSize = 1024;
          src.connect(analyser);
          sampleBuf = new Float32Array(analyser.fftSize);
        }
      } catch {
        // Fallback if AudioContext unavailable
      }

      const mimeType = getSupportedMimeType();
      let noiseFloor = 0.008;
      let consecutiveVoiceFrames = 0;
      let hadSpeech = false;
      let speechStartedAt = 0;
      let lastSpeechAt = 0;
      let chunkStartedAt = Date.now();
      let flushing = false;

      const spawnSegmentRecorder = () => {
        if (!callRunningRef.current || !callStreamRef.current) return;
        const chunks: BlobPart[] = [];
        const recorder = mimeType
          ? new MediaRecorder(callStreamRef.current, { mimeType })
          : new MediaRecorder(callStreamRef.current);

        const capturedSpeechSnapshot = () => hadSpeech;

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };

        recorder.onstop = () => {
          const spoke = capturedSpeechSnapshot();
          const actualMime = recorder.mimeType || "audio/webm";
          const blob = new Blob(chunks, { type: actualMime });

          if (callRunningRef.current) {
            flushing = false;
            spawnSegmentRecorder();
          }

          if (spoke && blob.size > 500) {
            void handleUtteranceBlob(blob);
          }
        };

        hadSpeech = false;
        consecutiveVoiceFrames = 0;
        speechStartedAt = 0;
        lastSpeechAt = 0;
        chunkStartedAt = Date.now();
        callRecorderRef.current = recorder;
        recorder.start(200);
      };

      spawnSegmentRecorder();

      callVadTimerRef.current = setInterval(() => {
        if (!callRunningRef.current || flushing) return;

        const now = Date.now();
        if (analyser && sampleBuf) {
          if (isTtsSpeaking()) {
            // While Kore is speaking, suppress VAD capture and reset any idle buffer
            setIsHearingVoice(false);
            consecutiveVoiceFrames = 0;
            if (!hadSpeech && now - chunkStartedAt > 1500) {
              flushing = true;
              try {
                callRecorderRef.current?.stop();
              } catch {
                flushing = false;
              }
            }
            return;
          }

          analyser.getFloatTimeDomainData(sampleBuf);
          let sumSq = 0;
          for (let i = 0; i < sampleBuf.length; i++) {
            sumSq += sampleBuf[i] * sampleBuf[i];
          }
          const rms = Math.sqrt(sumSq / sampleBuf.length);
          const dynamicThreshold = Math.max(0.015, noiseFloor * 2.4);

          if (rms > dynamicThreshold) {
            consecutiveVoiceFrames++;
            lastSpeechAt = now;
            if (consecutiveVoiceFrames >= 2 && !hadSpeech) {
              hadSpeech = true;
              speechStartedAt = now;
              setIsHearingVoice(true);
            }
          } else {
            consecutiveVoiceFrames = 0;
            if (!hadSpeech) {
              // Smooth adaptive noise floor calibration while quiet
              noiseFloor = noiseFloor * 0.9 + rms * 0.1;
            }
          }
        }

        const chunkAge = now - chunkStartedAt;

        // 1. Quiet rolling pre-roll rotation every 3s so idle buffer stays short (<3s) without network calls
        if (!hadSpeech && chunkAge >= 3000) {
          flushing = true;
          try {
            callRecorderRef.current?.stop();
          } catch {
            flushing = false;
          }
          return;
        }

        // 2. End-of-Speech trigger! Give 1600ms of breathing room so user can pause to think or breathe
        if (hadSpeech) {
          const speechLen = now - speechStartedAt;
          const silenceAfterSpeech = now - lastSpeechAt;

          const pauseTrigger = speechLen >= 400 && silenceAfterSpeech >= 1600;
          const safetyMaxTrigger = speechLen >= 12000 && silenceAfterSpeech >= 400;
          const hardCapTrigger = speechLen >= 15000;

          if (pauseTrigger || safetyMaxTrigger || hardCapTrigger) {
            setIsHearingVoice(false);
            flushing = true;
            try {
              callRecorderRef.current?.stop();
            } catch {
              flushing = false;
            }
          }
        }
      }, 60);
    } catch (err) {
      stopCallMode();
      const msg = err instanceof Error ? err.message : "Microphone access failed";
      useBillStore.setState({
        toast:
          msg.includes("Permission") || msg.includes("NotAllowed")
            ? "Microphone permission denied. Please allow mic access in your browser."
            : `Voice Call error: ${msg}`,
      });
    }
  }, [handleUtteranceBlob, setMicState, stopCallMode]);

  // Single-shot Tap / Hold mode recording -> /api/voice-turn (~1.5s)
  const cleanupSingleStream = () => {
    if (singleStreamRef.current) {
      for (const t of singleStreamRef.current.getTracks()) t.stop();
      singleStreamRef.current = null;
    }
  };

  const startSingleShot = async () => {
    if (micState !== "idle") return;

    if (defaultSttProvider === "replay") {
      const replay = new ReplaySttAdapter();
      replayAdapterRef.current = replay;
      setMicState("listening");
      await replay.start(lang, {
        onPartial: (t) => setPartialTranscript(t),
        onFinal: async (t) => {
          setMicState("idle");
          await submitTranscript(t);
        },
        onError: () => setMicState("idle"),
      });
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      useBillStore.setState({
        toast: "Microphone requires localhost or HTTPS in this browser.",
      });
      return;
    }

    setMicState("listening");
    singleChunksRef.current = [];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      singleStreamRef.current = stream;
      const mimeType = getSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) singleChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        const actualMime = recorder.mimeType || "audio/webm";
        const rawBlob = new Blob(singleChunksRef.current, { type: actualMime });
        cleanupSingleStream();

        if (rawBlob.size < 300) {
          setMicState("idle");
          useBillStore.setState({
            toast: "No speech recognized. Speak clearly into the mic.",
          });
          return;
        }

        setMicState("processing");
        const wavBlob = await blobToWav16k(rawBlob);
        await submitAudioTurn(wavBlob, {
          mode: forceLocalRef.current ? "local" : "auto",
          keepListening: false,
        });
      };

      singleRecorderRef.current = recorder;
      recorder.start(200);
    } catch (err) {
      cleanupSingleStream();
      setMicState("idle");
      const msg = err instanceof Error ? err.message : "Permission denied";
      useBillStore.setState({
        toast:
          msg.includes("Permission") || msg.includes("NotAllowed")
            ? "Microphone permission denied. Click the lock/mic icon in your address bar."
            : `Mic error: ${msg}`,
      });
    }
  };

  const stopSingleShot = async () => {
    if (micState !== "listening") return;
    if (defaultSttProvider === "replay") {
      await replayAdapterRef.current?.stop();
      setMicState("idle");
      return;
    }
    if (singleRecorderRef.current && singleRecorderRef.current.state !== "inactive") {
      singleRecorderRef.current.stop();
    } else {
      cleanupSingleStream();
      setMicState("idle");
    }
  };

  const handleModeChange = (nextMode: MicMode) => {
    if (callRunningRef.current) {
      stopCallMode();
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
    if (micMode === "call") {
      if (callRunningRef.current) {
        stopCallMode();
      } else {
        void startCallMode();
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

    if (wasListeningOnDownRef.current && micState === "listening") {
      void stopSingleShot();
    }
  };

  const isCallActive = micMode === "call" && callPhase === "active";
  const isCallStandby = micMode === "call" && callPhase === "standby";

  return (
    <div className="flex flex-col items-center gap-2.5 pt-1">
      {/* Main Voice Button */}
      <div className="relative">
        {(micState === "listening" || isCallActive || isHearingVoice) && (
          <span
            className={`absolute -inset-3.5 rounded-full opacity-40 animate-ping ${
              isHearingVoice
                ? "bg-emerald-500"
                : isCallActive
                  ? "bg-emerald-400"
                  : isCallStandby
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
            isHearingVoice
              ? "bg-emerald-500 text-white ring-4 ring-emerald-200 scale-105"
              : isCallActive
                ? "bg-emerald-600 text-white ring-4 ring-emerald-300 shadow-emerald-500/30"
                : isCallStandby
                  ? "bg-sky-600 text-white ring-4 ring-sky-200 shadow-sky-500/20"
                  : micState === "listening"
                    ? "bg-red-600 text-white ring-4 ring-red-300 shadow-red-500/30 animate-pulse"
                    : micState === "processing"
                      ? "bg-amber-500 text-white"
                      : "bg-orange-600 text-white hover:bg-orange-700 shadow-orange-500/20"
          }`}
          aria-label={dict.counter.holdToTalk}
        >
          {micMode === "call" ? (
            isCallActive || isCallStandby ? (
              <PhoneOff className="h-9 w-9" />
            ) : (
              <PhoneCall className="h-9 w-9" />
            )
          ) : micState === "listening" ? (
            <MicOff className="h-10 w-10" />
          ) : (
            <Mic className="h-10 w-10" />
          )}
        </button>
      </div>

      {/* Live Status Indicator */}
      <div className="flex flex-col items-center gap-1.5 text-center">
        <span className="text-xs font-medium text-stone-700">
          {isHearingVoice ? (
            <span className="text-emerald-700 font-bold flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500 animate-ping" />
              Hearing you... (pause to add)
            </span>
          ) : isCallActive ? (
            <span className="text-emerald-700 font-semibold flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-600" />
              Voice Call Active · Talk naturally, say &quot;Finish&quot; when done
            </span>
          ) : isCallStandby ? (
            <span className="text-sky-700 font-semibold flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-sky-500 animate-pulse" />
              Standby · Say &quot;Quote&quot; or &quot;Code&quot; to start
            </span>
          ) : micState === "listening" ? (
            <span className="text-red-600 font-semibold flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-red-600 animate-ping" />
              Listening... Tap again to process
            </span>
          ) : micState === "processing" ? (
            <span className="text-amber-600 font-semibold">
              Processing voice...
            </span>
          ) : (
            <span className="text-stone-600">
              {micMode === "call"
                ? "Tap to start Live Voice Call (~2s responses)"
                : micMode === "tap"
                  ? "Tap to speak, tap again when done"
                  : "Hold while speaking, release when done"}
            </span>
          )}
        </span>

        {/* Controls: Dropdown + Wake Toggle + Local Fallback Toggle */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
          <select
            aria-label="Voice input mode"
            data-testid="mic-mode-select"
            value={micMode}
            onChange={(e) => handleModeChange(e.target.value as MicMode)}
            className="min-h-[34px] rounded-xl border border-stone-200 bg-white px-2.5 text-xs font-semibold text-stone-800 shadow-2xs focus:border-orange-500 focus:outline-none"
          >
            <option value="call">Voice Call (Live Auto · ~2s)</option>
            <option value="tap">Tap to Speak</option>
            <option value="hold">Hold to Talk</option>
          </select>

          <button
            type="button"
            onClick={() => setForceLocalWhisper((v) => !v)}
            title="Switch between Gemini Cloud and Offline 41MB Whisper Tiny"
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-medium transition shadow-2xs ${
              forceLocalWhisper
                ? "border-sky-300 bg-sky-50 text-sky-800"
                : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
            }`}
          >
            <Sparkles className="h-3 w-3 text-orange-500" />
            <span>
              {forceLocalWhisper ? "Local Whisper (41MB)" : "Gemini Live Turn"}
            </span>
          </button>
        </div>

        {micMode === "call" && (
          <label className="flex items-center gap-1.5 text-[11px] text-stone-500 cursor-pointer pt-0.5">
            <input
              type="checkbox"
              checked={requireWakeWord}
              onChange={(e) => setRequireWakeWord(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-stone-300 text-orange-600 focus:ring-orange-500"
            />
            <span>Require &quot;Quote&quot; / &quot;Code&quot; wake word standby</span>
          </label>
        )}
      </div>
    </div>
  );
}
