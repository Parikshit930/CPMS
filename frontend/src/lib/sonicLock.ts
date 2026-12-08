export class SonicBeaconBroadcaster {
  private ctx: AudioContext | null = null;
  private osc: OscillatorNode | null = null;
  private gain: GainNode | null = null;

  start(freqHz = 18500) {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.osc) {
        this.osc = this.ctx.createOscillator();
        this.gain = this.ctx.createGain();
        this.osc.type = 'sine';
        this.osc.frequency.setValueAtTime(freqHz, this.ctx.currentTime);
        this.gain.gain.setValueAtTime(0.14, this.ctx.currentTime);
        this.osc.connect(this.gain);
        this.gain.connect(this.ctx.destination);
        this.osc.start();
      } else {
        this.osc.frequency.setValueAtTime(freqHz, this.ctx.currentTime);
      }
    } catch {
      // Ignore audio autoplay blocks on restricted browsers
    }
  }

  updateFrequency(freqHz: number) {
    if (this.ctx && this.osc) {
      this.osc.frequency.setValueAtTime(freqHz, this.ctx.currentTime);
    }
  }

  stop() {
    try {
      this.osc?.stop();
      this.osc?.disconnect();
      this.gain?.disconnect();
      void this.ctx?.close();
    } catch {
      // ignore cleanup errors
    } finally {
      this.osc = null;
      this.gain = null;
      this.ctx = null;
    }
  }
}

export async function detectSonicBeacon(timeoutMs = 2000): Promise<{ detected: boolean; peakDb: number; reason?: string }> {
  if (!navigator.mediaDevices?.getUserMedia) {
    return { detected: false, peakDb: -100, reason: 'Microphone API unavailable in this browser.' };
  }

  let stream: MediaStream | null = null;
  let ctx: AudioContext | null = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AudioCtx();
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = 0.25;
    src.connect(analyser);

    const sampleRate = ctx.sampleRate || 48000;
    const binHz = sampleRate / analyser.fftSize;
    const targetLow = Math.floor(18200 / binHz);
    const targetHigh = Math.min(analyser.frequencyBinCount - 1, Math.ceil(19600 / binHz));
    const noiseLow = Math.floor(15500 / binHz);
    const noiseHigh = Math.floor(17000 / binHz);
    const data = new Float32Array(analyser.frequencyBinCount);

    const startAt = Date.now();
    let bestPeak = -120;
    let hits = 0;

    while (Date.now() - startAt < timeoutMs) {
      analyser.getFloatFrequencyData(data);
      let bandMax = -120;
      for (let i = targetLow; i <= targetHigh; i++) {
        if (data[i] > bandMax) bandMax = data[i];
      }
      let noiseSum = 0;
      let noiseCnt = 0;
      for (let i = noiseLow; i <= noiseHigh; i++) {
        noiseSum += data[i];
        noiseCnt++;
      }
      const noiseAvg = noiseCnt > 0 ? noiseSum / noiseCnt : -95;
      if (bandMax > bestPeak) bestPeak = bandMax;
      if (bandMax > -78 && bandMax - noiseAvg >= 8) {
        hits++;
        if (hits >= 2) {
          return { detected: true, peakDb: Math.round(bestPeak) };
        }
      }
      await new Promise((r) => setTimeout(r, 120));
    }

    return {
      detected: false,
      peakDb: Math.round(bestPeak),
      reason: 'Could not hear classroom SonicLock beacon. Move closer to the projector speaker.',
    };
  } catch {
    return {
      detected: false,
      peakDb: -100,
      reason: 'Microphone permission is required for SonicLock room verification.',
    };
  } finally {
    stream?.getTracks().forEach((t) => t.stop());
    try {
      await ctx?.close();
    } catch {
      // ignore
    }
  }
}
