// Core music theory models ported faithfully from Everpoint.Core

export const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'] as const;

export function mod12(n: number): number {
  return ((n % 12) + 12) % 12;
}

export function noteName(pc: number): string {
  return NOTE_NAMES[mod12(pc)];
}

export function frequencyOfMidi(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function degreeLabelFromSemitones(semitones: number): string {
  const map: Record<number, string> = {
    0: '1',
    1: '♭2',
    2: '2',
    3: '♭3',
    4: '3',
    5: '4',
    6: '♭5',
    7: '5',
    8: '♭6',
    9: '6',
    10: '♭7',
    11: '7',
  };
  return map[mod12(semitones)] ?? '1';
}

export function degreeNumberFromLabel(label: string): number {
  const digits = label.replace(/[^0-9]/g, '');
  const n = parseInt(digits, 10);
  if (!Number.isFinite(n) || n < 1) return 1;
  if (n === 9) return 2;
  if (n === 11) return 4;
  if (n === 13) return 6;
  return ((n - 1) % 7) + 1;
}

export function semitonesFromDegreeLabel(label: string): number {
  const baseMap: Record<number, number> = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11 };
  let flats = 0;
  let sharps = 0;
  for (const ch of label) {
    if (ch === '♭' || ch === 'b') flats++;
    if (ch === '♯' || ch === '#') sharps++;
  }
  const num = parseInt(label.replace(/[^0-9]/g, ''), 10);
  const base = baseMap[num] ?? 0;
  return mod12(base + sharps - flats);
}

// ---- Tunings ----

export interface Tuning {
  id: string;
  name: string;
  openStringsMidi: number[]; // index 0 = lowest (6th) string, 5 = highest (1st) string
}

export const STANDARD_MIDI = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4

export const TUNING_PRESETS: Tuning[] = [
  { id: 'standard', name: 'Standard', openStringsMidi: [40, 45, 50, 55, 59, 64] },
  { id: 'drop-d', name: 'Drop D', openStringsMidi: [38, 45, 50, 55, 59, 64] },
  { id: 'eb-standard', name: 'E♭ Standard', openStringsMidi: [39, 44, 49, 54, 58, 63] },
  { id: 'd-standard', name: 'D Standard', openStringsMidi: [38, 43, 48, 53, 57, 62] },
  { id: 'drop-c', name: 'Drop C', openStringsMidi: [36, 43, 48, 53, 57, 62] },
  { id: 'open-g', name: 'Open G', openStringsMidi: [38, 43, 50, 55, 59, 62] },
  { id: 'open-d', name: 'Open D', openStringsMidi: [38, 45, 50, 54, 57, 62] },
  { id: 'dadgad', name: 'DADGAD', openStringsMidi: [38, 45, 50, 55, 57, 62] },
];

export function tuningNotesLabel(tuning: Tuning): string {
  return tuning.openStringsMidi.map((m) => noteName(m)).join(' ');
}

export function tuningFromOffsets(offsets: number[]): Tuning {
  const midi = STANDARD_MIDI.map((m, i) => m + (offsets[i] ?? 0));
  const match = TUNING_PRESETS.find((p) => p.openStringsMidi.every((v, i) => v === midi[i]));
  if (match) return match;
  return { id: 'custom', name: 'Custom', openStringsMidi: midi };
}

export function tuningOffsets(tuning: Tuning): number[] {
  return tuning.openStringsMidi.map((m, i) => m - STANDARD_MIDI[i]);
}

// ---- Chords ----

export type ChordQuality = 'Major' | 'Minor' | 'Diminished' | 'Augmented' | 'Sus2' | 'Sus4' | 'Power';

export interface ChordQualitySpec {
  id: ChordQuality;
  label: string;
  formula: number[];
  mood: string;
}

