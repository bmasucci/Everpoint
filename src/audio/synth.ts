import { Articulation, NoteStyle, articulationIsNone, articulationShiftAt } from '../core/phrase';

export type ToneId =
  | 'SteelAcoustic'
  | 'NylonGuitar'
  | 'CleanElectric'
  | 'OverdriveElectric'
  | 'DistortionElectric'
  | 'SynthLead';

export interface ToneInfo {
  id: ToneId;
  name: string;
  description: string;
  ringSeconds: number;
  sustain: number;
  dullness: number;
  pluckHz: number;
  scrape: number;
  pluckPosition: number;
  volume: number;
}

export const TONES: ToneInfo[] = [
  {
    id: 'SteelAcoustic',
    name: 'Acoustic',
    description: 'Steel-string acoustic: bright and open',
    ringSeconds: 2.6,
    sustain: 14,
    dullness: 3,
    pluckHz: 3200,
    scrape: 0.62,
    pluckPosition: 0.18,
    volume: 0.34,
  },
  {
    id: 'NylonGuitar',
    name: 'Nylon',
    description: 'Classical guitar: warm, round, plucked with fingers',
    ringSeconds: 2.2,
    sustain: 8,
    dullness: 7,
    pluckHz: 1100,
    scrape: 0.55,
    pluckPosition: 0.3,
    volume: 0.3,
  },
  {
    id: 'CleanElectric',
    name: 'Clean electric',
    description: 'Electric guitar, clean amp: long sustain, smooth',
    ringSeconds: 3.0,
    sustain: 25,
    dullness: 2.5,
    pluckHz: 2400,
    scrape: 0.55,
    pluckPosition: 0.14,
    volume: 0.34,
  },
  {
    id: 'OverdriveElectric',
    name: 'Overdrive',
    description: 'Electric guitar, driven amp: thick, sustaining, rock',
    ringSeconds: 3.0,
    sustain: 30,
    dullness: 3,
    pluckHz: 2800,
    scrape: 0.55,
    pluckPosition: 0.12,
    volume: 0.36,
  },
  {
    id: 'DistortionElectric',
    name: 'Distortion',
    description: 'Electric guitar, high gain: heavy, tight, roaring',
    ringSeconds: 3.0,
    sustain: 30,
    dullness: 2.5,
    pluckHz: 3200,
    scrape: 0.6,
    pluckPosition: 0.09,
    volume: 0.38,
  },
  {
    id: 'SynthLead',
    name: 'Synth',
    description: 'Synthesiser: warm detuned saws with a sweeping filter',
    ringSeconds: 2.0,
    sustain: 14,
    dullness: 3,
    pluckHz: 3200,
    scrape: 0.6,
    pluckPosition: 0.18,
    volume: 0.24,
  },
];

export function getToneInfo(id: string): ToneInfo {
  return TONES.find((t) => t.id === id) ?? TONES[0];
}

// ---- Biquad cookbook filter (ported from Amp.cs) ----

