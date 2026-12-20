import { landing } from './songs/landing';
import { rust } from './songs/rust';
import { sunday } from './songs/sunday';
import { barTime, guideNotes } from './songs/timing';
import type { GuideOctave } from './songs/timing';
import type { Song } from './songs/score';

export const songs = [landing, rust, sunday];
const chords: Record<string, number[]> = {
  Em: [40,47,52,55,59,64], Cmaj7: [48,52,55,59,64], G6: [43,50,55,59,64,67],
  Dsus: [50,57,62,67,69], Am7: [45,52,55,60,64], B7: [47,51,57,59,66],
  D: [50,57,62,66,69], Dm: [50,57,62,65,69], 'Dm(add9)': [50,57,62,65,76],
  Bb: [46,53,58,62,65], Bbmaj7: [46,53,57,62,65], Gm: [43,50,55,58,62,67],
  A: [45,52,57,61,64], Aadd9: [45,52,57,59,61,64], Dmaj7: [50,57,61,66,69],
  F: [41,48,53,57,60,65], 'F#m': [42,49,54,57,61,66], E: [40,47,52,56,59,64],
  Bm: [47,54,59,62,66], 'Em(add9)': [40,47,52,55,59,66],
};
const rate = 24000;
const tau = Math.PI * 2;
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);
const bassRegister = (note: number) => note > 47 ? note - 12 : note;

export function renderVocalGuide(ctx: BaseAudioContext, song: Song, duration: number, octave: GuideOctave = 0) {
  const guide = ctx.createBuffer(1, Math.round(duration * rate), rate);
  const samples = guide.getChannelData(0);
  for (const note of guideNotes(song, octave)) {
    const f = hz(note.midi);
    const start = Math.round(note.start * rate);
    const end = Math.min(samples.length, start + Math.round((note.end - note.start) * rate));
    for (let i = start; i < end; i++) {
      const t = (i - start) / rate;
      const phase = tau * f * t + .12 * Math.sin(tau * 5.2 * t) * Math.min(1, t * 3);
      const envelope = Math.min(1, t * 36, (end - i) / (rate * .044));
      samples[i]! += (.56 * Math.sin(phase) + .25 * Math.sin(phase * 2 + .2)
        + .12 * Math.sin(phase * 3 + .35)) * .20 * envelope;
    }
  }
  return guide;
}

