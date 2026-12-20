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
    [2, 'Under the bridge where the freight trains sleep', 'D3:1 F3:1 A3:1 G3:1 F3:1 D3:2'],
    [4, 'A ribbon of water keeps wearing the stone', 'G3:.75 Bb3:.75 D4:1 Bb3:1 A3:1 G3:.75 C#4:1.75'],
    [6, 'I carried your words like a length of chain', 'D4:1 C4:1 A3:1 F3:1 A3:1 C4:2'],
    [8, 'Till I heard what they weighed when I stood here alone', 'Bb3:.75 F4:.75 D4:1 C4:1 A3:1 Bb3:.75 C#4:1.75'],
    [10, 'Rust and silence, let the iron go', 'F4:1.25 D4:.75 Bb3:1 D4:.75 C4:1 E4:2'],
    [12, 'The river has a voice beneath the snow', 'F4:1 A4:1 G4:1 F4:1 E4:1 D4:2'],
    [14, 'Rust and silence, I can hear it now', 'F4:1.25 D4:.75 Bb3:1 D4:.75 Bb3:1 G3:2'],
    [16, 'What I could not carry, I can put down', 'A3:1 C#4:1 E4:1 F4:1 E4:1 C#4:2'],
    [18, 'Each arch takes the weight of the arch before', 'G3:.75 Bb3:.75 D4:1 F4:1 D4:1 C4:1 Bb3:1.5'],
    [20, 'I thought being strong meant holding on to more', 'D4:1 F4:1 A4:1 G4:.75 F4:.75 E4:1 C#4:1.5'],
    [22, 'Rust and silence, let the iron go', 'F4:1.25 D4:.75 Bb3:1 D4:.75 C4:1 E4:2'],
    [24, 'The river has a voice beneath the snow', 'F4:1 A4:1 G4:1 F4:1 E4:1 D4:2'],
    [26, 'Rust and silence, I can hear it now', 'F4:1.25 D4:.75 Bb3:1 D4:.75 Bb3:1 G3:2'],
    [28, 'I can put it down', 'A3:1 C#4:1 E4:1 D4:3.75'],
  ],
};
