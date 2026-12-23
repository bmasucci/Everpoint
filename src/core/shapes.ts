import {
  ChordExtension,
  ChordQuality,
  ScaleSpec,
  Tuning,
  chordDegreeLabel,
  chordPitchClasses,
  degreeLabelFromSemitones,
  degreeNumberFromLabel,
  getScaleSpec,
  mod12,
  noteName,
  scaleDegreeLabel,
} from './music';

export interface FretDot {
  stringIndex: number; // 0 = low E (6th string) ... 5 = high E (1st string)
  fret: number;
  pitchClass: number;
  midi: number;
  label: string;
  degreeLabel: string;
  degree: number; // 1..7 for color slot
  isGhost?: boolean;
  finger?: string;
}

export interface ShapeOption {
  id: string;
  label: string;
  hint: string;
}

export interface NeckGeometry {
  fretLines: number[];
  topAtNut: number;
  topAtEnd: number;
  bottomAtNut: number;
  bottomAtEnd: number;
  stringInset: number;
}

// Calibrated from tools/measure_neck.py for public/assets/fretboard.webp (2172x254, nut at 35.5px, 24 frets)
export const NECK_GEOMETRY: NeckGeometry = {
  fretLines: [
    0.0163, 0.0852, 0.1510, 0.2171, 0.2762, 0.3343, 0.3863, 0.4392, 0.4876, 0.5348, 0.5785, 0.6206, 0.6602,
    0.6966, 0.7314, 0.7647, 0.7960, 0.8248, 0.8527, 0.8791, 0.9038, 0.9277, 0.9503, 0.9719, 0.9915,
  ],
  topAtNut: 0.0666,
  topAtEnd: 0.0,
  bottomAtNut: 0.9233,
  bottomAtEnd: 1.0,
  stringInset: 0.075,
};

export const DEFAULT_DEGREE_COLORS = [
  '#D9463F', // 1 (root)
  '#E07A35', // 2
  '#D6B23A', // 3
  '#3E9E5F', // 4
  '#2E9FC4', // 5
  '#4C63E8', // 6
  '#8A55D9', // 7
];

export const COLOR_PALETTE = [
  '#D9463F', '#E06D3B', '#E07A35', '#D6B23A', '#8AB83D', '#3E9E5F',
  '#29A38A', '#2E9FC4', '#3B82F6', '#4C63E8', '#6B5CE7', '#8A55D9',
  '#B84CD9', '#D94C9A', '#E86A82', '#94A3B8', '#CBD5E1', '#F8FAFC',
];

function lowestFret(tuning: Tuning, stringIndex: number, pitchClass: number): number {
  return mod12(pitchClass - tuning.openStringsMidi[stringIndex]);
}

function makeDot(
  tuning: Tuning,
  stringIndex: number,
  fret: number,
  degreeLabel: string,
  showDegrees: boolean
): FretDot {
  const midi = tuning.openStringsMidi[stringIndex] + fret;
  const pc = mod12(midi);
  return {
    stringIndex,
    fret,
    pitchClass: pc,
    midi,
    label: showDegrees ? degreeLabel : noteName(pc),
    degreeLabel,
    degree: degreeNumberFromLabel(degreeLabel),
  };
}

export function allNeckPositions(
  tuning: Tuning,
  fretCount: number,
  pitchClasses: number[],
  getDegree: (pc: number) => string,
  showDegrees: boolean
): FretDot[] {
  const pcSet = new Set(pitchClasses.map(mod12));
  const dots: FretDot[] = [];
  for (let s = 0; s < tuning.openStringsMidi.length; s++) {
    for (let f = 0; f <= fretCount; f++) {
      const midi = tuning.openStringsMidi[s] + f;
      const pc = mod12(midi);
      if (pcSet.has(pc)) {
        dots.push(makeDot(tuning, s, f, getDegree(pc), showDegrees));
      }
    }
  }
  return dots;
}

