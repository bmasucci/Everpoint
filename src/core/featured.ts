import { STANDARD_MIDI } from './music';
import { NoteDuration, NoteStyle, Phrase, PhraseBar, PhraseStep, VoicingNote, nextStepId } from './phrase';

export type FeaturedKind = 'Modern' | 'Classical' | 'Traditional' | 'Exercise';

export interface FeaturedPiece {
  key: string;
  title: string;
  by: string;
  kind: FeaturedKind;
  tempo: number;
  meter: string;
  tone?: string;
  tab: string;
}

function strummed(chord: string): string {
  const parts = chord.split('+');
  const up = '^' + parts.slice(-3).join('+');
  return `q ${chord} e ${chord} q ${up} e ${up} ${chord} ${up}`;
}

function run3Nps(fret: number): string[] {
  const scalePcs = new Set([0, 2, 4, 5, 7, 9, 11]); // A natural minor
  let midi = STANDARD_MIDI[0] + fret;
  const out: string[] = [];
  for (let i = 0; i < 18; i++) {
    while (!scalePcs.has(midi % 12)) midi++;
    const strIdx = Math.floor(i / 3);
    out.push(`${6 - strIdx}.${midi - STANDARD_MIDI[strIdx]}`);
    midi++;
  }
  return out;
}

function chunkBars(notesPerBar: number, items: string[]): string {
  const bars: string[] = [];
  for (let i = 0; i < items.length; i += notesPerBar) {
    bars.push(items.slice(i, i + notesPerBar).join(' '));
  }
  return bars.join(' | ');
}

function turns(...shapes: string[]): string {
  const out: string[] = [];
  for (const s of shapes) {
    const n = s.split(' ');
    const t = [n[0], n[1], n[2], n[3], n[2], n[1]];
    out.push(...t, ...t);
  }
  return out.join(' ');
}

function funkTab(): string {
  const x = '3.7x+2.7x+1.7x';
  const ninth = (up: number) => `5.${7 + up}+4.${6 + up}+3.${7 + up}+2.${7 + up}`;
  const a13 = '4.5+3.6+2.7+1.5';
  const groove = (c: string) => `s ${c} ${x} ${x} ${c} ${x} ${x} ${c} ${x} r ${c} ${x} ${x} ${c} ${c} ${x} ${x}`;
  const answer = 's 5.7 r 5.7x 4.7 r 4.9 3.7 r 3.9 3.7h 4.9 4.7 4.5 4.7x 5.7 r';
  const slip = `s ${ninth(3)} ${x} ${x} ${ninth(3)} ${x} ${x} ${ninth(2)} ${x} ${x} ${ninth(2)} ${x} ${x} ${ninth(1)} ${x} ${ninth(1)} ${x}`;
  return (
    `[E9] ${groove(ninth(0))} | ${answer} | ${groove(ninth(0))} | ${answer} | [A13] ${groove(a13)} | ${groove(a13)} | ` +
    `[E9] ${groove(ninth(0))} | ${answer} | [G9 – F♯9 – F9] ${slip} | [E9] q. ${ninth(0)} e r h ${ninth(0)}`
  );
}

function shuffleTab(chords: string): string {
  return chords
    .split(' ')
    .map((c) => {
      const [root, next] = c === 'A' ? ['5.0', 4] : c === 'D' ? ['4.0', 3] : ['6.0', 5];
      const fifth = `${root}+${next}.2`;
      const sixth = `${root}+${next}.4`;
      return [fifth, sixth, fifth, sixth].map((g) => `qt ${g} et ${g}`).join(' ');
    })
    .join(' | ');
}

export const THRASH_RIFF_TAB = `
  [Main] e 5.3+4.5 5.5+4.7 6.0m 6.0m 5.5+4.7 6.0m 6.0m 5.3+4.5 |
  6.0m 6.0m 6.3+5.5 6.0m 6.0m 6.2+5.4 6.0m 6.0m |
  [Pass 2] 5.3+4.5 5.5+4.7 6.0m 6.0m 5.5+4.7 6.0m 6.0m 5.3+4.5 |
  6.0m 6.0m q 6.3+5.5 6.2+5.4 e 6.0m 6.0m |
  [Tail] 6.3m 6.3m 6.3+5.5 6.3m 6.2m 6.2m 6.2+5.4 6.2m |
  w 6.0+5.2+4.2
`;

