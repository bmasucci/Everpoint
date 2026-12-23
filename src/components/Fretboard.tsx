import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Tuning, mod12, noteName } from '../core/music';
import { Articulation, articulationShiftAt } from '../core/phrase';
import { FretDot, NECK_GEOMETRY } from '../core/shapes';

export interface SoundingEvent {
  serial: number;
  notes: {
    stringIndex: number;
    fret: number;
    degree?: number;
    technique?: Articulation;
  }[];
  noteSeconds?: number;
}

interface FretboardProps {
  tuning: Tuning;
  visibleFrets: number;
  dots: FretDot[];
  degreeColors: string[];
  coloredStrings: boolean;
  flipNeck: boolean;
  sounding: SoundingEvent | null;
  onFretClick: (stringIndex: number, fret: number) => void;
  onFretContextMenu?: (stringIndex: number, fret: number, clientX: number, clientY: number) => void;
}

const SINGLE_INLAYS = new Set([3, 5, 7, 9, 15, 17, 19, 21]);
const DOUBLE_INLAYS = new Set([12, 24]);

export const Fretboard: React.FC<FretboardProps> = ({
  tuning,
  visibleFrets,
  dots,
  degreeColors,
  coloredStrings,
  flipNeck,
  sounding,
  onFretClick,
  onFretContextMenu,
}) => {
  const [ringProgress, setRingProgress] = useState(0); // 1 -> 0 over 1.6s
  const [ringElapsed, setRingElapsed] = useState(0);
  const rafRef = useRef<number | null>(null);
  const ringStartRef = useRef<number>(0);

  useEffect(() => {
    if (!sounding) return;
    ringStartRef.current = performance.now();
    const duration = Math.max(1.4, (sounding.noteSeconds ?? 0.6) + 0.8);

    const tick = (now: number) => {
      const elapsed = (now - ringStartRef.current) / 1000;
      if (elapsed >= duration) {
        setRingProgress(0);
        setRingElapsed(0);
        rafRef.current = null;
        return;
      }
      setRingElapsed(elapsed);
      setRingProgress(Math.max(0, 1 - elapsed / duration));
      rafRef.current = requestAnimationFrame(tick);
    };

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [sounding]);

  const fretCount = Math.max(15, Math.min(24, visibleFrets));
  const cropEnd =
    fretCount >= NECK_GEOMETRY.fretLines.length - 1
      ? 1.0
      : (NECK_GEOMETRY.fretLines[fretCount] + NECK_GEOMETRY.fretLines[fretCount + 1]) / 2;

  // Logical coordinate system for crisp responsive SVG scaling
  const openZone = 54;
  const neckW = 1360;
  const totalW = openZone + neckW + 8;
  const padTop = 10;
  const neckH = 196;
  const padBottom = 30;
  const totalH = padTop + neckH + padBottom;

  const fretX = (fret: number): number => {
    const frac = NECK_GEOMETRY.fretLines[Math.min(fret, NECK_GEOMETRY.fretLines.length - 1)] / cropEnd;
    return openZone + frac * neckW;
  };

  const dotX = (fret: number): number => {
    if (fret === 0) return openZone * 0.44;
    return (fretX(fret - 1) + fretX(fret)) / 2;
  };

  // String Y at normalized x along the cropped neck (0..1)
  const stringYAt = (stringIndex: number, normX: number): number => {
    const origNorm = Math.min(1, Math.max(0, normX * cropEnd));
    const top = NECK_GEOMETRY.topAtNut + (NECK_GEOMETRY.topAtEnd - NECK_GEOMETRY.topAtNut) * origNorm;
    const bottom = NECK_GEOMETRY.bottomAtNut + (NECK_GEOMETRY.bottomAtEnd - NECK_GEOMETRY.bottomAtNut) * origNorm;
    const span = bottom - top;
    const inset = NECK_GEOMETRY.stringInset * span;
    const visualIndex = flipNeck ? stringIndex : 5 - stringIndex; // 0 = top of neck, 5 = bottom
    const frac = visualIndex / 5;
    return padTop + (top + inset + frac * (span - 2 * inset)) * neckH;
  };

  const openDotsByString = useMemo(() => {
    const map = new Map<number, FretDot>();
    for (const d of dots) {
      if (d.fret === 0 && !d.isGhost) map.set(d.stringIndex, d);
    }
    return map;
  }, [dots]);

  const soundingByString = useMemo(() => {
    const map = new Map<number, { fret: number; degree?: number; technique?: Articulation }>();
    if (!sounding || ringProgress <= 0) return map;
    for (const n of sounding.notes) {
      map.set(n.stringIndex, n);
    }
    return map;
  }, [sounding, ringProgress]);

  const colorForDegree = (deg: number): string => {
    return degreeColors[(Math.max(1, deg) - 1) % degreeColors.length] ?? '#5B7CFF';
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>, isContext = false) => {
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * totalW;
    const y = ((e.clientY - rect.top) / rect.height) * totalH;

    // Determine fret
    let fret = 0;
    const nutX = fretX(0);
    if (x > nutX) {
      fret = fretCount;
      for (let f = 1; f <= fretCount; f++) {
        if (x <= fretX(f)) {
          fret = f;
          break;
        }
      }
    }

    // Determine closest string at this X
    const normX = Math.max(0, Math.min(1, (x - openZone) / neckW));
    let bestString = 0;
    let bestDist = Infinity;
    for (let s = 0; s < 6; s++) {
      const sy = stringYAt(s, normX);
      const dist = Math.abs(y - sy);
      if (dist < bestDist) {
        bestDist = dist;
        bestString = s;
      }
    }

    if (isContext) {
      e.preventDefault();
      onFretContextMenu?.(bestString, fret, e.clientX, e.clientY);
    } else {
      onFretClick(bestString, fret);
    }
  };

  // Cropped fretboard image width so fret wires align identically to NECK_GEOMETRY
  const imgFullWidth = neckW / cropEnd;

  return (
    <div className="w-full overflow-x-auto ep-scroll select-none">
      <div className="min-w-[880px] w-full">
        <svg
          viewBox={`0 0 ${totalW} ${totalH}`}
          className="w-full h-auto block cursor-pointer"
          onClick={(e) => handleSvgClick(e, false)}
          onContextMenu={(e) => handleSvgClick(e, true)}
          role="img"
          aria-label="Interactive guitar fretboard"
        >
          <defs>
            <clipPath id="ep-neck-clip">
              <rect x={openZone} y={padTop} width={neckW} height={neckH} rx={4} />
            </clipPath>
            <filter id="ep-string-glow" x="-10%" y="-80%" width="120%" height="260%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="ep-dot-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#000000" floodOpacity="0.6" />
            </filter>
            <radialGradient id="ep-dot-sheen" cx="32%" cy="28%" r="68%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
              <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.22" />
            </radialGradient>
          </defs>

          {/* Layer 1: Authentic Rosewood Fretboard Photograph (cropped to visibleFrets) */}
          <g clipPath="url(#ep-neck-clip)">
            <rect x={openZone} y={padTop} width={neckW} height={neckH} fill="#141112" />
            <image
              href="/assets/fretboard.webp"
              x={openZone}
              y={padTop}
              width={imgFullWidth}
              height={neckH}
              preserveAspectRatio="none"
            />
            {/* Subtle top/bottom vignette for polish */}
            <rect
              x={openZone}
              y={padTop}
              width={neckW}
              height={neckH}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="1"
            />
          </g>

          {/* Layer 2: Strings (resting metallic lines + glowing sounding vibration lengths) */}
          {[0, 1, 2, 3, 4, 5].map((s) => {
            const y0 = stringYAt(s, 0);
            const y1 = stringYAt(s, 1);
            const gauge = 2.6 - s * 0.3; // thick low E to thin high E
            const active = soundingByString.get(s);
            const glowCol =
              coloredStrings && active?.degree ? colorForDegree(active.degree) : '#B8CAFF';

            let activePath: string | null = null;
            if (active && ringProgress > 0) {
              const startX = active.fret === 0 ? fretX(0) : dotX(active.fret);
              const startNorm = Math.max(0, Math.min(1, (startX - openZone) / neckW));
              const startY = stringYAt(s, startNorm);
              const endX = openZone + neckW;
              const endY = y1;
              const midX = (startX + endX) / 2;
              const midBaseY = (startY + endY) / 2;

              // Bend + vibrato visual push on the sounding string
              let bendOffset = 0;
              if (active.technique && active.fret > 0) {
                const shift = articulationShiftAt(active.technique, ringElapsed, sounding?.noteSeconds ?? 0.6);
                const dir = s <= 2 ? -1 : 1; // push toward center of neck
                bendOffset = shift * 7 * dir;
              }
              const vibAmp = 2.4 * ringProgress * Math.sin(ringElapsed * 55 + s * 1.7);
              activePath = `M ${startX} ${startY} Q ${midX} ${midBaseY + bendOffset + vibAmp} ${endX} ${endY}`;
            }

            return (
              <g key={s}>
                {/* Open string lead-in from left of nut */}
                <line
                  x1={openZone - 12}
                  y1={y0}
                  x2={fretX(0)}
                  y2={y0}
                  stroke="rgba(215, 220, 232, 0.35)"
                  strokeWidth={gauge}
                />
                {/* Full string line across neck */}
                <line
                  x1={fretX(0)}
                  y1={y0}
                  x2={openZone + neckW}
                  y2={y1}
                  stroke={s < 3 ? 'rgba(220, 212, 198, 0.52)' : 'rgba(228, 234, 244, 0.45)'}
                  strokeWidth={gauge}
                />
                {/* Sounding glowing vibrating string */}
                {activePath && (
                  <>
                    <path
                      d={activePath}
                      fill="none"
                      stroke={glowCol}
                      strokeWidth={gauge + 3.2}
                      strokeOpacity={ringProgress * 0.55}
                      filter="url(#ep-string-glow)"
                      strokeLinecap="round"
                    />
                    <path
                      d={activePath}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth={gauge + 0.6}
                      strokeOpacity={Math.min(1, ringProgress * 1.1)}
                      strokeLinecap="round"
                    />
                  </>
                )}
              </g>
            );
          })}

          {/* Layer 2b: Open string tuning labels on the left of the nut */}
          {[0, 1, 2, 3, 4, 5].map((s) => {
            const y = stringYAt(s, 0);
            const openDot = openDotsByString.get(s);
            const openName = noteName(mod12(tuning.openStringsMidi[s]));
            if (openDot) return null; // rendered as an active glass dot below
            return (
              <g key={`open-label-${s}`}>
                <text
                  x={openZone * 0.44}
                  y={y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="rgba(236, 238, 243, 0.42)"
                  fontSize="12.5"
                  fontWeight="600"
                >
                  {openName}
                </text>
              </g>
            );
          })}

          {/* Layer 3: Fret numbers along the bottom */}
          {Array.from({ length: fretCount }, (_, i) => i + 1).map((f) => {
            const cx = dotX(f);
            const isMarked = SINGLE_INLAYS.has(f) || DOUBLE_INLAYS.has(f);
            return (
              <text
                key={`num-${f}`}
                x={cx}
                y={padTop + neckH + 19}
                textAnchor="middle"
                fill={isMarked ? 'rgba(236, 238, 243, 0.65)' : 'rgba(236, 238, 243, 0.34)'}
                fontSize={isMarked ? '12.5' : '11.5'}
                fontWeight={isMarked ? '600' : '400'}
              >
                {f}
              </text>
            );
          })}

          {/* Layer 4: Glass Dots */}
          {dots.map((d, idx) => {
            const cx = dotX(d.fret);
            const normX = d.fret === 0 ? 0 : Math.max(0, Math.min(1, (cx - openZone) / neckW));
            let cy = stringYAt(d.stringIndex, normX);
            const active = soundingByString.get(d.stringIndex);
            const isRinging = Boolean(active && active.fret === d.fret && ringProgress > 0 && !d.isGhost);

            if (isRinging && active?.technique && d.fret > 0) {
              const shift = articulationShiftAt(active.technique, ringElapsed, sounding?.noteSeconds ?? 0.6);
              const dir = d.stringIndex <= 2 ? -1 : 1;
              cy += shift * 6 * dir;
            }

            const baseCol = colorForDegree(d.degree);
            const fretWidth = d.fret === 0 ? 32 : fretX(d.fret) - fretX(d.fret - 1);
            const radius = Math.max(10.5, Math.min(14.5, fretWidth * 0.38));

            return (
              <g
                key={`${d.stringIndex}-${d.fret}-${d.isGhost ? 'g' : 'a'}-${idx}`}
                opacity={d.isGhost ? 0.34 : 1}
              >
                {isRinging && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={radius + 5.5 * ringProgress}
                    fill={baseCol}
                    opacity={0.45 * ringProgress}
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill={baseCol}
                  fillOpacity={d.isGhost ? 0.72 : 0.92}
                  stroke={isRinging ? '#FFFFFF' : 'rgba(255,255,255,0.45)'}
                  strokeWidth={isRinging ? 2 : 1.1}
                  filter={d.isGhost ? undefined : 'url(#ep-dot-glow)'}
                />
                <circle cx={cx} cy={cy} r={radius} fill="url(#ep-dot-sheen)" />
                <text
                  x={cx}
                  y={cy + 0.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#FFFFFF"
                  fontSize={d.label.length > 2 ? '9.5' : '11.5'}
                  fontWeight="700"
                  style={{ textShadow: '0 1px 2px rgba(0,0,0,0.65)' }}
                >
                  {d.label}
                </text>
                {d.finger && !d.isGhost && (
                  <g transform={`translate(${cx + radius * 0.85}, ${cy - radius * 0.8})`}>
                    <circle r="7.5" fill="#0B0C10" stroke="rgba(255,255,255,0.5)" strokeWidth="1" />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#FFB37A"
                      fontSize="9"
                      fontWeight="700"
                    >
                      {d.finger}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