export function scaleShapeOptions(scale: ScaleSpec): { title: string; options: ShapeOption[] } {
  if (scale.id === 'Blues' || scale.id === 'MajorBlues') {
    return {
      title: 'Box',
      options: [0, 1, 2, 3, 4].map((i) => ({
        id: `blues-${i}`,
        label: String(i + 1),
        hint: `Box ${i + 1} with the blue note`,
      })),
    };
  }
  if (scale.formula.length === 5) {
    return {
      title: 'Box',
      options: [0, 1, 2, 3, 4].map((i) => ({
        id: `nps-2-${i}`,
        label: String(i + 1),
        hint: `Pattern ${i + 1}: starts on scale degree ${i + 1} on the 6th string, 2 notes per string`,
      })),
    };
  }
  return {
    title: '3NPS pattern',
    options: scale.formula.map((_, i) => ({
      id: `nps-3-${i}`,
      label: String(i + 1),
      hint: `Pattern ${i + 1}: starts on scale degree ${i + 1} on the 6th string, 3 notes per string`,
    })),
  };
}

export function rootStringShapeOptions(): { title: string; options: ShapeOption[] } {
  const names = ['6th string', '5th string', '4th string', '3rd string'];
  return {
    title: 'Root on',
    options: [0, 1, 2, 3].map((s) => ({
      id: `root-${s}`,
      label: names[s],
      hint: `Root on the ${names[s]}, only the notes within a few frets of it`,
    })),
  };
}

function buildNpsPositions(
  tuning: Tuning,
  fretCount: number,
  root: number,
  scale: ScaleSpec,
  startDegree: number,
  notesPerString: number,
  showDegrees: boolean
): FretDot[] {
  const formula = scale.formula;
  const n = formula.length;
  const k = startDegree % n;
  const startMidi = tuning.openStringsMidi[0] + lowestFret(tuning, 0, root + formula[k]);

  const build = (baseStart: number) => {
    const rootMidi = baseStart - formula[k];
    const tone = (i: number) => rootMidi + formula[(k + i) % n] + 12 * Math.floor((k + i) / n);
    const out: { s: number; f: number }[] = [];
    for (let s = 0; s < tuning.openStringsMidi.length; s++) {
      for (let j = 0; j < notesPerString; j++) {
        const midi = tone(s * notesPerString + j);
        out.push({ s, f: midi - tuning.openStringsMidi[s] });
      }
    }
    return out;
  };

  let raw = build(startMidi);
  if (raw.some((p) => p.f < 0)) raw = build(startMidi + 12);

  return raw
    .filter((p) => p.f >= 0 && p.f <= fretCount)
    .map((p) => {
      const pc = mod12(tuning.openStringsMidi[p.s] + p.f);
      return makeDot(tuning, p.s, p.f, scaleDegreeLabel(root, scale, pc), showDegrees);
    });
}

export function scaleShapePositions(
  tuning: Tuning,
  fretCount: number,
  root: number,
  scale: ScaleSpec,
  shapeIndex: number,
  showDegrees: boolean
): FretDot[] {
  if (scale.id === 'Blues' || scale.id === 'MajorBlues') {
    const baseScale = getScaleSpec(scale.id === 'Blues' ? 'MinorPentatonic' : 'MajorPentatonic');
    const blueOffset = scale.id === 'Blues' ? 6 : 3;
    const bluePc = mod12(root + blueOffset);
    const boxDots = buildNpsPositions(tuning, fretCount, root, baseScale, shapeIndex, 2, showDegrees);
    const result = [...boxDots];
    const seen = new Set(result.map((d) => `${d.stringIndex}:${d.fret}`));

    for (let s = 0; s < tuning.openStringsMidi.length; s++) {
      const onStr = boxDots.filter((d) => d.stringIndex === s);
      if (onStr.length === 0) continue;
      const low = Math.min(...onStr.map((d) => d.fret));
      const high = Math.min(fretCount, Math.max(...onStr.map((d) => d.fret)) + 1);
      for (let f = low; f <= high; f++) {
        const pc = mod12(tuning.openStringsMidi[s] + f);
        if (pc === bluePc && !seen.has(`${s}:${f}`)) {
          seen.add(`${s}:${f}`);
          result.push(makeDot(tuning, s, f, scaleDegreeLabel(root, scale, pc), showDegrees));
        }
      }
    }
    return result.sort((a, b) => a.stringIndex - b.stringIndex || a.fret - b.fret);
  }

  const nps = scale.formula.length === 5 ? 2 : 3;
  return buildNpsPositions(tuning, fretCount, root, scale, shapeIndex, nps, showDegrees);
}