export const FEATURED_PIECES: FeaturedPiece[] = [
  {
    key: 'ScaleRuns',
    title: 'Scale Runs',
    by: 'Shred: fast runs all over the neck',
    kind: 'Modern',
    tempo: 112,
    meter: '4/4',
    tone: 'DistortionElectric',
    tab: `st ${chunkBars(24, [
      ...run3Nps(3),
      ...run3Nps(5).reverse(),
      ...run3Nps(7),
      ...run3Nps(8).reverse(),
      ...run3Nps(10),
      ...run3Nps(12).reverse(),
      ...run3Nps(13).slice(0, 12),
    ])} | ${turns('2.17 1.13 1.15 1.17', '2.15 1.12 1.13 1.15')} | ${turns(
      '2.13 1.10 1.12 1.13',
      '2.12 1.8 1.10 1.12'
    )} | ${turns('2.10 1.7 1.8 1.10', '2.8 1.5 1.7 1.8')} | ${chunkBars(24, [
      ...run3Nps(5),
      '1.12',
      '1.13',
      '1.15',
      '1.12',
      '1.13',
      '1.15',
    ])} | w 1.17v`,
  },
  {
    key: 'OpenRoad',
    title: 'Open Road',
    by: 'Acoustic: picked chords, then strummed',
    kind: 'Modern',
    tempo: 88,
    meter: '4/4',
    tone: 'SteelAcoustic',
    tab: `*
      [C] e 5.3+1.0 3.0 2.1 3.0 4.2 3.0 2.1 3.0 | [G/B] 5.2+2.3 3.0 4.0 3.0 2.3 3.0 4.0 3.0 |
      [Am7] 5.0+2.1 3.0 4.2 3.0 1.0 2.1 3.0 4.2 | [Fmaj7] 4.3+2.1 3.2 1.0 2.1 3.2 1.0 2.1 3.2 |
      [C/E] 6.0+2.1 3.0 4.2 3.0 1.0 2.1 3.0 4.2 | [Dm7] 4.0+1.1 3.2 2.1 3.2 1.1 2.1 3.2 2.1 |
      [Gsus4] 6.3+2.1 4.0 3.0 2.1 1.3 2.1 3.0 4.0 | [G] 6.3+2.0 4.0 3.0 2.0 1.3 2.0 3.0 4.0 |
      [C] ${strummed('5.3+4.2+3.0+2.1+1.0')} | [G/B] ${strummed('5.2+4.0+3.0+2.3+1.3')} |
      [Am7] ${strummed('5.0+4.2+3.0+2.1+1.0')} | [Fmaj7] ${strummed('4.3+3.2+2.1+1.0')} |
      [C/E] ${strummed('6.0+5.3+4.2+3.0+2.1+1.0')} | [Dm7] ${strummed('4.0+3.2+2.1+1.1')} |
      [Gsus4] ${strummed('6.3+4.0+3.0+2.1+1.3')} | [G] ${strummed('6.3+5.2+4.0+3.0+2.3+1.3')} |
      [Cadd9] e 5.3 4.2 3.0 2.3 h 1.3 | w 5.3+4.2+3.0+2.3+1.3`,
  },
  {
    key: 'ThrashRiff',
    title: 'Thrash metal riff',
    by: 'Metal: the riff from the Technique breakdown',
    kind: 'Modern',
    tempo: 180,
    meter: '4/4',
    tone: 'DistortionElectric',
    tab: THRASH_RIFF_TAB,
  },
  {
    key: 'FunkInE',
    title: 'Funk in E',
    by: 'Funk: ninth chords, muted strings, a low answer',
    kind: 'Modern',
    tempo: 100,
    meter: '4/4',
    tone: 'CleanElectric',
    tab: funkTab(),
  },
  {
    key: 'JazzInC',
    title: 'Jazz in C',
    by: 'Jazz: ii–V–I chords and a swinging line',
    kind: 'Modern',
    tempo: 126,
    meter: '4/4',
    tone: 'CleanElectric',
    tab: `
      [Dm9] q 5.5+4.3+3.5+2.5 qt r et 5.5+4.3+3.5+2.5 h r | [G13] q 6.3+4.3+3.4+2.5 qt r et 6.3+4.3+3.4+2.5 h r |
      [Cmaj9] q 5.3+4.2+3.4+2.3 qt r et 5.3+4.2+3.4+2.3 h r | [A7♭13] q 6.5+4.5+3.6+2.6 qt r et 6.5+4.5+3.6+2.6 h r |
      [Dm9] qt 5.5 et 5.8 qt 4.7 et 3.5 qt 2.5 et 3.7 qt 3.5 et 4.7 | [G7♭9] qt 3.4 et 3.7 qt 2.6 et 1.4 qt 2.8 et 2.6 qt 3.7 et 3.4 |
      [Cmaj7] qt 3.5 et 2.5 qt 2.8 et 1.7 qt 1.5 et 2.8 qt 2.5 et 3.5 | [A7♭9] qt 3.6 et 2.5 qt 2.8 et 1.6 qt 1.5 et 2.8 qt 2.6 et 2.5 |
      [Dm9] qt 2.6 et 2.5 qt 3.7 et 3.5 qt 4.7 et 3.5 qt 3.7 et 2.6 | [G7♭9] qt 2.5 et 2.4 qt 3.7 et 3.4 qt 4.6 et 5.8 qt 5.5 et 6.7 |
      [C6/9] w 5.3+4.2+3.2+2.3+1.3`,
  },
  {
    key: 'OdeToJoy',
    title: 'Ode to Joy',
    by: 'Ludwig van Beethoven',
    kind: 'Classical',
    tempo: 108,
    meter: '4/4',
    tone: 'NylonGuitar',
    tab: `
      q 5.3+1.0 1.0 1.1 1.3 | 6.3+1.3 1.1 1.0 2.3 | 5.3+2.1 2.1 2.3 1.0 | q. 6.3+1.0 e 2.3 h 2.3 |
      q 5.3+1.0 1.0 1.1 1.3 | 6.3+1.3 1.1 1.0 2.3 | 5.3+2.1 2.1 2.3 1.0 | q. 6.3+2.3 e 2.1 h 5.3+2.1`,
  },
  {
    key: 'CanonInD',
    title: 'Canon in D (arpeggios)',
    by: 'Johann Pachelbel',
    kind: 'Classical',
    tempo: 76,
    meter: '4/4',
    tone: 'NylonGuitar',
    tab: `
      e 4.0 3.2 2.3 1.2 5.0 4.2 3.2 2.2 | 5.2 4.4 3.4 2.3 6.2 4.4 3.2 2.2 | 6.3 4.0 3.0 2.0 4.0 3.2 2.3 1.2 | 6.3 4.0 3.0 2.0 5.0 4.2 3.2 2.2 |
      w 4.0+3.2+2.3+1.2`,
  },
  {
    key: 'BourreeEMinor',
    title: 'Bourrée in E minor (theme)',
    by: 'Johann Sebastian Bach',
    kind: 'Classical',
    tempo: 120,
    meter: '4/4',
    tone: 'NylonGuitar',
    tab: `
      e 1.0 1.2 | q 1.3 e 1.2 1.0 q 2.4 e 1.0 1.2 | q 2.0 e 2.2 2.4 q 1.0 e 2.3 2.1 | q 2.0 e 3.2 3.0 q 4.4 e 3.0 3.2 | 2.0 3.2 3.0 4.4 q 4.2 e 1.0 1.2 |
      q 1.3 e 1.2 1.0 q 2.4 e 1.0 1.2 | q 2.0 e 2.2 2.4 q 1.0 e 2.3 2.1 | q 2.0 e 3.2 3.0 q. 4.4 e 3.0 | h. 3.0`,
  },
  {
    key: 'Greensleeves',
    title: 'Greensleeves',
    by: 'Traditional, England',
    kind: 'Traditional',
    tempo: 96,
    meter: '6/8',
    tone: 'NylonGuitar',
    tab: `
      e 3.2 | q 5.0+2.1 e 2.3 e. 1.0 s 1.1 e 1.0 | q 6.3+2.3 e 2.0 e. 3.0 s 3.2 e 2.0 | q 5.0+2.1 e 3.2 e. 3.2 s 3.1 e 3.2 | q 6.0+2.0 e 3.1 q 4.2 e 3.2 |
      q 5.0+2.1 e 2.3 e. 1.0 s 1.1 e 1.0 | q 6.3+2.3 e 2.0 e. 3.0 s 3.2 e 2.0 | e. 5.0+2.1 s 2.0 e 3.2 e. 6.0+3.1 s 4.4 e 3.1 | h. 5.0+3.2`,
  },
  {
    key: 'Sakura',
    title: 'Sakura Sakura',
    by: 'Traditional, Japan',
    kind: 'Traditional',
    tempo: 80,
    meter: '4/4',
    tone: 'NylonGuitar',
    tab: `
      q 3.2 3.2 h 2.0 | q 3.2 3.2 h 2.0 | q 3.2 2.0 2.1 2.0 | 3.2 e 2.0 3.2 h 4.3 |
      q 4.2 5.3 4.2 4.3 | 4.2 e 4.2 5.3 h 5.2 | q 3.2 2.0 2.1 2.0 | 3.2 e 2.0 3.2 h 4.3 | w 6.0+4.2`,
  },
  {
    key: 'Spider',
    title: 'Chromatic spider',
    by: 'Exercise: four fingers, every string',
    kind: 'Exercise',
    tempo: 80,
    meter: '4/4',
    tone: 'CleanElectric',
    tab: `
      e 6.1 6.2 6.3 6.4 5.1 5.2 5.3 5.4 | 4.1 4.2 4.3 4.4 3.1 3.2 3.3 3.4 | 2.1 2.2 2.3 2.4 1.1 1.2 1.3 1.4 |
      1.4 1.3 1.2 1.1 2.4 2.3 2.2 2.1 | 3.4 3.3 3.2 3.1 4.4 4.3 4.2 4.1 | 5.4 5.3 5.2 5.1 6.4 6.3 6.2 6.1`,
  },
  {
    key: 'PentatonicTriplets',
    title: 'Pentatonic triplets',
    by: 'Exercise: A minor pentatonic, box 1',
    kind: 'Exercise',
    tempo: 90,
    meter: '4/4',
    tone: 'OverdriveElectric',
    tab: `
      et 6.5 6.8 5.5 5.7 4.5 4.7 3.5 3.7 2.5 2.8 1.5 1.8 | 1.8 1.5 2.8 2.5 3.7 3.5 4.7 4.5 5.7 5.5 6.8 6.5 |
      6.5 6.8 5.5 6.8 5.5 5.7 5.5 5.7 4.5 5.7 4.5 4.7 | 4.5 4.7 3.5 4.7 3.5 3.7 3.5 3.7 2.5 3.7 2.5 2.8 | 2.5 2.8 1.5 2.8 1.5 1.8 h 1.5`,
  },
  {
    key: 'BluesShuffle',
    title: '12-bar blues shuffle in A',
    by: 'Exercise: rhythm with a swing',
    kind: 'Exercise',
    tempo: 104,
    meter: '4/4',
    tone: 'OverdriveElectric',
    tab: shuffleTab('A A A A D D A A E D A E') + ' | w 5.0+4.2+3.2',
  },
  {
    key: 'Gallop',
    title: 'Metal gallop in E',
    by: 'Exercise: palm mute and power chords',
    kind: 'Exercise',
    tempo: 110,
    meter: '4/4',
    tone: 'DistortionElectric',
    tab: `
      e 6.0m s 6.0m 6.0m e 6.0m s 6.0m 6.0m q 6.3+5.5 6.5+5.7 | e 6.0m s 6.0m 6.0m e 6.0m s 6.0m 6.0m q 6.7+5.9 e 6.5+5.7 6.3+5.5 |
      e 6.0m s 6.0m 6.0m e 6.0m s 6.0m 6.0m q 6.3+5.5 6.5+5.7 | e 6.0m s 6.0m 6.0m e 6.0m s 6.0m 6.0m q 6.8+5.10 6.7+5.9 |
      w 6.0+5.2+4.2`,
  },
];

