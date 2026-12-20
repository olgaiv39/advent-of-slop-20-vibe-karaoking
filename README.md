# Unplugged After Midnight

One microphone. One take. Open a local MP3 or WAV backing track, add a timed LRC file and sing along. [Open the studio](https://olgaiv39.github.io/advent-of-slop-20-vibe-karaoking/) · [Day 20 — Vibe karaoking](https://advent-of-slop.quesma.com/day/20/)

## Audio and privacy

Web Audio plays your backing track and mixes it with your voice for recording. Timed lyrics follow playback and seeking.

The microphone is opt-in. YIN tracks a single clear voice to estimate range and sustained pitch stability. The mic feeds the analyser and the recording mix. Recordings, playback and imports stay on the device. Takes are held in memory until downloaded. Capture needs HTTPS or localhost and a browser with MediaRecorder support. Imported songs report measured vocal stats.

## Development

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm test
pnpm build
```

The stage illustration was created with OpenAI ImageGen and is hosted locally. The studio atmosphere draws on Nirvana’s unplugged performance. [Nirvana performing “The Man Who Sold the World” on MTV Unplugged](https://www.youtube.com/watch?v=fregObNcHC8).

Built in Codex with GPT-6 family models. Exact token usage was unavailable. The [Advent starter](https://github.com/QuesmaOrg/advent-of-slop-template) supplies the badge and publishing workflow.
