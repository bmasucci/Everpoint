import React, { useState } from 'react';
import { FEATURED_PIECES, FeaturedKind, FeaturedPiece } from '../core/featured';
import { STANDARD_MIDI, TUNING_PRESETS, Tuning, noteName, tuningOffsets } from '../core/music';
import { COLOR_PALETTE } from '../core/shapes';
import { SavedItem, UserPreferences } from '../core/storage';

// ---- Library Modal (My Library + Featured Catalogue) ----

interface LibraryModalProps {
  open: boolean;
  items: SavedItem[];
  onClose: () => void;
  onOpenSaved: (item: SavedItem) => void;
  onDeleteSaved: (id: string) => void;
  onOpenFeatured: (piece: FeaturedPiece) => void;
}

const FEATURED_GROUPS: { kind: FeaturedKind; label: string }[] = [
  { kind: 'Modern', label: 'Modern' },
  { kind: 'Classical', label: 'Classical' },
  { kind: 'Traditional', label: 'Traditional' },
  { kind: 'Exercise', label: 'Exercises' },
];

export const LibraryModal: React.FC<LibraryModalProps> = ({
  open,
  items,
  onClose,
  onOpenSaved,
  onDeleteSaved,
  onOpenFeatured,
}) => {
  const [tab, setTab] = useState<'featured' | 'mine'>('featured');
  const [selectedFeatured, setSelectedFeatured] = useState<string>(FEATURED_PIECES[0].key);
  const [selectedSaved, setSelectedSaved] = useState<string | null>(items[0]?.id ?? null);

  if (!open) return null;

  const chosenFeatured = FEATURED_PIECES.find((p) => p.key === selectedFeatured) ?? FEATURED_PIECES[0];
  const chosenSaved = items.find((i) => i.id === selectedSaved) ?? items[0] ?? null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="ep-dialog rounded-[22px] w-full max-w-[540px] max-h-[82vh] flex flex-col p-5 gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-white">Library</h2>
          <div className="inline-flex p-1 rounded-full bg-white/[0.06] border border-white/10">
            <button
              type="button"
              onClick={() => setTab('featured')}
              className={`px-3.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'featured' ? 'bg-[#E8ECF5] text-[#0B0C10]' : 'text-[#ECEEF3] hover:bg-white/10'
              }`}
            >
              Featured
            </button>
            <button
              type="button"
              onClick={() => setTab('mine')}
              className={`px-3.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'mine' ? 'bg-[#E8ECF5] text-[#0B0C10]' : 'text-[#ECEEF3] hover:bg-white/10'
              }`}
            >
              My library ({items.length})
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto ep-scroll rounded-2xl bg-white/[0.03] border border-white/10 p-2 space-y-3 min-h-[260px]">
          {tab === 'featured' ? (
            FEATURED_GROUPS.map((grp) => {
              const list = FEATURED_PIECES.filter((p) => p.kind === grp.kind);
              return (
                <div key={grp.kind}>
                  <div className="text-[11px] uppercase tracking-wider text-[#8C919D] px-2.5 py-1 font-medium">
                    {grp.label}
                  </div>
                  <div className="space-y-0.5">
                    {list.map((piece) => {
                      const active = piece.key === chosenFeatured.key;
                      return (
                        <button
                          key={piece.key}
                          type="button"
                          onClick={() => setSelectedFeatured(piece.key)}
                          onDoubleClick={() => {
                            onOpenFeatured(piece);
                            onClose();
                          }}
                          className={`w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                            active ? 'bg-[#5B7CFF]/25 border border-[#5B7CFF]/60' : 'hover:bg-white/[0.07] border border-transparent'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-white truncate">{piece.title}</div>
                            <div className="text-xs text-[#8C919D] truncate">{piece.by}</div>
                          </div>
                          <div className="text-xs text-[#8C919D] shrink-0 text-right">
                            <div>{piece.tempo} BPM</div>
                            <div className="text-[10.5px] opacity-75">{piece.meter}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          ) : items.length === 0 ? (
            <div className="h-[240px] flex flex-col items-center justify-center text-center px-6 text-sm text-[#8C919D]">
              <p>Nothing saved yet.</p>
              <p className="mt-1">Build a chord, scale, or phrase and press Save.</p>
            </div>
          ) : (
            <div className="space-y-1">
              {items.map((item) => {
                const active = item.id === chosenSaved?.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedSaved(item.id)}
                    onDoubleClick={() => {
                      onOpenSaved(item);
                      onClose();
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      active ? 'bg-[#5B7CFF]/25 border border-[#5B7CFF]/60' : 'hover:bg-white/[0.07] border border-transparent'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-white truncate">{item.name}</div>
                      <div className="text-xs text-[#8C919D] capitalize">{item.kind}</div>
                    </div>
                    <span className="text-[11px] text-[#8C919D] shrink-0">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div>
            {tab === 'mine' && chosenSaved && (
              <button
                type="button"
                onClick={() => onDeleteSaved(chosenSaved.id)}
                className="px-3.5 py-2 rounded-xl text-xs font-medium bg-rose-500/15 text-rose-200 border border-rose-400/25 hover:bg-rose-500/25 cursor-pointer"
              >
                Delete
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm bg-white/[0.07] border border-white/15 hover:bg-white/[0.12] cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={tab === 'mine' && !chosenSaved}
              onClick={() => {
                if (tab === 'featured') {
                  onOpenFeatured(chosenFeatured);
                } else if (chosenSaved) {
                  onOpenSaved(chosenSaved);
                }
                onClose();
              }}
              className="px-5 py-2 rounded-xl text-sm font-medium bg-[#5B7CFF] hover:bg-[#7391FF] text-white disabled:opacity-40 cursor-pointer"
            >
              Open
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---- Save Modal ----

interface SaveModalProps {
  open: boolean;
  defaultName: string;
  onClose: () => void;
  onSave: (name: string) => void;
}

export const SaveModal: React.FC<SaveModalProps> = ({ open, defaultName, onClose, onSave }) => {
  const [name, setName] = useState(defaultName);

  React.useEffect(() => {
    if (open) setName(defaultName);
  }, [open, defaultName]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <form
        className="ep-dialog rounded-[22px] w-full max-w-[400px] p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) {
            onSave(name.trim());
            onClose();
          }
        }}
      >
        <h2 className="text-lg font-semibold text-white">Save construction</h2>
        <div className="space-y-2">
          <label className="text-xs text-[#8C919D] block">Name it so you can find it later:</label>
          <input
            type="text"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-white/[0.06] border border-white/15 focus:border-[#5B7CFF] focus:outline-none text-white"
            placeholder="My riff or chord"
          />
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm bg-white/[0.07] border border-white/15 hover:bg-white/[0.12] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim()}
            className="px-5 py-2 rounded-xl text-sm font-medium bg-[#5B7CFF] hover:bg-[#7391FF] text-white disabled:opacity-40 cursor-pointer"
          >
            Save
          </button>
        </div>
      </form>
    </div>
  );
};

// ---- Export Modal ----

interface ExportModalProps {
  open: boolean;
  canExportPhrase: boolean;
  onClose: () => void;
  onExportWav: () => void;
  onExportTextTab: () => void;
  onCopyTextTab: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  canExportPhrase,
  onClose,
  onExportWav,
  onExportTextTab,
  onCopyTextTab,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="ep-dialog rounded-[22px] w-full max-w-[400px] p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-semibold text-white">Export</h2>
        {!canExportPhrase ? (
          <p className="text-sm text-[#8C919D]">Nothing to export yet: add some notes to the phrase in Editor first.</p>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                onExportWav();
                onClose();
              }}
              className="w-full text-left px-4 py-3 rounded-xl bg-white/[0.06] border border-white/12 hover:bg-white/[0.12] transition-colors cursor-pointer"
            >
              <div className="text-sm font-semibold text-white">Audio (WAV)</div>
              <div className="text-xs text-[#8C919D]">Synthesised guitar audio with the selected tone</div>
            </button>
            <button
              type="button"
              onClick={() => {
                onExportTextTab();
                onClose();
              }}
              className="w-full text-left px-4 py-3 rounded-xl bg-white/[0.06] border border-white/12 hover:bg-white/[0.12] transition-colors cursor-pointer"
            >
              <div className="text-sm font-semibold text-white">Text tab (.txt)</div>
              <div className="text-xs text-[#8C919D]">Classic 6-line ASCII guitar tablature</div>
            </button>
            <button
              type="button"
              onClick={() => {
                onCopyTextTab();
                onClose();
              }}
              className="w-full text-left px-4 py-3 rounded-xl bg-white/[0.06] border border-white/12 hover:bg-white/[0.12] transition-colors cursor-pointer"
            >
              <div className="text-sm font-semibold text-white">Copy text tab to clipboard</div>
              <div className="text-xs text-[#8C919D]">Ready to paste into notes or messages</div>
            </button>
          </div>
        )}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm bg-white/[0.07] border border-white/15 hover:bg-white/[0.12] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

// ---- Tuning Popover Modal ----

interface TuningModalProps {
  open: boolean;
  tuning: Tuning;
  onClose: () => void;
  onChangeOffsets: (offsets: number[]) => void;
}

export const TuningModal: React.FC<TuningModalProps> = ({ open, tuning, onClose, onChangeOffsets }) => {
  if (!open) return null;
  const offsets = tuningOffsets(tuning);

  const stepString = (idx: number, delta: number) => {
    const next = [...offsets];
    next[idx] = Math.max(-12, Math.min(7, next[idx] + delta));
    onChangeOffsets(next);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="ep-dialog rounded-[22px] w-full max-w-[420px] p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Tuning</h2>
          <span className="text-xs text-[#8C919D]">{tuning.name}</span>
        </div>

        {/* Presets */}
        <div className="flex flex-wrap gap-1.5">
          {TUNING_PRESETS.map((preset) => {
            const active = preset.openStringsMidi.every((m, i) => m === tuning.openStringsMidi[i]);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChangeOffsets(preset.openStringsMidi.map((m, i) => m - STANDARD_MIDI[i]))}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#E8ECF5] text-[#0B0C10] border-transparent'
                    : 'bg-white/[0.06] border-white/15 text-[#ECEEF3] hover:bg-white/[0.12]'
                }`}
              >
                {preset.name}
              </button>
            );
          })}
        </div>

        {/* Per-string custom tuning */}
        <div className="pt-2 border-t border-white/10">
          <div className="text-xs text-[#8C919D] mb-2.5">Customise each string (6th to 1st):</div>
          <div className="grid grid-cols-6 gap-2">
            {tuning.openStringsMidi.map((midi, i) => (
              <div key={i} className="flex flex-col items-center gap-1 bg-white/[0.04] rounded-xl py-2 border border-white/10">
                <span className="text-[10px] text-[#8C919D]">{6 - i}th</span>
                <button
                  type="button"
                  onClick={() => stepString(i, 1)}
                  className="w-8 h-5 rounded-md bg-white/[0.08] hover:bg-white/[0.16] text-[10px] cursor-pointer"
                >
                  ▲
                </button>
                <span className="text-sm font-bold text-white">{noteName(midi)}</span>
                <button
                  type="button"
                  onClick={() => stepString(i, -1)}
                  className="w-8 h-5 rounded-md bg-white/[0.08] hover:bg-white/[0.16] text-[10px] cursor-pointer"
                >
                  ▼
                </button>
                <span className="text-[10px] text-[#8C919D]">
                  {offsets[i] === 0 ? 'std' : offsets[i] > 0 ? `+${offsets[i]}` : offsets[i]}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm bg-[#5B7CFF] hover:bg-[#7391FF] text-white font-medium cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

// ---- Settings Popover Modal ----

interface SettingsModalProps {
  open: boolean;
  prefs: UserPreferences;
  onClose: () => void;
  onUpdate: (patch: Partial<UserPreferences>) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, prefs, onClose, onUpdate }) => {
  const [editingSlot, setEditingSlot] = useState<number | null>(null);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-end bg-black/40 p-4 pt-16"
      onClick={onClose}
    >
      <div
        className="ep-dialog rounded-[22px] w-full max-w-[330px] p-5 space-y-4 max-h-[82vh] overflow-y-auto ep-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-[#8C919D] hover:text-white cursor-pointer"
          >
            Close
          </button>
        </div>

        {/* Frets slider */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span>Frets on the neck</span>
            <span className="text-[#8C919D]">{prefs.visibleFrets} frets</span>
          </div>
          <input
            type="range"
            min={15}
            max={24}
            step={1}
            value={prefs.visibleFrets}
            onChange={(e) => onUpdate({ visibleFrets: Number(e.target.value) })}
            className="w-full ep-slider"
          />
        </div>

        {/* Degree colours */}
        <div className="space-y-2">
          <div className="text-xs">Degree colours</div>
          <div className="grid grid-cols-7 gap-1.5">
            {prefs.degreeColors.map((col, idx) => (
              <div key={idx} className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={() => setEditingSlot(editingSlot === idx ? null : idx)}
                  style={{ backgroundColor: col }}
                  className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer ${
                    editingSlot === idx ? 'border-white scale-110' : 'border-transparent hover:border-white/60'
                  }`}
                />
                <span className="text-[11px] text-[#8C919D]">{idx + 1}</span>
              </div>
            ))}
          </div>
          {editingSlot !== null && (
            <div className="p-2.5 rounded-xl bg-[#0D0E13] border border-white/15 flex flex-wrap gap-2">
              {COLOR_PALETTE.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  style={{ backgroundColor: swatch }}
                  onClick={() => {
                    const next = [...prefs.degreeColors];
                    next[editingSlot] = swatch;
                    onUpdate({ degreeColors: next });
                    setEditingSlot(null);
                  }}
                  className="w-5 h-5 rounded-full hover:scale-115 transition-transform cursor-pointer"
                />
              ))}
            </div>
          )}
        </div>

        {/* Dot labels */}
        <div className="space-y-1.5">
          <div className="text-xs">What the notes show</div>
          <div className="flex gap-1.5">
            {[
              { label: 'Note names', val: false },
              { label: 'Degrees', val: true },
            ].map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => onUpdate({ showDegrees: opt.val })}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium border cursor-pointer ${
                  prefs.showDegrees === opt.val
                    ? 'bg-[#E8ECF5] text-[#0B0C10] border-transparent'
                    : 'bg-white/[0.06] border-white/15 text-[#ECEEF3]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Toggles */}
        <div className="space-y-2.5 pt-1 border-t border-white/10">
          {[
            {
              label: 'Upcoming notes (faint)',
              checked: prefs.showGhosts,
              onChange: (v: boolean) => onUpdate({ showGhosts: v }),
            },
            {
              label: 'Coloured strings',
              checked: prefs.coloredStrings,
              onChange: (v: boolean) => onUpdate({ coloredStrings: v }),
            },
            {
              label: 'Flip the neck (low E on top)',
              checked: prefs.flipNeck,
              onChange: (v: boolean) => onUpdate({ flipNeck: v }),
            },
          ].map((row) => (
            <label key={row.label} className="flex items-center justify-between gap-2 text-xs cursor-pointer">
              <span className="text-[#D8DCE6]">{row.label}</span>
              <input
                type="checkbox"
                checked={row.checked}
                onChange={(e) => row.onChange(e.target.checked)}
                className="accent-[#5B7CFF] w-4 h-4 cursor-pointer"
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};
