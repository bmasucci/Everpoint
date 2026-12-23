import React, { useEffect, useRef } from 'react';
import { Tuning, noteName } from '../core/music';
import {
  Phrase,
  durationSymbol,
  durationValue,
  phraseBarStarts,
  phraseStepStarts,
  stepMarksSummary,
} from '../core/phrase';

interface PhraseTabStripProps {
  phrase: Phrase;
  tuning: Tuning;
  selectedStepIndex: number;
  playingStepIndex: number | null;
  isExploring: boolean;
  onSelectStep: (index: number) => void;
  onSelectNoteInStep?: (stepIndex: number, stringIndex: number) => void;
}

export const PhraseTabStrip: React.FC<PhraseTabStripProps> = ({
  phrase,
  tuning,
  selectedStepIndex,
  playingStepIndex,
  isExploring,
  onSelectStep,
  onSelectNoteInStep,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const stepStarts = phraseStepStarts(phrase);
  const barStarts = phraseBarStarts(phrase);

  // Auto-scroll active playing step into view
  useEffect(() => {
    if (playingStepIndex === null || !scrollRef.current) return;
    const el = scrollRef.current.querySelector(`[data-step-idx="${playingStepIndex}"]`) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
  }, [playingStepIndex]);

  const barIndexOfStep = (stepIdx: number): number => {
    const t = stepStarts[stepIdx] ?? 0;
    let b = 0;
    while (b + 1 < barStarts.length && t >= barStarts[b + 1] - 1e-6) b++;
    return b;
  };

  const isStartOfBar = (stepIdx: number): { isStart: boolean; barNum: number; section?: string } => {
    if (stepIdx === 0) {
      return { isStart: true, barNum: 1, section: phrase.bars?.[0]?.section };
    }
    const prevBar = barIndexOfStep(stepIdx - 1);
    const curBar = barIndexOfStep(stepIdx);
    if (curBar > prevBar) {
      return { isStart: true, barNum: curBar + 1, section: phrase.bars?.[curBar]?.section };
    }
    return { isStart: false, barNum: curBar + 1 };
  };

  const stringLabels = [...tuning.openStringsMidi].reverse().map((m) => noteName(m)); // high E on top

  return (
    <div
      className={`ep-glass rounded-[22px] px-3 py-2.5 transition-opacity ${
        isExploring ? 'opacity-45' : 'opacity-100'
      }`}
    >
      {phrase.steps.length === 0 ? (
        <div className="h-[116px] flex items-center justify-center text-sm text-[#8C919D]">
          Pick a duration and click the neck to add notes
        </div>
      ) : (
        <div className="flex items-stretch">
          {/* Open string labels rail on the left */}
          <div className="flex flex-col justify-between py-[22px] pr-2.5 pl-1 border-r border-white/15 shrink-0 select-none">
            {stringLabels.map((lbl, i) => (
              <span key={i} className="text-[10px] font-semibold text-[#8C919D] leading-none w-4 text-right">
                {lbl}
              </span>
            ))}
          </div>

          {/* Horizontal scrollable tab strip */}
          <div ref={scrollRef} className="flex-1 overflow-x-auto ep-scroll pb-1.5">
            <div className="inline-flex items-stretch min-w-full relative">
              {phrase.steps.map((step, idx) => {
                const val = durationValue(step.duration);
                const widthPx = Math.max(40, Math.min(130, Math.round(val * 240)));
                const isSelected = idx === selectedStepIndex;
                const isPlaying = idx === playingStepIndex;
                const barInfo = isStartOfBar(idx);
                const marks = stepMarksSummary(step, idx > 0 ? phrase.steps[idx - 1] : undefined);

                return (
                  <div
                    key={step.id}
                    data-step-idx={idx}
                    onClick={() => onSelectStep(idx)}
                    style={{ width: `${widthPx}px` }}
                    className={`relative shrink-0 cursor-pointer transition-colors group ${
                      barInfo.isStart && idx > 0 ? 'border-l border-white/25' : ''
                    }`}
                  >
                    {/* Section / bar header */}
                    <div className="h-[18px] flex items-center justify-between px-1.5 text-[10px] select-none overflow-hidden">
                      <span className={isPlaying ? 'text-[#FFB37A] font-semibold' : 'text-[#8C919D]'}>
                        {durationSymbol(step.duration)}
                      </span>
                      {barInfo.isStart && (
                        <span className="text-[9.5px] font-medium text-[#BE9BFF] truncate ml-1">
                          {barInfo.section ? barInfo.section : `B${barInfo.barNum}`}
                        </span>
                      )}
                    </div>

                    {/* 6-string tab body */}
                    <div
                      className={`relative h-[96px] mx-[2px] rounded-xl border transition-all ${
                        isPlaying
                          ? 'bg-[#5B7CFF]/28 border-[#7C9BFF] shadow-[0_0_16px_rgba(91,124,255,0.45)]'
                          : isSelected
                            ? 'bg-[#5B7CFF]/16 border-[#5B7CFF]/70'
                            : 'bg-white/[0.025] border-white/[0.05] group-hover:bg-white/[0.06]'
                      }`}
                    >
                      {/* 6 horizontal staff lines */}
                      {[0, 1, 2, 3, 4, 5].map((row) => (
                        <div
                          key={row}
                          style={{ top: `${10 + row * 15.2}px` }}
                          className="absolute left-0 right-0 h-[1px] bg-white/[0.11] pointer-events-none"
                        />
                      ))}

                      {/* Rest or Tie label */}
                      {step.notes.length === 0 && (
                        <div className="absolute inset-0 flex items-center justify-center text-[11px] text-[#8C919D] italic">
                          rest
                        </div>
                      )}

                      {step.tied && step.notes.length > 0 && (
                        <div className="absolute inset-0 flex items-center justify-center text-[11px] text-[#FFB37A]/80 font-medium">
                          ⌢
                        </div>
                      )}

                      {/* Fret number badges */}
                      {!step.tied &&
                        step.notes.map((n) => {
                          const visualRow = 5 - n.stringIndex; // high E on top
                          const topPx = 10 + visualRow * 15.2;
                          const label = n.style?.dead
                            ? 'x'
                            : n.style?.harmonic === 'Natural'
                              ? `<${n.fret}>`
                              : n.style?.harmonic && n.style.harmonic !== 'None'
                                ? `[${n.fret}]`
                                : String(n.fret);
                          return (
                            <button
                              key={n.stringIndex}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectStep(idx);
                                onSelectNoteInStep?.(idx, n.stringIndex);
                              }}
                              style={{ top: `${topPx}px` }}
                              className={`absolute left-1/2 -translate-x-1/2 -translate-y-1/2 min-w-[20px] h-[16px] px-1 rounded-[5px] text-[10.5px] font-bold leading-none flex items-center justify-center transition-transform hover:scale-110 ${
                                isPlaying
                                  ? 'bg-[#FFB37A] text-[#0B0C10]'
                                  : 'bg-[#101219] text-[#ECEEF3] border border-white/15'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                    </div>

                    {/* Technique marks footer */}
                    <div className="h-[14px] flex items-center justify-center px-1 overflow-hidden">
                      {marks.length > 0 && (
                        <span className="text-[9px] font-medium text-[#FFB37A]/90 truncate">
                          {marks.join(' ')}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