export const CHORD_QUALITIES: ChordQualitySpec[] = [
  { id: 'Major', label: 'Major', formula: [0, 4, 7], mood: 'Bright, stable, happy' },
  { id: 'Minor', label: 'Minor', formula: [0, 3, 7], mood: 'Sad, serious, emotional' },
  { id: 'Diminished', label: 'Diminished', formula: [0, 3, 6], mood: 'Tense, wants to resolve' },
  { id: 'Augmented', label: 'Augmented', formula: [0, 4, 8], mood: 'Dreamy, mysterious, unresolved' },
  { id: 'Sus2', label: 'Suspended 2nd', formula: [0, 2, 7], mood: 'Open, airy, neutral' },
  { id: 'Sus4', label: 'Suspended 4th', formula: [0, 5, 7], mood: 'Suspended, expectant' },
  { id: 'Power', label: 'Power chord', formula: [0, 7], mood: 'Heavy, neutral, rock and metal' },
];

export type ChordExtension =
  | 'Sixth'
  | 'Seventh'
  | 'MajorSeventh'
  | 'Ninth'
  | 'Eleventh'
  | 'Thirteenth'
  | 'FlatNinth'
  | 'SharpNinth'
  | 'SharpEleventh'
  | 'FlatThirteenth';

export interface ChordExtensionSpec {
  id: ChordExtension;
  symbol: string;
  semitones: number;
  mood: string;
}

export const CHORD_EXTENSIONS: ChordExtensionSpec[] = [
  { id: 'Sixth', symbol: '6', semitones: 9, mood: 'Warm, nostalgic' },
  { id: 'Seventh', symbol: '7', semitones: 10, mood: 'Bluesy, restless' },
  { id: 'MajorSeventh', symbol: 'maj7', semitones: 11, mood: 'Soft, dreamy, jazzy' },
  { id: 'Ninth', symbol: '9', semitones: 14, mood: 'Rich, colourful' },
  { id: 'Eleventh', symbol: '11', semitones: 17, mood: 'Open, modern, floating' },
  { id: 'Thirteenth', symbol: '13', semitones: 21, mood: 'Lush, sophisticated' },
  { id: 'FlatNinth', symbol: '♭9', semitones: 13, mood: 'Dark, Spanish tension' },
  { id: 'SharpNinth', symbol: '♯9', semitones: 15, mood: 'Gritty, the "Hendrix chord"' },
  { id: 'SharpEleventh', symbol: '♯11', semitones: 18, mood: 'Bright, Lydian shimmer' },
  { id: 'FlatThirteenth', symbol: '♭13', semitones: 20, mood: 'Dark, bittersweet' },
];

export function getQualitySpec(q: ChordQuality): ChordQualitySpec {
  return CHORD_QUALITIES.find((x) => x.id === q) ?? CHORD_QUALITIES[0];
}

export function getExtensionSpec(e: ChordExtension): ChordExtensionSpec {
  return CHORD_EXTENSIONS.find((x) => x.id === e)!;
}

export function validateChordExtensions(quality: ChordQuality, extensions: ChordExtension[]): string | null {
  const has = (e: ChordExtension) => extensions.includes(e);
  if (quality === 'Power' && extensions.length > 0) {
    return 'A power chord is only the root and the fifth: no extensions';
  }
  if (has('Seventh') && has('MajorSeventh')) {
    return "7 and maj7 can't be combined: they are two versions of the same degree";
  }
  if (has('Sixth') && has('Thirteenth')) {
    return "6 and 13 can't be combined: they are the same note";
  }
  const tensionPairs: [ChordExtension, ChordExtension][] = [
    ['Ninth', 'FlatNinth'],
    ['Ninth', 'SharpNinth'],
    ['Eleventh', 'SharpEleventh'],
    ['Thirteenth', 'FlatThirteenth'],
  ];
  for (const [nat, alt] of tensionPairs) {
    if (has(nat) && has(alt)) {
      return `${getExtensionSpec(nat).symbol} and ${getExtensionSpec(alt).symbol} can't be combined`;
    }
  }
  const qFormula = getQualitySpec(quality).formula;
  for (const e of extensions) {
    const interval = mod12(getExtensionSpec(e).semitones);
    if (qFormula.includes(interval)) {
      return `${getExtensionSpec(e).symbol} is already in a ${getQualitySpec(quality).label.toLowerCase()} chord`;
    }
  }
  return null;
}

