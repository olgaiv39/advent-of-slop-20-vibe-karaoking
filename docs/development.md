# Development

**CI profile** Interactive

Use Node from `.nvmrc` and pnpm from `package.json` (pnpm@11.5.2). Install dependencies with `pnpm install --frozen-lockfile`. Use `pnpm dev` for local work and `pnpm build` for the production bundle. The build already includes the TypeScript check.

## Checks

- `pnpm run test`

CI validates the compiled HTML, repository-relative entry assets, Advent badge and social preview. Browser checks use Playwright 1.58.2 and the hosted Ubuntu Chrome build (the runner version is logged) at the GitHub Pages repository subpath. Browser checks cover 1440 × 900 and 390 × 844.
- `npm install --prefix "$RUNNER_TEMP/ci-playwright" --no-save --ignore-scripts playwright@1.58.2 @ffmpeg-installer/ffmpeg@1.1.0`
- `KARAOKE_URL="$url" node qa/browser.cjs`

To run the smoke test locally, install `playwright@1.58.2` with npm in a temporary directory, run its `playwright install chromium`, and set `NODE_PATH` to that directory’s `node_modules`. Build the site, copy `dist` into a directory named `advent-of-slop-20-vibe-karaoking` under the HTTP server root, and run `node scripts/ci-browser.cjs http://127.0.0.1:4173/advent-of-slop-20-vibe-karaoking/`. Set `VITE_SITE_URL` to the canonical Pages URL when building for release.

## Review and release

Open a pull request targeting main. Initial topic-branch pushes run the build and model checks. Full browser checks run on pull requests, manual CI, deployment builds and reruns of topic-branch CI. CI evidence is attached to the workflow run. Use the manual CI audit input when reviewing pnpm advisories.

The owner merges after review. Publish runs the shared validation, uploads the tested artifact and deploys from main. The dependent verification job checks the expected release SHA and critical asset hashes after a bounded propagation period. If live verification fails after deployment succeeded, inspect the Pages URL and release marker in the verification log before retrying Publish. Checkout and validation use read-only permissions. The production URL is [Unplugged After Midnight](https://olgaiv39.github.io/advent-of-slop-20-vibe-karaoking/).

## Audio resource regressions

The model suite includes deterministic pitch fixtures, synthetic file headers, and Web Audio and media doubles. The browser journey keeps the existing fake microphone source and adds import admission, latest-only decode, cancelled take startup and automatic completion checks. The browser time-limit assertion invokes the ten-minute callback under a disposable test page to keep the journey short.

Audio import tests treat duration measurements from encoded MP3 frames and WAV PCM geometry as pre-decode estimates. Narrow, bounded allocations keep the test suite reproducible. Heap use and recorder timeslice behavior remain browser-dependent.

## Media maintenance checks

LRC import accepts at most 1 MiB of encoded input and 1,048,576 UTF-16 code units, with up to 10,000 lines of 4,096 units each. A file can use up to 64 timestamps per line and 12,000 timed entries before deduplication. Repeated lyric text has a separate 2,097,152-unit expansion budget, including room for duplicate-time separators. These limits leave room for ordinary timed lyrics and bound work when a local text file contains repeated tags. Only the newest waiting lyric file is kept while a read finishes. Failed replacements keep the current lyrics and backing.

The model suite covers pending, ended and replaced microphone tracks, LRC boundaries and clipboard failures. The Chromium journey adds controlled microphone and clipboard events, checks the visible status, and verifies that rejected LRC replacements preserve the current backing and lyric.
