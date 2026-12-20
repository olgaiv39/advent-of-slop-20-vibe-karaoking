import type { Song } from './score';

const iron = ['All this iron, all this weight', 'F4:1 A4:.5 G4:1 F4:.5 E4:1.25 C4:.5 D4:2', '112111'] as const;
const rustHook = ['Rust and silence in my chest', 'F4:1.25 D4:.5 Bb4:1 F4:.75 E4:.5 G4:.5 E4:2', '112111'] as const;

export const rust: Song = {
  title: 'Rust and Silence', bpm: 68, feel: 'metal',
  sections: [
    ['intro', 'Dm Bb'],
    ['verse', 'Dm Bb Gm A Dm F Bb A'],
    ['chorus', 'Bb C Dm Dm Bb Gm A A'],
    ['verse', 'Gm Bb Dm A'],
    ['pause', 'A'],
    ['bridge', 'Gm Bb Dm A'],
    ['chorus', 'Bb C Dm Dm Bb Gm'],
    ['outro', 'A Dm'],
  ],
  phrases: [
    [2, 'My father taught me how to stand', 'D4:.5 F4:1 A4:.5 A4:1.25 G4:.5 F4:1 C4:.5 D4:2', '1211111'],
    [4, 'How to shake a stranger’s hand', 'G4:1 F4:.5 Bb4:1 G4:.5 A4:1 E4:.5 C#4:2', '111121'],
    [6, 'How to be the son he never had', 'D4:.5 F4:.5 A4:.75 G4:.5 A4:1.25 F4:.5 G4:.75 F4:.5 C4:1.5', '11111121'],
    [8, 'And never let him see me sad', 'D4:.5 F4:1 D4:.5 C4:.75 A3:.5 E4:1.25 D4:.5 C#4:2', '1211111'],
    [10, ...rustHook],
    [12, ...iron],
    [14, 'I spent my life becoming strong', 'Bb3:.5 D4:1 F4:.5 F4:1.25 D4:.5 G4:1 F4:.5 G4:1.5', '111131'],
    [16, 'And learned to feel a little late', 'A3:.5 C#4:1 B3:.5 E4:1.25 C#4:.5 E4:1 D4:.5 C#4:1.5', '1111121'],
    [18, 'My little girl came home in tears', 'D4:.5 G4:.75 F4:.5 Bb4:1 F4:.5 G4:1 D4:.5 F4:1.75', '1211111'],
    [20, 'I heard my father in my voice', 'D4:.5 F4:1 D4:.5 F4:1 E4:.5 C#4:.5 D4:.5 A3:1.5', '1112111'],
    [23, 'I nearly told her not to cry', 'D4:.5 G4:1 F4:.5 Bb4:1 G4:.5 F4:1 D4:.5 F4:1.5', '1211111'],
    [25, 'Then sat beside her on the stairs', 'D4:.5 F4:1 E4:.5 F4:1.25 E4:.5 D4:.5 E4:.5 C#4:1.75', '1121111'],
    [27, ...rustHook],
    [29, ...iron],
    [31, 'I couldn’t say the words I needed', 'D4:.5 F4:.75 D4:.5 Bb4:1 G4:.5 A4:1 G4:.5 Bb4:1 G4:1', '1211112'],
    [33, 'But I stayed', 'A3:.5 C#4:.5 D4:2.25', '111'],
  ],
};