export function chordSymbol(quality: ChordQuality, extensions: ChordExtension[]): string {
  const has = (e: ChordExtension) => extensions.includes(e);
  const b7 = has('Seventh');
  const maj7 = has('MajorSeventh');
  const six = has('Sixth');
  const nine = has('Ninth');
  const eleven = has('Eleventh');
  const thirteen = has('Thirteenth');

  const alterations = (['FlatNinth', 'SharpNinth', 'SharpEleventh', 'FlatThirteenth'] as ChordExtension[])
    .filter(has)
    .map((e) => getExtensionSpec(e).symbol)
    .join('');

  if (quality === 'Power') return '5';
  if (quality === 'Diminished' && six && !b7 && !maj7) return 'dim7' + alterations;

  const halfDim = quality === 'Diminished' && b7;
  const prefix =
    quality === 'Minor'
      ? 'm'
      : quality === 'Diminished'
        ? halfDim
          ? 'm'
          : 'dim'
        : quality === 'Augmented'
          ? 'aug'
          : '';

  let core = '';
  if (b7 || maj7) {
    const top = thirteen ? '13' : eleven ? '11' : nine ? '9' : '7';
    core = !maj7 ? top : quality === 'Minor' ? `(maj${top})` : `maj${top}`;
    if (six) core += '/6';
    if (halfDim) core += '♭5';
  } else {
    core = six && nine ? '6/9' : six ? '6' : '';
    if (nine && !six) core += 'add9';
    if (eleven) core += 'add11';
    if (thirteen) core += 'add13';
  }

  const sus = quality === 'Sus2' ? 'sus2' : quality === 'Sus4' ? 'sus4' : '';
  const altStr = alterations.length > 0 && !b7 && !maj7 ? 'add' + alterations : alterations;
  return prefix + core + sus + altStr;
}

export function chordName(root: number, quality: ChordQuality, extensions: ChordExtension[]): string {
  return noteName(root) + chordSymbol(quality, extensions);
}

export function chordSemitoneOffsets(quality: ChordQuality, extensions: ChordExtension[]): number[] {
  const base = getQualitySpec(quality).formula;
  const exts = extensions.map((e) => getExtensionSpec(e).semitones);
  return [...base, ...exts].sort((a, b) => a - b);
}

export function chordPitchClasses(root: number, quality: ChordQuality, extensions: ChordExtension[]): number[] {
  const seen = new Set<number>();
  const out: number[] = [];
  for (const o of chordSemitoneOffsets(quality, extensions)) {
    const pc = mod12(root + o);
    if (!seen.has(pc)) {
      seen.add(pc);
      out.push(pc);
    }
  }
  return out;
}

export function chordDegreeLabel(
  root: number,
  quality: ChordQuality,
  extensions: ChordExtension[],
  pitchClass: number
): string {
  const dist = mod12(pitchClass - root);
  for (const e of extensions) {
    const spec = getExtensionSpec(e);
    if (spec.semitones > 12 && mod12(spec.semitones) === dist) return spec.symbol;
  }
  if (quality === 'Augmented' && dist === 8) return '♯5';
  if (quality === 'Sus2' && dist === 2) return '2';
  if (quality === 'Diminished' && dist === 9 && extensions.includes('Sixth')) return '♭♭7';
  return degreeLabelFromSemitones(dist);
}

export function chordDescription(root: number, quality: ChordQuality, extensions: ChordExtension[]): string {
  const qSpec = getQualitySpec(quality);
  const notes = chordPitchClasses(root, quality, extensions).map(noteName).join(', ');
  const base = `${chordName(root, quality, extensions)}: ${notes}. ${qSpec.mood}`;
  if (extensions.length === 0) return base;
  return `${base}; ${extensions.map((e) => `${getExtensionSpec(e).symbol}: ${getExtensionSpec(e).mood}`).join('; ')}`;
}

export interface ChordPreset {
  quality: ChordQuality;
  extensions: ChordExtension[];
  symbol: string;
}

