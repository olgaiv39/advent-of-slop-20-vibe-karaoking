import type { Song } from './score';

export const sunday: Song = {
  title: 'The Wrong Side of Sunday', bpm: 96, feel: 'alternative',
  sections: [
    ['intro', 'Am F'],
    ['verse', 'Am F C G Am F C E7'],
    ['chorus', 'C G Am F C G F E7'],
    ['verse', 'Am F C G Am F C E7'],
    ['bridge', 'Dm F Dm G'],
    ['chorus', 'C G Am F C G F E7'],
    ['outro', 'F Am'],
  ],
  phrases: [
    [2, 'Half a cup of coffee, quarter after four', 'A3:.5 C4:.75 E4:.75 D4:.5 C4:1 A3:1.75'],
    [4, 'I put on my good shoes and went to the corner store', 'G3:.5 C4:.5 D4:.75 E4:.75 G4:1 E4:.75 D4:1.5'],
    [6, 'The shutters were down and the pavement was wet', 'A3:.5 C4:.5 E4:.75 D4:.75 C4:1 A3:1.75'],
    [8, 'A week worth of plans that I hadn’t made yet', 'G3:.5 C4:.5 E4:.75 G4:.75 F4:1 E4:.75 G#3:1.5'],
    [10, 'On the wrong side of Sunday, nothing’s on time', 'E4:.75 G4:.75 E4:.5 D4:.75 G4:1.25 D4:1.5'],
    [12, 'I take the long way just to call it mine', 'E4:.75 A4:.75 G4:.5 E4:.75 F4:1.25 C4:1.5'],
    [14, 'On the wrong side of Sunday, I turn off the news', 'E4:.75 G4:.75 E4:.5 D4:.75 G4:1.25 D4:1.5'],
    [16, 'The whole empty afternoon is mine to lose', 'F4:.75 A4:.75 G4:.5 F4:.75 E4:1.25 B3:1.5'],
    [18, 'A dog at the crossing was watching the rain', 'A3:.5 C4:.75 E4:.75 D4:.5 C4:1 A3:1.75'],
    [20, 'We waited together for nothing to change', 'G3:.5 C4:.5 D4:.75 E4:.75 G4:1 E4:.75 D4:1.5'],
    [22, 'Then somebody whistled and opened a gate', 'A3:.5 C4:.5 E4:.75 D4:.75 C4:1 A3:1.75'],
    [24, 'And neither of us was particularly late', 'G3:.5 C4:.5 E4:.75 G4:.75 F4:1 E4:.75 G#3:1.5'],
    [26, 'Monday can stand there and wait for its turn', 'D4:1 F4:1 A4:1 F4:1 E4:1 C4:1.75'],
    [28, 'I might have a corner of daylight to burn', 'D4:1 F4:1 A4:1 G4:1 D4:1 G4:1.75'],
    [30, 'On the wrong side of Sunday, nothing’s on time', 'E4:.75 G4:.75 E4:.5 D4:.75 G4:1.25 D4:1.5'],
    [32, 'I take the long way just to call it mine', 'E4:.75 A4:.75 G4:.5 E4:.75 F4:1.25 C4:1.5'],
    [34, 'On the wrong side of Sunday, I turn off the news', 'E4:.75 G4:.75 E4:.5 D4:.75 G4:1.25 D4:1.5'],
    [36, 'The whole empty afternoon is mine to choose', 'F4:.75 A4:.75 G4:.5 F4:.75 E4:1.25 B3:1.5'],
  ],
};
