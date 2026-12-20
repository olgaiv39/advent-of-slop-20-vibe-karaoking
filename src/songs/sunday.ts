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
    [2, 'Wake up, dress up, sell another hour', 'A3:1 C4:0.5 E4:1 D4:0.5 C4:1 A3:0.5 C4:0.5 A3:0.5 G3:0.5 A3:1', '1111132'],
    [4, 'Buy your freedom with your purchasing power', 'G3:1 C4:0.5 D4:1 C4:0.5 E4:0.5 D4:0.5 G4:1 E4:0.5 D4:0.5 B3:1 G3:0.5', '1121132'],
    [6, 'Smile for the camera, straighten your tie', 'A3:1 C4:0.5 B3:0.5 E4:1 D4:0.5 C4:1 A3:0.5 G3:0.5 A3:1', '1112211'],
    [8, 'Everybody’s living the dream, right?', 'G3:1 C4:0.5 E4:0.5 G4:0.5 F4:1 E4:0.5 D4:0.5 G#3:1 B3:0.5', '42111'],
    [10, 'Congratulations!', 'E4:1 G4:0.5 E4:0.5 G4:2 D4:1', '5'],
    [12, 'You survived another week', 'E4:0.5 A4:1 G4:0.5 E4:0.5 F4:1 E4:0.5 C4:1.5', '1231'],
    [14, 'Here’s your little weekend', 'E4:1 G4:0.5 E4:1 D4:0.5 G4:1 D4:0.5', '1122'],
    [16, 'Try to get some sleep', 'F4:1 A4:0.5 G4:1 F4:0.5 E4:2', '11111'],
    [18, 'Nine missed calls and a birthday cake', 'A3:1 C4:1 E4:1 D4:0.5 C4:0.5 A3:1 G3:0.5 A3:1', '1111121'],
    [20, 'One more meeting on your coffee break', 'G3:0.5 C4:1 D4:1 C4:0.5 E4:0.5 D4:0.5 G4:1 E4:0.5 D4:1', '1121121'],
    [22, 'Someone put a plant beside your chair', 'A3:1 C4:0.5 B3:1 E4:0.5 D4:0.5 C4:1 A3:0.5 G3:0.5 A3:1', '2111211'],
    [24, 'Now the company officially cares', 'G3:0.5 C4:0.5 E4:1 D4:0.5 C4:0.5 B3:0.5 B3:1 D4:0.5 B3:0.5 G#3:1', '11341'],
    [26, 'Please hold the line', 'D4:1 D4:2 E4:1 D4:2', '1111'],
    [28, 'Your life is important to us', 'D4:0.5 D4:1 D4:0.5 D4:0.5 E4:1 D4:0.5 D4:0.5 G3:1', '111311'],
    [30, 'Congratulations!', 'E4:1 G4:0.5 E4:0.5 G4:2 D4:1', '5'],
    [32, 'You survived another week', 'E4:0.5 A4:1 G4:0.5 E4:0.5 F4:1 E4:0.5 C4:1.5', '1231'],
    [34, 'On the wrong side of Sunday', 'E4:0.5 G4:0.5 E4:1 D4:1 G4:0.5 D4:1 B3:1', '111112'],
    [36, 'Monday’s counting sheep', 'F4:1 A4:0.5 G4:1 F4:0.5 E4:2', '221'],
  ],
};
