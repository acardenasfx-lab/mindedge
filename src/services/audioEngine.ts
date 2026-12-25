let audioCtx: AudioContext | null = null;
const activeNodes = new Set<{ osc: OscillatorNode; gain: GainNode }>();

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playBreathingTone(freqHz: number, durationSec: number, enabled: boolean, volume = 0.35): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freqHz, ctx.currentTime);

    const now = ctx.currentTime;
    const peakGain = Math.max(0.001, (volume || 0.35) * 0.25);
    const fadeEnd = now + Math.max(0.5, durationSec - 0.1);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + Math.min(0.35, durationSec * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, fadeEnd);

    osc.connect(gain);
    gain.connect(ctx.destination);

    const handle = { osc, gain };
    activeNodes.add(handle);
    osc.onended = () => {
      activeNodes.delete(handle);
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Already disconnected
      }
    };

    osc.start(now);
    osc.stop(now + durationSec);
  } catch {
    // Graceful no-op if audio blocked
  }
}

export function stopAllBreathingTones(): void {
  activeNodes.forEach(({ osc, gain }) => {
    try {
      osc.stop();
      osc.disconnect();
      gain.disconnect();
    } catch {
      // Ignore already stopped oscillators
    }
  });
  activeNodes.clear();
}