export function parseFeaturedTab(piece: FeaturedPiece): Phrase {
  const [sigNum, sigDen] = piece.meter.split('/').map((n) => parseInt(n, 10));
  const ringing = piece.tab.trimStart().startsWith('*');
  const rawBars = piece.tab.replace('*', '').split('|');
  const steps: PhraseStep[] = [];
  const bars: PhraseBar[] = [];
  let currentDur: NoteDuration = { numerator: 1, denominator: 4 };

  const parseNote = (text: string): VoicingNote => {
    const match = text.match(/^(\d+)\.(\d+)([a-z]*)$/);
    if (!match) {
      return { stringIndex: 0, fret: 0, midi: STANDARD_MIDI[0] };
    }
    const strNum = parseInt(match[1], 10);
    const fret = parseInt(match[2], 10);
    const how = match[3] || '';
    const stringIndex = Math.max(0, Math.min(5, 6 - strNum));
    const midi = STANDARD_MIDI[stringIndex] + fret;
    let style: NoteStyle | undefined;
    if (ringing || how.includes('m') || how.includes('x') || how.includes('h')) {
      style = {
        letRing: ringing || undefined,
        palmMute: how.includes('m') || undefined,
        dead: how.includes('x') || undefined,
        legato: how.includes('h') || undefined,
      };
    }
    const technique = how.includes('v') ? { bendSemitones: 0, release: false, vibrato: true } : undefined;
    return { stringIndex, fret, midi, style, technique };
  };

  for (const written of rawBars) {
    let barText = written.trim();
    if (!barText) continue;
    let section: string | undefined;
    if (barText.startsWith('[')) {
      const end = barText.indexOf(']');
      if (end > 0) {
        section = barText.slice(1, end);
        barText = barText.slice(end + 1).trim();
      }
    }
    let barLen = 0;
    const tokens = barText.split(/\s+/).filter(Boolean);
    for (const token of tokens) {
      const durMatch = token.match(/^([whqes])(\.|t)?$/);
      if (durMatch) {
        const idx = 'whqes'.indexOf(durMatch[1]);
        currentDur = {
          numerator: 1,
          denominator: 1 << idx,
          dotted: durMatch[2] === '.',
          triplet: durMatch[2] === 't',
        };
        continue;
      }
      const upstroke = token.startsWith('^');
      const clean = upstroke ? token.slice(1) : token;
      const notes =
        clean === 'r'
          ? []
          : clean
              .split('+')
              .map(parseNote)
              .sort((a, b) => a.stringIndex - b.stringIndex);
      steps.push({
        id: nextStepId(),
        duration: { ...currentDur },
        notes,
        upstroke,
      });
      const v =
        (currentDur.numerator / currentDur.denominator) *
        (currentDur.dotted ? 1.5 : 1) *
        (currentDur.triplet ? 2 / 3 : 1);
      barLen += v;
    }
    const fullLen = sigNum / sigDen;
    if (Math.abs(barLen - fullLen) < 1e-4) {
      bars.push({ numerator: sigNum, denominator: sigDen, section });
    } else {
      const num16 = Math.max(1, Math.round(barLen * 16));
      bars.push({ numerator: num16, denominator: 16, section });
    }
  }

  const beatsPerBar = Math.max(2, Math.round((sigNum / sigDen) * 4));
  return {
    title: piece.title,
    tempo: piece.tempo,
    beatsPerBar,
    steps,
    bars,
  };
}