interface Biquad {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

function makeBiquad(b0: number, b1: number, b2: number, a0: number, a1: number, a2: number): Biquad {
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

function biquadAt(sampleRate: number, hz: number, q: number): [number, number] {
  const w = (2 * Math.PI * hz) / sampleRate;
  return [Math.cos(w), Math.sin(w) / (2 * q)];
}

function bqLowPass(sr: number, hz: number, q = 0.707): Biquad {
  const [cos, alpha] = biquadAt(sr, hz, q);
  return makeBiquad((1 - cos) / 2, 1 - cos, (1 - cos) / 2, 1 + alpha, -2 * cos, 1 - alpha);
}

function bqHighPass(sr: number, hz: number, q = 0.707): Biquad {
  const [cos, alpha] = biquadAt(sr, hz, q);
  return makeBiquad((1 + cos) / 2, -1 - cos, (1 + cos) / 2, 1 + alpha, -2 * cos, 1 - alpha);
}

function bqPeak(sr: number, hz: number, q: number, db: number): Biquad {
  const [cos, alpha] = biquadAt(sr, hz, q);
  const a = Math.pow(10, db / 40);
  return makeBiquad(1 + alpha * a, -2 * cos, 1 - alpha * a, 1 + alpha / a, -2 * cos, 1 - alpha / a);
}

function runChain(mix: Float32Array, chain: Biquad[]): void {
  for (const bq of chain) {
    let s1 = 0;
    let s2 = 0;
    const { b0, b1, b2, a1, a2 } = bq;
    for (let i = 0; i < mix.length; i++) {
      const x = mix[i];
      const y = b0 * x + s1;
      s1 = b1 * x - a1 * y + s2;
      s2 = b2 * x - a2 * y;
      mix[i] = y;
    }
  }
}

function fastClip(x: number): number {
  const c = Math.max(-3, Math.min(3, x));
  return (c * (27 + c * c)) / (27 + 9 * c * c);
}

const CLIP_OFFSET = fastClip(0.25);

function runDrivenAmp(
  mix: Float32Array,
  sr: number,
  tightHz: number,
  middleDb: number,
  first: number,
  second: number,
  scoopDb: number,
  topHz: number,
  level: number
): void {
  const before = [bqHighPass(sr, tightHz), bqPeak(sr, 850, 0.6, middleDb)];
  const cabinet = [
    bqHighPass(sr, 75, 0.9),
    bqPeak(sr, 120, 1, 3),
    bqPeak(sr, 550, 0.8, scoopDb),
    bqPeak(sr, 2600, 1.1, 5),
    bqLowPass(sr, topHz, 0.8),
    bqLowPass(sr, topHz * 1.15, 0.6),
  ];

  runChain(mix, before);

  const between = 1 - Math.exp((-2 * Math.PI * 7000) / (2 * sr));
  let last = 0;
  let low = 0;
  let rest = 0;
  for (let i = 0; i < mix.length; i++) {
    const x = mix[i];
    let sum = 0;
    for (let half = 0; half < 2; half++) {
      const sample = half === 0 ? (last + x) * 0.5 : x;
      const v = fastClip(sample * first + 0.25) - CLIP_OFFSET;
      low += between * (v - low);
      rest += 0.0007 * (low - rest);
      sum += fastClip((low - rest) * second);
    }
    last = x;
    mix[i] = sum * 0.5 * level;
  }

  runChain(mix, cabinet);
}

export function processToneMix(mix: Float32Array, sr: number, toneId: ToneId): void {
  switch (toneId) {
    case 'SteelAcoustic':
      runChain(mix, [
        bqHighPass(sr, 65),
        bqPeak(sr, 105, 2.2, 4),
        bqPeak(sr, 210, 2.5, 3.5),
        bqPeak(sr, 420, 1.5, -2.5),
        bqPeak(sr, 4800, 0.8, 3),
      ]);
      break;
    case 'NylonGuitar':
      runChain(mix, [
        bqHighPass(sr, 60),
        bqPeak(sr, 98, 2, 4.5),
        bqPeak(sr, 195, 2.2, 4),
        bqPeak(sr, 390, 1.5, 1.5),
        bqLowPass(sr, 7000),
      ]);
      break;
    case 'CleanElectric':
      for (let i = 0; i < mix.length; i++) mix[i] = Math.tanh(mix[i] * 1.5) / 1.5;
      runChain(mix, [bqHighPass(sr, 75), bqPeak(sr, 400, 0.8, -2), bqPeak(sr, 2500, 0.9, 3), bqLowPass(sr, 5500)]);
      break;
    case 'OverdriveElectric':
      runDrivenAmp(mix, sr, 110, 5, 6, 2, 0, 4800, 0.26);
      break;
    case 'DistortionElectric':
      runDrivenAmp(mix, sr, 170, 4, 24, 4.5, -4, 5200, 0.2);
      break;
    case 'SynthLead':
      for (let i = 0; i < mix.length; i++) mix[i] = Math.tanh(mix[i] * 1.3) / 1.3;
      break;
  }
}

// ---- Karplus-Strong String Pluck Synthesizer ----

function weights4(x: number): [number, number, number, number] {
  return [
    (-x * (x - 1) * (x - 2)) / 6,
    ((x + 1) * (x - 1) * (x - 2)) / 2,
    (-(x + 1) * x * (x - 2)) / 2,
    ((x + 1) * x * (x - 1)) / 6,
  ];
}

function rms(arr: Float64Array): number {
  let sum = 1e-12;
  for (let i = 0; i < arr.length; i++) sum += arr[i] * arr[i];
  return Math.sqrt(sum / arr.length);
}

export interface PluckParams {
  frequency: number;
  toneId: ToneId;
  durationSec?: number;
  style?: NoteStyle;
  technique?: Articulation;
}

export function synthesizePluck(params: PluckParams, sampleRate: number): Float32Array {
  const tone = getToneInfo(params.toneId);
  const style = params.style;
  const volScale = style?.accent ? 1.3 : style?.ghost ? 0.55 : style?.legato ? 0.78 : 1.0;

  // Dead note ("x")
  if (style?.dead) {
    const total = Math.floor((sampleRate * 45) / 1000);
    const out = new Float32Array(total);
    let smooth = 0;
    for (let n = 0; n < total; n++) {
      smooth += 0.25 * (Math.random() * 2 - 1 - smooth);
      out[n] = smooth * Math.exp(-n / (total / 5)) * tone.volume * 1.6 * volScale;
    }
    return out;
  }

  const harmonicMult =
    style?.harmonic && style.harmonic !== 'None' ? Math.max(2, style.harmonicMultiple ?? 2) : 0;

  // SynthLead uses detuned dual-saw oscillators
  if (tone.id === 'SynthLead') {
    const freq = harmonicMult > 1 ? params.frequency * harmonicMult : params.frequency;
    const isMuted = Boolean(style?.palmMute);
    const seconds = isMuted ? 0.38 : Math.min(tone.ringSeconds, Math.max(0.45, (params.durationSec ?? 0.6) + 0.35));
    const total = Math.floor(sampleRate * seconds);
    const out = new Float32Array(total);
    const decay = isMuted ? 0.12 : 0.85;
    const sustain = isMuted ? 0 : 0.5;
    let p1 = Math.random();
    let p2 = Math.random();
    let low1 = 0;
    let low2 = 0;
    const hasArt = params.technique && !articulationIsNone(params.technique);
    const noteSec = Math.max(params.durationSec ?? 0.4, 0.3);
    const fallStep = Math.exp(-1 / (decay * sampleRate));
    const sweepStep = Math.exp(-1 / (0.35 * sampleRate));
    let fall = 1;
    let sweep = 1;
    let k = 0.2;
    let curF = freq;
    for (let n = 0; n < total; n++, fall *= fallStep, sweep *= sweepStep) {
      const t = n / sampleRate;
      if (hasArt && n % 16 === 0) {
        curF = freq * Math.pow(2, articulationShiftAt(params.technique!, t, noteSec) / 12);
      }
      p1 += (curF * 1.003) / sampleRate;
      p1 -= Math.floor(p1);
      p2 += (curF * 0.997) / sampleRate;
      p2 -= Math.floor(p2);
      const saw = 2 * p1 - 1 + (2 * p2 - 1);
      const attack = Math.min(1, t / 0.006);
      const level = attack * (sustain + (1 - sustain) * fall);
      if (n % 16 === 0) {
        const cutoff = 300 + 5200 * sweep + 900;
        k = 1 - Math.exp((-2 * Math.PI * Math.min(cutoff, sampleRate * 0.45)) / sampleRate);
      }
      low1 += k * (saw - low1);
      low2 += k * (low1 - low2);
      const fade = n < total - sampleRate / 12 ? 1 : (total - n) / (sampleRate / 12);
      out[n] = low2 * level * fade * tone.volume * volScale;
    }
    return out;
  }

  // Karplus-Strong plucked string
  const freq = Math.max(40, params.frequency);
  const isMuted = Boolean(style?.palmMute);
  const sustain = tone.sustain * Math.pow(110 / Math.max(freq, 60), 0.6);
  const gain = Math.min(Math.exp(-6.9 / (sustain * freq)), 0.9994);
  const loss = Math.min(tone.dullness / (freq * (1 - Math.cos((2 * Math.PI * 3000) / sampleRate))), 0.25);
  const smooth = 0.5 - Math.sqrt(Math.max(0, 0.25 - loss));

  const period = Math.max(4, Math.ceil(sampleRate / freq));
  const shift = Math.max(1, Math.min(period - 1, Math.floor(period * tone.pluckPosition * (0.92 + 0.16 * Math.random()))));
  const noise = new Float64Array(period);
  for (let i = 0; i < period; i++) {
    noise[i] = (Math.random() * 2 - 1) * 1.73 * tone.scrape;
  }
  noise[Math.floor(period / 8)] += Math.sqrt(period) * (1 - tone.scrape);

  const pluck = new Float64Array(period);
  let mean = 0;
  for (let i = 0; i < period; i++) {
    pluck[i] = noise[i] - 0.9 * noise[(i + shift) % period];
    mean += pluck[i];
  }
  mean /= period;

  const brightness = style?.legato ? 0.65 : 1.0;
  const kPluck = 1 - Math.exp((-2 * Math.PI * tone.pluckHz * (harmonicMult > 1 ? 2 : 1) * brightness) / sampleRate);
  let sm = 0;
  for (let i = -period; i < period; i++) {
    sm += kPluck * (pluck[(i + period) % period] - mean - sm);
    if (i >= 0) noise[i] = sm;
  }

  if (harmonicMult > 1) {
    const under = style?.harmonic === 'Semi' ? 1.4 : 0.18;
    for (let i = 0; i < period; i++) {
      let sum = 0;
      for (let part = 0; part < harmonicMult; part++) {
        sum += noise[(i + Math.floor((part * period) / harmonicMult)) % period];
      }
      pluck[i] = sum / harmonicMult;
    }
    const loudOwn = rms(pluck);
    const loudAll = rms(noise);
    for (let i = 0; i < period; i++) {
      noise[i] = pluck[i] / loudOwn + (noise[i] / loudAll) * under;
    }
  }

  const scale = 0.5 / rms(noise);
  const excitation = new Float32Array(period);
  for (let i = 0; i < period; i++) excitation[i] = noise[i] * scale;

  const noteSec = params.durationSec ?? 0.8;
  const staccatoScale = style?.staccato ? 0.5 : 1.0;
  const targetSec = isMuted
    ? 0.42
    : style?.letRing
      ? Math.max(tone.ringSeconds, noteSec + 0.3)
      : Math.min(tone.ringSeconds, Math.max(0.35, noteSec * staccatoScale + 0.22));
  const total = Math.floor(sampleRate * targetSec);
  const before = 8;

  const hasArt = params.technique && !articulationIsNone(params.technique);
  const y = new Float32Array(total + before);
  for (let i = 0; i < Math.min(before + period, y.length); i++) {
    y[i] = excitation[(((i - before) % period) + period) % period];
  }

  if (hasArt) {
    const art = params.technique!;
    const artLen = Math.max(noteSec, 0.3);
    const delayAt = (n: number) =>
      sampleRate / (freq * Math.pow(2, articulationShiftAt(art, (n - before) / sampleRate, artLen) / 12)) - smooth;
    const start = before + period;
    let delay = delayAt(start);
    let step = 0;
    let prev = y[start - 1];
    for (let n = start; n < y.length; n++, delay += step) {
      if ((n - start) % 16 === 0) {
        step = (delayAt(n + 16) - delay) / 16;
      }
      const whole = Math.floor(delay);
      const idx = n - whole;
      let now = 0;
      if (idx >= 2 && idx + 1 < y.length) {
        const [a, b, c, d] = weights4(delay - whole);
        now = a * y[idx + 1] + b * y[idx] + c * y[idx - 1] + d * y[idx - 2];
      }
      y[n] = gain * ((1 - smooth) * now + smooth * prev);
      prev = now;
    }
  } else {
    const delay = sampleRate / freq - smooth;
    const whole = Math.floor(delay);
    const [a, b, c, d] = weights4(delay - whole);
    const r = 1 - smooth;
    const w0 = gain * r * a;
    const w1 = gain * (r * b + smooth * a);
    const w2 = gain * (r * c + smooth * b);
    const w3 = gain * (r * d + smooth * c);
    const w4 = gain * smooth * d;
    for (let n = before + period; n < y.length; n++) {
      const i = n - whole;
      if (i >= 3) {
        y[n] = w0 * y[i + 1] + w1 * y[i] + w2 * y[i - 1] + w3 * y[i - 2] + w4 * y[i - 3];
      }
    }
  }

  const output = new Float32Array(total);
  const touch = Math.max(1, Math.floor(sampleRate / 1500));
  const fade = Math.min(Math.floor(sampleRate / 4), Math.floor(total / 3));
  const fadeFrom = total - fade;
  const vol = tone.volume * volScale;
  for (let n = 0; n < total; n++) {
    let v = y[n + before] * vol;
    if (n < touch) v *= (n + 1) / touch;
    if (n >= fadeFrom) v *= (total - n) / fade;
    output[n] = v;
  }

  if (isMuted) {
    const cutoff = Math.max(400, freq * 1.8);
    const k = 1 - Math.exp((-2 * Math.PI * cutoff) / sampleRate);
    let low1 = 0;
    let low2 = 0;
    for (let n = 0; n < output.length; n++) {
      low1 += k * (output[n] - low1);
      low2 += k * (low1 - low2);
      const t = n / sampleRate;
      const env = Math.exp(-t / 0.065) * (n > output.length - sampleRate / 50 ? (output.length - n) / (sampleRate / 50) : 1);
      const punch = 1 + 0.9 * Math.exp(-t / 0.012);
      output[n] = low2 * env * punch * 2.3 + output[n] * 0.3 * Math.exp(-t / 0.003);
    }
  }

  return output;
}

// ---- Live Web Audio Engine Singleton ----

class GuitarAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeSources = new Set<AudioBufferSourceNode>();
  private volume = 0.8;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  setVolume(percent: number): void {
    this.volume = Math.max(0, Math.min(1, percent / 100));
    if (this.masterGain) {
      this.masterGain.gain.value = this.volume;
    }
  }

  stopAll(): void {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // already ended
      }
    }
    this.activeSources.clear();
  }

  playNotes(
    notes: { frequency: number; style?: NoteStyle; technique?: Articulation; durationSec?: number }[],
    toneId: ToneId,
    strumMs = 16
  ): void {
    if (notes.length === 0) return;
    const ctx = this.ensureContext();
    const sr = ctx.sampleRate;
    const strumSamples = Math.floor((sr * strumMs) / 1000);

    const rendered = notes.map((n) =>
      synthesizePluck(
        {
          frequency: n.frequency,
          toneId,
          durationSec: n.durationSec ?? 1.0,
          style: n.style,
          technique: n.technique,
        },
        sr
      )
    );

    const totalLen = rendered.reduce((max, arr, idx) => Math.max(max, arr.length + idx * strumSamples), 0);
    if (totalLen === 0) return;

    const mix = new Float32Array(totalLen);
    rendered.forEach((arr, idx) => {
      const offset = idx * strumSamples;
      for (let i = 0; i < arr.length; i++) {
        mix[offset + i] += arr[i];
      }
    });

    processToneMix(mix, sr, toneId);

    // Gentle limiter so chords never clip the browser DAC
    for (let i = 0; i < mix.length; i++) {
      if (mix[i] > 0.95) mix[i] = 0.95;
      else if (mix[i] < -0.95) mix[i] = -0.95;
    }

    const buffer = ctx.createBuffer(1, mix.length, sr);
    buffer.getChannelData(0).set(mix);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.masterGain!);
    this.activeSources.add(src);
    src.onended = () => this.activeSources.delete(src);
    src.start();
  }

  playClick(accent: boolean): void {
    const ctx = this.ensureContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(accent ? 660 : 440, ctx.currentTime + 0.03);
    gain.gain.setValueAtTime(accent ? 0.35 : 0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);
    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start();
    osc.stop(ctx.currentTime + 0.05);
  }
}

export const guitarAudio = new GuitarAudioEngine();
