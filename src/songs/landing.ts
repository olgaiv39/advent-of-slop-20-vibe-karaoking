import type { Song } from './score';

export const landing: Song = {
  title: 'Last Light on the Landing', bpm: 76, feel: 'grunge',
  sections: [
    ['intro', 'Em Cmaj7'],
    ['verse', 'Em Cmaj7 G Dsus Em Cmaj7 Am B7'],
    ['chorus', 'C G D Em C G Am B7'],
    ['verse', 'Em Cmaj7 G Dsus'],
    ['bridge', 'Am Cmaj7 B7 B7'],
    ['chorus', 'C G D Em'],
    ['outro', 'Cmaj7 Em'],
  ],
  phrases: [
    [2, 'The hall light burns through the frosted glass', 'G3:1 B3:1 B3:.75 A3:1.25 G3:1 E3:2'],
    [4, 'I hear your key in every car that passes', 'G3:.75 A3:.75 B3:1 D4:1 B3:1 A3:.75 F#3:1.25'],
    [6, 'The winter coats still hang in pairs', 'E3:1 G3:1 B3:1 G3:1 A3:1 G3:2'],
    [8, 'I leave a little room beside them on the stairs', 'A3:.75 C4:.75 B3:1 A3:1 F#3:1 D#3:1 F#3:1.5'],
    [10, 'Leave the last light on the landing', 'G3:.75 C4:.75 E4:1.5 D4:1 B3:1 G3:2'],
    [12, 'Let it fall across the floor', 'A3:1 D4:1 F#4:1 E4:1 B3:1 E4:2'],
    [14, 'I can make it through the evening', 'G3:.75 C4:.75 E4:1.5 D4:1 B3:1 G3:2'],
    [16, 'I just need a way to find the door', 'A3:.75 C4:.75 E4:1 D4:1 B3:1 F#3:1 B3:1.5'],
    [18, 'The radiator knocks at half past two', 'E3:1 G3:1 B3:1 A3:1 G3:1 E3:2'],
    [20, 'I turn the dial and let the quiet through', 'G3:1 B3:.75 D4:1 B3:1 A3:1 F#3:1 A3:1.25'],
    [22, 'In the morning I will open every blind', 'A3:.75 C4:1 E4:1 C4:.75 B3:1 G3:1 E4:1.5'],
    [24, 'Tonight the smallest light is enough to get by', 'F#3:.75 B3:.75 D#4:1 F#4:1 E4:.75 D#4:.75 B3:2'],
    [26, 'Leave the last light on the landing', 'G3:.75 C4:.75 E4:1.5 D4:1 B3:1 G3:2'],
    [28, 'I know the way to find the door', 'A3:1 D4:1 F#4:1 E4:1 B3:1 E4:2'],
  ],
};
