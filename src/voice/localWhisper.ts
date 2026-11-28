import path from "node:path";

type WhisperPipeline = (
  audio: Float32Array,
  options?: Record<string, unknown>
) => Promise<{ text?: string }>;

declare global {
  var __boliWhisperPipe: Promise<WhisperPipeline> | undefined;
}

const WHISPER_LANG_MAP: Record<"en" | "hi" | "bn", string> = {
  en: "english",
  hi: "hindi",
  bn: "bengali",
};

// Filter common Whisper silence hallucinations
const SILENCE_HALLUCINATIONS = new Set([
  "",
  "you",
  "thank you",
  "thank you.",
  "thanks for watching",
  "thanks for watching.",
  "[blank_audio]",
  "(silence)",
  "...",
  ".",
]);

async function getWhisperPipeline(): Promise<WhisperPipeline> {
  if (!globalThis.__boliWhisperPipe) {
    globalThis.__boliWhisperPipe = (async () => {
      const transformers = await import("@huggingface/transformers");
      transformers.env.cacheDir = path.join(process.cwd(), ".whisper-cache");
      const pipe = await transformers.pipeline(
        "automatic-speech-recognition",
        "Xenova/whisper-tiny",
        { dtype: "q8" }
      );
      return pipe as unknown as WhisperPipeline;
    })();
  }
  return globalThis.__boliWhisperPipe;
}

/**
 * Decodes a 16-bit PCM RIFF WAV buffer to mono 16kHz Float32Array.
 */
export function decodeWavToFloat32(wavBuf: Buffer): Float32Array {
  if (wavBuf.length < 44 || wavBuf.toString("ascii", 0, 4) !== "RIFF") {
    throw new Error("Local Whisper requires PCM WAV input");
  }

  let offset = 12;
  let sampleRate = 16000;
  let channels = 1;
  let bitsPerSample = 16;
  let dataStart = -1;
  let dataSize = 0;

  while (offset + 8 <= wavBuf.length) {
    const chunkId = wavBuf.toString("ascii", offset, offset + 4);
    const chunkSize = wavBuf.readUInt32LE(offset + 4);
    if (chunkId === "fmt " && chunkSize >= 16) {
      channels = wavBuf.readUInt16LE(offset + 10);
      sampleRate = wavBuf.readUInt32LE(offset + 12);
      bitsPerSample = wavBuf.readUInt16LE(offset + 22);
    } else if (chunkId === "data") {
      dataStart = offset + 8;
      dataSize = Math.min(chunkSize, wavBuf.length - dataStart);
      break;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }

  if (dataStart < 0 || dataSize <= 0 || bitsPerSample !== 16) {
    throw new Error("Invalid 16-bit PCM WAV chunk");
  }

  const bytesPerFrame = channels * 2;
  const numFrames = Math.floor(dataSize / bytesPerFrame);
  const mono = new Float32Array(numFrames);

  for (let i = 0; i < numFrames; i++) {
    let sum = 0;
    for (let ch = 0; ch < channels; ch++) {
      sum += wavBuf.readInt16LE(dataStart + i * bytesPerFrame + ch * 2) / 32768;
    }
    mono[i] = sum / channels;
  }

  if (sampleRate === 16000) {
    return mono;
  }

  // Linear resample to 16000 Hz
  const targetLen = Math.max(1, Math.round((numFrames * 16000) / sampleRate));
  const resampled = new Float32Array(targetLen);
  const ratio = numFrames / targetLen;
  for (let i = 0; i < targetLen; i++) {
    const srcIdx = i * ratio;
    const lo = Math.floor(srcIdx);
    const hi = Math.min(numFrames - 1, lo + 1);
    const frac = srcIdx - lo;
    resampled[i] = mono[lo] * (1 - frac) + mono[hi] * frac;
  }
  return resampled;
}

/**
 * Transcribes 16kHz PCM WAV audio locally using quantized Whisper Tiny (~41.6 MB),
 * constrained to English, Hindi, or Bengali.
 */
export async function transcribeLocalWhisper(
  wavBuf: Buffer,
  lang: "en" | "hi" | "bn" = "en"
): Promise<string> {
  const pcm = decodeWavToFloat32(wavBuf);
  const pipe = await getWhisperPipeline();
  const whisperLang = WHISPER_LANG_MAP[lang] ?? "english";

  const out = await pipe(pcm, {
    language: whisperLang,
    task: "transcribe",
    condition_on_prev_tokens: false,
  });

  const text = (out?.text ?? "").trim();
  if (SILENCE_HALLUCINATIONS.has(text.toLowerCase())) {
    return "";
  }
  return text;
}
