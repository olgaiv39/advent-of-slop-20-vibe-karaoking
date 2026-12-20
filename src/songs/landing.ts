import type { Song } from './score';

const hook = [ 'Leave the last light on the landing', 'C4:1.375 E4:.375 G4:1.25 E4:1.125 D4:.5 B3:.375 C4:1.25 B3:.75', '1111112' ] as const;

export const landing: Song = {
  title: 'Last Light on the Landing', bpm: 76, feel: 'grunge',
  sections: [
    ['intro', 'Em Cmaj7'],
    ['verse', 'Em Cmaj7 G Dsus Em Cmaj7 Am B7'],
    ['chorus', 'C G D Em C G Am B7'],
    ['verse', 'Em Cmaj7 G Dsus'],
    ['pause', 'Dsus'],
    ['bridge', 'Am Cmaj7 B7 B7'],
    ['chorus', 'C G D Em'],
    ['outro', 'Cmaj7 Em(add9)'],
  ],
  phrases: [
    [2, 'I still buy coffee for two', 'B3:.375 E4:.875 G4:1.25 G4:.875 E4:.5 B3:.375 E4:2.25', '111211'],
    [4, 'I still sleep on the right', 'B3:.5 D4:1 G4:1.5 E4:.5 D4:.5 A3:2', '111111'],
    [6, 'I changed the locks in April', 'B3:.5 E4:1 G4:.5 G4:1 E4:.5 G4:1.5 E4:1', '111112'],
    [8, 'But I leave them open every night', 'C4:.5 E4:.5 A4:1 G4:.5 E4:1 D#4:.5 F#4:.75 E4:.5 B3:1.25', '1111221'],
    [10, ...hook],
    [12, 'Let the neighbours think you’re home', 'D4:1 E4:.5 F#4:1 A4:.5 G4:1 D4:.5 E4:2', '112111'],
    [14, 'I’ve got good at understanding', 'C4:.5 E4:.5 G4:1.25 E4:.5 D4:.5 E4:.5 G4:1.5 E4:1', '11114'],
    [16, 'Everything except alone', 'C4:1 E4:.5 G4:.5 E4:.5 F#4:1 D#4:.5 B3:2.5', '322'],
    [18, 'Your mother called last Sunday', 'B3:.5 E4:1.25 G4:.5 G4:1.25 E4:.5 G4:1.25 E4:.75', '12112'],
    [20, 'I almost told her we were fine', 'B3:.5 D4:1 G4:.5 E4:1 D4:.5 A3:.5 B3:.5 A3:1.5', '1211111'],
    [23, 'It’s strange how long a house remembers', 'C4:.5 E4:1 G4:.5 A4:1 G4:.5 E4:1 D4:.5 E4:1 C4:.5', '1111113'],
    [25, 'Someone who’s forgotten where it is', 'B3:1 D#4:.5 E4:.5 F#4:.5 A4:1 F#4:.5 D#4:1 C#4:.5 B3:1.5', '213111'],
    [27, ...hook],
    [29, 'I’m not ready for the dark', 'D4:.375 E4:.875 F#4:1 A4:.5 G4:.5 E4:.375 F#4:2.875', '112111'],
  ],
};
