import type { Song } from './score';

const refrain = [
  ['On the wrong side of Sunday', 'E4:.5 F#4:.375 A4:1.375 B4:.875 G#4:.375 A4:1.125 F#4:1.5', '111112'],
  ['I can order what I like', 'E4:.5 F#4:.375 A4:1.125 G#4:.5 B4:.875 A4:.5 E4:1.875', '112111'],
  ['I get the booth beside the window', 'F#4:.375 A4:.875 F#4:.375 A4:1.125 B4:.5 D5:1.125 B4:.375 A4:.875 F#4:1.125', '1111212'],
  ['I keep looking to my right', 'F#4:.375 A4:1 B4:1 A4:.5 G#4:.375 F#4:.5 E4:2', '112111'],
] as const;

export const sunday: Song = {
  title: 'The Wrong Side of Sunday', key: 'A major', bpm: 94, feel: 'alternative',
  sections: [
    ['intro', 'Aadd9 Dmaj7 Aadd9 E'],
    ['verse', 'A Dmaj7 F#m E A Dmaj7 Bm E'],
    ['chorus', 'A D A E F#m D Bm E'],
    ['interlude', 'Aadd9 Dm Aadd9 E'],
    ['verse', 'A Dmaj7 F#m E A Dmaj7 Bm E'],
    ['chorus', 'A D A E F#m D Bm E'],
    ['bridge', 'F#m Dmaj7 Bm E'],
    ['pause', 'E'],
    ['interlude', 'Aadd9 Dm Aadd9 E'],
    ['chorus', 'A D A E F#m D Bm E'],
    ['outro', 'D Aadd9 A'],
  ],
  phrases: [
    [4, 'I told my wife I wouldn’t stay', 'C#4:.375 E4:1 D4:.375 F#4:1.125 E4:.375 F#4:.875 E4:.5 D4:1.875', '1111121'],
    [6, 'She asked me if I needed cash', 'C#4:.375 F#4:1 E4:.5 C#4:.5 B3:.375 F#4:1.125 E4:.5 E4:1.875', '1111121'],
    [8, 'I took the twenties from her hand', 'C#4:.375 E4:1 C#4:.375 F#4:1.125 E4:.5 D4:.625 E4:.5 F#4:1.875', '1112111'],
    [10, 'The bills were warm. I was still her wife.', 'B3:.375 D4:.875 E4:.375 F#4:1.125 E4:.375 D4:.5 G#4:.875 F#4:.375 E4:1.875', '111111111'],
    [12, ...refrain[0]],
    [14, ...refrain[1]],
    [16, ...refrain[2]],
    [18, ...refrain[3]],
    [24, 'The waitress sets a second cup', 'C#4:.375 E4:.875 F#4:.5 E4:.875 D4:.375 F#4:1.125 E4:.5 D4:1.875', '121121'],
    [26, 'I tell her it’s just me today', 'C#4:.375 E4:.875 F#4:.375 E4:.5 C#4:.875 E4:1 B3:.5 E4:1.875', '1111112'],
    [28, 'She pours the coffee anyway', 'C#4:.375 E4:.875 C#4:.375 F#4:1.125 E4:.5 D4:.5 F#4:.5 D4:1.875', '11123'],
    [30, 'I leave the other cup in place', 'B3:.375 D4:.875 E4:.375 F#4:1.125 E4:.5 G#4:.875 F#4:.375 E4:1.875', '1112111'],
    [32, ...refrain[0]],
    [34, ...refrain[1]],
    [36, ...refrain[2]],
    [38, ...refrain[3]],
    [40, 'I asked for more room', 'E4:.5 E4:1 E4:.5 E4:1 E4:1.25', '11111', 'spoken'],
    [42, 'She asked how much', 'E4:.5 E4:1 E4:.75 E4:1.5', '1111', 'spoken'],
    [49, ...refrain[0]],
    [51, ...refrain[1]],
    [53, ...refrain[2]],
    [55, 'I put my coat where she would sit', 'F#4:.375 A4:.875 F#4:.375 B4:1.125 A4:.5 G#4:.625 F#4:.5 E4:2', '11111111'],
  ],
};
