import { Tuning, noteName } from './music';
import { Phrase, VoicingNote, phraseBarStarts, phraseStepStarts } from './phrase';

function fretText(note: VoicingNote): string {
  if (!note.style?.harmonic || note.style.harmonic === 'None') return String(note.fret);
  return note.style.harmonic === 'Natural' ? `<${note.fret}>` : `[${note.fret}]`;
}

export function exportPhraseAsTextTab(phrase: Phrase, tuning: Tuning, barsPerRow = 4): string {
  const stringNames = tuning.openStringsMidi.map((m) => noteName(m));
  const strings = stringNames.length;
  const linesOut: string[] = [];
  if (phrase.title) {
    linesOut.push(phrase.title, '');
  }
  linesOut.push(`${phrase.tempo} BPM`, '');

  const barStarts = phraseBarStarts(phrase);
  const stepStarts = phraseStepStarts(phrase);
  const bars: string[][][] = [];
  let barIdx = -1;

  for (let i = 0; i < phrase.steps.length; i++) {
    let targetBar = 0;
    while (targetBar + 1 < barStarts.length && stepStarts[i] >= barStarts[targetBar + 1] - 1e-9) {
      targetBar++;
    }
    while (barIdx < targetBar) {
      bars.push([]);
      barIdx++;
    }
    const step = phrase.steps[i];
    const prev = i > 0 ? phrase.steps[i - 1] : undefined;
    const cell: string[] = new Array(strings).fill('');
    if (!step.tied) {
      for (const note of step.notes) {
        if (note.stringIndex >= strings) continue;
        if (note.style?.dead) {
          cell[note.stringIndex] = 'x';
        } else {
          let pre = '';
          if (note.style?.slideFrom && note.style.slideFrom < 0) pre = '/';
          else if (note.style?.slideFrom && note.style.slideFrom > 0) pre = '\\';
          else if (note.style?.legato) {
            const p = prev?.notes.find((x) => x.stringIndex === note.stringIndex);
            pre = p && p.fret > note.fret ? 'p' : 'h';
          }
          const bend = note.technique && note.technique.bendSemitones > 0 ? 'b' : '';
          const post =
            note.style?.slideOut && note.style.slideOut < 0
              ? '\\'
              : note.style?.slideOut && note.style.slideOut > 0
                ? '/'
                : '';
          cell[note.stringIndex] = `${pre}${fretText(note)}${bend}${post}`;
        }
      }
    }
    bars[bars.length - 1].push(cell);
  }

  const nameWidth = Math.max(...stringNames.map((n) => n.length));
  for (let row = 0; row < bars.length; row += barsPerRow) {
    const rowLines = stringNames.map((n) => n.padEnd(nameWidth, ' ') + '|');
    for (const barCells of bars.slice(row, row + barsPerRow)) {
      for (const cell of barCells) {
        const w = Math.max(1, ...cell.map((c) => c.length)) + 1;
        for (let s = 0; s < strings; s++) {
          rowLines[s] += '-' + cell[s].padEnd(w - 1, '-');
        }
      }
      for (let s = 0; s < strings; s++) rowLines[s] += '-|';
    }
    for (let s = strings - 1; s >= 0; s--) {
      linesOut.push(rowLines[s]);
    }
    linesOut.push('');
  }
  return linesOut.join('\n');
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