export function chordShapePositions(
  tuning: Tuning,
  fretCount: number,
  root: number,
  quality: ChordQuality,
  extensions: ChordExtension[],
  rootString: number,
  showDegrees: boolean
): FretDot[] {
  const sIdx = Math.min(rootString, tuning.openStringsMidi.length - 1);
  if (quality === 'Power' && sIdx + 2 < tuning.openStringsMidi.length) {
    const rootMidi = tuning.openStringsMidi[sIdx] + lowestFret(tuning, sIdx, root);
    const offsets = [
      { s: sIdx, midi: rootMidi },
      { s: sIdx + 1, midi: rootMidi + 7 },
      { s: sIdx + 2, midi: rootMidi + 12 },
    ];
    return offsets
      .map(({ s, midi }) => ({ s, f: midi - tuning.openStringsMidi[s] }))
      .filter((p) => p.f >= 0 && p.f <= fretCount)
      .map((p) => {
        const pc = mod12(tuning.openStringsMidi[p.s] + p.f);
        return makeDot(tuning, p.s, p.f, chordDegreeLabel(root, quality, extensions, pc), showDegrees);
      });
  }

  const rootFret = lowestFret(tuning, sIdx, root);
  const low = Math.max(0, rootFret - 1);
  const high = Math.min(fretCount, rootFret + 2);
  const pcs = new Set(chordPitchClasses(root, quality, extensions));
  const out: FretDot[] = [];
  for (let s = sIdx; s < tuning.openStringsMidi.length; s++) {
    for (let f = low; f <= high; f++) {
      const pc = mod12(tuning.openStringsMidi[s] + f);
      if (pcs.has(pc) && (s !== sIdx || f >= rootFret)) {
        out.push(makeDot(tuning, s, f, chordDegreeLabel(root, quality, extensions, pc), showDegrees));
      }
    }
  }
  return out;
}

export function intervalShapePositions(
  tuning: Tuning,
  fretCount: number,
  root: number,
  semitones: number,
  rootString: number,
  showDegrees: boolean
): FretDot[] {
  const reach = 5;
  const sIdx = Math.min(rootString, tuning.openStringsMidi.length - 1);
  const lowest = lowestFret(tuning, sIdx, root);
  for (const rootFret of [lowest, lowest + 12]) {
    if (rootFret > fretCount) continue;
    const midi = tuning.openStringsMidi[sIdx] + rootFret + semitones;
    const candidates: { s: number; f: number }[] = [];
    for (let s = 0; s < tuning.openStringsMidi.length; s++) {
      if (s === sIdx) continue;
      const f = midi - tuning.openStringsMidi[s];
      if (f >= 0 && f <= fretCount) candidates.push({ s, f });
    }
    const above = candidates
      .filter((c) => c.s > sIdx && Math.abs(c.f - rootFret) <= reach)
      .sort((a, b) => Math.abs(a.f - rootFret) - Math.abs(b.f - rootFret) || a.s - b.s);
    const chosen = above[0] ?? (rootFret === 0 ? candidates.filter((c) => c.s < sIdx && c.f <= 12).sort((a, b) => a.f - b.f)[0] : undefined);
    if (chosen) {
      const rootDot = makeDot(tuning, sIdx, rootFret, '1', showDegrees);
      const topDot = makeDot(tuning, chosen.s, chosen.f, degreeLabelFromSemitones(semitones), showDegrees);
      return [rootDot, topDot].sort((a, b) => a.stringIndex - b.stringIndex);
    }
  }
  return [makeDot(tuning, sIdx, lowest, '1', showDegrees)];
}

/** Pick one playable note per string from a chord shape (used by "Edit as custom" and chord playback). */
export function shapeToVoicingNotes(dots: FretDot[]): FretDot[] {
  const byString = new Map<number, FretDot[]>();
  for (const d of dots) {
    const arr = byString.get(d.stringIndex) ?? [];
    arr.push(d);
    byString.set(d.stringIndex, arr);
  }
  const picked: FretDot[] = [];
  for (const [, list] of [...byString.entries()].sort((a, b) => a[0] - b[0])) {
    // Prefer the lowest fret on each string (or root if present)
    list.sort((a, b) => a.fret - b.fret);
    picked.push(list[0]);
  }
  return picked;
}
