import { Tuning, mod12, noteName } from './music';

export interface NoteDuration {
  numerator: number;
  denominator: number;
  dotted?: boolean;
  triplet?: boolean;
}

export const BASE_DURATIONS: { id: string; denom: number; label: string; symbol: string; hint: string }[] = [
  { id: '1', denom: 1, label: 'Whole', symbol: '1', hint: 'Whole note: a full bar of 4/4' },
  { id: '2', denom: 2, label: 'Half', symbol: '½', hint: 'Half note: two beats' },
  { id: '4', denom: 4, label: 'Quarter', symbol: '♩', hint: 'Quarter note: one beat' },
  { id: '8', denom: 8, label: 'Eighth', symbol: '♪', hint: 'Eighth note: half a beat' },
  { id: '16', denom: 16, label: 'Sixteenth', symbol: '♬', hint: 'Sixteenth note: a quarter of a beat' },
];

export function durationValue(d: NoteDuration): number {
  let v = d.numerator / d.denominator;
  if (d.dotted) v *= 1.5;
  if (d.triplet) v *= 2 / 3;
  return v;
}

export function durationSymbol(d: NoteDuration): string {
  const base =
    d.denominator === 1
      ? '1'
      : d.denominator === 2
        ? '½'
        : d.denominator === 4
          ? '♩'
          : d.denominator === 8
            ? '♪'
            : d.denominator === 16
              ? '♬'
              : `${d.numerator}/${d.denominator}`;
  return base + (d.dotted ? '.' : '') + (d.triplet ? '³' : '');
}

export interface Articulation {
  bendSemitones: number; // 0, 1 (1/2), 2 (full), 3 (1 1/2)
  release: boolean;
  vibrato: boolean;
}

export function articulationIsNone(a?: Articulation | null): boolean {
  return !a || (a.bendSemitones === 0 && !a.vibrato);
}

export function articulationMark(a?: Articulation | null): string {
  if (!a || articulationIsNone(a)) return '';
  let bend = a.bendSemitones === 1 ? '↑½' : a.bendSemitones === 2 ? '↑full' : a.bendSemitones === 3 ? '↑1½' : '';
  if (a.release && bend) bend += '↓';
  return (bend + (a.vibrato ? ' ~' : '')).trim();
}

export function articulationShiftAt(a: Articulation, t: number, noteSeconds: number): number {
  const BEND_START = 0.04;
  const BEND_TIME = 0.16;
  const VIB_START = 0.1;
  const VIB_RATE = 4.5;
  const VIB_DEPTH = 0.5;
  const VIB_CYCLES = 3;

  const smooth = (x: number) => {
    const c = Math.max(0, Math.min(1, x));
    return c * c * (3 - 2 * c);
  };

  let bend = 0;
  if (a.bendSemitones > 0) {
    const up = smooth((t - BEND_START) / BEND_TIME);
    if (!a.release) {
      bend = a.bendSemitones * up;
    } else {
      const releaseAt = Math.max(BEND_START + BEND_TIME + 0.08, noteSeconds * 0.6);
      bend = a.bendSemitones * up * (1 - smooth((t - releaseAt) / BEND_TIME));
    }
  }

  let vib = 0;
  if (a.vibrato) {
    const start = a.bendSemitones > 0 ? BEND_START + BEND_TIME : VIB_START;
    const cycles = Math.max(1, Math.min(VIB_CYCLES, Math.floor((noteSeconds - start) * VIB_RATE)));
    const phase = (t - start) * VIB_RATE;
    if (phase > 0 && phase < cycles) {
      vib = (VIB_DEPTH * (1 - Math.cos(2 * Math.PI * phase))) / 2;
    }
  }

  return a.bendSemitones > 0 ? bend - vib : bend + vib;
}

export type HarmonicKind = 'None' | 'Natural' | 'Tap' | 'Artificial' | 'Pinch' | 'Semi';

export interface NoteStyle {
  letRing?: boolean;
  palmMute?: boolean;
  dead?: boolean;
  staccato?: boolean;
  legato?: boolean;
  accent?: boolean;
  ghost?: boolean;
  slideFrom?: number; // -1 from below, 1 from above, 0 none
  slideOut?: number; // -1 down, 1 up, 0 none
  harmonic?: HarmonicKind;
  harmonicMultiple?: number; // 2=oct, 3=oct+5th, 4=2oct, 5=2oct+3rd
}

export interface VoicingNote {
  stringIndex: number; // 0 = low E ... 5 = high E
  fret: number;
  midi: number;
  style?: NoteStyle;
  technique?: Articulation;
  finger?: string; // '', '1', '2', '3', '4', 'T'
}

export interface PhraseStep {
  id: string;
  duration: NoteDuration;
  notes: VoicingNote[];
  tied?: boolean;
  upstroke?: boolean;
}

