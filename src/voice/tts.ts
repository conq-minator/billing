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

  // Always cancel any browser robotic synthesis so voices NEVER clash
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }

  // Stop any previous audio track before starting a new one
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

  // Default to Gemini Kore Voice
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
            // Small tail buffer to avoid speaker echo
            setTimeout(() => {
              if (!currentAudio) speakingFlag = false;
            }, 350);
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
        } catch (playErr) {
          console.warn("Audio playback interrupted or restricted:", playErr);
          if (currentAudio === audio) {
            currentAudio = null;
            speakingFlag = false;
          }
        }
        return;
      }
    } catch (err) {
      speakingFlag = false;
      console.warn("Gemini TTS audio play failed:", err);
    }
  }

  // Fallback to browser synthesis ONLY if explicitly configured as browser provider
  if (provider === "browser" && "speechSynthesis" in window) {
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === "bn" ? "bn-IN" : lang === "hi" ? "hi-IN" : "en-IN";
    utter.rate = 1.0;
    window.speechSynthesis.speak(utter);
  }
}

export function prewarmTts(provider: "gemini" | "browser" = "gemini"): void {
  // No-op: avoid consuming Gemini TTS free-tier quota on page load; audio caches dynamically on first speak
  void provider;
}
