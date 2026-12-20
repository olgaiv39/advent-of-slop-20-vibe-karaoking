import type { Song } from './score';

const hook = [ 'Leave the last light on the landing', 'G3:1.5 C4:.5 E4:1 D4:1 B3:.5 A3:.5 B3:1 G3:1', '1111112' ] as const;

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
    [2, 'I still buy coffee for two', 'E3:.5 G3:1 B3:1 B3:1 G3:.5 E3:.5 G3:2', '111211'],
    [4, 'I still sleep on the right', 'G3:.5 B3:1 D4:1.5 B3:.5 A3:.5 G3:2', '111111'],
    [6, 'I changed the locks in April', 'E3:.5 G3:1 B3:.5 B3:1 A3:.5 G3:1.5 E3:1', '111112'],
    [8, 'But I leave them open every night', 'A3:.5 B3:.5 C4:1 A3:.5 E4:1 D#4:.5 B3:.75 A3:.5 B3:1.25', '1111221'],
    [10, ...hook],
    [12, 'Let the neighbours think you’re home', 'A3:1 D4:.5 F#4:1 E4:.5 D4:1 B3:.5 E4:2', '112111'],
    [14, 'I’ve got good at understanding', 'G3:.5 C4:.5 E4:1.25 D4:.5 B3:.5 C4:.5 E4:1.5 D4:1', '11114'],
    [16, 'Everything except alone', 'A3:1 C4:.5 E4:.5 D4:.5 E4:1 B3:.5 B3:2.5', '322'],
    [18, 'Your mother called last Sunday', 'E3:.5 G3:1.25 B3:.5 B3:1.25 G3:.5 A3:1.25 G3:.75', '12112'],
    [20, 'I almost told her we were fine', 'G3:.5 B3:1 D4:.5 B3:1 A3:.5 G3:.5 F#3:.5 A3:1.5', '1211111'],
    [23, 'It’s strange how long a house remembers', 'A3:.5 C4:1 E4:.5 D4:1 B3:.5 C4:1 B3:.5 E4:1 D4:.5', '1111113'],
    [25, 'Someone who’s forgotten where it is', 'B3:1 A3:.5 B3:.5 C4:.5 D#4:1 A3:.5 F#3:1 B3:.5 B3:1.5', '213111'],
    [27, ...hook],
    [29, 'I’m not ready for the dark', 'A3:.5 D4:1 F#4:1 E4:.5 D4:.5 B3:.5 F#4:2.5', '112111'],
  ],
};
