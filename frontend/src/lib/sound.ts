/**
 * Lightweight Web Audio synthesizer scoped strictly to the Landing page.
 * Handles browser autoplay restrictions cleanly and plays warm, audible chimes.
 */

let sharedCtx: AudioContext | null = null;
let welcomePlayed = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new AudioCtx();
  }
  return sharedCtx;
}

export function hasWelcomePlayed(): boolean {
  return welcomePlayed;
}

function scheduleChime(ctx: AudioContext): void {
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.85, ctx.currentTime);
  master.connect(ctx.destination);

  // Warm ascending major-9th chime: C5, E5, G5, B5, D6
  const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
  const now = ctx.currentTime + 0.02;

  notes.forEach((freq, idx) => {
    const start = now + idx * 0.09;
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(freq * 2, start);

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.18, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.16, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.72);

    osc.connect(gain);
    harmonic.connect(harmGain);
    harmGain.connect(gain);
    gain.connect(master);

    osc.start(start);
    harmonic.start(start);
    osc.stop(start + 0.75);
    harmonic.stop(start + 0.75);
  });
}

export async function playLandingWelcomeChime(fromGesture = false): Promise<boolean> {
  if (welcomePlayed) return true;
  const ctx = getAudioContext();
  if (!ctx) return false;

  if (ctx.state === 'suspended') {
    if (!fromGesture) {
      // Do not hang on initial mount if browser blocks autoplay before user gesture
      try {
        await Promise.race([
          ctx.resume(),
          new Promise((resolve) => setTimeout(resolve, 120)),
        ]);
      } catch {
        return false;
      }
    } else {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
  }

  if (ctx.state !== 'running') return false;

  welcomePlayed = true;
  scheduleChime(ctx);
  return true;
}

export function playSoftPop(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  if (ctx.state !== 'running') return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(780, now + 0.075);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.18);
}

export function disposeLandingAudio(): void {
  welcomePlayed = false;
  if (sharedCtx && sharedCtx.state !== 'closed') {
    sharedCtx.close().catch(() => {});
    sharedCtx = null;
  }
}
