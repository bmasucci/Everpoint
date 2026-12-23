# Everpoint

An interactive guitar fretboard, music theory workbench, phrase tab editor, and plucked-string synthesizer running in the browser.

## Features

- **Interactive Rosewood Fretboard**: 15–24 frets, custom and preset tunings (Standard, Half-step down, Full-step down, Drop D, Drop C, Open G, Open D, DADGAD), left-handed / neck flip, degree or note-name labels, customizable degree color palette, ghost note overlays, and animated string vibration with bend and vibrato pitch motion.
- **Music Theory Workbench**: Explore individual notes, chords (7 qualities, 10 extensions, 21 common presets, custom voicing editor with chord recognition and inversions), 38 scales across 7 families, and 12 intervals. Isolate playable shapes across the neck (3-notes-per-string, pentatonic/blues boxes, root-window chord shapes) and audition strums or arpeggios.
- **Phrase Tab Editor**: Build multi-step guitar phrases on a 6-string tab strip with proportional note durations (whole through 16th, dotted, triplets, ties), articulations (bends, releases, vibrato), playing styles (let ring, palm mute, dead notes, staccato, legato, accent, ghost, harmonics), tempo/BPM, speed scaling, loop, count-in, metronome, undo/redo, copy/paste, and Explore mode.
- **Karplus-Strong Guitar Synthesizer & Audio Export**: Real-time Web Audio plucked-string synthesis across 6 tones (Acoustic, Nylon, Clean electric, Overdrive, Distortion, Synth) plus 16-bit PCM `.wav` rendering and plain-text ASCII guitar tab export.
- **Built-in Library & Technique Guide**: 14 featured riffs, scales, and pieces ready to load and play, local browser library saving, plus an illustrated 6-topic Technique Guide and riff breakdown.

## Web Edition Notes

This application was ported from the original .NET / Avalonia desktop and Android codebase to React, TypeScript, Tailwind CSS, and Vite for browser execution. Desktop/backend-specific features from the original native app — including Guitar Pro (`.gp`) binary file import/export, MIDI export, synchronized YouTube video playback, system tray integration, and online community publishing/accounts — are omitted in this web edition.

## Development

```bash
npm install
npm run dev      # Starts Vite on http://0.0.0.0:3000
npm run build    # Type-checks and builds for production
npm run lint     # Runs ESLint
```