const RAW_PRESETS: [ChordQuality, ChordExtension[]][] = [
  ['Power', []],
  ['Major', ['Seventh']],
  ['Major', ['MajorSeventh']],
  ['Minor', ['Seventh']],
  ['Minor', ['MajorSeventh']],
  ['Diminished', ['Seventh']],
  ['Diminished', ['Sixth']],
  ['Augmented', ['Seventh']],
  ['Major', ['Sixth']],
  ['Minor', ['Sixth']],
  ['Major', ['Ninth']],
  ['Minor', ['Ninth']],
  ['Major', ['Sixth', 'Ninth']],
  ['Sus4', ['Seventh']],
  ['Major', ['Seventh', 'Ninth']],
  ['Major', ['MajorSeventh', 'Ninth']],
  ['Minor', ['Seventh', 'Ninth']],
  ['Major', ['Seventh', 'Ninth', 'Eleventh']],
  ['Major', ['Seventh', 'Ninth', 'Thirteenth']],
  ['Major', ['Seventh', 'FlatNinth']],
  ['Major', ['Seventh', 'SharpNinth']],
];

export const CHORD_PRESETS: ChordPreset[] = RAW_PRESETS.map(([quality, extensions]) => ({
  quality,
  extensions,
  symbol: chordSymbol(quality, extensions),
}));

// ---- Chord Recognizer for Custom Voicings ----

const EXTENSION_SETS: ChordExtension[][] = (() => {
  const all = CHORD_EXTENSIONS.map((e) => e.id);
  const sets: ChordExtension[][] = [[]];
  for (const e of all) sets.push([e]);
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      sets.push([all[i], all[j]]);
    }
  }
  return sets;
})();

export interface RecognizedChord {
  root: number;
  quality: ChordQuality;
  extensions: ChordExtension[];
  name: string;
}

export function recognizeChord(pitchClasses: number[], bass: number): RecognizedChord | null {
  const target = new Set(pitchClasses.map(mod12));
  if (target.size < 3) return null;
  const bassPc = mod12(bass);
  const otherRoots = [...target].filter((pc) => pc !== bassPc).sort((a, b) => mod12(a - bassPc) - mod12(b - bassPc));
  const roots = [bassPc, ...otherRoots];

  for (const root of roots) {
    for (const exts of EXTENSION_SETS) {
      for (const q of CHORD_QUALITIES) {
        if (validateChordExtensions(q.id, exts) !== null) continue;
        const pcs = chordPitchClasses(root, q.id, exts);
        if (pcs.length === target.size && pcs.every((p) => target.has(p))) {
          const baseName = chordName(root, q.id, exts);
          const name = root === bassPc ? baseName : `${baseName}/${noteName(bassPc)}`;
          return { root, quality: q.id, extensions: exts, name };
        }
      }
    }
  }
  return null;
}

// ---- Scales ----

export type ScaleFamily =
  | 'MajorModes'
  | 'MelodicMinorModes'
  | 'HarmonicMinorModes'
  | 'PentatonicBlues'
  | 'Symmetric'
  | 'Bebop'
  | 'World';

export const SCALE_FAMILIES: { id: ScaleFamily; label: string }[] = [
  { id: 'MajorModes', label: 'Major' },
  { id: 'PentatonicBlues', label: 'Pentatonic & blues' },
  { id: 'MelodicMinorModes', label: 'Melodic minor' },
  { id: 'HarmonicMinorModes', label: 'Harmonic minor' },
  { id: 'Symmetric', label: 'Symmetric' },
  { id: 'Bebop', label: 'Bebop' },
  { id: 'World', label: 'World' },
];

export interface ScaleSpec {
  id: string;
  family: ScaleFamily;
  name: string;
  spelling: string;
  degreeLabels: string[];
  formula: number[];
  mood: string;
}

function makeScale(id: string, family: ScaleFamily, name: string, spelling: string, mood: string): ScaleSpec {
  const degreeLabels = spelling.split(' ').filter(Boolean);
  const formula = degreeLabels.map(semitonesFromDegreeLabel);
  return { id, family, name, spelling, degreeLabels, formula, mood };
}

