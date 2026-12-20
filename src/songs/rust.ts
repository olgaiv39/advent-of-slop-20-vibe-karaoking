import type { Song } from './score';

export const rust: Song = {
  title: 'Rust and Silence', bpm: 68, feel: 'metal',
  sections: [
    ['intro', 'Dm Bb'],
    ['verse', 'Dm Bb Gm A Dm F Bb A'],
    ['chorus', 'Bb C Dm Dm Bb Gm A A'],
    ['bridge', 'Gm Bb Dm A'],
    ['chorus', 'Bb C Dm Dm Bb Gm'],
    ['outro', 'A Dm'],
  ],
  phrases: [
    [2, 'My father taught me how to stand', 'D3:0.5 F3:1 A3:0.5 A3:1.5 G3:0.5 F3:1 C3:0.5 D3:1.5', '1211111'],
    [4, 'How to shake a stranger’s hand', 'G3:1 Bb3:0.5 D4:1 Bb3:0.5 A3:1 G3:0.5 C#4:2', '111121'],
    [6, 'How to take a decent punch', 'D4:1 C4:0.5 A3:1 F3:0.5 A3:1 G3:0.5 C4:2', '111121'],
    [8, 'We never talked about the rest', 'Bb3:0.5 F4:1 D4:0.5 C4:1 A3:0.5 Bb3:1 C#4:0.5 A3:2', '121211'],
    [10, 'Rust and silence in my chest', 'F4:1.5 D4:0.5 Bb3:1 D4:1 C4:0.5 G3:1 E4:1.5', '112111'],
    [12, 'All this iron, all this weight', 'F4:1 A4:1 G4:1 F4:0.5 E4:1 C4:1 D4:1.5', '112111'],
    [14, 'I was good at holding on', 'F4:1 D4:0.5 Bb3:1 D4:0.5 Bb3:1 A3:0.5 G3:2', '111121'],
    [16, 'Nobody taught me how to break', 'A3:1 C#4:0.5 E4:0.5 F4:1.5 E4:0.5 C#4:1 B3:0.5 A3:1.5', '311111'],
    [18, 'I took the armour off last night', 'G3:0.5 Bb3:1.5 D4:0.5 F4:1 D4:0.5 C4:1 A3:0.5 Bb3:2', '1112111'],
    [20, 'It left its shape against my skin', 'D4:0.5 F4:1.5 A4:0.5 G4:1 F4:0.5 E4:1 D4:0.5 C#4:2', '1111211'],
    [22, 'Rust and silence in my chest', 'F4:1.5 D4:0.5 Bb3:1 D4:1 C4:0.5 G3:1 E4:1.5', '112111'],
    [24, 'All this iron, all this weight', 'F4:1 A4:1 G4:1 F4:0.5 E4:1 C4:1 D4:1.5', '112111'],
    [26, 'Nobody taught me how to break', 'Bb3:1 D4:0.5 F4:0.5 G4:1.5 F4:0.5 D4:1 A3:0.5 G3:1.5', '311111'],
    [28, 'I’m learning now', 'A3:0.5 C#4:1.5 E4:0.5 D4:2.25', '121'],
  ],
};