export function renderSong(ctx: BaseAudioContext, song: Song, octave: GuideOctave = 0) {
  const beat = 60 / song.bpm;
  const bars = song.sections.flatMap(([section, progression], part) =>
    progression.split(' ').map((chord, phraseBar) => ({ section, chord, part, phraseBar })));
  const lastChorus = song.sections.findLastIndex(([section]) => section === 'chorus');
  const firstChorus = song.sections.findIndex(([section]) => section === 'chorus');
  const landing = song.feel === 'grunge', metal = song.feel === 'metal', sunday = song.feel === 'alternative';
  const finish = barTime(song, bars.length) + (landing ? 2 : 1.65);
  const length = Math.ceil(rate * finish);
  const backing = ctx.createBuffer(2, length, rate);
  const left = backing.getChannelData(0), right = backing.getChannelData(1);
  let seed = 39117 + song.bpm;
  function noise() {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  }
  function mix(sample: number, i: number, pan: number) {
    left[i]! += sample * (1 - pan);
    right[i]! += sample * (1 + pan);
  }

  // A fractional delay models each plucked string. The excitation position
  // and low-pass loss vary with the string and attack strength.
  function guitar(note: number, start: number, hold: number, gain: number, pan: number, string: number) {
    const frequency = hz(note) * (1 + .0013 * noise());
    const period = rate / frequency - .5;
    const whole = Math.floor(period), fraction = period - whole;
    const delay = new Float32Array(whole + 2);
    const pick = Math.max(2, Math.floor(whole * (.17 + noise() * .047)));
    const colour = .31 + string * .047 + noise() * .075;
    let filtered = 0;
    for (let i = 0; i < delay.length; i++) {
      filtered += colour * (noise() - filtered);
      delay[i] = filtered;
    }
    const excitation = delay.map((sample, i) => sample - .60 * delay[(i + pick) % delay.length]!);
    delay.set(excitation);
    const loss = .9993 - string * .000075;
    const from = Math.round(start * rate), end = Math.min(length, from + Math.round((hold + .18) * rate));
    let cursor = 0, prior = 0, body = 0;
    for (let i = from; i < end; i++) {
      const t = (i - from) / rate;
      const tap = (cursor + 2) % delay.length;
      const older = (tap + delay.length - 1) % delay.length;
      const wave = delay[tap]! * (1 - fraction) + delay[older]! * fraction;
      const lossFiltered = .54 * wave + .46 * prior;
      delay[cursor] = lossFiltered * loss;
      prior = wave;
      cursor = (cursor + 1) % delay.length;
      body += .11 * (wave - body);
      const envelope = Math.min(1, t * 280, (end - i) / (rate * .15));
      const wood = Math.sin(tau * frequency * t) * Math.exp(-t * 3.8) * .145;
      const pickNoise = t < .025 ? .039 * noise() * Math.exp(-t * 155) : 0;
      mix((.79 * wave + .20 * body + wood + pickNoise) * envelope * gain, i, pan);
    }
  }

  function bass(note: number, start: number, hold: number, gain: number, slide = 0) {
    const f = hz(note);
    const from = Math.round(start * rate), end = Math.min(length, from + Math.round((hold + .12) * rate));
    let phase = .2;
    for (let i = from; i < end; i++) {
      const t = (i - from) / rate;
      phase += tau * f * 2 ** ((slide / 12) * Math.exp(-t * 27)) / rate;
      const harmonics = .47 * Math.sin(phase) + .36 * Math.sin(phase * 2 + .12) * Math.exp(-t * 1.9)
        + .20 * Math.sin(phase * 3 + .28) * Math.exp(-t * 3.1)
        + .07 * Math.sin(phase * 4) * Math.exp(-t * 6);
      const envelope = Math.exp(-t * 1.5) * Math.min(1, t * 140, (end - i) / (rate * .10));
      mix(harmonics * envelope * gain, i, .05);
    }
  }

  function bowedBass(note: number, start: number, hold: number, gain: number) {
    const f = hz(note);
    const from = Math.round(start * rate);
    const end = Math.min(length, from + Math.round((hold + .16) * rate));
    for (let i = from; i < end; i++) {
      const t = (i - from) / rate;
      const phase = tau * f * t + .31 * Math.sin(tau * 5.2 * t) * Math.min(1, t * 3);
      const tone = .56 * Math.sin(phase) + .25 * Math.sin(phase * 2 + .2) + .12 * Math.sin(phase * 3 + .35);
      const envelope = Math.min(1, t * 4, (end - i) / (rate * .044)) * Math.exp(-Math.max(0, t - hold) * 14);
      mix(tone * gain * envelope, i, .24);
    }
  }

  function tap(start: number, gain: number, type: 'stick' | 'kick' | 'brush' | 'fret') {
    const from = Math.round(start * rate), end = Math.min(length, from + Math.round(.24 * rate));
    let colour = 0, previous = 0;
    const velocity = gain * (1 + noise() * .13);
    for (let i = from; i < end; i++) {
      const t = (i - from) / rate, random = noise();
      colour += .15 * (random - colour);
      const high = colour - previous;
      previous = colour;
      const tone = type === 'kick' ? Math.sin(tau * (56 * t + 42 * (1 - Math.exp(-34 * t)) / 34)) * Math.exp(-25 * t)
        : type === 'stick' ? (Math.sin(tau * 868 * t) * .48 + Math.sin(tau * 1391 * t) * .22 + colour * .46) * Math.exp(-94 * t)
          : (high * .64 + colour * .40) * Math.exp(-(type === 'fret' ? 71 : 28) * t);
      mix(tone * velocity * Math.min(1, t * 1000, (end - i) / 250), i, type === 'fret' ? -.17 : .12);
    }
  }

  for (let i = 0; i < 4; i++) tap(i * beat, i === 0 ? .17 : .12, 'stick');

  for (const [bar, { section, chord, part, phraseBar }] of bars.entries()) {
    if (section === 'pause') continue;
    const voicing = chords[chord]!, at = barTime(song, bar);
    const chorus = section === 'chorus', finalChorus = chorus && part === lastChorus;
    const ending = bar === bars.length - 1;
    const quiet = section === 'intro' || section === 'bridge' || section === 'outro' || (landing && finalChorus);
    const interlude = section === 'interlude';
    const level = quiet ? (landing ? .57 : .67) : chorus ? .91 : interlude ? .76 : .68;
    const lift = finalChorus && !landing ? 1 + .029 * phraseBar : 1;

    if (ending) {
      voicing.forEach((note, i) => guitar(note, at + i * .033, landing ? 4.3 : 3.2,
        .15 * level, -.16 + i * .037, i));
    } else if (chorus && !(landing && finalChorus)) {
      const pulses = sunday
        ? (phraseBar % 4 === 3 ? [0, .75, 2.25, 3.25] : [0, 1.5, 2.75, 3.5])
        : metal ? (phraseBar % 2 ? [0, 2.5] : [0, 1.5, 3.25]) : [0, 1.75, 3];
      pulses.forEach((offset, i) => {
        const up = i % 2 === 1;
        voicing.forEach((_, j) => {
          const string = up ? voicing.length - j - 1 : j;
          if (up && j >= voicing.length - 1) return;
          const time = at + offset * beat + j * (up ? .012 : .026) + noise() * .004;
          const velocity = level * lift * (i === 0 ? .165 : .119) * (1 - j * .054);
          const duration = sunday && i % 2 ? .28 : metal ? .94 : .62;
          guitar(voicing[string]!, Math.max(at, time), duration, velocity, -.21 + string * .05, string);
        });
      });
    } else {
      const pattern = landing ? (phraseBar % 2 ? [0, 4, 2, 5, 3, 4] : [0, 3, 1, 4, 3, 5])
        : metal ? (phraseBar % 2 ? [0, 2, 3, 1, 4, 2, 3] : [0, 2, 1, 3, 2, 4, 3])
          : (phraseBar % 2 ? [0, 4, 2, 4, 3, 1] : [0, 3, 4, 2, 5, 4]);
      const offsets = landing ? [0, .64, 1.17, 1.91, 2.56, 3.23]
        : metal ? [0, .5, 1.1, 1.59, 2.10, 2.79, 3.42] : [0, .75, 1.47, 2, 2.77, 3.51];
      pattern.forEach((s, i) => {
        if (section === 'bridge' && i >= 4) return;
        const time = at + offsets[i]! * beat + .009 + noise() * .008;
        const hold = sunday && section === 'verse' ? (i % 3 ? .28 : .54) : quiet ? 1.08 : .78;
        guitar(voicing[s % voicing.length]!, Math.max(at, time), hold,
          level * (i === 0 ? .33 : .23) * (1 + noise() * .20), -.19 + s * .04, s);
      });
      if (bar > 0 && phraseBar % 4 === 1 && bars[bar - 1]?.chord !== chord) tap(at + .019, level * .039, 'fret');
    }

    // A small answering figure changes with the harmony at section boundaries.
    if (interlude || (!ending && section === 'intro' && phraseBar > 0)) {
      const upper = voicing.at(-1)!;
      const middle = voicing.at(-2)!;
      const intervals = landing ? [[.90, upper], [2.28, middle], [3.19, upper]]
        : metal ? [[1.14, upper - 12], [2.22, middle], [3.15, voicing[1]!]]
          : [[.49, middle], [1.73, upper], [2.30, middle], [3.43, voicing[2]!]];
      intervals.forEach(([offset, pitch], i) => guitar(pitch!, at + offset! * beat, i === 1 ? .7 : .43,
        level * .116, .14 + i * .018, 3 + i % 2));
    }

    if (!ending && !quiet && !(landing && section === 'verse' && part < firstChorus && phraseBar < 3)) {
      const low = bassRegister(voicing[0]!);
      const next = chords[bars[bar + 1]?.chord ?? chord]!;
      const pass = bassRegister(next[0]!) + (phraseBar % 2 ? -2 : 2);
      const mid = bassRegister(voicing[phraseBar % 2 === 0 ? 2 : 1]!);
      const figure = sunday
        ? (phraseBar % 4 === 1 ? [[0, low], [1.23, low + 12], [2.49, mid], [3.47, pass]]
            : [[.05, low], [1.52, mid], [2.72, low + 12], [3.49, pass]])
        : metal
          ? (phraseBar % 4 === 3 ? [[.04, low], [1.52, low + 12], [2.98, pass]]
              : [[.02, low], [2.04, mid], [3.42, pass]])
          : [[chorus ? .04 : .27, low], [chorus ? 1.69 : 2.18, chorus ? mid : low + 12], [3.42, pass]];
      figure.forEach(([offset, pitch], i) => bass(pitch!, at + offset! * beat, i === 0 ? .87 : .44,
        level * (i === 0 ? .211 : .151) * (1 + noise() * .13), i === figure.length - 1 && phraseBar % 3 === 0 ? -1.35 : 0));
    }
    if (metal && !quiet && (chorus || (part > firstChorus && section === 'verse' && phraseBar % 2 === 1))) {
      bowedBass(bassRegister(voicing[chorus && phraseBar % 4 !== 0 ? 1 : 0]!), at + .24,
        beat * (chorus ? 3.05 : 2.25), level * lift * .092);
    }
    if (!quiet && (chorus || (sunday && section === 'verse' && phraseBar > 0))) {
      tap(at + .008, level * (metal ? .131 : .119), 'kick');
      const backbeat = sunday && phraseBar % 2 === 0 ? 1.51 : 2.015;
      tap(at + beat * backbeat, level * (metal ? .10 : .159), 'brush');
      if (phraseBar % 2 === 0) tap(at + beat * (sunday ? 2.79 : 2.70), level * .095, 'kick');
      if (chorus && phraseBar % 4 === 2) tap(at + beat * 3.53, level * .125, 'brush');
    }
  }

  // Shared early reflections. Apply pauses after the reflections so that
  // the band and the room both fall away before the next entry.
  const short = Math.round(rate * .035), spacing = Math.round(rate * .069);
  for (let i = length - 1; i >= spacing; i--) {
    left[i]! += right[i - short]! * .092 + left[i - spacing]! * .052;
    right[i]! += left[i - short]! * .092 + right[i - spacing]! * .052;
  }

  function silence(from: number, to: number) {
    const first = Math.max(0, Math.round(from * rate)), last = Math.min(length, Math.round(to * rate));
    for (let i = first; i < last; i++) {
      const gain = Math.max(0, 1 - (i - first) / 970);
      left[i]! *= gain;
      right[i]! *= gain;
    }
  }
  for (const [bar, { section }] of bars.entries()) {
    if (section === 'pause') silence(barTime(song, bar) - .08, barTime(song, bar + 1));
  }
  // Distinct breaths before the loud entries. The score still provides
  // a steady count-in and the transport keeps moving through every rest.
  for (const [bar, { section, phraseBar }] of bars.entries()) {
    if (section === 'chorus' && phraseBar === 0 && sunday) {
      silence(barTime(song, bar) - beat * .68, barTime(song, bar));
    }
  }
  const tail = Math.min(length, Math.round(rate * .16));
  for (let i = 0; i < tail; i++) {
    const gain = (tail - 1 - i) / tail;
    const pos = length - tail + i;
    left[pos]! *= gain;
    right[pos]! *= gain;
  }
  let peak = 0, squares = 0;
  for (let i = 0; i < length; i++) {
    peak = Math.max(peak, Math.abs(left[i]!), Math.abs(right[i]!));
    squares += left[i]! ** 2 + right[i]! ** 2;
  }
  const rms = Math.sqrt(squares / (length * 2));
  const gain = Math.min(.74 / Math.max(peak, .001), .059 / Math.max(rms, .001));
  for (let i = 0; i < length; i++) {
    left[i]! *= gain;
    right[i]! *= gain;
  }
  return { backing, guide: renderVocalGuide(ctx, song, backing.duration, octave) };
}
