import type { Song } from './score';

export const landing: Song = {
  title: 'Last Light on the Landing', bpm: 76, feel: 'grunge',
  sections: [
    ['intro', 'Em Cmaj7'],
    ['verse', 'Em Cmaj7 G Dsus Em Cmaj7 Am B7'],
    ['chorus', 'C G D Em C G Am B7'],
    ['verse', 'Em Cmaj7 G Dsus'],
    ['bridge', 'Am Cmaj7 B7 B7'],
    ['chorus', 'C G D Em'],
    ['outro', 'Cmaj7 Em'],
  ],
  phrases: [
    [2, 'I cleaned the room, I made the bed', 'G3:0.5 B3:1.5 B3:0.5 G3:1.5 E3:0.5 G3:1 E3:0.5 C3:1.5', '11111111'],
    [4, 'I left the mess inside my head', 'G3:0.5 B3:1.5 A3:0.5 D4:1 B3:0.5 A3:1 F#3:0.5 A3:2', '1111211'],
    [6, 'I washed the coffee from my shirt', 'E3:0.5 G3:1.5 B3:0.5 B3:1 A3:0.5 G3:1 E3:0.5 G3:2', '1112111'],
    [8, 'Apparently, that’s how it works', 'A3:0.5 C4:1.5 B3:0.5 A3:1 F#3:1 D#3:1 F#3:0.5 B3:1.5', '41111'],
    [10, 'Leave the last light on the landing', 'G3:1.5 C4:0.5 E4:1 D4:1 B3:0.5 A3:1 B3:1 G3:1', '1111112'],
    [12, 'I’m doing fine, I’m doing fine', 'A3:0.5 D4:1 F#4:0.5 E4:1.5 B3:0.5 D4:1 B3:0.5 E4:1.5', '121121'],
    [14, 'I’ve said it twice already', 'G3:0.5 C4:1 B3:0.5 E4:2 D4:0.5 B3:1 G3:1', '11113'],
    [16, 'It must be true this time', 'A3:0.5 C4:1.5 B3:0.5 D4:2 F#3:0.5 B3:1.5', '111111'],
    [18, 'The neighbours know me by my shoes', 'E3:0.5 G3:1 B3:0.5 A3:1.5 G3:0.5 E3:1 G3:0.5 E3:1.5', '1211111'],
    [20, 'The ceiling knows my favourite tunes', 'G3:0.5 B3:1 D4:0.5 B3:1.5 A3:0.5 F#3:1 E3:0.5 A3:1.5', '121121'],
    [22, 'If anybody asks for me', 'A3:0.5 C4:1 B3:0.5 C4:1 E4:0.5 D4:1.5 C4:0.5 B3:1.5', '14111'],
    [24, 'Tell them I’m almost who I used to be', 'B3:1 A3:0.5 B3:0.5 D#4:1 C4:0.5 B3:1 A3:0.5 F#3:1 D#3:0.5 B3:1', '111211111'],
    [26, 'Leave the last light on the landing', 'G3:1.5 C4:0.5 E4:1 D4:1 B3:0.5 A3:1 B3:1 G3:1', '1111112'],
    [28, 'I’m doing fine, I’m doing fine', 'A3:0.5 D4:1 F#4:0.5 E4:1.5 B3:0.5 D4:1 B3:0.5 E4:1.5', '121121'],
  ],
};
