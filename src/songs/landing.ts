import type { Song } from './score';

const refrain = [
  ['I leave the last light on the landing', 'B3:.375 E4:1.125 D4:.375 G4:1 E4:1.125 D4:.5 B3:.375 C4:1 B3:1.125', '11111112'],
  ['Then turn it out before I sleep', 'B3:.5 D4:.875 E4:.5 F#4:1 D4:.5 E4:1.125 D4:.5 B3:2', '1111211'],
  ['I can’t remember when I stopped', 'A3:.5 C4:1 B3:.5 E4:1.125 D4:.5 C4:.875 B3:.5 D#4:1.75', '113111'],
  ['Expecting to hear your key', 'B3:.5 E4:1.125 D4:.5 B3:.5 D4:1.25 C4:.5 B3:1.875', '31111'],
] as const;

export const landing: Song = {
  title: 'Last Light on the Landing', key: 'E minor', bpm: 74, feel: 'grunge',
  sections: [
    ['intro', 'Em(add9) Cmaj7 Em(add9) G6'],
    ['verse', 'Em Cmaj7 G6 Dsus Em Cmaj7 Am7 B7'],
    ['chorus', 'Cmaj7 G6 D Em Cmaj7 G6 Am7 B7'],
    ['interlude', 'Em(add9) Cmaj7 G6 Dsus'],
    ['verse', 'Em Cmaj7 G6 Dsus Em Cmaj7 Am7 B7'],
    ['pause', 'Em'],
    ['bridge', 'Am7 Cmaj7 Em(add9) G6 Cmaj7 B7'],
    ['chorus', 'Cmaj7 G6 D Em Cmaj7 G6 Am7 B7'],
    ['outro', 'Cmaj7 Em Em(add9)'],
  ],
  phrases: [
    [4, 'I still reach left to pass you things', 'B3:.375 E4:.875 G4:1 E4:.875 D4:.375 E4:1 D4:.5 B3:1.875', '11111111'],
    [6, 'The salt, the mail, the kitchen towel', 'B3:.375 D4:1.125 C4:.375 B3:1.125 A3:.375 D4:.875 E4:.5 D4:.875 A3:1.5', '1111122'],
    [8, 'I moved your chair against the wall', 'B3:.375 D4:.875 E4:.5 G4:1.125 E4:.5 G4:.875 E4:.375 C4:1.875', '1111211'],
    [10, 'I don’t turn round to check it now', 'A3:.5 C4:.625 E4:.875 G4:.875 F#4:.375 D#4:1 E4:.375 B3:1.75', '11111111'],
    [12, ...refrain[0]],
    [14, ...refrain[1]],
    [16, ...refrain[2]],
    [18, ...refrain[3]],
    [24, 'Your name fell off the doorbell last week', 'B3:.375 E4:1.125 G4:.75 E4:.625 D4:.375 E4:.875 G4:.5 E4:.625 C4:1.5', '11111211'],
    [26, 'I found it curled below the stair', 'B3:.375 D4:.875 E4:.375 G4:1.25 F#4:.375 E4:.875 D4:.375 A3:1.75', '1111211'],
    [28, 'The woman from the flat upstairs', 'B3:.375 E4:.875 G4:.375 E4:.625 D4:.375 E4:1.125 D4:.5 C4:1.75', '121112'],
    [30, 'Asked if I’d always lived alone', 'A3:.75 C4:.375 E4:.5 G4:1 F#4:.5 E4:.875 D#4:.5 B3:1.875', '111212'],
    [33, 'I’d practised what I’d say to you', 'A3:.5 C4:1 E4:.5 G4:.5 E4:.5 G4:.875 E4:.5 D4:1.75', '1211111'],
    [35, 'In case you came to get your coat', 'B3:.375 E4:.875 F#4:.5 G4:.875 E4:.5 G4:.875 E4:.375 D4:1.875', '11111111'],
    [37, 'I wore it out to buy some bread', 'C4:.375 E4:1 G4:.5 E4:.875 D4:.375 D#4:1 E4:.375 B3:1.875', '11111111'],
    [39, ...refrain[0]],
    [41, ...refrain[1]],
    [43, 'Tonight I couldn’t tell you when', 'A3:.5 C4:1 E4:.375 G4:1 E4:.5 D4:.875 C4:.5 D#4:1.75', '212111'],
    [45, 'I stopped listening for your key', 'A3:.5 C4:1.125 D4:.875 E4:.5 D4:.5 C4:.5 D#4:.5 B3:1.875', '113111'],
  ],
};
