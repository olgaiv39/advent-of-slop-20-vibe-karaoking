export interface ReferenceNote {
  start: number;
  end: number;
  midi: number;
}

export interface PitchFrame {
  time: number;
  segment: number;
  midi?: number;
  confidence?: number;
  reference?: ReferenceNote;
}

export function referenceAt(notes: readonly ReferenceNote[], position: number) {
  let lo = 0, hi = notes.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (notes[mid]!.start <= position) lo = mid + 1;
    else hi = mid;
  }
  const note = notes[lo - 1];
  return note && position < note.end ? note : undefined;
}

export function analyse(frames: readonly PitchFrame[], hasReference: boolean) {
  let low = Infinity, high = -Infinity, matched = 0, voiced = 0, squared = 0, sustained = 0;
  let run: number[] = [];
  let previous: PitchFrame | undefined;
  let runStart = 0;
  function flush() {
    if (run.length >= 5 && previous!.time - runStart >= .35) {
      const centre = run.reduce((sum, midi) => sum + midi, 0) / run.length;
      squared += run.reduce((sum, midi) => sum + ((midi - centre) * 100) ** 2, 0);
      sustained += run.length;
    }
    run = [];
  }
  const timeline = frames.map(frame => {
    const midi = frame.midi;
    const valid = midi !== undefined && Number.isFinite(midi) && (frame.confidence ?? 0) >= .85
      && (!hasReference || !!frame.reference);
    if (!valid) {
      flush();
      previous = undefined;
    } else {
      voiced++;
      low = Math.min(low, midi);
      high = Math.max(high, midi);
      if (frame.reference) {
        const semitones = midi - frame.reference.midi;
        const cents = (semitones - 12 * Math.round(semitones / 12)) * 100;
        if (Math.abs(cents) <= 50.00001) matched++;
      }
      if (previous && (previous.segment !== frame.segment || frame.time - previous.time > .24
        || previous.reference?.start !== frame.reference?.start
        || (!hasReference && Math.abs(run[0]! - midi) > 1.25))) flush();
      if (!run.length) runStart = frame.time;
      run.push(midi);
      previous = frame;
    }
    return { time: frame.time, segment: frame.segment, detected: valid ? midi : undefined, reference: frame.reference };
  });
  flush();
  return {
    range: voiced ? [low, high] as const : undefined,
    accuracy: hasReference && voiced ? 100 * matched / voiced : undefined,
    stability: sustained ? Math.sqrt(squared / sustained) : undefined,
    voiced, timeline,
  };
}
