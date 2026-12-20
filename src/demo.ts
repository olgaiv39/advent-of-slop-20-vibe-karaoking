export const demoName = 'Last Light on the Landing';

export const demoLyrics = `
[00:00.00]
[00:02.73] Leave the hall light low
[00:05.45] Let the winter have the street
[00:08.18] I heard the stairwell settle
[00:10.91] Like a room remembering me
[00:13.64] All the things we didn't say
[00:16.36] Keep the dark from feeling deep
[00:19.09] Leave the hall light low
[00:21.82]
`;

export function makeDemo(context: BaseAudioContext): AudioBuffer {
  const rate = 24000;
  const beat = 60 / 88;
  const chords = [
    [40, 47, 52, 55, 59, 66],
    [48, 52, 55, 59, 64, 67],
    [43, 50, 55, 59, 64, 67],
    [38, 45, 50, 55, 57, 64],
    [40, 47, 52, 55, 59, 64],
    [48, 55, 59, 64, 67, 71],
    [38, 45, 50, 54, 57, 64],
    [40, 47, 52, 55, 59, 64],
  ];
  const buffer = context.createBuffer(2, Math.ceil(rate * (32 * beat + 1.65)), rate);
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
  let seed = 19371;
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };

  function pluck(note: number, when: number, gain: number, pan: number) {
    const frequency = 440 * 2 ** ((note - 69) / 12);
    const length = Math.round(rate / frequency + .5);
    const string = new Float32Array(length);
    for (let i = 0, filtered = 0; i < length; i++) {
      filtered += .66 * (noise() - filtered);
      string[i] = filtered;
    }
    let cursor = 0;
    const start = Math.round(when * rate), end = Math.min(left.length, start + rate * 2.45);
    for (let i = start; i < end; i++) {
      const t = (i - start) / rate;
      const next = (cursor + 1) % length;
      const observed = string[cursor]!;
      string[cursor] = (observed + string[next]!) * .4992;
      cursor = next;
      const body = Math.sin(t * frequency * Math.PI * 2) * Math.exp(-t * 3);
      const wave = (observed * .71 + body * .29) * gain * Math.min(1, t * 170, (end - i) / 700);
      left[i]! += wave * (1 - pan);
      right[i]! += wave * (1 + pan);
    }
  }

  for (const [bar, notes] of chords.entries()) {
    if (bar === 7) {
      notes.forEach((note, string) => pluck(note, bar * 4 * beat + string * .024, .106 - string * .006, (string - 2.5) * .045));
      continue;
    }
    const pattern = bar < 3 ? [0, 3, 4, 2, 5, 3] : [0, 2, 4, 3, 5, 1, 4, 3];
    for (const [i, string] of pattern.entries()) {
      pluck(notes[string]!, (bar * 4 + i * .5) * beat + (i % 2) * .012, i === 0 ? .22 : .14, (string - 2.5) * .065);
    }
  }
  // Two quiet stereo reflections, tapped from the dry performance.
  const a = Math.round(rate * .044), b = Math.round(rate * .075);
  for (let i = left.length - 1; i >= b; i--) {
    left[i]! += right[i - a]! * .13 + left[i - b]! * .09;
    right[i]! += left[i - a]! * .13 + right[i - b]! * .09;
  }
  return buffer;
}
