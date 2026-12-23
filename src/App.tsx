import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TONES, ToneId, getToneInfo, guitarAudio } from './audio/synth';
import { downloadBlob, renderPhraseToWavBlob } from './audio/wavExport';
import { Fretboard, SoundingEvent } from './components/Fretboard';
import { ExportModal, LibraryModal, SaveModal, SettingsModal, TuningModal } from './components/Modals';
import { PhraseTabStrip } from './components/PhraseTabStrip';
import { TechniqueView } from './components/TechniqueView';
import { downloadTextFile, exportPhraseAsTextTab } from './core/exportTab';
import { FEATURED_PIECES, FeaturedPiece, parseFeaturedTab } from './core/featured';
import {
  CHORD_EXTENSIONS,
  CHORD_PRESETS,
  CHORD_QUALITIES,
  ChordExtension,
  ChordQuality,
  INTERVALS,
  NOTE_NAMES,
  SCALE_FAMILIES,
  SCALES,
  ScaleFamily,
  chordDegreeLabel,
  chordDescription,
  chordName,
  chordPitchClasses,
  chordSemitoneOffsets,
  degreeLabelFromSemitones,
  degreeNumberFromLabel,
  frequencyOfMidi,
  getIntervalSpec,
  getScaleSpec,
  mod12,
  noteName,
  recognizeChord,
  scaleDegreeLabel,
  tuningFromOffsets,
  tuningNotesLabel,
  validateChordExtensions,
} from './core/music';
import {
  Articulation,
  BASE_DURATIONS,
  HarmonicKind,
  NoteStyle,
  Phrase,
  PhraseStep,
  VoicingNote,
  createEmptyStep,
  describePhrase,
  nextStepId,
  phraseBarCount,
  phraseStepSeconds,
  toggleNoteInStep,
} from './core/phrase';
import {
  FretDot,
  allNeckPositions,
  chordShapePositions,
  intervalShapePositions,
  rootStringShapeOptions,
  scaleShapeOptions,
  scaleShapePositions,
  shapeToVoicingNotes,
} from './core/shapes';
import {
  SavedItem,
  UserPreferences,
  loadLibrary,
  loadPreferences,
  saveLibrary,
  savePreferences,
} from './core/storage';

type TopSection = 'editor' | 'theory' | 'technique';
type TheoryMode = 'note' | 'chord' | 'scale' | 'interval' | 'voicing';

const START_PIECE = FEATURED_PIECES.find((p) => p.key === 'ScaleRuns') ?? FEATURED_PIECES[0];

