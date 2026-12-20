# Phase 2 handoff

## Implemented

- Full viewport stage, paper setlist, centered lyrics, fullscreen performance, recording console and session report.

- Revised all 46 phrases. Word highlighting follows the same guide notes as pitch scoring. Imported LRC stays line-based.

- Local MP3/WAV playback with pause, restart, seeking, and monitor volume.
- LRC import with offset and repeated timestamps, current and upcoming lines, and three original arrangements with timed English lyrics, four-beat count-ins, and a switchable vocal guide.
- Opt-in microphone with YIN pitch, note names and confidence, plus mixed take playback and download. A take review shows measured range, sustained pitch stability, and a pitch timeline. Built-in songs also report octave-tolerant accuracy against their guide notes.

## Audio architecture

`src/audio.ts` owns the Web Audio clock and the one-shot backing source. Backing audio goes to the speakers and a separate recording mix. A synchronized guide stem goes only to the speakers. The microphone goes only to the pitch analyser and recording mix. A soft limiter feeds a temporary MediaRecorder destination per take. The recorder chooses a format supported by the browser. `pitch.ts`, `lyrics.ts`, and `demo.ts` can work independently of the interface in `main.ts`.

## Limitations

- Audio decoding and recording formats depend on browser support. Takes are held in memory until downloaded. Microphone capture needs permission and HTTPS or localhost.
- Pitch tracks a single clear voice from roughly 64 Hz to 1.05 kHz. Room noise, bleed, or multiple voices can reduce confidence. Imported lyrics use line timestamps. Accuracy counts clear samples within 50 cents of a sounding guide note after octave normalization. Silence, low-confidence samples, paused playback, and guide rests are excluded. Stability is within-note pitch variation in cents. Imported songs have no reference score.
- Monitor volume controls speaker output. The backing track uses a fixed level in recordings.

## Continue in Phase 2

1. Run `pnpm install --frozen-lockfile` and `pnpm dev`. Try the three built-in songs, then test a local MP3, LRC, mic input and a saved take.
2. Build the visual environment around the existing transport and analysis APIs. Keep microphone audio off the speaker path.
3. Refine the song and lyric presentation, test on mobile and across recording formats, then run `pnpm build` and update the preview.
