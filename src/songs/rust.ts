import type { Song } from './score';

const refrain = [
  ['I’m tired of being good at this', 'D4:.5 F4:1.25 E4:.375 D4:.75 F4:.375 Bb4:1.125 G4:.5 G4:1.875', '1112111'],
  ['At making room for what you did', 'A3:.375 D4:1 F4:.5 A4:1.25 G4:.375 F4:.75 E4:.5 D4:1.75', '1211111'],
  ['You get to sleep when I forgive', 'D4:.375 F4:.875 E4:.375 A4:1.25 G4:.5 F4:.5 E4:.5 G4:1.875', '1111112'],
  ['I’m up with what it cost again', 'C#4:.375 E4:1 D4:.375 F4:.875 E4:.375 A4:1.125 E4:.5 C#4:1.875', '1111112'],
] as const;

export const rust: Song = {
  title: 'Rust and Silence', key: 'D minor', bpm: 72, feel: 'metal',
  sections: [
    ['intro', 'Dm(add9) Bbmaj7 Dm(add9)'],
    ['verse', 'Dm Bbmaj7 Gm A Dm F Bb A'],
    ['chorus', 'Bb Gm Dm Dm Bb Gm A A'],
    ['interlude', 'Dm(add9) Bbmaj7'],
    ['verse', 'Dm Bbmaj7 Gm A Dm F Bb A'],
    ['chorus', 'Bb Gm Dm Dm Bb Gm A A'],
    ['bridge', 'Gm Bbmaj7 Dm A Bb A'],
    ['pause', 'A'],
    ['chorus', 'Bb Gm Dm Dm Bb Gm A A'],
    ['outro', 'Dm Dm(add9)'],
  ],
  phrases: [
    [3, 'I saw my name beneath the loan', 'D4:.375 F4:1.125 E4:.375 F4:1 D4:.5 F4:.875 E4:.375 D4:1.875', '1111211'],
    [5, 'You said you meant to tell me first', 'Bb3:.5 D4:.875 C4:.375 G4:1.125 E4:.375 C#4:.875 E4:.5 A3:1.875', '11111111'],
    [7, 'I called the bank from in the car', 'D4:.375 F4:.875 E4:.375 A4:1.25 G4:.375 F4:.5 E4:.375 F4:1.875', '11111111'],
    [9, 'You asked me why I made it worse', 'Bb3:.375 D4:1.125 C4:.375 D4:.875 F4:.5 E4:.875 D4:.375 C#4:1.875', '11111111'],
    [11, ...refrain[0]],
    [13, ...refrain[1]],
    [15, ...refrain[2]],
    [17, ...refrain[3]],
    [21, 'You put the kettle on at six', 'D4:.375 F4:1.125 E4:.375 F4:1 D4:.5 F4:.75 E4:.375 D4:1.875', '1112111'],
    [23, 'I let you talk about the rain', 'Bb3:.375 D4:.875 C4:.375 G4:1.25 F4:.5 E4:.875 D4:.375 C#4:1.875', '1111211'],
    [25, 'I set the letter by your cup', 'D4:.375 F4:.875 E4:.375 A4:1.125 G4:.5 F4:.875 E4:.5 F4:1.875', '1112111'],
    [27, 'You turned it over once again', 'Bb3:.375 D4:1.125 C4:.375 F4:.875 E4:.5 D4:.875 E4:.375 C#4:1.875', '111212'],
    [29, ...refrain[0]],
    [31, ...refrain[1]],
    [33, ...refrain[2]],
    [35, ...refrain[3]],
    [37, 'I used to be the girl who’d say', 'Bb3:.375 D4:.875 C4:.375 D4:.875 F4:.375 G4:1.25 F4:.5 D4:1.875', '11111111'],
    [39, 'It’s only money, come to bed', 'D4:.375 F4:1 G4:.5 A4:1 F4:.5 E4:.875 D4:.375 C#4:1.875', '122111'],
    [41, 'I leave the paper where it is', 'Bb3:.375 D4:.875 C4:.375 F4:1.125 E4:.5 A4:1.125 E4:.5 C#4:1.625', '1112111'],
    [44, ...refrain[0]],
    [46, ...refrain[1]],
    [48, ...refrain[2]],
    [50, 'I won’t turn it over again', 'C#4:.375 E4:1 A4:.875 G4:.5 Bb4:1 A4:.5 E4:.5 D4:2', '111122'],
  ],
};