export const SCALES: ScaleSpec[] = [
  // Major modes
  makeScale('Major', 'MajorModes', 'major', '1 2 3 4 5 6 7', 'Bright, happy, simple'),
  makeScale('Dorian', 'MajorModes', 'dorian', '1 2 ♭3 4 5 6 ♭7', 'Cool, jazzy, hopeful minor'),
  makeScale('Phrygian', 'MajorModes', 'phrygian', '1 ♭2 ♭3 4 5 ♭6 ♭7', 'Dark, Spanish, metal'),
  makeScale('Lydian', 'MajorModes', 'lydian', '1 2 3 ♯4 5 6 7', 'Dreamy, floating, cinematic'),
  makeScale('Mixolydian', 'MajorModes', 'mixolydian', '1 2 3 4 5 6 ♭7', 'Laid-back, rock, bluesy major'),
  makeScale('NaturalMinor', 'MajorModes', 'natural minor', '1 2 ♭3 4 5 ♭6 ♭7', 'Sad, calm, reflective'),
  makeScale('Locrian', 'MajorModes', 'locrian', '1 ♭2 ♭3 4 ♭5 ♭6 ♭7', 'Unstable, eerie'),
  // Pentatonic & blues
  makeScale('MajorPentatonic', 'PentatonicBlues', 'major pentatonic', '1 2 3 5 6', 'Cheerful, country, folk'),
  makeScale('MinorPentatonic', 'PentatonicBlues', 'minor pentatonic', '1 ♭3 4 5 ♭7', 'Blues, rock, a bit sad'),
  makeScale('DominantPentatonic', 'PentatonicBlues', 'dominant pentatonic', '1 2 3 5 ♭7', 'Bluesy major, over 7 chords'),
  makeScale('MinorSixthPentatonic', 'PentatonicBlues', 'minor 6 pentatonic', '1 ♭3 4 5 6', 'Dorian flavour, soulful'),
  makeScale('Blues', 'PentatonicBlues', 'blues', '1 ♭3 4 ♭5 5 ♭7', 'Gritty, soulful, bluesy'),
  makeScale('MajorBlues', 'PentatonicBlues', 'major blues', '1 2 ♭3 3 5 6', 'Happy blues, country'),
  // Melodic minor modes
  makeScale('MelodicMinor', 'MelodicMinorModes', 'melodic minor', '1 2 ♭3 4 5 6 7', 'Smooth, jazzy minor'),
  makeScale('DorianFlat2', 'MelodicMinorModes', 'dorian ♭2', '1 ♭2 ♭3 4 5 6 ♭7', 'Dark, exotic, jazzy'),
  makeScale('LydianAugmented', 'MelodicMinorModes', 'lydian augmented', '1 2 3 ♯4 ♯5 6 7', 'Bright, strange, hovering'),
  makeScale('LydianDominant', 'MelodicMinorModes', 'lydian dominant', '1 2 3 ♯4 5 6 ♭7', 'Playful, fusion, cartoon-like'),
  makeScale('MixolydianFlat6', 'MelodicMinorModes', 'mixolydian ♭6', '1 2 3 4 5 ♭6 ♭7', 'Bittersweet, epic'),
  makeScale('LocrianNatural2', 'MelodicMinorModes', 'locrian ♮2', '1 2 ♭3 4 ♭5 ♭6 ♭7', 'Tense, for m7♭5 chords'),
  makeScale('Altered', 'MelodicMinorModes', 'altered', '1 ♭2 ♯2 3 ♭5 ♯5 ♭7', 'Maximum tension over a dominant'),
  // Harmonic minor modes
  makeScale('HarmonicMinor', 'HarmonicMinorModes', 'harmonic minor', '1 2 ♭3 4 5 ♭6 7', 'Dramatic, oriental, classical'),
  makeScale('LocrianNatural6', 'HarmonicMinorModes', 'locrian ♮6', '1 ♭2 ♭3 4 ♭5 6 ♭7', 'Dark, mysterious'),
  makeScale('IonianSharp5', 'HarmonicMinorModes', 'ionian ♯5', '1 2 3 4 ♯5 6 7', 'Bright but uneasy'),
  makeScale('DorianSharp4', 'HarmonicMinorModes', 'dorian ♯4', '1 2 ♭3 ♯4 5 6 ♭7', 'Gypsy, Eastern European'),
  makeScale('PhrygianDominant', 'HarmonicMinorModes', 'phrygian dominant', '1 ♭2 3 4 5 ♭6 ♭7', 'Flamenco, Middle Eastern, metal'),
  makeScale('LydianSharp2', 'HarmonicMinorModes', 'lydian ♯2', '1 ♯2 3 ♯4 5 6 7', 'Exotic, shimmering'),
  makeScale('Ultralocrian', 'HarmonicMinorModes', 'ultralocrian', '1 ♭2 ♭3 ♭4 ♭5 ♭6 ♭♭7', 'Very dark, for diminished chords'),
  // Symmetric
  makeScale('WholeTone', 'Symmetric', 'whole tone', '1 2 3 ♯4 ♯5 ♭7', 'Dreamy, weightless'),
  makeScale('DiminishedHalfWhole', 'Symmetric', 'diminished half-whole', '1 ♭2 ♯2 3 ♯4 5 6 ♭7', 'Tense, for 7♭9 chords'),
  makeScale('DiminishedWholeHalf', 'Symmetric', 'diminished whole-half', '1 2 ♭3 4 ♭5 ♭6 6 7', 'Suspenseful, for diminished chords'),
  makeScale('Augmented', 'Symmetric', 'augmented', '1 ♯2 3 5 ♯5 7', 'Angular, modern, sci-fi'),
  // Bebop
  makeScale('BebopMajor', 'Bebop', 'bebop major', '1 2 3 4 5 ♯5 6 7', 'Swinging major lines'),
  makeScale('BebopDominant', 'Bebop', 'bebop dominant', '1 2 3 4 5 6 ♭7 7', 'Classic jazz lines over 7 chords'),
  makeScale('BebopDorian', 'Bebop', 'bebop dorian', '1 2 ♭3 3 4 5 6 ♭7', 'Swinging minor lines'),
  // World
  makeScale('HungarianMinor', 'World', 'hungarian minor', '1 2 ♭3 ♯4 5 ♭6 7', 'Dark, gypsy, dramatic'),
  makeScale('DoubleHarmonic', 'World', 'double harmonic', '1 ♭2 3 4 5 ♭6 7', 'Arabic, Byzantine'),
  makeScale('Hirajoshi', 'World', 'hirajoshi', '1 2 ♭3 5 ♭6', 'Japanese, calm and melancholic'),
  makeScale('InSen', 'World', 'in-sen', '1 ♭2 4 5 ♭7', 'Japanese, sparse and haunting'),
];

