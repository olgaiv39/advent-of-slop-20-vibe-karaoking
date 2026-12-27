export interface Lyric {
  time: number;
  text: string;
}

const MiB = 2 ** 20;
const MAX_FILE_BYTES = MiB;
const MAX_TEXT_LENGTH = MiB;
const MAX_LINES = 10_000;
const MAX_LINE_LENGTH = 4096;
const MAX_STAMPS_PER_LINE = 64;
const MAX_EVENTS = 12_000;
const MAX_EXPANDED_TEXT = 2 * MiB;

export function parseLrc(source: string): Lyric[] {
  if (source.length > MAX_TEXT_LENGTH) throw Error('This lyric text is too long. Choose a smaller LRC file.');
  const input = source.split(/\r?\n/, MAX_LINES + 1);
  if (input.length > MAX_LINES) throw Error('This LRC has too many lines. Choose a shorter lyric file.');
  if (input.some(line => line.length > MAX_LINE_LENGTH)) throw Error('An LRC line is too long. Shorten it and try again.');
  // Keep the existing offset syntax without scanning across blank lines at each line start.
  const offset = Number(source.match(/^[^\S\n]*\[offset\s*:\s*([+-]?\d+)\]/im)?.[1] ?? 0) / 1000;
  const lines = new Map<number, string>();
  let events = 0, expanded = 0;
  for (const line of input) {
    const tags = /^\s*((?:\[\d+:\d{1,2}(?:[.:]\d{1,3})?\]\s*)+)/.exec(line);
    if (!tags) continue;
    const lyric = line.slice(tags[0].length).trim();
    let stamps = 0;
    for (const stamp of tags[1]!.matchAll(/\[(\d+):(\d{1,2})(?:[.:](\d{1,3}))?\]/g)) {
      if (++stamps > MAX_STAMPS_PER_LINE) throw Error('This LRC has too many timestamps per line. Use fewer timestamps.');
      if (++events > MAX_EVENTS) throw Error('This LRC has too many timed entries. Choose a shorter lyric file.');
      const seconds = Number(stamp[2]);
      if (seconds >= 60) continue;
      const total = Number(stamp[1]) * 60 + seconds + Number(`0.${stamp[3] ?? '0'}`) + offset;
      if (!Number.isFinite(total)) continue;
      // Include space for the separator used when multiple lyrics share a timestamp.
      expanded += lyric.length + 3;
      if (expanded > MAX_EXPANDED_TEXT) throw Error('The expanded lyrics are too long. Use fewer repeated timestamps.');
      const time = Math.max(0, total);
      const previous = lines.get(time);
      lines.set(time, previous && lyric && previous !== lyric ? `${previous} / ${lyric}` : previous || lyric);
    }
  }
  return [...lines].sort(([a], [b]) => a - b).map(([time, text]) => ({ time, text }));
}

type LyricFile = Pick<File, 'name' | 'size' | 'text'>;

export function createLyricImport(loaded: (lines: Lyric[], name: string) => void, failed: (message: string) => void) {
  let revision = 0;
  let running = false;
  let latest: { file: LyricFile; revision: number } | undefined;

  function cancel() {
    revision++;
    latest = undefined;
  }

  async function load(file: LyricFile) {
    cancel();
    if (!Number.isSafeInteger(file.size) || file.size < 0) {
      failed('Could not verify the lyric file size. Try selecting it again.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      failed('This lyric file exceeds 1 MiB. Choose a smaller LRC file.');
      return;
    }
    latest = { file, revision };
    if (running) return;
    running = true;
    try {
      while (latest) {
        const job = latest;
        latest = undefined;
        let text: string;
        try {
          text = await job.file.text();
        } catch {
          if (job.revision === revision) failed('Could not read the lyric file. Try selecting it again.');
          continue;
        }
        if (job.revision !== revision) continue;
        let lines: Lyric[];
        try {
          lines = parseLrc(text);
        } catch (problem) {
          failed(problem instanceof Error ? problem.message : 'Could not open this lyric file.');
          continue;
        }
        if (lines.some(line => line.text)) loaded(lines, job.file.name);
        else failed('No timed lyrics found. Use an LRC file with lines such as [00:12.50] Your lyric.');
      }
    } finally { running = false; }
  }

  return { load, cancel };
}

export function lyricAt(lines: Lyric[], time: number): number {
  let lo = 0, hi = lines.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (lines[mid]!.time <= time) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}
