import type { Song } from './score';
import type { ReferenceNote } from '../analytics';
import type { Lyric } from '../lyrics';

export interface SongCue extends Lyric {
  kind: 'lyric' | 'spoken' | 'count' | 'instrumental';
  words?: { start: number; end: number }[];
}

export function barTime(song: Song, bar: number) {
  return (bar * 4 + 4) * 60 / song.bpm;
}

const semitones: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function midi(pitch: string) {
  return 12 * (Number(pitch.at(-1)) + 1) + semitones[pitch[0]!]!
    + (pitch[1] === '#' ? 1 : pitch[1] === 'b' ? -1 : 0);
}

export function vocalTiming(song: Song) {
  const beat = 60 / song.bpm;
  return song.phrases.map(([bar, text, melody, counts, delivery]) => {
    const time = barTime(song, bar);
    let onset = time;
    const notes = melody.split(' ').map(entry => {
      const [pitch, value] = entry.split(':') as [string, string];
      const duration = Number(value) * beat;
      const note = { start: onset, end: onset + duration * .88, midi: midi(pitch) };
      onset += duration;
      return note;
    });
    let cursor = 0;
    const words = Array.from(counts, count => {
      const start = notes[cursor]!.start;
      cursor += Number(count);
      return { start, end: notes[cursor - 1]!.end };
    });
    const kind = delivery === 'spoken' ? 'spoken' : 'lyric';
    const cue: SongCue = { time, text, kind, words };
    return { cue, notes, end: notes.at(-1)!.end };
  });
}

export type GuideOctave = -1 | 0 | 1;

export function guideNotes(song: Song, octave: GuideOctave = 0): ReferenceNote[] {
  return vocalTiming(song).flatMap(({ cue, notes }) =>
    cue.kind === 'spoken' ? [] : notes.map(note => ({ ...note, midi: note.midi + 12 * octave })));
}

export function songCues(song: Song): SongCue[] {
  const beat = 60 / song.bpm;
  const cues: SongCue[] = ['1', '2', '3', '4'].map((text, i) => ({ time: i * beat, text, kind: 'count' }));
  cues.push({ time: 4 * beat, text: '', kind: 'instrumental' });
  const lines = vocalTiming(song);
  for (const [i, line] of lines.entries()) {
    cues.push(line.cue);
    const next = lines[i + 1]?.cue.time ?? Infinity;
    if (next - line.end > 1.7 * beat) cues.push({ time: line.end + .32 * beat, text: '', kind: 'instrumental' });
  }
  return cues;
}