export interface PhraseBar {
  numerator: number;
  denominator: number;
  section?: string;
}

export interface Phrase {
  title: string;
  tempo: number;
  beatsPerBar: number;
  steps: PhraseStep[];
  bars?: PhraseBar[];
}

let stepCounter = 1;
export function nextStepId(): string {
  return `st_${stepCounter++}_${Math.random().toString(36).slice(2, 6)}`;
}

export function createEmptyStep(duration: NoteDuration = { numerator: 1, denominator: 8 }): PhraseStep {
  return { id: nextStepId(), duration: { ...duration }, notes: [] };
}

export function toggleNoteInStep(step: PhraseStep, tuning: Tuning, stringIndex: number, fret: number): PhraseStep {
  const existing = step.notes.find((n) => n.stringIndex === stringIndex);
  const rest = step.notes.filter((n) => n.stringIndex !== stringIndex);
  if (!existing || existing.fret !== fret) {
    const midi = tuning.openStringsMidi[stringIndex] + fret;
    rest.push({
      stringIndex,
      fret,
      midi,
      style: existing?.style ? { ...existing.style } : undefined,
      technique: fret > 0 && existing?.technique ? { ...existing.technique } : undefined,
      finger: existing?.finger,
    });
  }
  rest.sort((a, b) => a.stringIndex - b.stringIndex);
  return { ...step, notes: rest };
}

export function phraseStepStarts(phrase: Phrase): number[] {
  const starts: number[] = [];
  let t = 0;
  for (const s of phrase.steps) {
    starts.push(t);
    t += durationValue(s.duration);
  }
  return starts;
}

export function phraseTotalLength(phrase: Phrase): number {
  return phrase.steps.reduce((acc, s) => acc + durationValue(s.duration), 0);
}

export function phraseBarStarts(phrase: Phrase): number[] {
  const total = phraseTotalLength(phrase);
  if (phrase.bars && phrase.bars.length > 0) {
    const out: number[] = [];
    let t = 0;
    for (const b of phrase.bars) {
      out.push(t);
      t += b.numerator / b.denominator;
    }
    out.push(t);
    return out;
  }
  const barLen = phrase.beatsPerBar / 4;
  const out: number[] = [];
  for (let t = 0; t <= Math.max(total, barLen) + 1e-9; t += barLen) {
    out.push(t);
  }
  return out;
}

export function phraseBarCount(phrase: Phrase): number {
  if (phrase.bars && phrase.bars.length > 0) return phrase.bars.length;
  const total = phraseTotalLength(phrase);
  if (total <= 0) return 0;
  return Math.max(1, Math.ceil(total / (phrase.beatsPerBar / 4) - 1e-9));
}

export function phraseStepSeconds(step: PhraseStep, bpm: number): number {
  return (durationValue(step.duration) * 240) / Math.max(10, bpm);
}

export function stepMarksSummary(step: PhraseStep, prevStep?: PhraseStep): string[] {
  const marks: string[] = [];
  for (const n of step.notes) {
    if (n.style?.palmMute && !marks.includes('PM')) marks.push('PM');
    if (n.style?.letRing && !marks.includes('LR')) marks.push('LR');
    if (n.style?.dead && !marks.includes('x')) marks.push('x');
    if (n.style?.staccato && !marks.includes('.')) marks.push('.');
    if (n.style?.legato) {
      const prev = prevStep?.notes.find((p) => p.stringIndex === n.stringIndex);
      const m = prev && prev.fret > n.fret ? 'p' : 'h';
      if (!marks.includes(m)) marks.push(m);
    }
    if (n.style?.harmonic && n.style.harmonic !== 'None' && !marks.includes('harm')) marks.push('harm');
    const am = articulationMark(n.technique);
    if (am && !marks.includes(am)) marks.push(am);
  }
  return marks;
}

export function describePhrase(phrase: Phrase): string {
  if (phrase.steps.length === 0) {
    return 'Pick a duration, click the neck to put notes in the step, then add the next step.';
  }
  const bars = phraseBarCount(phrase);
  const summary = `${phrase.steps.length} step${phrase.steps.length === 1 ? '' : 's'}, ${bars} bar${bars === 1 ? '' : 's'} of ${phrase.beatsPerBar}/4 at ${phrase.tempo} BPM`;
  const preview = phrase.steps
    .slice(0, 12)
    .map((s) => {
      const notes = s.notes.length === 0 ? 'rest' : s.notes.map((n) => noteName(mod12(n.midi))).join('+');
      return `${s.tied ? 'tie ' : ''}${notes} ${durationSymbol(s.duration)}`;
    })
    .join(' · ');
  return `${summary}: ${preview}${phrase.steps.length > 12 ? ' …' : ''}`;
}
