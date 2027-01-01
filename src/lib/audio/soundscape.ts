import type { SoundscapeBiome } from "@/types/stay";

export interface SoundscapeState {
  isPlaying: boolean;
  biome: SoundscapeBiome | null;
  volume: number;
}

export const SOUNDSCAPE_LABELS: Record<
  SoundscapeBiome,
  { title: string; detail: string }
> = {
  lake: {
    title: "Still Lake & Ripples",
    detail: "Soft water lapping with distant evening harmonics",
  },
  "palace-garden": {
    title: "Courtyard Tanpura Breeze",
    detail: "Warm harmonic drone & dusk air through stone arcades",
  },
  "desert-wind": {
    title: "Thar Sandstone Wind",
    detail: "Velvety desert breeze drifting across open dunes",
  },
  "himalayan-pine": {
    title: "High-Altitude Cedar Wind",
    detail: "Crisp Pir Panjal mountain air through deodar canopy",
  },
  "rainforest-mist": {
    title: "Western Ghats Mist Rain",
    detail: "Gentle steady canopy rainfall & deep valley hush",
  },
  "coral-ocean": {
    title: "Andaman Coral Tide",
    detail: "Slow shoreline swell along white Radhanagar sand",
  },
};

type Listener = (state: SoundscapeState) => void;

interface ActiveNodes {
  masterGain: GainNode;
  sources: AudioScheduledSourceNode[];
  dispose: () => void;
}

function createNoiseBuffer(
  ctx: AudioContext,
  type: "pink" | "brown",
  durationSeconds = 4,
): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * durationSeconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

  for (let channel = 0; channel < 2; channel++) {
    const out = buffer.getChannelData(channel);
    if (type === "pink") {
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.065;
        b6 = white * 0.115926;
      }
    } else {
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        out[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = out[i];
        out[i] *= 1.85;
      }
    }
    // Bring both edges of each noise loop to zero to avoid periodic clicks.
    const edge = Math.round(ctx.sampleRate * 0.008);
    for (let i = 0; i < edge; i++) {
      out[i] *= i / edge;
      out[length - i - 1] *= i / edge;
    }
  }

  return buffer;
}

class SoundscapeEngine {
  private ctx: AudioContext | null = null;
  private active: ActiveNodes | null = null;
  private noise: Partial<Record<"pink" | "brown", AudioBuffer>> = {};
  private state: SoundscapeState = {
    isPlaying: false,
    biome: null,
    volume: 0.42,
  };
  private listeners = new Set<Listener>();

