import { ChordExtension, ChordQuality, STANDARD_MIDI } from './music';
import { Phrase, VoicingNote } from './phrase';
import { DEFAULT_DEGREE_COLORS } from './shapes';
import { ToneId } from '../audio/synth';

export type SavedItemKind = 'phrase' | 'chord' | 'scale' | 'interval' | 'voicing';

export interface SavedItem {
  id: string;
  name: string;
  kind: SavedItemKind;
  createdAt: string;
  tone?: ToneId;
  tuningMidi?: number[];
  root?: number;
  chordQuality?: ChordQuality;
  chordExtensions?: ChordExtension[];
  scaleId?: string;
  intervalSemitones?: number;
  voicingNotes?: VoicingNote[];
  phrase?: Phrase;
}

export interface UserPreferences {
  tone: ToneId;
  volume: number;
  visibleFrets: number;
  degreeColors: string[];
  showDegrees: boolean;
  coloredStrings: boolean;
  flipNeck: boolean;
  showGhosts: boolean;
  tuningOffsets: number[];
  bpm: number;
  meter: number; // 4, 3, 0
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  tone: 'DistortionElectric',
  volume: 80,
  visibleFrets: 24,
  degreeColors: [...DEFAULT_DEGREE_COLORS],
  showDegrees: false,
  coloredStrings: true,
  flipNeck: false,
  showGhosts: true,
  tuningOffsets: [0, 0, 0, 0, 0, 0],
  bpm: 112,
  meter: 4,
};

const PREFS_KEY = 'everpoint.prefs.v1';
const LIBRARY_KEY = 'everpoint.library.v1';

export function loadPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      degreeColors:
        Array.isArray(parsed.degreeColors) && parsed.degreeColors.length === 7
          ? parsed.degreeColors
          : [...DEFAULT_DEGREE_COLORS],
      tuningOffsets:
        Array.isArray(parsed.tuningOffsets) && parsed.tuningOffsets.length === STANDARD_MIDI.length
          ? parsed.tuningOffsets
          : [0, 0, 0, 0, 0, 0],
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(prefs: UserPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function loadLibrary(): SavedItem[] {
  try {
    const raw = localStorage.getItem(LIBRARY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedItem[]) : [];
  } catch {
    return [];
  }
}

export function saveLibrary(items: SavedItem[]): void {
  try {
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}
