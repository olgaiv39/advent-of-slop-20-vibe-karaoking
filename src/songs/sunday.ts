import type { Song } from './score';

const fanfare = ['Congratulations!', 'G4:.75 A4:.5 G4:.5 C5:2 G4:1', '5'] as const;

export const sunday: Song = {
  title: 'The Wrong Side of Sunday', bpm: 96, feel: 'alternative',
  sections: [
    ['intro', 'Am F'],
    ['verse', 'Am F C G Am F C E7'],
    ['chorus', 'C G Am F C G F E7'],
    ['verse', 'Am F C G Am F C E7'],
    ['pause', 'E7'],
    ['bridge', 'Dm F Dm G'],
    ['chorus', 'C G Am F C G F E7'],
  ],
  phrases: [
    [2, 'Wake up, dress up, sell another hour', 'C4:1 E4:.5 G4:1 E4:.5 A4:1 E4:.5 F4:.5 E4:.5 C4:.5 A3:1', '1111132'],
    [4, 'Buy your freedom with your purchasing power', 'E4:1 G4:.5 A4:1 G4:.5 F4:.5 E4:.5 G4:1 E4:.5 D4:.5 B3:1 G4:.5', '1121132'],
    [6, 'Speak your mind, but watch your tone', 'C4:1 E4:.5 A4:1.25 G4:.5 F4:.75 E4:.5 C4:2', '1111111'],
    [8, 'Be independent, die alone', 'E4:.5 G4:.5 A4:.5 G4:1 E4:.5 E4:1.25 F4:.5 G#4:1.75', '1412'],
    [10, ...fanfare],
    [12, 'You survived another week', 'E4:.5 A4:1 G4:.5 E4:.5 F4:1 E4:.5 C4:1.5', '1231'],
    [14, 'Here’s your little weekend', 'E4:1 G4:.5 E4:1 D4:.5 G4:1 D4:1.5', '1122'],
    [16, 'Try to get some sleep', 'F4:1 A4:.5 G4:1 F4:.5 E4:2', '11111'],
    [18, 'They asked me where I’d be in five', 'C4:.5 E4:1 D4:.5 C4:1 A3:.5 C4:1 D4:.5 E4:1.5', '11111111'],
    [20, 'If I had plans to be a wife', 'G4:.5 E4:.5 D4:.5 E4:1.25 D4:.5 B3:1 A3:.5 B3:1.5', '11111111'],
    [22, 'I said I’d like to run this place', 'C4:.5 E4:1 D4:.5 A4:1 G4:.5 F4:1 E4:.5 C4:1.5', '11111111'],
    [24, 'You should have seen the chairman’s face', 'G4:.5 E4:.5 D4:.5 G4:1.25 E4:.5 E4:1 D4:.5 B3:1.5', '1111121'],
    [27, 'Please hold the line', 'D4:.75 D4:1.25 E4:.5 D4:1.5', '1111', 'spoken'],
    [29, 'Your life is important to us', 'D4:.5 D4:.75 D4:.5 D4:.5 E4:1.25 D4:.5 D4:.5 G3:1', '111311', 'spoken'],
    [31, ...fanfare],
    [33, 'You’ve been promoted again', 'E4:.5 E4:.5 G4:.5 A4:1 G4:.5 F4:.5 C4:1.75', '1132'],
    [35, 'You can finally afford the time', 'E4:.5 G4:.5 G4:.75 E4:.5 D4:.5 C4:.5 D4:1 G4:.5 E4:1.5', '113211'],
    [37, 'You’ll never get to spend', 'F4:.5 A4:1 G4:.5 F4:1 E4:.5 E4:2', '12111'],
  ],
};
