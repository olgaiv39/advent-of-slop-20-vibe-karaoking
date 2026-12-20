import { landing } from './songs/landing';
import { rust } from './songs/rust';
import { sunday } from './songs/sunday';
import { barTime, guideNotes, vocalTiming } from './songs/timing';
import type { GuideOctave } from './songs/timing';
import type { Song } from './songs/score';

export const songs = [landing, rust, sunday];
const chords: Record<string, number[]> = {
  Em: [40,47,52,55,59,64], Cmaj7: [48,52,55,59,64], G: [43,50,55,59,62,67],
  Dsus: [50,57,62,67,69], Am: [45,52,57,60,64], B7: [47,51,57,59,66],
  C: [48,52,55,60,64], D: [50,57,62,66,69], Dm: [50,57,62,65,69],
  Bb: [46,53,58,62,65], Gm: [43,50,55,58,62,67], A: [45,52,57,61,64],
  F: [41,48,53,57,60,65], E7: [40,47,50,56,59,64], 'Em(add9)': [40,47,52,55,59,66],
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
  const bars = song.sections.flatMap(([section, progression]) => progression.split(' ').map(chord => ({section,chord})));
  const lines = vocalTiming(song);
  const last = lines.at(-1)!;
  const landing = song.feel === 'grunge', metal = song.feel === 'metal', sunday = song.feel === 'alternative';
  const finish = sunday ? last.end + .043 : barTime(song, bars.length) + (metal ? 1.65 : 2);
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

  function sungGuide(note: number, start: number, hold: number, gain: number, kind: 'bow' | 'hold') {
    const f = hz(note), bow = kind === 'bow';
    const tail = .16;
    const from = Math.round(start * rate), end = Math.min(length, from + Math.round((hold + tail) * rate));
    for (let i = from; i < end; i++) {
      const t = (i - from) / rate;
      const phase = tau * f * t + (bow ? .31 : .12) * Math.sin(tau * 5.2 * t) * Math.min(1, t * 3);
      const tone = kind === 'hold'
        ? .49 * Math.sin(phase * 2) + .27 * Math.sin(phase * 3) + .15 * Math.sin(phase * 4)
        : .56 * Math.sin(phase) + .25 * Math.sin(phase * 2 + .2) + .12 * Math.sin(phase * 3 + .35);
      const release = bow ? 14 : 26;
      const level = Math.min(1, t * (bow ? 4 : 36), (end - i) / (rate * .044)) * Math.exp(-Math.max(0, t - hold) * release);
      mix(tone * gain * level, i, bow ? .24 : .10);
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
  for (const [bar, { section, chord }] of bars.entries()) {
    if (section === 'pause' || (metal && bar === 33)) continue;
    const notes = chords[chord]!, at = barTime(song, bar);
    const chorus = section === 'chorus', ending = bar === bars.length - 1;
    const exposed = (landing && bar >= 23) || (metal && section === 'bridge') || (sunday && bar >= 18 && bar < 26);
    const sparse = exposed || section === 'intro' || section === 'outro';

    if (sunday && section === 'bridge') {
      // Narrow, slightly unsteady upper harmonics evoke a hold line.
      for (const [i, offset] of [0, .75, 1.5, 2.5].entries()) {
        const note = notes[(i + 1) % notes.length]! + (i % 2 ? 12 : 0);
        sungGuide(note, at + offset * beat, .27, .046, 'hold');
      }
      guitar(notes[1]!, at + .06, .48, .065, -.11, 1);
      continue;
    }

    const level = (sparse ? .63 : chorus ? .91 : .75) * (metal && bar >= 27 && !ending ? 1 + .05 * (bar - 27) : 1);
    const brush = !sparse && chorus && !metal;
    if (ending && !sunday) {
      notes.forEach((note, i) => guitar(note, at + i * .031, 3.3, .15 * level, -.14 + i * .029, i));
    } else if (chorus && !(landing && bar >= 27)) {
      const accents = sunday ? (bar % 2 ? [0, 1.25, 2.5] : [0, 1.5, 3, 3.5])
        : metal ? [0, 1.75, 2.75] : [0, 1.5, 2.75];
      accents.forEach((offset, i) => {
        const up = i % 2 === 1;
        notes.forEach((_, j) => {
          const s = up ? notes.length - j - 1 : j;
          const time = at + offset * beat + j * (up ? .014 : .025) + noise() * .0035;
          guitar(notes[s]!, Math.max(at, time), .61, level * (i === 0 ? .178 : .118) * (1 - j * .058), -.14 + s * .027, s);
        });
      });
    } else {
      const pattern = landing ? (bar === 0 || bar === 1 ? [0, 3, 4, 2, 5, 4] : bar % 2 ? [0, 4, 3, 1, 5, 2] : [0, 2, 4, 3, 5, 4])
        : metal ? [0, 2, 4, 3, 1, 3, 5, 4] : [0, 3, 4, 2, 5, 3];
      const offsets = landing ? [0, .68, 1.17, 1.88, 2.51, 3.19] : sunday ? [0, .50, 1.50, 2, 2.56, 3.48] : undefined;
      pattern.forEach((s, i) => {
        if (exposed && i > 4 && bar % 2) return;
        const time = at + (offsets?.[i] ?? i * .5) * beat;
        guitar(notes[s % notes.length]!, Math.max(at, time + .009 + noise() * .008), sparse ? 1.03 : .81,
          level * (i === 0 ? .30 : .21) * (1 + noise() * .18), -.19 + s * .044, s);
      });
      if (bar > 0 && bar % 3 === 1 && bars[bar - 1]?.chord !== chord) tap(at + .019, level * .026, 'fret');
    }

    if ((!sparse || (landing && bar >= 5 && bar < 18)) && !(landing && bar >= 27) && !ending) {
      const low = bassRegister(notes[0]!);
      const fifth = bassRegister(notes[1]!);
      const next = chords[bars[bar + 1]?.chord ?? chord]!;
      const pass = bassRegister(next[0]!) + (bar % 2 ? -2 : 2);
      const figure = sunday ? [[.04, low], [1.50, fifth], [2.50, low + 12], [3.51, pass]]
        : metal ? [[.03, low], [1.95, fifth], [3.42, pass]]
          : [[chorus ? .04 : .27, low], [chorus ? 1.68 : 2.18, chorus ? fifth : low + 12], [3.48, pass]];
      figure.forEach(([offset, pitch], i) => bass(pitch!, at + offset! * beat, i === 0 ? .87 : .44,
        level * (i === 0 ? .20 : .138) * (1 + noise() * .1), i === 2 && bar % 3 === 0 ? -1.35 : 0));
    }
    if (metal && bar >= 4 && !sparse && (chorus || bar % 2 === 0)) {
      sungGuide(bassRegister(notes[chorus ? 1 : 0]!), at + .20, beat * 2.85, level * .073, 'bow');
    }
    if (brush || (sunday && !sparse && bar >= 3 && !ending)) {
      tap(at + .008, level * .12, 'kick');
      tap(at + beat * (sunday ? 1.50 : 2.015), level * .14, 'brush');
      if (bar % 2 === 0) tap(at + beat * (sunday ? 3 : 2.70), level * .095, 'kick');
      if (chorus && bar % 4 !== 3) tap(at + beat * 3.52, level * .14, 'brush');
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
  if (sunday) {
    for (const bar of [10, 31]) silence(barTime(song, bar) - beat * .80, barTime(song, bar));
  }
  if (metal) silence(barTime(song, 33) - .58, barTime(song, 34));

  const tail = Math.min(length, Math.round(rate * (sunday ? .031 : .16)));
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