export function getScaleSpec(id: string): ScaleSpec {
  return SCALES.find((s) => s.id === id) ?? SCALES[0];
}

export function scaleDegreeLabel(root: number, scale: ScaleSpec, pc: number): string {
  const dist = mod12(pc - root);
  const idx = scale.formula.indexOf(dist);
  return idx >= 0 ? scale.degreeLabels[idx] : degreeLabelFromSemitones(dist);
}

// ---- Intervals ----

export interface IntervalSpec {
  semitones: number;
  name: string;
  mood: string;
}

export const INTERVALS: IntervalSpec[] = [
  { semitones: 1, name: 'Minor second', mood: 'Sharp, anxious, dissonant' },
  { semitones: 2, name: 'Major second', mood: 'Mild tension, unsettled' },
  { semitones: 3, name: 'Minor third', mood: 'Minor: sad, sorrowful' },
  { semitones: 4, name: 'Major third', mood: 'Major: cheerful, bright' },
  { semitones: 5, name: 'Perfect fourth', mood: 'Solemn, powerful, anthemic' },
  { semitones: 6, name: 'Tritone', mood: 'Dissonant, tense, dangerous' },
  { semitones: 7, name: 'Perfect fifth', mood: 'Powerful, the core of heavy music' },
  { semitones: 8, name: 'Minor sixth', mood: 'Epic, dark, dramatic' },
  { semitones: 9, name: 'Major sixth', mood: 'Bright, clear, calm' },
  { semitones: 10, name: 'Minor seventh', mood: 'Wide, restless' },
  { semitones: 11, name: 'Major seventh', mood: 'Unstable, wants to resolve' },
  { semitones: 12, name: 'Octave', mood: 'Pure, stable' },
];

export function getIntervalSpec(semitones: number): IntervalSpec {
  return INTERVALS.find((i) => i.semitones === semitones) ?? INTERVALS[6];
}
