export interface Lyric {
  time: number;
  text: string;
}

export function parseLrc(source: string): Lyric[] {
  const offset = Number(source.match(/^\s*\[offset\s*:\s*([+-]?\d+)\]/im)?.[1] ?? 0) / 1000;
  const lines = new Map<number, string>();
  for (const line of source.split(/\r?\n/)) {
    const tags = /^\s*((?:\[\d+:\d{1,2}(?:[.:]\d{1,3})?\]\s*)+)/.exec(line);
    if (!tags) continue;
    const lyric = line.slice(tags[0].length).trim();
    for (const stamp of tags[1]!.matchAll(/\[(\d+):(\d{1,2})(?:[.:](\d{1,3}))?\]/g)) {
      const seconds = Number(stamp[2]);
      if (seconds >= 60) continue;
      const total = Number(stamp[1]) * 60 + seconds + Number(`0.${stamp[3] ?? '0'}`) + offset;
      if (!Number.isFinite(total)) continue;
      const time = Math.max(0, total);
      const previous = lines.get(time);
      lines.set(time, previous && lyric && previous !== lyric ? `${previous} / ${lyric}` : previous || lyric);
    }
  }
  return [...lines].sort(([a], [b]) => a - b).map(([time, text]) => ({ time, text }));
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
