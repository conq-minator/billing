import type { Lang } from "@/engine/types";

const memoryCache = new Map<string, string>();
let currentAudio: HTMLAudioElement | null = null;
let speakingFlag = false;

export function isTtsSpeaking(): boolean {
  return speakingFlag;
}

export async function speakReadback(
  text: string,
  lang: Lang,
  provider: "gemini" | "browser" = "gemini"
): Promise<void> {
  if (typeof window === "undefined" || !text.trim()) return;

  // Always stop previous synthesis / audio before starting new speech
  if ("speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors
    }
  }

  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {
      // Ignore audio abort errors
    }
    currentAudio = null;
  }
  speakingFlag = false;

  const key = `${lang}:${text}`;

  // 1. Try Gemini Kore Voice first
  if (provider === "gemini") {
    try {
      let audioUrl = memoryCache.get(key);
      if (!audioUrl) {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, lang }),
        });
        if (res.ok) {
          const blob = await res.blob();
          audioUrl = URL.createObjectURL(blob);
          memoryCache.set(key, audioUrl);
        }
      }

      if (audioUrl) {
        const audio = new Audio(audioUrl);
        currentAudio = audio;
        speakingFlag = true;
        audio.onended = () => {
          if (currentAudio === audio) {
            currentAudio = null;
            setTimeout(() => {
              if (!currentAudio) speakingFlag = false;
            }, 300);
          }
        };
        audio.onerror = () => {
          if (currentAudio === audio) {
            currentAudio = null;
            speakingFlag = false;
          }
        };
        try {
          await audio.play();
          return;
        } catch (playErr) {
          console.warn("Audio element play failed, falling back to speech synthesis:", playErr);
          if (currentAudio === audio) {
            currentAudio = null;
            speakingFlag = false;
          }
        }
      }
    } catch (err) {
      console.warn("Gemini TTS audio fetch failed, falling back to speech synthesis:", err);
    }
  }

  // 2. Seamless local Web Speech fallback so voice readback NEVER completely stops
  if ("speechSynthesis" in window) {
    try {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === "bn" ? "bn-IN" : lang === "hi" ? "hi-IN" : "en-IN";
      utter.rate = 1.0;
      speakingFlag = true;
      utter.onend = () => {
        speakingFlag = false;
      };
      utter.onerror = () => {
        speakingFlag = false;
      };
      window.speechSynthesis.speak(utter);
    } catch (synthErr) {
      console.warn("SpeechSynthesis error:", synthErr);
      speakingFlag = false;
    }
  }
}

export function prewarmTts(provider: "gemini" | "browser" = "gemini"): void {
  void provider;
}
