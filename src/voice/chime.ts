/**
 * Synthesizes gentle, soothing Web Audio bell chimes for wake-word activation
 * and bill completion without requiring external audio assets.
 */

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx || sharedCtx.state === "closed") {
    sharedCtx = new Ctor();
  }
  if (sharedCtx.state === "suspended") {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number
) {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/** Soothing warm bell chord (C5 -> E5 -> G5 soft harmonic) when "Quote" wakes up */
export function playActivationChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 523.25, 0.0, 0.35, 0.14); // C5
  playTone(ctx, 659.25, 0.11, 0.45, 0.14); // E5
  playTone(ctx, 783.99, 0.22, 0.55, 0.1); // G5
}

/** Gentle two-note downward settle tone when a bill finishes */
export function playDoneChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 659.25, 0.0, 0.28, 0.12); // E5
  playTone(ctx, 523.25, 0.12, 0.45, 0.12); // C5
}