  getState(): SoundscapeState {
    return { ...this.state };
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private buildBiomeGraph(ctx: AudioContext, biome: SoundscapeBiome): ActiveNodes {
    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.exponentialRampToValueAtTime(
      Math.max(0.001, this.state.volume * 0.55),
      now + 1.25,
    );
    masterGain.connect(ctx.destination);

    const sources: AudioScheduledSourceNode[] = [];
    const nodes: AudioNode[] = [masterGain];

    const addNoise = (
      type: "pink" | "brown",
      filterType: BiquadFilterType,
      freq: number,
      q: number,
      level: number,
      lfoRate?: number,
      lfoFreqDepth?: number,
      lfoGainDepth?: number,
    ) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noise[type] ??= createNoiseBuffer(ctx, type, 4.5);
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(freq, now);
      filter.Q.setValueAtTime(q, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(level, now);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);

      if (lfoRate && (lfoFreqDepth || lfoGainDepth)) {
        const lfo = ctx.createOscillator();
        lfo.type = "sine";
        lfo.frequency.setValueAtTime(lfoRate, now);

        if (lfoFreqDepth) {
          const depth = ctx.createGain();
          depth.gain.setValueAtTime(lfoFreqDepth, now);
          lfo.connect(depth);
          depth.connect(filter.frequency);
          nodes.push(depth);
        }
        if (lfoGainDepth) {
          const gDepth = ctx.createGain();
          gDepth.gain.setValueAtTime(lfoGainDepth, now);
          lfo.connect(gDepth);
          gDepth.connect(gain.gain);
          nodes.push(gDepth);
        }
        lfo.start(now);
        sources.push(lfo);
      }

      src.start(now);
      sources.push(src);
      nodes.push(filter, gain);
    };

    const addHarmonicPad = (
      frequencies: number[],
      wave: OscillatorType,
      cutoff: number,
      level: number,
      breathRate: number,
    ) => {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(cutoff, now);

      const padGain = ctx.createGain();
      padGain.gain.setValueAtTime(level, now);

      const lfo = ctx.createOscillator();
      lfo.type = "sine";
      lfo.frequency.setValueAtTime(breathRate, now);
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.setValueAtTime(level * 0.32, now);
      lfo.connect(lfoDepth);
      lfoDepth.connect(padGain.gain);
      lfo.start(now);
      sources.push(lfo);

      filter.connect(padGain);
      padGain.connect(masterGain);
      nodes.push(filter, padGain, lfoDepth);

      frequencies.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = wave;
        osc.frequency.setValueAtTime(f, now);
        osc.detune.setValueAtTime((idx % 2 === 0 ? 1 : -1) * (2.5 + idx), now);

        const oscGain = ctx.createGain();
        oscGain.gain.setValueAtTime(1 / (frequencies.length * (1 + idx * 0.25)), now);

        osc.connect(oscGain);
        oscGain.connect(filter);
        osc.start(now);
        sources.push(osc);
        nodes.push(oscGain);
      });
    };

    switch (biome) {
      case "lake":
        addNoise("brown", "lowpass", 290, 0.7, 0.44, 0.14, 150, 0.1);
        addNoise("pink", "bandpass", 720, 1.3, 0.14, 0.21, 240, 0.05);
        addHarmonicPad([196, 293.66, 440], "sine", 780, 0.045, 0.08);
        break;

      case "palace-garden":
        addNoise("pink", "bandpass", 520, 0.9, 0.14, 0.11, 180, 0.04);
        addNoise("brown", "lowpass", 200, 0.6, 0.2, 0.07, 70, 0.04);
        addHarmonicPad([146.83, 220, 293.66, 440], "triangle", 520, 0.055, 0.065);
        break;

      case "desert-wind":
        addNoise("brown", "bandpass", 260, 1.6, 0.48, 0.085, 130, 0.14);
        addNoise("pink", "bandpass", 540, 2.2, 0.16, 0.13, 210, 0.06);
        addHarmonicPad([130.81, 196], "sine", 420, 0.032, 0.05);
        break;

      case "himalayan-pine":
        addNoise("pink", "bandpass", 680, 1.4, 0.26, 0.12, 320, 0.09);
        addNoise("brown", "lowpass", 220, 0.8, 0.34, 0.07, 90, 0.08);
        addHarmonicPad([261.63, 392, 523.25], "sine", 950, 0.036, 0.07);
        break;

      case "rainforest-mist":
        addNoise("pink", "bandpass", 1550, 0.65, 0.28, 0.16, 360, 0.04);
        addNoise("brown", "lowpass", 260, 0.6, 0.36, 0.09, 80, 0.05);
        addHarmonicPad([174.61, 261.63, 349.23], "sine", 620, 0.03, 0.06);
        break;

      case "coral-ocean":
        addNoise("brown", "lowpass", 420, 0.75, 0.46, 0.095, 310, 0.2);
        addNoise("pink", "bandpass", 920, 0.9, 0.16, 0.095, 420, 0.1);
        addHarmonicPad([164.81, 246.94, 329.63], "sine", 680, 0.028, 0.05);
        break;
    }

    const dispose = () => {
      const stopAt = ctx.currentTime + 0.75;
      try {
        masterGain.gain.cancelScheduledValues(ctx.currentTime);
        masterGain.gain.setValueAtTime(
          Math.max(0.0001, masterGain.gain.value),
          ctx.currentTime,
        );
        masterGain.gain.exponentialRampToValueAtTime(0.0001, stopAt);
      } catch {
        // Ignore ramp errors on closing context
      }
      window.setTimeout(() => {
        for (const s of sources) {
          try {
            s.stop();
          } catch {
            // Already stopped
          }
          try {
            s.disconnect();
          } catch {
            // Ignore
          }
        }
        for (const n of nodes) {
          try {
            n.disconnect();
          } catch {
            // Ignore
          }
        }
        if (!this.active && ctx.state === "running") void ctx.suspend();
      }, 820);
    };

    return { masterGain, sources, dispose };
  }

  play(biome: SoundscapeBiome) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.active) {
      this.active.dispose();
      this.active = null;
    }

    this.active = this.buildBiomeGraph(ctx, biome);
    this.state = {
      ...this.state,
      isPlaying: true,
      biome,
    };
    this.emit();
  }

  stop() {
    if (this.active) {
      this.active.dispose();
      this.active = null;
    }
    this.state = {
      ...this.state,
      isPlaying: false,
    };
    this.emit();
  }

  toggle(biome: SoundscapeBiome) {
    if (this.state.isPlaying && this.state.biome === biome) {
      this.stop();
    } else {
      this.play(biome);
    }
  }

  setVolume(volume: number) {
    const clamped = Math.max(0.05, Math.min(1, volume));
    this.state = { ...this.state, volume: clamped };
    if (this.active && this.ctx) {
      const now = this.ctx.currentTime;
      this.active.masterGain.gain.cancelScheduledValues(now);
      this.active.masterGain.gain.setTargetAtTime(clamped * 0.55, now, 0.12);
    }
    this.emit();
  }
}

export const soundscapeEngine = new SoundscapeEngine();
