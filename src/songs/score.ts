export type Feel = 'grunge' | 'metal' | 'alternative';
export type Section = 'intro' | 'verse' | 'chorus' | 'bridge' | 'outro' | 'pause' | 'interlude';
// One digit per word gives its number of successive guide notes.
export type Phrase = readonly [bar: number, line: string, melody: string, notesPerWord: string, delivery?: 'spoken'];
export interface Song {
  title: string;
  bpm: number;
  key: string;
  feel: Feel;
  sections: readonly (readonly [Section, string])[];
  phrases: readonly Phrase[];
}