export function App() {
  // Preferences & Library
  const [prefs, setPrefs] = useState<UserPreferences>(() => loadPreferences());
  const [library, setLibrary] = useState<SavedItem[]>(() => loadLibrary());

  const updatePrefs = useCallback((patch: Partial<UserPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePreferences(next);
      return next;
    });
  }, []);

  useEffect(() => {
    guitarAudio.setVolume(prefs.volume);
  }, [prefs.volume]);

  const tuning = useMemo(() => tuningFromOffsets(prefs.tuningOffsets), [prefs.tuningOffsets]);

  // Navigation
  const [section, setSection] = useState<TopSection>('editor');
  const [theoryMode, setTheoryMode] = useState<TheoryMode>('chord');

  // Theory state
  const [root, setRoot] = useState<number>(9); // A
  const [chordQuality, setChordQuality] = useState<ChordQuality>('Minor');
  const [chordExtensions, setChordExtensions] = useState<ChordExtension[]>([]);
  const [scaleFamily, setScaleFamily] = useState<ScaleFamily>('PentatonicBlues');
  const [scaleId, setScaleId] = useState<string>('MinorPentatonic');
  const [intervalSemitones, setIntervalSemitones] = useState<number>(7);
  const [voicingNotes, setVoicingNotes] = useState<VoicingNote[]>([]);
  const [isolateShape, setIsolateShape] = useState<boolean>(false);
  const [shapeIndex, setShapeIndex] = useState<number>(0);

  // Theory playback options
  const [isArpeggio, setIsArpeggio] = useState<boolean>(false);
  const [isArpeggioReversed, setIsArpeggioReversed] = useState<boolean>(false);
  const [isArpeggioLooped, setIsArpeggioLooped] = useState<boolean>(false);
  const [arpeggioBpm, setArpeggioBpm] = useState<number>(110);
  const [theoryPlaying, setTheoryPlaying] = useState<boolean>(false);

  // Phrase / Editor state
  const [phrase, setPhrase] = useState<Phrase>(() => parseFeaturedTab(START_PIECE));
  const [undoStack, setUndoStack] = useState<Phrase[]>([]);
  const [redoStack, setRedoStack] = useState<Phrase[]>([]);
  const [selectedStepIdx, setSelectedStepIdx] = useState<number>(0);
  const [selectedNoteString, setSelectedNoteString] = useState<number | null>(null); // null = all notes in step
  const [clipboardSteps, setClipboardSteps] = useState<PhraseStep[]>([]);
  const [isExploring, setIsExploring] = useState<boolean>(false);
  const [exploreStyle, setExploreStyle] = useState<NoteStyle>({});
  const [exploreTechnique, setExploreTechnique] = useState<Articulation>({
    bendSemitones: 0,
    release: false,
    vibrato: false,
  });

  // Playback / Transport state
  const [isPlayingPhrase, setIsPlayingPhrase] = useState<boolean>(false);
  const [playingStepIdx, setPlayingStepIdx] = useState<number | null>(null);
  const [isLooping, setIsLooping] = useState<boolean>(false);
  const [isCountIn, setIsCountIn] = useState<boolean>(false);
  const [speedPercent, setSpeedPercent] = useState<number>(100);
  const [hasPlayedOnce, setHasPlayedOnce] = useState<boolean>(false);
  const [metronomeOn, setMetronomeOn] = useState<boolean>(false);

  // Popovers & Modals
  const [toneMenuOpen, setToneMenuOpen] = useState(false);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const [metronomeOpen, setMetronomeOpen] = useState(false);
  const [bendMenuOpen, setBendMenuOpen] = useState(false);
  const [harmonicMenuOpen, setHarmonicMenuOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [tuningOpen, setTuningOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Context menu on fret right-click
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    stringIndex: number;
    fret: number;
    pitchClass: number;
  } | null>(null);

  // Sounding string visual state & status message
  const [sounding, setSounding] = useState<SoundingEvent | null>(null);
  const soundingSerialRef = useRef(1);
  const [status, setStatus] = useState('Ready');

  // Refs for timers
  const phraseTimerRef = useRef<number | null>(null);
  const theoryTimerRef = useRef<number | null>(null);
  const metroTimerRef = useRef<number | null>(null);
  const phraseRef = useRef(phrase);
  phraseRef.current = phrase;
  const speedRef = useRef(speedPercent);
  speedRef.current = speedPercent;
  const loopRef = useRef(isLooping);
  loopRef.current = isLooping;
  const toneRef = useRef<ToneId>(prefs.tone);
  toneRef.current = prefs.tone;

  const triggerSounding = useCallback(
    (
      notes: { stringIndex: number; fret: number; degree?: number; technique?: Articulation }[],
      noteSeconds = 0.7
    ) => {
      soundingSerialRef.current += 1;
      setSounding({ serial: soundingSerialRef.current, notes, noteSeconds });
    },
    []
  );

  // Stop playback helpers
  const stopPhrasePlayback = useCallback(() => {
    if (phraseTimerRef.current !== null) {
      window.clearTimeout(phraseTimerRef.current);
      phraseTimerRef.current = null;
    }
    setIsPlayingPhrase(false);
    setPlayingStepIdx(null);
  }, []);

  const stopTheoryPlayback = useCallback(() => {
    if (theoryTimerRef.current !== null) {
      window.clearTimeout(theoryTimerRef.current);
      theoryTimerRef.current = null;
    }
    setTheoryPlaying(false);
  }, []);

  const stopAllPlayback = useCallback(() => {
    stopPhrasePlayback();
    stopTheoryPlayback();
    guitarAudio.stopAll();
  }, [stopPhrasePlayback, stopTheoryPlayback]);

  // Standalone Metronome loop
  useEffect(() => {
    if (!metronomeOn) {
      if (metroTimerRef.current !== null) {
        window.clearInterval(metroTimerRef.current);
        metroTimerRef.current = null;
      }
      return;
    }
    let beat = 0;
    const intervalMs = Math.round(60000 / Math.max(40, prefs.bpm));
    const tick = () => {
      const accent = prefs.meter > 0 && beat % prefs.meter === 0;
      guitarAudio.playClick(accent);
      beat++;
    };
    tick();
    metroTimerRef.current = window.setInterval(tick, intervalMs);
    return () => {
      if (metroTimerRef.current !== null) {
        window.clearInterval(metroTimerRef.current);
        metroTimerRef.current = null;
      }
    };
  }, [metronomeOn, prefs.bpm, prefs.meter]);

  // Phrase mutation with Undo/Redo
  const commitPhrase = useCallback((next: Phrase, nextSelected?: number) => {
    setPhrase((curr) => {
      setUndoStack((u) => [...u.slice(-39), curr]);
      setRedoStack([]);
      return next;
    });
    if (nextSelected !== undefined) setSelectedStepIdx(nextSelected);
  }, []);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, phrase]);
    setPhrase(prev);
    setSelectedStepIdx((idx) => Math.max(0, Math.min(idx, prev.steps.length - 1)));
  }, [undoStack, phrase]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, phrase]);
    setPhrase(next);
    setSelectedStepIdx((idx) => Math.max(0, Math.min(idx, next.steps.length - 1)));
  }, [redoStack, phrase]);

  // Selected step in editor
  const selectedStep: PhraseStep | null = phrase.steps[selectedStepIdx] ?? null;

  // ---- Theory computed metadata & fretboard dots ----

  const currentScale = useMemo(() => getScaleSpec(scaleId), [scaleId]);

  const shapeCatalog = useMemo(() => {
    if (theoryMode === 'scale') return scaleShapeOptions(currentScale);
    if (theoryMode === 'chord' || theoryMode === 'interval') return rootStringShapeOptions();
    return { title: '', options: [] };
  }, [theoryMode, currentScale]);

  const safeShapeIdx = shapeCatalog.options.length > 0 ? shapeIndex % shapeCatalog.options.length : 0;

  const recognizedVoicing = useMemo(() => {
    if (voicingNotes.length < 3) return null;
    const sorted = [...voicingNotes].sort((a, b) => a.midi - b.midi);
    return recognizeChord(
      sorted.map((n) => mod12(n.midi)),
      mod12(sorted[0].midi)
    );
  }, [voicingNotes]);

  const theoryInfo = useMemo(() => {
    if (theoryMode === 'note') {
      const freq = Math.round(frequencyOfMidi(48 + root));
      return {
        title: noteName(root),
        notesText: `${noteName(root)} (1)`,
        description: `Note ${noteName(root)}, ${freq} Hz. Click any fret to hear it, or right-click a note to build a chord, scale, or interval from it.`,
      };
    }
    if (theoryMode === 'chord') {
      const pcs = chordPitchClasses(root, chordQuality, chordExtensions);
      return {
        title: chordName(root, chordQuality, chordExtensions),
        notesText: pcs
          .map((pc) => `${noteName(pc)} (${chordDegreeLabel(root, chordQuality, chordExtensions, pc)})`)
          .join('  '),
        description: chordDescription(root, chordQuality, chordExtensions),
      };
    }
    if (theoryMode === 'scale') {
      const pcs = currentScale.formula.map((o) => mod12(root + o));
      return {
        title: `${noteName(root)} ${currentScale.name}`,
        notesText: pcs.map((pc, i) => `${noteName(pc)} (${currentScale.degreeLabels[i]})`).join('  '),
        description: `${noteName(root)} ${currentScale.name}: ${pcs.map(noteName).join(', ')}. ${currentScale.mood}`,
      };
    }
    if (theoryMode === 'interval') {
      const spec = getIntervalSpec(intervalSemitones);
      const top = mod12(root + spec.semitones);
      const deg = degreeLabelFromSemitones(spec.semitones);
      return {
        title: `${noteName(root)} – ${spec.name}`,
        notesText: `${noteName(root)} (1)  ${noteName(top)} (${deg})`,
        description: `${spec.semitones} semitone${spec.semitones === 1 ? '' : 's'}. ${spec.mood}`,
      };
    }
    // Voicing
    if (voicingNotes.length === 0) {
      return {
        title: 'Custom chord',
        notesText: '',
        description: 'Click the neck to place notes on the strings (one per string). Chord names are recognized automatically.',
      };
    }
    const sorted = [...voicingNotes].sort((a, b) => a.midi - b.midi);
    const baseRoot = recognizedVoicing ? recognizedVoicing.root : mod12(sorted[0].midi);
    const pcs = [...new Set(sorted.map((n) => mod12(n.midi)))];
    return {
      title: recognizedVoicing ? recognizedVoicing.name : 'Custom chord',
      notesText: pcs.map((pc) => `${noteName(pc)} (${degreeLabelFromSemitones(pc - baseRoot)})`).join('  '),
      description: recognizedVoicing
        ? `${recognizedVoicing.name} voicing across ${voicingNotes.length} strings.`
        : `Custom ${voicingNotes.length}-note voicing: ${pcs.map(noteName).join(', ')}.`,
    };
  }, [theoryMode, root, chordQuality, chordExtensions, currentScale, intervalSemitones, voicingNotes, recognizedVoicing]);

  const fretboardDots: FretDot[] = useMemo(() => {
    if (section === 'theory') {
      if (theoryMode === 'note') {
        return allNeckPositions(tuning, prefs.visibleFrets, [root], () => '1', prefs.showDegrees);
      }
      if (theoryMode === 'chord') {
        if (isolateShape) {
          return chordShapePositions(
            tuning,
            prefs.visibleFrets,
            root,
            chordQuality,
            chordExtensions,
            safeShapeIdx,
            prefs.showDegrees
          );
        }
        return allNeckPositions(
          tuning,
          prefs.visibleFrets,
          chordPitchClasses(root, chordQuality, chordExtensions),
          (pc) => chordDegreeLabel(root, chordQuality, chordExtensions, pc),
          prefs.showDegrees
        );
      }
      if (theoryMode === 'scale') {
        if (isolateShape) {
          return scaleShapePositions(
            tuning,
            prefs.visibleFrets,
            root,
            currentScale,
            safeShapeIdx,
            prefs.showDegrees
          );
        }
        return allNeckPositions(
          tuning,
          prefs.visibleFrets,
          currentScale.formula.map((o) => mod12(root + o)),
          (pc) => scaleDegreeLabel(root, currentScale, pc),
          prefs.showDegrees
        );
      }
      if (theoryMode === 'interval') {
        if (isolateShape) {
          return intervalShapePositions(
            tuning,
            prefs.visibleFrets,
            root,
            intervalSemitones,
            safeShapeIdx,
            prefs.showDegrees
          );
        }
        const top = mod12(root + intervalSemitones);
        return allNeckPositions(
          tuning,
          prefs.visibleFrets,
          intervalSemitones === 12 ? [root] : [root, top],
          (pc) => (pc === root ? '1' : degreeLabelFromSemitones(intervalSemitones)),
          prefs.showDegrees
        );
      }
      // Voicing
      const baseRoot = recognizedVoicing
        ? recognizedVoicing.root
        : voicingNotes.length > 0
          ? mod12(Math.min(...voicingNotes.map((n) => n.midi)))
          : 0;
      return voicingNotes.map((n) => {
        const pc = mod12(n.midi);
        const degLbl = degreeLabelFromSemitones(pc - baseRoot);
        return {
          stringIndex: n.stringIndex,
          fret: n.fret,
          pitchClass: pc,
          midi: n.midi,
          label: prefs.showDegrees ? degLbl : noteName(pc),
          degreeLabel: degLbl,
          degree: degreeNumberFromLabel(degLbl),
          finger: n.finger,
        };
      });
    }

    // Editor / Phrase mode
    const activeIdx = playingStepIdx !== null ? playingStepIdx : selectedStepIdx;
    const activeStep = phrase.steps[activeIdx];
    const dots: FretDot[] = [];
    const activeKeys = new Set<string>();

    // Determine phrase tonic from first non-empty step
    const firstNote = phrase.steps.find((s) => s.notes.length > 0)?.notes[0];
    const phraseRoot = firstNote ? mod12(firstNote.midi) : 0;

    if (activeStep) {
      for (const n of activeStep.notes) {
        const pc = mod12(n.midi);
        const degLbl = degreeLabelFromSemitones(pc - phraseRoot);
        activeKeys.add(`${n.stringIndex}:${n.fret}`);
        dots.push({
          stringIndex: n.stringIndex,
          fret: n.fret,
          pitchClass: pc,
          midi: n.midi,
          label: prefs.showDegrees ? degLbl : noteName(pc),
          degreeLabel: degLbl,
          degree: degreeNumberFromLabel(degLbl),
          isGhost: isExploring,
          finger: n.finger,
        });
      }
    }

    // Upcoming ghost notes from the next 2 steps
    if (prefs.showGhosts && phrase.steps.length > 1) {
      for (let look = 1; look <= 2; look++) {
        const nextStep = phrase.steps[activeIdx + look];
        if (!nextStep || nextStep.tied) continue;
        for (const n of nextStep.notes) {
          const k = `${n.stringIndex}:${n.fret}`;
          if (activeKeys.has(k)) continue;
          activeKeys.add(k);
          const pc = mod12(n.midi);
          const degLbl = degreeLabelFromSemitones(pc - phraseRoot);
          dots.push({
            stringIndex: n.stringIndex,
            fret: n.fret,
            pitchClass: pc,
            midi: n.midi,
            label: prefs.showDegrees ? degLbl : noteName(pc),
            degreeLabel: degLbl,
            degree: degreeNumberFromLabel(degLbl),
            isGhost: true,
          });
        }
      }
    }

    return dots;
  }, [
    section,
    theoryMode,
    tuning,
    prefs.visibleFrets,
    prefs.showDegrees,
    prefs.showGhosts,
    root,
    chordQuality,
    chordExtensions,
    currentScale,
    intervalSemitones,
    isolateShape,
    safeShapeIdx,
    voicingNotes,
    recognizedVoicing,
    phrase,
    selectedStepIdx,
    playingStepIdx,
    isExploring,
  ]);

  // ---- Playback actions ----

  const playPhraseFrom = useCallback(
    (startIndex: number) => {
      const current = phraseRef.current;
      if (current.steps.length === 0) return;
      stopTheoryPlayback();
      if (phraseTimerRef.current !== null) window.clearTimeout(phraseTimerRef.current);
      setHasPlayedOnce(true);
      setIsPlayingPhrase(true);

      const scheduleStep = (idx: number) => {
        const p = phraseRef.current;
        if (idx >= p.steps.length) {
          if (loopRef.current && p.steps.length > 0) {
            scheduleStep(0);
          } else {
            setIsPlayingPhrase(false);
            setPlayingStepIdx(null);
            phraseTimerRef.current = null;
          }
          return;
        }

        const step = p.steps[idx];
        const effectiveBpm = Math.max(20, (p.tempo * speedRef.current) / 100);
        const stepSec = phraseStepSeconds(step, effectiveBpm);
        setPlayingStepIdx(idx);
        setSelectedStepIdx(idx);

        if (!step.tied && step.notes.length > 0) {
          let holdSec = stepSec;
          let last = idx;
          while (last + 1 < p.steps.length && p.steps[last + 1].tied) {
            last++;
            holdSec += phraseStepSeconds(p.steps[last], effectiveBpm);
          }
          const ordered = step.upstroke
            ? [...step.notes].sort((a, b) => b.stringIndex - a.stringIndex)
            : [...step.notes].sort((a, b) => a.stringIndex - b.stringIndex);

          guitarAudio.playNotes(
            ordered.map((n) => ({
              frequency: frequencyOfMidi(n.midi),
              style: n.style,
              technique: n.technique,
              durationSec: holdSec,
            })),
            toneRef.current,
            ordered.length > 1 ? 14 : 0
          );

          const firstNote = p.steps.find((s) => s.notes.length > 0)?.notes[0];
          const pRoot = firstNote ? mod12(firstNote.midi) : 0;
          triggerSounding(
            ordered.map((n) => ({
              stringIndex: n.stringIndex,
              fret: n.fret,
              degree: degreeNumberFromLabel(degreeLabelFromSemitones(mod12(n.midi) - pRoot)),
              technique: n.technique,
            })),
            holdSec
          );
        }

        phraseTimerRef.current = window.setTimeout(() => scheduleStep(idx + 1), Math.max(30, stepSec * 1000));
      };

      if (isCountIn && startIndex === 0) {
        const effectiveBpm = Math.max(20, (current.tempo * speedRef.current) / 100);
        const beatMs = Math.round(60000 / effectiveBpm);
        let c = 0;
        const countTick = () => {
          if (c < current.beatsPerBar) {
            guitarAudio.playClick(c === 0);
            setStatus(`Count-in: ${c + 1} / ${current.beatsPerBar}`);
            c++;
            phraseTimerRef.current = window.setTimeout(countTick, beatMs);
          } else {
            setStatus('Playing');
            scheduleStep(0);
          }
        };
        countTick();
      } else {
        setStatus('Playing');
        scheduleStep(startIndex);
      }
    },
    [stopTheoryPlayback, triggerSounding, isCountIn]
  );

  const togglePhrasePlay = useCallback(() => {
    if (isPlayingPhrase) {
      stopPhrasePlayback();
      setStatus('Paused');
    } else {
      const start = selectedStepIdx >= phrase.steps.length ? 0 : selectedStepIdx;
      playPhraseFrom(start);
    }
  }, [isPlayingPhrase, stopPhrasePlayback, playPhraseFrom, selectedStepIdx, phrase.steps.length]);

  const playTheoryElement = useCallback(() => {
    if (theoryPlaying) {
      stopTheoryPlayback();
      return;
    }
    stopPhrasePlayback();
    setHasPlayedOnce(true);

    // Build ordered playable notes
    let playList: { stringIndex: number; fret: number; midi: number; degree: number }[] = [];

    if (theoryMode === 'voicing') {
      playList = [...voicingNotes]
        .sort((a, b) => a.stringIndex - b.stringIndex)
        .map((n) => ({ stringIndex: n.stringIndex, fret: n.fret, midi: n.midi, degree: 1 }));
    } else if (theoryMode === 'chord') {
      const shapeDots = chordShapePositions(
        tuning,
        prefs.visibleFrets,
        root,
        chordQuality,
        chordExtensions,
        safeShapeIdx,
        false
      );
      const voiced = shapeToVoicingNotes(shapeDots);
      if (voiced.length > 0) {
        playList = voiced.map((d) => ({
          stringIndex: d.stringIndex,
          fret: d.fret,
          midi: d.midi,
          degree: d.degree,
        }));
      } else {
        playList = chordSemitoneOffsets(chordQuality, chordExtensions).map((o, i) => ({
          stringIndex: Math.min(5, i),
          fret: 0,
          midi: 48 + root + o,
          degree: 1,
        }));
      }
    } else if (theoryMode === 'scale') {
      const dots = isolateShape
        ? scaleShapePositions(tuning, prefs.visibleFrets, root, currentScale, safeShapeIdx, false)
        : scaleShapePositions(tuning, prefs.visibleFrets, root, currentScale, 0, false);
      playList = [...dots]
        .sort((a, b) => a.midi - b.midi)
        .map((d) => ({ stringIndex: d.stringIndex, fret: d.fret, midi: d.midi, degree: d.degree }));
    } else if (theoryMode === 'interval') {
      const dots = intervalShapePositions(tuning, prefs.visibleFrets, root, intervalSemitones, safeShapeIdx, false);
      playList = dots.map((d) => ({ stringIndex: d.stringIndex, fret: d.fret, midi: d.midi, degree: d.degree }));
    } else {
      const first = fretboardDots[0];
      if (first) {
        playList = [{ stringIndex: first.stringIndex, fret: first.fret, midi: first.midi, degree: 1 }];
      }
    }

    if (playList.length === 0) return;
    if (isArpeggioReversed) playList = [...playList].reverse();

    const shouldStep = isArpeggio || theoryMode === 'scale' || theoryMode === 'interval';
    const stepMs = Math.round(30000 / Math.max(40, arpeggioBpm));

    if (!shouldStep) {
      guitarAudio.playNotes(
        playList.map((n) => ({ frequency: frequencyOfMidi(n.midi), durationSec: 1.4 })),
        prefs.tone,
        22
      );
      triggerSounding(playList, 1.4);
      if (isArpeggioLooped) {
        setTheoryPlaying(true);
        const loopMs = Math.round(240000 / Math.max(40, arpeggioBpm));
        const repeat = () => {
          guitarAudio.playNotes(
            playList.map((n) => ({ frequency: frequencyOfMidi(n.midi), durationSec: 1.4 })),
            prefs.tone,
            22
          );
          triggerSounding(playList, 1.4);
          theoryTimerRef.current = window.setTimeout(repeat, loopMs);
        };
        theoryTimerRef.current = window.setTimeout(repeat, loopMs);
      }
      return;
    }

    setTheoryPlaying(true);
    let i = 0;
    const stepNext = () => {
      if (i >= playList.length) {
        if (theoryMode === 'interval' && !isArpeggio) {
          // Play both interval notes together at the end
          guitarAudio.playNotes(
            playList.map((n) => ({ frequency: frequencyOfMidi(n.midi), durationSec: 1.1 })),
            prefs.tone,
            10
          );
          triggerSounding(playList, 1.1);
        }
        if (isArpeggioLooped) {
          i = 0;
          theoryTimerRef.current = window.setTimeout(stepNext, stepMs);
        } else {
          setTheoryPlaying(false);
          theoryTimerRef.current = null;
        }
        return;
      }
      const n = playList[i];
      guitarAudio.playNotes([{ frequency: frequencyOfMidi(n.midi), durationSec: stepMs / 1000 + 0.35 }], prefs.tone, 0);
      triggerSounding([n], stepMs / 1000 + 0.35);
      i++;
      theoryTimerRef.current = window.setTimeout(stepNext, stepMs);
    };
    stepNext();
  }, [
    theoryPlaying,
    stopTheoryPlayback,
    stopPhrasePlayback,
    theoryMode,
    voicingNotes,
    tuning,
    prefs.visibleFrets,
    prefs.tone,
    root,
    chordQuality,
    chordExtensions,
    safeShapeIdx,
    isolateShape,
    currentScale,
    intervalSemitones,
    fretboardDots,
    isArpeggio,
    isArpeggioReversed,
    isArpeggioLooped,
    arpeggioBpm,
    triggerSounding,
  ]);

  // ---- Fretboard click & right-click handlers ----

  const handleFretClick = useCallback(
    (stringIndex: number, fret: number) => {
      setContextMenu(null);
      const midi = tuning.openStringsMidi[stringIndex] + fret;
      const pc = mod12(midi);
      const nName = noteName(pc);

      if (section === 'theory') {
        if (theoryMode === 'note') {
          setRoot(pc);
        } else if (theoryMode === 'voicing') {
          setVoicingNotes((prev) => {
            const existing = prev.find((n) => n.stringIndex === stringIndex);
            const rest = prev.filter((n) => n.stringIndex !== stringIndex);
            if (!existing || existing.fret !== fret) {
              rest.push({ stringIndex, fret, midi });
            }
            return rest.sort((a, b) => a.stringIndex - b.stringIndex);
          });
        }
        guitarAudio.playNotes([{ frequency: frequencyOfMidi(midi), durationSec: 1.0 }], prefs.tone, 0);
        const matchDot = fretboardDots.find((d) => d.stringIndex === stringIndex && d.fret === fret);
        triggerSounding([{ stringIndex, fret, degree: matchDot?.degree ?? 1 }], 1.0);
        setStatus(
          matchDot
            ? `${nName} – degree ${matchDot.degreeLabel} · string ${6 - stringIndex}, fret ${fret}`
            : `${nName} · string ${6 - stringIndex}, fret ${fret}`
        );
        return;
      }

      // Editor / Phrase mode
      if (isExploring) {
        guitarAudio.playNotes(
          [
            {
              frequency: frequencyOfMidi(midi),
              durationSec: 0.9,
              style: exploreStyle,
              technique: fret > 0 ? exploreTechnique : undefined,
            },
          ],
          prefs.tone,
          0
        );
        triggerSounding(
          [{ stringIndex, fret, degree: 1, technique: fret > 0 ? exploreTechnique : undefined }],
          0.9
        );
        setStatus(`Explore: ${nName} on string ${6 - stringIndex}, fret ${fret}`);
        return;
      }

      // Edit selected step (or create first step if empty)
      let nextSteps = [...phrase.steps];
      let targetIdx = selectedStepIdx;
      if (nextSteps.length === 0) {
        nextSteps = [createEmptyStep()];
        targetIdx = 0;
      }
      const updated = toggleNoteInStep(nextSteps[targetIdx], tuning, stringIndex, fret);
      nextSteps[targetIdx] = updated;
      commitPhrase({ ...phrase, steps: nextSteps }, targetIdx);
      setSelectedNoteString(null);

      // Hear the clicked note
      const added = updated.notes.find((n) => n.stringIndex === stringIndex && n.fret === fret);
      if (added) {
        guitarAudio.playNotes(
          [{ frequency: frequencyOfMidi(midi), durationSec: 0.85, style: added.style, technique: added.technique }],
          prefs.tone,
          0
        );
        triggerSounding([{ stringIndex, fret, degree: 1, technique: added.technique }], 0.85);
      }
      setStatus(`${nName} on string ${6 - stringIndex}, fret ${fret}`);
    },
    [
      tuning,
      section,
      theoryMode,
      prefs.tone,
      fretboardDots,
      triggerSounding,
      isExploring,
      exploreStyle,
      exploreTechnique,
      phrase,
      selectedStepIdx,
      commitPhrase,
    ]
  );

  // ---- Step editing helpers ----

  const addStepAfterSelected = useCallback(() => {
    const dur = selectedStep?.duration ?? { numerator: 1, denominator: 8 };
    const newStep = createEmptyStep(dur);
    const insertAt = phrase.steps.length === 0 ? 0 : selectedStepIdx + 1;
    const nextSteps = [...phrase.steps];
    nextSteps.splice(insertAt, 0, newStep);
    commitPhrase({ ...phrase, steps: nextSteps }, insertAt);
    setSelectedNoteString(null);
  }, [phrase, selectedStep, selectedStepIdx, commitPhrase]);

  const deleteSelectedStep = useCallback(() => {
    if (phrase.steps.length === 0) return;
    const nextSteps = phrase.steps.filter((_, i) => i !== selectedStepIdx);
    const nextIdx = Math.max(0, Math.min(selectedStepIdx, nextSteps.length - 1));
    commitPhrase({ ...phrase, steps: nextSteps }, nextIdx);
    setSelectedNoteString(null);
  }, [phrase, selectedStepIdx, commitPhrase]);

  const clearPhrase = useCallback(() => {
    stopPhrasePlayback();
    commitPhrase({ title: 'Untitled phrase', tempo: prefs.bpm, beatsPerBar: 4, steps: [] }, 0);
    setStatus('Cleared');
  }, [stopPhrasePlayback, commitPhrase, prefs.bpm]);

  const mutateSelectedStep = useCallback(
    (updater: (step: PhraseStep) => PhraseStep) => {
      if (!selectedStep) return;
      const nextSteps = [...phrase.steps];
      nextSteps[selectedStepIdx] = updater(selectedStep);
      commitPhrase({ ...phrase, steps: nextSteps });
    },
    [phrase, selectedStep, selectedStepIdx, commitPhrase]
  );

  const updateTargetNotesStyle = useCallback(
    (patch: Partial<NoteStyle>) => {
      if (isExploring) {
        setExploreStyle((prev) => ({ ...prev, ...patch }));
        return;
      }
      mutateSelectedStep((step) => ({
        ...step,
        notes: step.notes.map((n) => {
          if (selectedNoteString !== null && n.stringIndex !== selectedNoteString) return n;
          return { ...n, style: { ...n.style, ...patch } };
        }),
      }));
    },
    [isExploring, mutateSelectedStep, selectedNoteString]
  );

  const updateTargetNotesTechnique = useCallback(
    (patch: Partial<Articulation>) => {
      if (isExploring) {
        setExploreTechnique((prev) => ({ ...prev, ...patch }));
        return;
      }
      mutateSelectedStep((step) => ({
        ...step,
        notes: step.notes.map((n) => {
          if (n.fret === 0) return n;
          if (selectedNoteString !== null && n.stringIndex !== selectedNoteString) return n;
          const prev = n.technique ?? { bendSemitones: 0, release: false, vibrato: false };
          return { ...n, technique: { ...prev, ...patch } };
        }),
      }));
    },
    [isExploring, mutateSelectedStep, selectedNoteString]
  );

  // Add Theory element to Editor
  const handleAddTheoryToEditor = useCallback(() => {
    let addedSteps: PhraseStep[] = [];
    if (theoryMode === 'voicing' && voicingNotes.length > 0) {
      addedSteps = [{ id: nextStepId(), duration: { numerator: 1, denominator: 4 }, notes: voicingNotes }];
    } else if (theoryMode === 'chord') {
      const dots = shapeToVoicingNotes(
        chordShapePositions(tuning, prefs.visibleFrets, root, chordQuality, chordExtensions, safeShapeIdx, false)
      );
      addedSteps = [
        {
          id: nextStepId(),
          duration: { numerator: 1, denominator: 2 },
          notes: dots.map((d) => ({ stringIndex: d.stringIndex, fret: d.fret, midi: d.midi })),
        },
      ];
    } else if (theoryMode === 'scale') {
      const dots = scaleShapePositions(tuning, prefs.visibleFrets, root, currentScale, safeShapeIdx, false).sort(
        (a, b) => a.midi - b.midi
      );
      addedSteps = dots.map((d) => ({
        id: nextStepId(),
        duration: { numerator: 1, denominator: 8 },
        notes: [{ stringIndex: d.stringIndex, fret: d.fret, midi: d.midi }],
      }));
    } else if (theoryMode === 'interval') {
      const dots = intervalShapePositions(tuning, prefs.visibleFrets, root, intervalSemitones, safeShapeIdx, false);
      addedSteps = [
        {
          id: nextStepId(),
          duration: { numerator: 1, denominator: 4 },
          notes: dots.map((d) => ({ stringIndex: d.stringIndex, fret: d.fret, midi: d.midi })),
        },
      ];
    } else if (theoryMode === 'note' && fretboardDots[0]) {
      const d = fretboardDots[0];
      addedSteps = [
        {
          id: nextStepId(),
          duration: { numerator: 1, denominator: 4 },
          notes: [{ stringIndex: d.stringIndex, fret: d.fret, midi: d.midi }],
        },
      ];
    }

    if (addedSteps.length === 0) return;
    const insertAt = phrase.steps.length === 0 ? 0 : selectedStepIdx + 1;
    const nextSteps = [...phrase.steps];
    nextSteps.splice(insertAt, 0, ...addedSteps);
    commitPhrase({ ...phrase, steps: nextSteps }, insertAt);
    setStatus(`${theoryInfo.title} added to the editor at step ${insertAt + 1}`);
  }, [
    theoryMode,
    voicingNotes,
    tuning,
    prefs.visibleFrets,
    root,
    chordQuality,
    chordExtensions,
    safeShapeIdx,
    currentScale,
    intervalSemitones,
    fretboardDots,
    phrase,
    selectedStepIdx,
    commitPhrase,
    theoryInfo.title,
  ]);

  const handleEditChordAsVoicing = useCallback(() => {
    const dots = shapeToVoicingNotes(
      chordShapePositions(tuning, prefs.visibleFrets, root, chordQuality, chordExtensions, safeShapeIdx, false)
    );
    setVoicingNotes(dots.map((d) => ({ stringIndex: d.stringIndex, fret: d.fret, midi: d.midi })));
    setTheoryMode('voicing');
    setStatus(`Custom chord made from ${chordName(root, chordQuality, chordExtensions)} — click the neck to change it`);
  }, [tuning, prefs.visibleFrets, root, chordQuality, chordExtensions, safeShapeIdx]);

  // Open featured piece
  const openFeaturedPiece = useCallback(
    (piece: FeaturedPiece) => {
      stopAllPlayback();
      const loaded = parseFeaturedTab(piece);
      setPhrase(loaded);
      setUndoStack([]);
      setRedoStack([]);
      setSelectedStepIdx(0);
      setSelectedNoteString(null);
      setSection('editor');
      setIsExploring(false);
      if (piece.tone) {
        updatePrefs({ tone: piece.tone as ToneId, bpm: piece.tempo });
      } else {
        updatePrefs({ bpm: piece.tempo });
      }
      setStatus(`Opened "${piece.title}"`);
    },
    [stopAllPlayback, updatePrefs]
  );

  // Save & Open Library items
  const handleSaveConstruction = useCallback(
    (name: string) => {
      const id = `item_${Date.now()}`;
      let item: SavedItem;
      if (section === 'editor') {
        item = {
          id,
          name,
          kind: 'phrase',
          createdAt: new Date().toISOString(),
          tone: prefs.tone,
          tuningMidi: tuning.openStringsMidi,
          phrase: { ...phrase, title: name },
        };
      } else if (theoryMode === 'chord') {
        item = {
          id,
          name,
          kind: 'chord',
          createdAt: new Date().toISOString(),
          root,
          chordQuality,
          chordExtensions,
        };
      } else if (theoryMode === 'scale') {
        item = { id, name, kind: 'scale', createdAt: new Date().toISOString(), root, scaleId };
      } else if (theoryMode === 'interval') {
        item = { id, name, kind: 'interval', createdAt: new Date().toISOString(), root, intervalSemitones };
      } else {
        item = { id, name, kind: 'voicing', createdAt: new Date().toISOString(), voicingNotes };
      }
      const next = [item, ...library];
      setLibrary(next);
      saveLibrary(next);
      setStatus(`Saved "${name}" to the library`);
    },
    [
      section,
      prefs.tone,
      tuning.openStringsMidi,
      phrase,
      theoryMode,
      root,
      chordQuality,
      chordExtensions,
      scaleId,
      intervalSemitones,
      voicingNotes,
      library,
    ]
  );

  const handleOpenSavedItem = useCallback(
    (item: SavedItem) => {
      stopAllPlayback();
      if (item.kind === 'phrase' && item.phrase) {
        setPhrase(item.phrase);
        setUndoStack([]);
        setRedoStack([]);
        setSelectedStepIdx(0);
        setSection('editor');
        if (item.tone) updatePrefs({ tone: item.tone });
      } else {
        setSection('theory');
        if (item.root !== undefined) setRoot(item.root);
        if (item.kind === 'chord' && item.chordQuality) {
          setTheoryMode('chord');
          setChordQuality(item.chordQuality);
          setChordExtensions(item.chordExtensions ?? []);
        } else if (item.kind === 'scale' && item.scaleId) {
          setTheoryMode('scale');
          const spec = getScaleSpec(item.scaleId);
          setScaleFamily(spec.family);
          setScaleId(spec.id);
        } else if (item.kind === 'interval' && item.intervalSemitones) {
          setTheoryMode('interval');
          setIntervalSemitones(item.intervalSemitones);
        } else if (item.kind === 'voicing') {
          setTheoryMode('voicing');
          setVoicingNotes(item.voicingNotes ?? []);
        }
      }
      setStatus(`Opened "${item.name}"`);
    },
    [stopAllPlayback, updatePrefs]
  );

  const handleDeleteSavedItem = useCallback(
    (id: string) => {
      const next = library.filter((i) => i.id !== id);
      setLibrary(next);
      saveLibrary(next);
    },
    [library]
  );

  // Keyboard shortcuts (Space = Play/Pause, Enter = Add Step, Ctrl/Cmd+Z/Y = Undo/Redo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (section === 'editor') togglePhrasePlay();
        else if (section === 'theory') playTheoryElement();
      } else if (e.key === 'Enter' && section === 'editor' && !isExploring) {
        e.preventDefault();
        addStepAfterSelected();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && section === 'editor') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y' && section === 'editor') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [section, isExploring, togglePhrasePlay, playTheoryElement, addStepAfterSelected, handleUndo, handleRedo]);

  // Close popovers on Escape
  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setToneMenuOpen(false);
        setVolumeOpen(false);
        setMetronomeOpen(false);
        setBendMenuOpen(false);
        setHarmonicMenuOpen(false);
        setContextMenu(null);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, []);

  // Active note style/technique readout for Editor panel
  const inspectedNotes = useMemo(() => {
    if (!selectedStep) return [];
    if (selectedNoteString === null) return selectedStep.notes;
    return selectedStep.notes.filter((n) => n.stringIndex === selectedNoteString);
  }, [selectedStep, selectedNoteString]);

  const activeStyle: NoteStyle = isExploring ? exploreStyle : (inspectedNotes[0]?.style ?? {});
  const activeTechnique: Articulation = isExploring
    ? exploreTechnique
    : (inspectedNotes[0]?.technique ?? { bendSemitones: 0, release: false, vibrato: false });

  const currentTone = getToneInfo(prefs.tone);
  const scalesInFamily = useMemo(() => SCALES.filter((s) => s.family === scaleFamily), [scaleFamily]);
  const effectivePlayBpm = Math.round((phrase.tempo * speedPercent) / 100);

  return (
    <div className="min-h-screen relative text-[#ECEEF3]" onClick={() => setContextMenu(null)}>
      {/* Ambient radial glow backdrop */}
      <div className="ep-backdrop" />

      <div className="relative z-10 max-w-[1460px] mx-auto px-3.5 py-3 flex flex-col gap-2.5 min-h-screen">
        {/* ===== Header ===== */}
        <header className="grid grid-cols-[auto_1fr_auto] items-center gap-3">
          {/* Logo */}
          <button
            type="button"
            onClick={() => {
              setSection('editor');
              setIsExploring(false);
            }}
            className="flex items-center gap-2.5 px-1 py-0.5 rounded-xl hover:opacity-90 transition-opacity cursor-pointer"
            title="Home: the editor"
          >
            <img src="/assets/logo-mark.png" alt="Everpoint" className="w-10 h-10 object-contain" />
            <span className="text-[20px] font-semibold tracking-tight text-white hidden sm:inline">Everpoint</span>
          </button>

          {/* Center Section Switch: Editor | Theory | Technique */}
          <div className="flex justify-center">
            <nav className="ep-glass rounded-[26px] p-1.5 inline-flex items-center gap-1">
              {(
                [
                  { id: 'editor', label: 'Editor' },
                  { id: 'theory', label: 'Theory' },
                  { id: 'technique', label: 'Technique' },
                ] as { id: TopSection; label: string }[]
              ).map((item) => {
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'technique') stopAllPlayback();
                      setSection(item.id);
                    }}
                    className={`px-6 sm:px-9 h-10 rounded-[20px] text-[15px] sm:text-[16px] font-semibold transition-all cursor-pointer ${
                      active
                        ? 'ep-parts-gradient text-[#0B0C10] shadow-md'
                        : 'text-[#ECEEF3] hover:bg-white/[0.08]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Right Header Controls: Tone, Volume, Settings */}
          <div className="flex items-center gap-2.5 relative">
            {/* Tone picker */}
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setToneMenuOpen((o) => !o);
                  setVolumeOpen(false);
                }}
                className="ep-tone-btn h-10 px-3.5 rounded-full inline-flex items-center gap-2 text-[13px] font-semibold text-[#ECEEF3] cursor-pointer"
                title="Guitar tone"
              >
                <svg viewBox="0 0 16 17" className="w-3.5 h-4 shrink-0">
                  <defs>
                    <linearGradient id="pickGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#FFB37A" />
                      <stop offset="55%" stopColor="#FF8FB8" />
                      <stop offset="100%" stopColor="#BE9BFF" />
                    </linearGradient>
                  </defs>
                  <path d="M 8,0 C 12,0 16,1.2 16,4.2 C 16,8.6 11.2,17 8,17 C 4.8,17 0,8.6 0,4.2 C 0,1.2 4,0 8,0 Z" fill="url(#pickGrad)" />
                </svg>
                <span className="hidden md:inline">{currentTone.name}</span>
                <span className="text-[10px] opacity-70">▾</span>
              </button>

              {toneMenuOpen && (
                <div
                  className="ep-dialog absolute right-0 mt-2 w-[280px] rounded-[20px] p-2.5 z-40 space-y-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  {TONES.map((t) => {
                    const active = t.id === prefs.tone;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          updatePrefs({ tone: t.id });
                          // Audition an A power/minor chord on tone switch
                          guitarAudio.playNotes(
                            [45, 52, 57, 60, 64].map((m) => ({ frequency: frequencyOfMidi(m), durationSec: 1.0 })),
                            t.id,
                            18
                          );
                        }}
                        className={`w-full text-left px-3.5 py-2.5 rounded-2xl border transition-all cursor-pointer ${
                          active
                            ? 'ep-tone-btn text-white'
                            : 'border-transparent hover:bg-white/[0.08] text-[#ECEEF3]'
                        }`}
                      >
                        <div className="text-sm font-semibold">{t.name}</div>
                        <div className="text-xs text-[#8C919D]">{t.description}</div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Volume */}
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setVolumeOpen((o) => !o);
                  setToneMenuOpen(false);
                }}
                className="ep-glass w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/[0.12] cursor-pointer"
                title={`Volume: ${prefs.volume}%`}
              >
                <svg viewBox="0 0 18 18" className="w-[17px] h-[17px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M1,6 H4 L9,2 V16 L4,12 H1 Z M12,6 A4,4 0 0 1 12,12 M14.5,3.5 A7.5,7.5 0 0 1 14.5,14.5" />
                </svg>
              </button>
              {volumeOpen && (
                <div
                  className="ep-dialog absolute right-0 mt-2 w-[230px] rounded-[20px] p-4 z-40 space-y-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex justify-between text-xs">
                    <span>Volume</span>
                    <span className="text-[#8C919D]">{prefs.volume}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={prefs.volume}
                    onChange={(e) => updatePrefs({ volume: Number(e.target.value) })}
                    className="w-full ep-slider"
                  />
                </div>
              )}
            </div>

            {/* Settings */}
            <button
              type="button"
              onClick={() => {
                setToneMenuOpen(false);
                setVolumeOpen(false);
                setSettingsOpen(true);
              }}
              className="ep-glass w-10 h-10 rounded-full flex items-center justify-center text-lg hover:bg-white/[0.12] cursor-pointer"
              title="Settings"
            >
              ⚙
            </button>
          </div>
        </header>

        {/* ===== Main Workspace ===== */}
        {section === 'technique' ? (
          <TechniqueView
            onOpenFeaturedRiff={(key) => {
              const found = FEATURED_PIECES.find((p) => p.key === key);
              if (found) openFeaturedPiece(found);
            }}
          />
        ) : (
          <div className="flex flex-col gap-2.5 flex-1">
            {/* Top 3-column Work Row: File Rail | Editor/Theory Panel | Info Panel */}
            <div className="grid grid-cols-1 lg:grid-cols-[148px_1fr_330px] gap-2.5 items-stretch">
              {/* Left File Rail */}
              <aside className="ep-glass rounded-[22px] p-2.5 flex lg:flex-col gap-1 justify-start">
                <button
                  type="button"
                  onClick={() => setLibraryOpen(true)}
                  className="px-3 py-2 rounded-xl text-left text-sm font-medium text-[#ECEEF3] hover:bg-white/[0.08] transition-colors cursor-pointer"
                >
                  Library
                </button>
                <button
                  type="button"
                  onClick={() => setSaveOpen(true)}
                  className="px-3 py-2 rounded-xl text-left text-sm font-medium text-[#ECEEF3] hover:bg-white/[0.08] transition-colors cursor-pointer"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setExportOpen(true)}
                  className="px-3 py-2 rounded-xl text-left text-sm font-medium text-[#ECEEF3] hover:bg-white/[0.08] transition-colors cursor-pointer"
                >
                  Export
                </button>
                <div className="hidden lg:block flex-1" />
                <button
                  type="button"
                  onClick={() => setTuningOpen(true)}
                  className="px-3 py-2 rounded-xl text-left text-xs text-[#8C919D] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                >
                  <div className="font-medium text-[#ECEEF3]">{tuning.name}</div>
                  <div className="text-[11px] text-[#8C919D]">{tuningNotesLabel(tuning)}</div>
                </button>
              </aside>

              {/* Center Panel: Theory OR Phrase Step Editor */}
              <section className="ep-glass rounded-[22px] px-4 py-3.5 flex flex-col gap-2.5 overflow-hidden">
                {section === 'theory' ? (
                  <>
                    {/* Theory sub-mode switch + Root picker */}
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="ep-glass rounded-full p-1 inline-flex items-center gap-0.5">
                        {(
                          [
                            { id: 'note', label: 'Note' },
                            { id: 'chord', label: 'Chord' },
                            { id: 'scale', label: 'Scale' },
                            { id: 'interval', label: 'Interval' },
                            { id: 'voicing', label: 'Custom chord' },
                          ] as { id: TheoryMode; label: string }[]
                        ).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              stopTheoryPlayback();
                              setTheoryMode(m.id);
                              setShapeIndex(0);
                            }}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                              theoryMode === m.id
                                ? 'bg-[#E8ECF5] text-[#0B0C10]'
                                : 'text-[#ECEEF3] hover:bg-white/[0.08]'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>

                      {/* Root Note Picker */}
                      <div
                        className={`ep-glass rounded-full p-1 inline-flex items-center gap-0.5 overflow-x-auto max-w-full ${
                          theoryMode === 'voicing' && voicingNotes.length === 0 ? 'opacity-40 pointer-events-none' : ''
                        }`}
                      >
                        {NOTE_NAMES.map((lbl, pc) => {
                          const active =
                            theoryMode === 'voicing'
                              ? recognizedVoicing?.root === pc
                              : root === pc;
                          return (
                            <button
                              key={lbl}
                              type="button"
                              onClick={() => {
                                if (theoryMode === 'voicing' && voicingNotes.length > 0) {
                                  const curRoot = recognizedVoicing?.root ?? mod12(voicingNotes[0].midi);
                                  let shift = mod12(pc - curRoot);
                                  if (shift > 6) shift -= 12;
                                  const minFret = Math.min(...voicingNotes.map((n) => n.fret));
                                  if (minFret + shift < 0) shift += 12;
                                  setVoicingNotes((prev) =>
                                    prev.map((n) => ({
                                      ...n,
                                      fret: Math.min(prefs.visibleFrets, Math.max(0, n.fret + shift)),
                                      midi: n.midi + shift,
                                    }))
                                  );
                                } else {
                                  setRoot(pc);
                                }
                              }}
                              className={`w-8 h-8 rounded-full text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                                active
                                  ? 'bg-[#E8ECF5] text-[#0B0C10]'
                                  : 'text-[#ECEEF3] hover:bg-white/[0.10]'
                              }`}
                            >
                              {lbl}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Theory mode controls */}
                    {theoryMode === 'note' && (
                      <p className="text-sm text-[#8C919D] pt-1">
                        Pick a note above or click anywhere on the fretboard. Right-click a fret to build an interval, chord, or scale from it.
                      </p>
                    )}

                    {theoryMode === 'chord' && (
                      <div className="space-y-2">
                        {/* Common chord presets */}
                        <div className="flex items-center gap-2 overflow-x-auto ep-scroll pb-1">
                          <span className="text-xs font-semibold text-[#D6DEFF] shrink-0">Common:</span>
                          {CHORD_PRESETS.map((preset) => {
                            const active =
                              chordQuality === preset.quality &&
                              chordExtensions.length === preset.extensions.length &&
                              preset.extensions.every((e) => chordExtensions.includes(e));
                            return (
                              <button
                                key={preset.symbol}
                                type="button"
                                onClick={() => {
                                  setChordQuality(preset.quality);
                                  setChordExtensions([...preset.extensions]);
                                }}
                                className={`px-3 py-1 rounded-full text-xs border transition-colors shrink-0 cursor-pointer ${
                                  active
                                    ? 'bg-[#E8ECF5] text-[#0B0C10] border-transparent font-semibold'
                                    : 'bg-white/[0.06] border-white/15 text-[#ECEEF3] hover:bg-white/[0.12]'
                                }`}
                              >
                                {preset.symbol}
                              </button>
                            );
                          })}
                        </div>

                        {/* Quality */}
                        <div className="grid grid-cols-[84px_1fr] items-center gap-2">
                          <span className="text-xs text-[#8C919D]">Type</span>
                          <div className="flex items-center gap-1.5 overflow-x-auto ep-scroll pb-1">
                            {CHORD_QUALITIES.map((q) => (
                              <button
                                key={q.id}
                                type="button"
                                title={q.mood}
                                onClick={() => {
                                  setChordQuality(q.id);
                                  if (q.id === 'Power') setChordExtensions([]);
                                  else {
                                    setChordExtensions((prev) =>
                                      prev.filter((ext) => validateChordExtensions(q.id, [ext]) === null)
                                    );
                                  }
                                }}
                                className={`px-3 py-1 rounded-full text-xs border transition-colors shrink-0 cursor-pointer ${
                                  chordQuality === q.id
                                    ? 'bg-[#E8ECF5] text-[#0B0C10] border-transparent font-semibold'
                                    : 'bg-white/[0.06] border-white/15 text-[#ECEEF3] hover:bg-white/[0.12]'
                                }`}
                              >
                                {q.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Extensions */}
                        <div className="grid grid-cols-[84px_1fr] items-center gap-2">
                          <span className="text-xs text-[#8C919D]">Extensions</span>
                          <div className="flex items-center gap-1.5 overflow-x-auto ep-scroll pb-1">
                            {CHORD_EXTENSIONS.map((ext) => {
                              const checked = chordExtensions.includes(ext.id);
                              const candidate = checked
                                ? chordExtensions.filter((e) => e !== ext.id)
                                : [...chordExtensions, ext.id];
                              const err = !checked ? validateChordExtensions(chordQuality, candidate) : null;
                              return (
                                <button
                                  key={ext.id}
                                  type="button"
                                  disabled={Boolean(err)}
                                  title={err ?? `${ext.symbol}: ${ext.mood}`}
                                  onClick={() => setChordExtensions(candidate)}
                                  className={`px-3 py-1 rounded-full text-xs border transition-colors shrink-0 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                                    checked
                                      ? 'bg-[#5B7CFF]/25 border-[#5B7CFF] text-white font-semibold'
                                      : 'bg-white/[0.06] border-white/15 text-[#ECEEF3] hover:bg-white/[0.12]'
                                  }`}
                                >
                                  {ext.symbol}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    {theoryMode === 'scale' && (
                      <div className="space-y-2">
                        <div className="grid grid-cols-[84px_1fr] items-center gap-2">
                          <span className="text-xs text-[#8C919D]">Family</span>
                          <div className="flex items-center gap-1.5 overflow-x-auto ep-scroll pb-1">
                            {SCALE_FAMILIES.map((f) => (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => {
                                  setScaleFamily(f.id);
                                  const first = SCALES.find((s) => s.family === f.id);
                                  if (first) setScaleId(first.id);
                                  setShapeIndex(0);
                                }}
                                className={`px-3 py-1 rounded-full text-xs border transition-colors shrink-0 cursor-pointer ${
                                  scaleFamily === f.id
                                    ? 'bg-[#E8ECF5] text-[#0B0C10] border-transparent font-semibold'
                                    : 'bg-white/[0.06] border-white/15 text-[#ECEEF3] hover:bg-white/[0.12]'
                                }`}
                              >
                                {f.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-[84px_1fr] items-center gap-2">
                          <span className="text-xs text-[#8C919D]">Scale</span>
                          <div className="flex items-center gap-1.5 overflow-x-auto ep-scroll pb-1">
                            {scalesInFamily.map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                title={s.mood}
                                onClick={() => {
                                  setScaleId(s.id);
                                  setShapeIndex(0);
                                }}
                                className={`px-3 py-1 rounded-full text-xs border capitalize transition-colors shrink-0 cursor-pointer ${
                                  scaleId === s.id
                                    ? 'bg-[#E8ECF5] text-[#0B0C10] border-transparent font-semibold'
                                    : 'bg-white/[0.06] border-white/15 text-[#ECEEF3] hover:bg-white/[0.12]'
                                }`}
                              >
                                {s.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {theoryMode === 'interval' && (
                      <div className="grid grid-cols-[84px_1fr] items-start gap-2">
                        <span className="text-xs text-[#8C919D] pt-1.5">Size</span>
                        <div className="flex flex-wrap gap-1.5">
                          {INTERVALS.map((iv) => (
                            <button
                              key={iv.semitones}
                              type="button"
                              title={iv.mood}
                              onClick={() => setIntervalSemitones(iv.semitones)}
                              className={`px-3 py-1 rounded-full text-xs border transition-colors cursor-pointer ${
                                intervalSemitones === iv.semitones
                                  ? 'bg-[#E8ECF5] text-[#0B0C10] border-transparent font-semibold'
                                  : 'bg-white/[0.06] border-white/15 text-[#ECEEF3] hover:bg-white/[0.12]'
                              }`}
                            >
                              {iv.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {theoryMode === 'voicing' && (
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <p className="text-xs text-[#8C919D] max-w-xl">
                          Click the neck to put a note on a string, click again to remove it. Pick a new root above to transpose the whole chord.
                        </p>
                        <button
                          type="button"
                          onClick={() => setVoicingNotes([])}
                          className="px-3.5 py-1.5 rounded-xl text-xs bg-white/[0.07] border border-white/15 hover:bg-white/[0.14] cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    )}

                    {/* Neck / Shape Isolation Switch */}
                    {(theoryMode === 'chord' || theoryMode === 'scale' || theoryMode === 'interval') && (
                      <div className="grid grid-cols-[84px_1fr] items-center gap-2 pt-1 border-t border-white/[0.07]">
                        <span className="text-xs text-[#8C919D]">Neck</span>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <div className="ep-glass rounded-full p-0.5 inline-flex items-center">
                            <button
                              type="button"
                              onClick={() => setIsolateShape(false)}
                              className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                                !isolateShape ? 'bg-[#E8ECF5] text-[#0B0C10]' : 'text-[#ECEEF3]'
                              }`}
                            >
                              Whole neck
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsolateShape(true)}
                              className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                                isolateShape ? 'bg-[#E8ECF5] text-[#0B0C10]' : 'text-[#ECEEF3]'
                              }`}
                            >
                              Isolate shape
                            </button>
                          </div>

                          {isolateShape && shapeCatalog.options.length > 0 && (
                            <div className="flex items-center gap-1.5 overflow-x-auto ep-scroll">
                              <span className="text-xs text-[#8C919D] mr-1">{shapeCatalog.title}:</span>
                              {shapeCatalog.options.map((opt, idx) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  title={opt.hint}
                                  onClick={() => setShapeIndex(idx)}
                                  className={`px-2.5 py-1 rounded-full text-xs border transition-colors cursor-pointer ${
                                    safeShapeIdx === idx
                                      ? 'bg-[#E8ECF5] text-[#0B0C10] border-transparent font-semibold'
                                      : 'bg-white/[0.06] border-white/15 text-[#ECEEF3] hover:bg-white/[0.12]'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  /* ===== Phrase Editor Panel ===== */
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#8C919D]">
                      <span>Press Enter to add a step and Space to play or pause</span>
                      {selectedStep && (
                        <span className="text-[#B5BAC7]">
                          Step {selectedStepIdx + 1} / {phrase.steps.length}
                        </span>
                      )}
                    </div>

                    {/* Duration Row */}
                    <div className="grid grid-cols-[78px_1fr] items-center gap-2">
                      <span className="text-xs text-[#8C919D]">Duration</span>
                      <div className="flex items-center gap-1.5 overflow-x-auto ep-scroll pb-1">
                        {BASE_DURATIONS.map((d) => {
                          const active = selectedStep?.duration.denominator === d.denom;
                          return (
                            <button
                              key={d.id}
                              type="button"
                              title={d.hint}
                              disabled={!selectedStep}
                              onClick={() =>
                                mutateSelectedStep((step) => ({
                                  ...step,
                                  duration: { ...step.duration, numerator: 1, denominator: d.denom },
                                }))
                              }
                              className={`px-3 py-1 rounded-full text-xs border shrink-0 cursor-pointer disabled:opacity-40 ${
                                active
                                  ? 'bg-[#E8ECF5] text-[#0B0C10] border-transparent font-semibold'
                                  : 'bg-white/[0.06] border-white/15 text-[#ECEEF3] hover:bg-white/[0.12]'
                              }`}
                            >
                              {d.symbol} {d.label}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          disabled={!selectedStep}
                          onClick={() =>
                            mutateSelectedStep((step) => ({
                              ...step,
                              duration: { ...step.duration, dotted: !step.duration.dotted },
                            }))
                          }
                          className={`px-3 py-1 rounded-full text-xs border shrink-0 cursor-pointer disabled:opacity-40 ${
                            selectedStep?.duration.dotted
                              ? 'bg-[#5B7CFF]/25 border-[#5B7CFF] text-white font-semibold'
                              : 'bg-white/[0.06] border-white/15 text-[#ECEEF3]'
                          }`}
                        >
                          Dotted
                        </button>
                        <button
                          type="button"
                          disabled={!selectedStep}
                          onClick={() =>
                            mutateSelectedStep((step) => ({
                              ...step,
                              duration: { ...step.duration, triplet: !step.duration.triplet },
                            }))
                          }
                          className={`px-3 py-1 rounded-full text-xs border shrink-0 cursor-pointer disabled:opacity-40 ${
                            selectedStep?.duration.triplet
                              ? 'bg-[#5B7CFF]/25 border-[#5B7CFF] text-white font-semibold'
                              : 'bg-white/[0.06] border-white/15 text-[#ECEEF3]'
                          }`}
                        >
                          Triplet
                        </button>
                        <button
                          type="button"
                          disabled={!selectedStep || selectedStepIdx === 0}
                          onClick={() => {
                            if (selectedStepIdx === 0 || !selectedStep) return;
                            const prev = phrase.steps[selectedStepIdx - 1];
                            mutateSelectedStep((step) => ({
                              ...step,
                              tied: !step.tied,
                              notes: !step.tied ? prev.notes : step.notes,
                            }));
                          }}
                          className={`px-3 py-1 rounded-full text-xs border shrink-0 cursor-pointer disabled:opacity-40 ${
                            selectedStep?.tied
                              ? 'bg-[#5B7CFF]/25 border-[#5B7CFF] text-white font-semibold'
                              : 'bg-white/[0.06] border-white/15 text-[#ECEEF3]'
                          }`}
                        >
                          Tie
                        </button>
                      </div>
                    </div>

                    {/* Note target selector (All notes or single note in chord step) */}
                    <div className="grid grid-cols-[78px_1fr] items-center gap-2">
                      <span className="text-xs text-[#8C919D]">Notes</span>
                      <div className="flex items-center gap-1.5 overflow-x-auto ep-scroll pb-0.5">
                        <button
                          type="button"
                          onClick={() => setSelectedNoteString(null)}
                          className={`px-3 py-1 rounded-full text-xs border shrink-0 cursor-pointer ${
                            selectedNoteString === null
                              ? 'bg-[#E8ECF5] text-[#0B0C10] border-transparent font-semibold'
                              : 'bg-white/[0.06] border-white/15 text-[#ECEEF3]'
                          }`}
                        >
                          All notes
                        </button>
                        {selectedStep?.notes.map((n) => (
                          <button
                            key={n.stringIndex}
                            type="button"
                            onClick={() => setSelectedNoteString(n.stringIndex)}
                            className={`px-3 py-1 rounded-full text-xs border shrink-0 cursor-pointer ${
                              selectedNoteString === n.stringIndex
                                ? 'bg-[#E8ECF5] text-[#0B0C10] border-transparent font-semibold'
                                : 'bg-white/[0.06] border-white/15 text-[#ECEEF3]'
                            }`}
                          >
                            {noteName(n.midi)} (s{6 - n.stringIndex} f{n.fret})
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Technique / Articulation Chips */}
                    <div className="grid grid-cols-[78px_1fr] items-start gap-2">
                      <span className="text-xs text-[#8C919D] pt-1">Technique</span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { key: 'letRing', label: 'Let ring' },
                            { key: 'palmMute', label: 'Palm mute' },
                            { key: 'dead', label: 'Dead (x)' },
                            { key: 'staccato', label: 'Staccato' },
                            { key: 'legato', label: 'Legato (h/p)' },
                            { key: 'accent', label: 'Accent' },
                            { key: 'ghost', label: 'Ghost' },
                          ] as { key: keyof NoteStyle; label: string }[]
                        ).map((chip) => {
                          const on = Boolean(activeStyle[chip.key]);
                          return (
                            <button
                              key={chip.key}
                              type="button"
                              disabled={!isExploring && (!selectedStep || selectedStep.notes.length === 0)}
                              onClick={() => updateTargetNotesStyle({ [chip.key]: !on })}
                              className={`px-2.5 py-1 rounded-full text-xs border transition-colors cursor-pointer disabled:opacity-40 ${
                                on
                                  ? 'bg-[#5B7CFF]/25 border-[#5B7CFF] text-white font-semibold'
                                  : 'bg-white/[0.06] border-white/15 text-[#ECEEF3] hover:bg-white/[0.12]'
                              }`}
                            >
                              {chip.label}
                            </button>
                          );
                        })}

                        {/* Bend popover */}
                        <div className="relative">
                          <button
                            type="button"
                            disabled={!isExploring && (!selectedStep || selectedStep.notes.every((n) => n.fret === 0))}
                            onClick={(e) => {
                              e.stopPropagation();
                              setBendMenuOpen((o) => !o);
                              setHarmonicMenuOpen(false);
                            }}
                            className={`px-2.5 py-1 rounded-full text-xs border inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 ${
                              activeTechnique.bendSemitones > 0
                                ? 'bg-[#5B7CFF]/25 border-[#5B7CFF] text-white font-semibold'
                                : 'bg-white/[0.06] border-white/15 text-[#ECEEF3]'
                            }`}
                          >
                            Bend
                            {activeTechnique.bendSemitones > 0
                              ? ` ${activeTechnique.bendSemitones === 1 ? '½' : activeTechnique.bendSemitones === 2 ? 'full' : '1½'}`
                              : ''}
                            <span className="text-[10px] opacity-70">▾</span>
                          </button>
                          {bendMenuOpen && (
                            <div
                              className="ep-dialog absolute left-0 mt-1.5 p-3 rounded-2xl z-40 w-[230px] space-y-2"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex flex-wrap gap-1.5">
                                {[
                                  { val: 0, label: 'None' },
                                  { val: 1, label: '½' },
                                  { val: 2, label: 'Full' },
                                  { val: 3, label: '1½' },
                                ].map((b) => (
                                  <button
                                    key={b.val}
                                    type="button"
                                    onClick={() => updateTargetNotesTechnique({ bendSemitones: b.val })}
                                    className={`px-2.5 py-1 rounded-xl text-xs border cursor-pointer ${
                                      activeTechnique.bendSemitones === b.val
                                        ? 'bg-[#E8ECF5] text-[#0B0C10] border-transparent font-semibold'
                                        : 'bg-white/[0.06] border-white/15 text-[#ECEEF3]'
                                    }`}
                                  >
                                    {b.label}
                                  </button>
                                ))}
                              </div>
                              <button
                                type="button"
                                onClick={() => updateTargetNotesTechnique({ release: !activeTechnique.release })}
                                className={`px-3 py-1 rounded-xl text-xs border cursor-pointer ${
                                  activeTechnique.release
                                    ? 'bg-[#5B7CFF]/25 border-[#5B7CFF] text-white'
                                    : 'bg-white/[0.06] border-white/15 text-[#ECEEF3]'
                                }`}
                              >
                                Release ↓
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Vibrato */}
                        <button
                          type="button"
                          disabled={!isExploring && (!selectedStep || selectedStep.notes.every((n) => n.fret === 0))}
                          onClick={() => updateTargetNotesTechnique({ vibrato: !activeTechnique.vibrato })}
                          className={`px-2.5 py-1 rounded-full text-xs border cursor-pointer disabled:opacity-40 ${
                            activeTechnique.vibrato
                              ? 'bg-[#5B7CFF]/25 border-[#5B7CFF] text-white font-semibold'
                              : 'bg-white/[0.06] border-white/15 text-[#ECEEF3]'
                          }`}
                        >
                          Vibrato ~
                        </button>

                        {/* Harmonic popover */}
                        <div className="relative">
                          <button
                            type="button"
                            disabled={!isExploring && (!selectedStep || selectedStep.notes.length === 0)}
                            onClick={(e) => {
                              e.stopPropagation();
                              setHarmonicMenuOpen((o) => !o);
                              setBendMenuOpen(false);
                            }}
                            className={`px-2.5 py-1 rounded-full text-xs border inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 ${
                              activeStyle.harmonic && activeStyle.harmonic !== 'None'
                                ? 'bg-[#5B7CFF]/25 border-[#5B7CFF] text-white font-semibold'
                                : 'bg-white/[0.06] border-white/15 text-[#ECEEF3]'
                            }`}
                          >
                            Harmonic <span className="text-[10px] opacity-70">▾</span>
                          </button>
                          {harmonicMenuOpen && (
                            <div
                              className="ep-dialog absolute left-0 mt-1.5 p-3 rounded-2xl z-40 w-[250px] space-y-2"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex flex-wrap gap-1.5">
                                {(['None', 'Natural', 'Pinch', 'Artificial', 'Semi'] as HarmonicKind[]).map((hk) => (
                                  <button
                                    key={hk}
                                    type="button"
                                    onClick={() =>
                                      updateTargetNotesStyle({
                                        harmonic: hk,
                                        harmonicMultiple: hk === 'None' ? undefined : activeStyle.harmonicMultiple ?? 2,
                                      })
                                    }
                                    className={`px-2.5 py-1 rounded-xl text-xs border cursor-pointer ${
                                      (activeStyle.harmonic ?? 'None') === hk
                                        ? 'bg-[#E8ECF5] text-[#0B0C10] border-transparent font-semibold'
                                        : 'bg-white/[0.06] border-white/15 text-[#ECEEF3]'
                                    }`}
                                  >
                                    {hk}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </section>

              {/* Right Info Panel */}
              <aside className="ep-glass rounded-[22px] p-4 flex flex-col justify-between gap-3">
                {section === 'theory' ? (
                  <>
                    <div className="space-y-1.5">
                      <h1 className="text-[26px] leading-tight font-semibold text-white truncate" title={theoryInfo.title}>
                        {theoryInfo.title}
                      </h1>
                      {theoryInfo.notesText && (
                        <div className="text-xs text-[#8C919D] leading-snug">{theoryInfo.notesText}</div>
                      )}
                      <p className="text-[13px] text-[#D2D6E1] leading-snug pt-1 line-clamp-4">
                        {theoryInfo.description}
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      <div className="text-[11.5px] text-[#8C919D] truncate">{status}</div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleAddTheoryToEditor}
                          className="flex-1 py-1.5 px-3 rounded-xl text-xs font-medium bg-white/[0.08] border border-white/15 hover:bg-white/[0.14] cursor-pointer"
                        >
                          + Add to editor
                        </button>
                        {theoryMode === 'chord' && (
                          <button
                            type="button"
                            onClick={handleEditChordAsVoicing}
                            className="py-1.5 px-3 rounded-xl text-xs font-medium bg-white/[0.08] border border-white/15 hover:bg-white/[0.14] cursor-pointer"
                          >
                            Edit as custom
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-3 pt-0.5">
                        <button
                          type="button"
                          onClick={playTheoryElement}
                          className="w-12 h-12 rounded-full bg-[#5B7CFF] hover:bg-[#7391FF] text-white text-lg flex items-center justify-center shrink-0 shadow-[0_0_24px_rgba(91,124,255,0.45)] cursor-pointer"
                          title="Play / Stop (Space)"
                        >
                          {theoryPlaying ? '■' : '▶'}
                        </button>
                        <div className="flex-1 space-y-1.5">
                          <div className="grid grid-cols-3 gap-1">
                            {[
                              { label: 'Arp', active: isArpeggio, toggle: () => setIsArpeggio((v) => !v) },
                              { label: 'Rev', active: isArpeggioReversed, toggle: () => setIsArpeggioReversed((v) => !v) },
                              { label: 'Loop', active: isArpeggioLooped, toggle: () => setIsArpeggioLooped((v) => !v) },
                            ].map((b) => (
                              <button
                                key={b.label}
                                type="button"
                                onClick={b.toggle}
                                className={`py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                                  b.active
                                    ? 'bg-[#5B7CFF]/28 border-[#5B7CFF] text-white'
                                    : 'bg-white/[0.06] border-white/15 text-[#D8DCE6]'
                                }`}
                              >
                                {b.label}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="range"
                              min={40}
                              max={220}
                              step={5}
                              value={arpeggioBpm}
                              onChange={(e) => setArpeggioBpm(Number(e.target.value))}
                              className="flex-1 ep-slider"
                            />
                            <span className="text-[11px] text-[#8C919D] w-14 text-right">{arpeggioBpm} BPM</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  /* Phrase Info Panel */
                  <>
                    <div className="space-y-1">
                      <h1 className="text-[22px] leading-tight font-semibold text-white truncate" title={phrase.title}>
                        {phrase.title || 'Untitled phrase'}
                      </h1>
                      <p className="text-xs text-[#8C919D] line-clamp-3 leading-relaxed">{describePhrase(phrase)}</p>
                    </div>

                    <div className="space-y-2">
                      {/* Inline Tempo controls */}
                      <div className="flex items-center gap-2">
                        <div className="flex flex-col">
                          <button
                            type="button"
                            onClick={() =>
                              setPhrase((p) => ({ ...p, tempo: Math.min(260, p.tempo + 1) }))
                            }
                            className="text-[9px] px-1.5 py-0.5 text-[#8C919D] hover:text-white cursor-pointer"
                          >
                            ▲
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPhrase((p) => ({ ...p, tempo: Math.max(30, p.tempo - 1) }))
                            }
                            className="text-[9px] px-1.5 py-0.5 text-[#8C919D] hover:text-white cursor-pointer"
                          >
                            ▼
                          </button>
                        </div>
                        <input
                          type="number"
                          min={30}
                          max={260}
                          value={phrase.tempo}
                          onChange={(e) => {
                            const val = Math.max(30, Math.min(260, Number(e.target.value) || 100));
                            setPhrase((p) => ({ ...p, tempo: val }));
                          }}
                          className="w-14 text-center text-base font-semibold bg-white/[0.06] border border-white/12 rounded-lg py-0.5 text-white focus:border-[#BE9BFF] focus:outline-none"
                        />
                        <span className="text-sm text-[#D4D8E2]">
                          BPM · {phrase.beatsPerBar}/4 · {phraseBarCount(phrase)} bars
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs text-[#8C919D]">
                        <span className="truncate">{status}</span>
                      </div>
                    </div>
                  </>
                )}
              </aside>
            </div>

            {/* ===== Transport Bar (Editor mode) ===== */}
            {section === 'editor' && (
              <div className="ep-glass rounded-[28px] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2.5">
                {/* Left: Step editing tools */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={clearPhrase}
                    className="px-3 py-1.5 rounded-xl text-xs font-medium bg-white/[0.07] border border-white/15 hover:bg-white/[0.13] cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    disabled={undoStack.length === 0}
                    onClick={handleUndo}
                    title="Undo (Ctrl+Z)"
                    className="px-2.5 py-1.5 rounded-xl text-xs bg-white/[0.07] border border-white/15 hover:bg-white/[0.13] disabled:opacity-35 cursor-pointer"
                  >
                    ↶
                  </button>
                  <button
                    type="button"
                    disabled={redoStack.length === 0}
                    onClick={handleRedo}
                    title="Redo (Ctrl+Y)"
                    className="px-2.5 py-1.5 rounded-xl text-xs bg-white/[0.07] border border-white/15 hover:bg-white/[0.13] disabled:opacity-35 cursor-pointer"
                  >
                    ↷
                  </button>
                  <button
                    type="button"
                    disabled={!selectedStep}
                    onClick={() => {
                      if (!selectedStep) return;
                      setClipboardSteps([{ ...selectedStep, id: nextStepId() }]);
                      setStatus('Copied 1 step');
                    }}
                    title="Copy selected step"
                    className="px-2.5 py-1.5 rounded-xl text-xs bg-white/[0.07] border border-white/15 hover:bg-white/[0.13] disabled:opacity-35 cursor-pointer"
                  >
                    Copy
                  </button>
                  <button
                    type="button"
                    disabled={clipboardSteps.length === 0}
                    onClick={() => {
                      const pasted = clipboardSteps.map((s) => ({ ...s, id: nextStepId(), tied: false }));
                      const at = phrase.steps.length === 0 ? 0 : selectedStepIdx + 1;
                      const next = [...phrase.steps];
                      next.splice(at, 0, ...pasted);
                      commitPhrase({ ...phrase, steps: next }, at);
                      setStatus(`Pasted ${pasted.length} step`);
                    }}
                    title="Paste copied step"
                    className="px-2.5 py-1.5 rounded-xl text-xs bg-white/[0.07] border border-white/15 hover:bg-white/[0.13] disabled:opacity-35 cursor-pointer"
                  >
                    Paste
                  </button>
                  <button
                    type="button"
                    disabled={phrase.steps.length === 0}
                    onClick={deleteSelectedStep}
                    className="px-3 py-1.5 rounded-xl text-xs bg-white/[0.07] border border-white/15 hover:bg-white/[0.13] disabled:opacity-35 cursor-pointer"
                  >
                    Delete step
                  </button>
                  <button
                    type="button"
                    onClick={addStepAfterSelected}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#5B7CFF]/25 border border-[#5B7CFF]/70 hover:bg-[#5B7CFF]/35 text-white cursor-pointer"
                  >
                    + Step
                  </button>

                  {/* Edit / Explore toggle */}
                  <div className="ep-glass rounded-full p-0.5 inline-flex items-center ml-1">
                    <button
                      type="button"
                      onClick={() => setIsExploring(false)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                        !isExploring ? 'bg-[#E8ECF5] text-[#0B0C10]' : 'text-[#ECEEF3]'
                      }`}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsExploring(true)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                        isExploring ? 'bg-[#E8ECF5] text-[#0B0C10]' : 'text-[#ECEEF3]'
                      }`}
                    >
                      Explore
                    </button>
                  </div>
                </div>

                {/* Right: Playback, Metronome, Speed, Play button */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsCountIn((v) => !v)}
                    className={`px-3 py-1.5 rounded-full text-xs border cursor-pointer ${
                      isCountIn
                        ? 'bg-[#5B7CFF]/25 border-[#5B7CFF] text-white font-semibold'
                        : 'bg-white/[0.06] border-white/15 text-[#ECEEF3]'
                    }`}
                  >
                    Count-in
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsLooping((v) => !v)}
                    className={`px-3 py-1.5 rounded-full text-xs border cursor-pointer ${
                      isLooping
                        ? 'bg-[#5B7CFF]/25 border-[#5B7CFF] text-white font-semibold'
                        : 'bg-white/[0.06] border-white/15 text-[#ECEEF3]'
                    }`}
                  >
                    Loop
                  </button>

                  {/* Metronome popover */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMetronomeOpen((o) => !o);
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs border inline-flex items-center gap-1.5 cursor-pointer shadow-[0_0_14px_rgba(190,155,255,0.2)] ${
                        metronomeOn
                          ? 'bg-[#5B7CFF]/30 border-[#5B7CFF] text-white font-semibold'
                          : 'bg-white/[0.06] border-white/15 text-[#ECEEF3]'
                      }`}
                      title="Metronome"
                    >
                      <svg viewBox="0 0 14 18" className="w-3 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5,1 H9 L13,17 H1 Z M7,13 L11,3" />
                      </svg>
                      <span className="text-[10px] opacity-70">▾</span>
                    </button>
                    {metronomeOpen && (
                      <div
                        className="ep-dialog absolute right-0 bottom-11 w-[260px] rounded-[20px] p-4 z-40 space-y-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => setMetronomeOn((v) => !v)}
                            className={`px-3 py-1 rounded-full text-xs border font-semibold cursor-pointer ${
                              metronomeOn
                                ? 'bg-[#5B7CFF] border-transparent text-white'
                                : 'bg-white/[0.07] border-white/15 text-[#ECEEF3]'
                            }`}
                          >
                            {metronomeOn ? 'Metronome on' : 'Start metronome'}
                          </button>
                          <span className="text-xs text-[#8C919D]">{prefs.bpm} BPM</span>
                        </div>
                        <input
                          type="range"
                          min={40}
                          max={220}
                          value={prefs.bpm}
                          onChange={(e) => updatePrefs({ bpm: Number(e.target.value) })}
                          className="w-full ep-slider"
                        />
                        <div className="flex gap-1.5">
                          {[
                            { val: 4, label: '4/4' },
                            { val: 3, label: '3/4' },
                            { val: 0, label: 'Even' },
                          ].map((m) => (
                            <button
                              key={m.label}
                              type="button"
                              onClick={() => updatePrefs({ meter: m.val })}
                              className={`px-3 py-1 rounded-xl text-xs border cursor-pointer ${
                                prefs.meter === m.val
                                  ? 'bg-[#E8ECF5] text-[#0B0C10] border-transparent font-semibold'
                                  : 'bg-white/[0.06] border-white/15 text-[#ECEEF3]'
                              }`}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Speed slider */}
                  <div className="flex items-center gap-2 pl-1">
                    <span className="text-xs text-[#D4D8E2] min-w-[96px] text-right">
                      {speedPercent}% · {effectivePlayBpm} BPM
                    </span>
                    <input
                      type="range"
                      min={25}
                      max={150}
                      step={5}
                      value={speedPercent}
                      onChange={(e) => setSpeedPercent(Number(e.target.value))}
                      className="w-20 ep-slider"
                      title="Playback speed"
                    />
                  </div>

                  {/* Play / Pause Button with breathing halo */}
                  <div className="relative ml-1 flex items-center justify-center">
                    <div
                      className={`absolute -inset-2.5 rounded-full ep-halo pointer-events-none ${
                        !hasPlayedOnce ? 'ep-halo-inviting' : 'opacity-40'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={togglePhrasePlay}
                      className="relative w-12 h-12 rounded-full bg-[#5B7CFF] hover:bg-[#7391FF] text-white text-lg flex items-center justify-center cursor-pointer transition-colors"
                      title="Play / Pause (Space)"
                    >
                      {isPlayingPhrase ? '⏸' : '▶'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ===== Interactive Rosewood Fretboard ===== */}
            <div className="py-1">
              <Fretboard
                tuning={tuning}
                visibleFrets={prefs.visibleFrets}
                dots={fretboardDots}
                degreeColors={prefs.degreeColors}
                coloredStrings={prefs.coloredStrings}
                flipNeck={prefs.flipNeck}
                sounding={sounding}
                onFretClick={handleFretClick}
                onFretContextMenu={(stringIndex, fret, clientX, clientY) => {
                  const pc = mod12(tuning.openStringsMidi[stringIndex] + fret);
                  setContextMenu({ x: clientX, y: clientY, stringIndex, fret, pitchClass: pc });
                }}
              />
            </div>

            {/* ===== 6-String Phrase Tab Strip (Editor mode) ===== */}
            {section === 'editor' && (
              <PhraseTabStrip
                phrase={phrase}
                tuning={tuning}
                selectedStepIndex={selectedStepIdx}
                playingStepIndex={playingStepIdx}
                isExploring={isExploring}
                onSelectStep={(idx) => {
                  setSelectedStepIdx(idx);
                  setSelectedNoteString(null);
                  if (isPlayingPhrase) {
                    playPhraseFrom(idx);
                  }
                }}
                onSelectNoteInStep={(idx, strIdx) => {
                  setSelectedStepIdx(idx);
                  setSelectedNoteString(strIdx);
                }}
              />
            )}
          </div>
        )}

        {/* Quiet Footer */}
        <footer className="mt-auto pt-1 flex items-center justify-center gap-4 text-[11.5px] text-[#8C919D]">
          <span>Everpoint · Interactive Guitar Fretboard &amp; Karplus–Strong Synth</span>
        </footer>
      </div>

      {/* Right-click fret context menu ("Build from X") */}
      {contextMenu && (
        <div
          style={{ left: Math.min(contextMenu.x, window.innerWidth - 190), top: Math.min(contextMenu.y, window.innerHeight - 190) }}
          className="fixed z-50 ep-dialog rounded-2xl p-1.5 w-[180px] space-y-0.5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-3 py-1.5 text-[11px] font-semibold text-[#8C919D]">
            Build from {noteName(contextMenu.pitchClass)}
          </div>
          {(
            [
              { mode: 'note', label: 'Just this note' },
              { mode: 'interval', label: 'Interval' },
              { mode: 'chord', label: 'Chord' },
              { mode: 'scale', label: 'Scale' },
            ] as { mode: TheoryMode; label: string }[]
          ).map((item) => (
            <button
              key={item.mode}
              type="button"
              onClick={() => {
                setRoot(contextMenu.pitchClass);
                setTheoryMode(item.mode);
                setSection('theory');
                setContextMenu(null);
              }}
              className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-[#ECEEF3] hover:bg-white/[0.1] cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {/* Modals */}
      <LibraryModal
        open={libraryOpen}
        items={library}
        onClose={() => setLibraryOpen(false)}
        onOpenSaved={handleOpenSavedItem}
        onDeleteSaved={handleDeleteSavedItem}
        onOpenFeatured={openFeaturedPiece}
      />

      <SaveModal
        open={saveOpen}
        defaultName={section === 'editor' ? phrase.title || 'My phrase' : theoryInfo.title}
        onClose={() => setSaveOpen(false)}
        onSave={handleSaveConstruction}
      />

      <ExportModal
        open={exportOpen}
        canExportPhrase={phrase.steps.length > 0}
        onClose={() => setExportOpen(false)}
        onExportWav={() => {
          setStatus('Rendering WAV…');
          const blob = renderPhraseToWavBlob(phrase, prefs.tone, speedPercent);
          const safeName = (phrase.title || 'everpoint-phrase').replace(/[^a-z0-9-_ ]/gi, '').trim() || 'phrase';
          downloadBlob(`${safeName}.wav`, blob);
          setStatus(`Exported ${safeName}.wav`);
        }}
        onExportTextTab={() => {
          const text = exportPhraseAsTextTab(phrase, tuning);
          const safeName = (phrase.title || 'everpoint-phrase').replace(/[^a-z0-9-_ ]/gi, '').trim() || 'phrase';
          downloadTextFile(`${safeName}.txt`, text);
          setStatus(`Exported ${safeName}.txt`);
        }}
        onCopyTextTab={() => {
          const text = exportPhraseAsTextTab(phrase, tuning);
          void navigator.clipboard?.writeText(text);
          setStatus('Copied ASCII text tab to clipboard');
        }}
      />

      <TuningModal
        open={tuningOpen}
        tuning={tuning}
        onClose={() => setTuningOpen(false)}
        onChangeOffsets={(offsets) => {
          updatePrefs({ tuningOffsets: offsets });
          setStatus(`Tuning: ${tuningFromOffsets(offsets).name}`);
        }}
      />

      <SettingsModal
        open={settingsOpen}
        prefs={prefs}
        onClose={() => setSettingsOpen(false)}
        onUpdate={updatePrefs}
      />
    </div>
  );
}

export default App;
