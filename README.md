# Unplugged After Midnight

One microphone. One take. Choose an original song from the paper setlist and sing on a small acoustic stage, or bring a local MP3, WAV and timed LRC. [Open the studio](https://olgaiv39.github.io/advent-of-slop-20-vibe-karaoking/) · [Day 20 — Vibe karaoking](https://advent-of-slop.quesma.com/day/20/)

- **Last Light on the Landing** follows the habits that outlast a relationship. A fingerpicked motif returns alone before the final open chord.
- **Rust and Silence** moves from inherited restraint to a quiet decision to stay. Low strings give way to a pause and a sparse ending.
- **The Wrong Side of Sunday** puts a bright chorus against a story about work and family. The spoken bridge borrows the sound of hold music before the band returns and cuts out on the final word.

## Audio and privacy

TypeScript and Vite serve a static browser app. Web Audio renders deterministic plucked strings, bass, restrained drums and a shared short room response. The vocal score drives word highlighting, the optional guide and pitch scoring. The guide defaults to the alto / mezzo register and can be shifted an octave up or down without interrupting the backing. Spoken lines are timed and excluded from reference scoring.

The microphone is opt-in. YIN tracks a single clear voice to estimate range, sustained pitch stability and, for the built-in melodies, octave-tolerant pitch accuracy. The mic feeds the analyser and the recording mix. Guide audio goes to the speaker path. Recordings, playback and imports stay on the device. Takes are held in memory until downloaded. Capture needs HTTPS or localhost and a browser with MediaRecorder support. Imported songs report measured vocal stats.

## Development

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm test
pnpm build
```

The original music is rendered in the browser. The stage illustration was created with OpenAI ImageGen and is hosted locally. The setlist uses a subset of [Caveat](https://github.com/googlefonts/caveat) under the [SIL Open Font License](public/licenses/caveat.txt). The acoustic sound and studio atmosphere draw on Nirvana’s unplugged performance. [Nirvana performing “The Man Who Sold the World” on MTV Unplugged](https://www.youtube.com/watch?v=fregObNcHC8).

Built in Codex with GPT-6 family models. Exact token usage was unavailable. The [Advent starter](https://github.com/QuesmaOrg/advent-of-slop-template) supplies the badge and publishing workflow.
