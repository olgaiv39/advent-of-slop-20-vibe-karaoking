# Unplugged After Midnight

One microphone. One take. Open a local MP3 or WAV backing track, add a timed LRC file and sing along. [Open the studio](https://olgaiv39.github.io/advent-of-slop-20-vibe-karaoking/) · [Day 20 — Vibe karaoking](https://advent-of-slop.quesma.com/day/20/)

Use Lyrics beside a song to read it before playback. During playback, Lyrics follows the current line. The first line and a countdown appear during the intro.

The optional **Acoustic setlist** opens three original songs on the same stage. The songbook contains the complete lyrics, keys, tempos and vocal ranges. [Read the songbook](SONGBOOK.md).

## Audio and privacy

Web Audio plays local files and renders the acoustic arrangements in the browser. The setlist uses a shared vocal score for timed words, the octave-selectable guide and pitch accuracy. Spoken words and rests are excluded from accuracy scoring. Web Audio also mixes the backing with your voice for recording.

The microphone is opt-in. YIN tracks a single clear voice to estimate range and sustained pitch stability. The mic feeds the analyser and the recording mix. Recordings, playback and imports stay on the device. Takes are held in memory until downloaded. Capture needs HTTPS or localhost and a browser with MediaRecorder support. Imported songs report measured vocal stats.

### Import and recording limits

Use mono or stereo MP3 or PCM WAV, up to 64 MiB and ten minutes. The studio checks file structure and supports 8–96 kHz sample rates. Decoded audio is limited to 112 MiB per track and 192 MiB including the current backing and guide. Long stereo or high-rate tracks can reach the memory limit before ten minutes. Unsupported or incomplete headers and MP3 frame layouts need a fresh export. If a file is too large to open alongside the current track, choose a smaller file or switch to the setlist first. A failed import keeps the current track.

Takes stop automatically at ten minutes or when they approach their recording size limit. A completed take remains available until the next successful take. Switching browser tabs keeps an active take where the browser supports background capture. Leaving the page releases the microphone and the audio session. Browser suspension or unusually late recording data can interrupt capture.

## Development

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm test
pnpm build
```

The setlist uses a local subset of [Caveat](https://github.com/googlefonts/caveat) under the [SIL Open Font License](public/licenses/caveat.txt). The stage illustration was created with OpenAI ImageGen and is hosted locally. The studio atmosphere draws on Nirvana’s unplugged performance. [Nirvana performing “The Man Who Sold the World” on MTV Unplugged](https://www.youtube.com/watch?v=fregObNcHC8).

Built in Codex with GPT-6 family models. Exact token usage was unavailable. The [Advent starter](https://github.com/QuesmaOrg/advent-of-slop-template) supplies the badge and publishing workflow.

## Docker

Run `docker compose up --build` to serve the production build locally. See the [Docker guide](docs/docker.md) for the port, development and validation commands.
