import { frequencyOfMidi } from '../core/music';
import { Phrase, phraseStepSeconds } from '../core/phrase';
import { ToneId, processToneMix, synthesizePluck } from './synth';

export function renderPhraseToWavBlob(phrase: Phrase, toneId: ToneId, speedPercent = 100): Blob {
  const sampleRate = 44100;
  const effectiveBpm = Math.max(20, (phrase.tempo * speedPercent) / 100);
  const strumSamples = Math.floor(sampleRate * 0.015);

  interface Scheduled {
    startSample: number;
    samples: Float32Array;
  }

  const events: Scheduled[] = [];
  let cursorSec = 0;

  for (let i = 0; i < phrase.steps.length; i++) {
    const step = phrase.steps[i];
    const stepSec = phraseStepSeconds(step, effectiveBpm);
    if (!step.tied && step.notes.length > 0) {
      let holdSec = stepSec;
      let j = i;
      while (j + 1 < phrase.steps.length && phrase.steps[j + 1].tied) {
        j++;
        holdSec += phraseStepSeconds(phrase.steps[j], effectiveBpm);
      }
      const ordered = step.upstroke
        ? [...step.notes].sort((a, b) => b.stringIndex - a.stringIndex)
        : [...step.notes].sort((a, b) => a.stringIndex - b.stringIndex);

      ordered.forEach((n, idx) => {
        const rendered = synthesizePluck(
          {
            frequency: frequencyOfMidi(n.midi),
            toneId,
            durationSec: holdSec,
            style: n.style,
            technique: n.technique,
          },
          sampleRate
        );
        events.push({
          startSample: Math.floor(cursorSec * sampleRate) + idx * strumSamples,
          samples: rendered,
        });
      });
    }
    cursorSec += stepSec;
  }

  const tail = Math.floor(sampleRate * 1.2);
  const totalSamples = Math.max(
    Math.floor(cursorSec * sampleRate) + tail,
    events.reduce((m, e) => Math.max(m, e.startSample + e.samples.length), 0)
  );
  const mix = new Float32Array(totalSamples);
  for (const ev of events) {
    for (let i = 0; i < ev.samples.length; i++) {
      mix[ev.startSample + i] += ev.samples[i];
    }
  }

  processToneMix(mix, sampleRate, toneId);

  // Encode 16-bit PCM mono WAV
  const dataBytes = mix.length * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < mix.length; i++) {
    const clamped = Math.max(-1, Math.min(1, mix[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
