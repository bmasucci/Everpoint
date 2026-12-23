import React, { useState } from 'react';
import { TECHNIQUE_TOPICS, TechniqueTopic } from '../data/technique';

interface TechniqueViewProps {
  onOpenFeaturedRiff: (featuredKey: string) => void;
}

function renderInlineBold(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

interface ParsedBlock {
  type: 'h1' | 'h2' | 'p' | 'ol' | 'figure';
  text?: string;
  items?: string[];
  image?: string;
  captions?: { kind: '+' | '-' | '~'; text: string }[];
}

function parseTechniqueMarkup(markup: string): ParsedBlock[] {
  const lines = markup.split('\n');
  const blocks: ParsedBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i].trim();
    if (!raw) {
      i++;
      continue;
    }

    if (raw.startsWith('# ')) {
      blocks.push({ type: 'h1', text: raw.slice(2) });
      i++;
      continue;
    }

    if (raw.startsWith('## ')) {
      blocks.push({ type: 'h2', text: raw.slice(3) });
      i++;
      continue;
    }

    if (raw.startsWith('![')) {
      const match = raw.match(/^!\[([^\]]+)\]/);
      const image = match ? match[1] : '';
      const captions: { kind: '+' | '-' | '~'; text: string }[] = [];
      i++;
      while (i < lines.length) {
        const next = lines[i].trim();
        if (next.startsWith('+ ')) {
          captions.push({ kind: '+', text: next.slice(2) });
          i++;
        } else if (next.startsWith('- ')) {
          captions.push({ kind: '-', text: next.slice(2) });
          i++;
        } else if (next.startsWith('~ ')) {
          captions.push({ kind: '~', text: next.slice(2) });
          i++;
        } else {
          break;
        }
      }
      blocks.push({ type: 'figure', image, captions });
      continue;
    }

    if (/^\d+\.\s/.test(raw)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    blocks.push({ type: 'p', text: raw });
    i++;
  }

  return blocks;
}

export const TechniqueView: React.FC<TechniqueViewProps> = ({ onOpenFeaturedRiff }) => {
  const [selectedSlug, setSelectedSlug] = useState<string>(TECHNIQUE_TOPICS[0].slug);
  const guideTopics = TECHNIQUE_TOPICS.filter((t) => !t.isRiff);
  const riffTopics = TECHNIQUE_TOPICS.filter((t) => t.isRiff);
  const current: TechniqueTopic =
    TECHNIQUE_TOPICS.find((t) => t.slug === selectedSlug) ?? TECHNIQUE_TOPICS[0];
  const blocks = parseTechniqueMarkup(current.markup);

  return (
    <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-3 items-start">
      {/* Left topics rail */}
      <aside className="ep-glass rounded-[22px] p-3 flex flex-col gap-3">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-[#8C919D] px-2.5 mb-1.5 font-medium">
            Guide
          </div>
          <div className="flex flex-col gap-1">
            {guideTopics.map((topic) => {
              const active = topic.slug === current.slug;
              return (
                <button
                  key={topic.slug}
                  type="button"
                  onClick={() => setSelectedSlug(topic.slug)}
                  className={`w-full text-left px-2.5 py-2 rounded-xl flex items-start gap-2.5 transition-all border ${
                    active
                      ? 'bg-gradient-to-br from-[#FFB37A]/16 via-[#FF8FB8]/12 to-[#BE9BFF]/10 border-[#FFB37A]/55 text-white'
                      : 'border-transparent text-[#D6D9E2] hover:bg-white/[0.07]'
                  }`}
                >
                  <span className="ep-parts-text text-xs font-bold mt-0.5 shrink-0">{topic.number}</span>
                  <span className="text-[13.5px] leading-snug font-medium">{topic.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-white/10 pt-2.5">
          <div className="text-[11px] uppercase tracking-wider text-[#8C919D] px-2.5 mb-1.5 font-medium">
            Riff Breakdowns
          </div>
          <div className="flex flex-col gap-1">
            {riffTopics.map((topic) => {
              const active = topic.slug === current.slug;
              return (
                <button
                  key={topic.slug}
                  type="button"
                  onClick={() => setSelectedSlug(topic.slug)}
                  className={`w-full text-left px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 transition-all border ${
                    active
                      ? 'bg-gradient-to-br from-[#FFB37A]/16 via-[#FF8FB8]/12 to-[#BE9BFF]/10 border-[#FFB37A]/55 text-white'
                      : 'border-transparent text-[#D6D9E2] hover:bg-white/[0.07]'
                  }`}
                >
                  <span className="text-[13.5px] font-medium">{topic.title}</span>
                  {topic.isNew && (
                    <span className="text-[10px] font-bold ep-parts-text uppercase tracking-wide">New</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Right article view */}
      <article className="ep-glass rounded-[22px] px-6 py-5 md:px-8 md:py-6 max-h-[calc(100vh-140px)] overflow-y-auto ep-scroll">
        <div className="max-w-3xl space-y-4">
          {current.featuredKey && (
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
              <p className="text-sm text-[#8C919D]">
                Interactive tab ready — play it, slow it down, and see every note on the neck.
              </p>
              <button
                type="button"
                onClick={() => onOpenFeaturedRiff(current.featuredKey!)}
                className="ep-parts-gradient text-[#0B0C10] font-semibold text-sm px-4 py-2 rounded-xl hover:opacity-90 transition-opacity cursor-pointer"
              >
                Open in the editor
              </button>
            </div>
          )}

          {blocks.map((block, idx) => {
            if (block.type === 'h1') {
              return (
                <h1 key={idx} className="text-2xl font-semibold text-white tracking-tight pt-1">
                  {block.text}
                </h1>
              );
            }
            if (block.type === 'h2') {
              return (
                <h2 key={idx} className="text-lg font-semibold text-[#E2E6F3] pt-2">
                  {block.text}
                </h2>
              );
            }
            if (block.type === 'p') {
              return (
                <p key={idx} className="text-[15px] leading-relaxed text-[#D4D8E2]">
                  {renderInlineBold(block.text ?? '')}
                </p>
              );
            }
            if (block.type === 'ol') {
              return (
                <ol key={idx} className="list-decimal pl-5 space-y-2 text-[15px] leading-relaxed text-[#D4D8E2]">
                  {block.items?.map((item, j) => (
                    <li key={j}>{renderInlineBold(item)}</li>
                  ))}
                </ol>
              );
            }
            if (block.type === 'figure') {
              return (
                <div
                  key={idx}
                  className="rounded-2xl overflow-hidden bg-white/[0.03] border border-white/10 my-3"
                >
                  <img
                    src={`/assets/${block.image}.jpg`}
                    alt={block.image}
                    className="w-full max-h-[380px] object-cover block"
                    loading="lazy"
                  />
                  {block.captions && block.captions.length > 0 && (
                    <div className="p-3.5 space-y-1.5 border-t border-white/10 bg-[#0B0C10]/60">
                      {block.captions.map((c, j) => (
                        <div key={j} className="flex items-start gap-2 text-[13.5px] leading-snug">
                          {c.kind === '+' && <span className="text-emerald-400 font-bold shrink-0">+</span>}
                          {c.kind === '-' && <span className="text-rose-400 font-bold shrink-0">−</span>}
                          <span
                            className={
                              c.kind === '+'
                                ? 'text-emerald-100/90'
                                : c.kind === '-'
                                  ? 'text-rose-100/90'
                                  : 'text-[#B5BAC7]'
                            }
                          >
                            {c.text}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            }
            return null;
          })}
        </div>
      </article>
    </div>
  );
};
