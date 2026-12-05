/**
 * Adaptive Refresh-Rate & Performance Tier Detector.
 * Measures actual screen refresh rate (60Hz / 90Hz / 120Hz+) via rAF
 * and adjusts animation & visual effects to match device capability.
 */

export type PerfTier = 'ultra-120' | 'smooth-60' | 'lite';

let detectedTier: PerfTier = 'smooth-60';
let initialized = false;

export function getPerfTier(): PerfTier {
  return detectedTier;
}

export function initAdaptivePerformance(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = (navigator as unknown as { deviceMemory?: number }).deviceMemory || 4;

  if (reducedMotion || cores <= 2 || memory <= 2) {
    detectedTier = 'lite';
    document.documentElement.dataset.perfTier = 'lite';
    return;
  }

  let frames = 0;
  let start = 0;
  let droppedFrames = 0;
  let lastTime = 0;

  const sample = (now: number) => {
    if (!start) {
      start = now;
      lastTime = now;
      requestAnimationFrame(sample);
      return;
    }

    const delta = now - lastTime;
    lastTime = now;
    if (delta > 28) droppedFrames += 1;
    frames += 1;

    if (frames < 24) {
      requestAnimationFrame(sample);
      return;
    }

    const elapsedSec = (now - start) / 1000;
    const measuredFps = elapsedSec > 0 ? frames / elapsedSec : 60;

    if (droppedFrames >= 6 || measuredFps < 45) {
      detectedTier = 'lite';
    } else if (measuredFps >= 85 && cores >= 4) {
      detectedTier = 'ultra-120';
    } else {
      detectedTier = 'smooth-60';
    }

    document.documentElement.dataset.perfTier = detectedTier;
    document.documentElement.style.setProperty(
      '--krmu-target-fps',
      detectedTier === 'ultra-120' ? '120' : detectedTier === 'smooth-60' ? '60' : '30'
    );
  };

  requestAnimationFrame(sample);
}
