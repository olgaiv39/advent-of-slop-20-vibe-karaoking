export type Feel = 'grunge' | 'metal' | 'alternative';
export type Section = 'intro' | 'verse' | 'chorus' | 'bridge' | 'outro';
export type Phrase = readonly [bar: number, line: string, melody: string];
export interface Song {
  title: string;
  bpm: number;
  feel: Feel;
  sections: readonly (readonly [Section, string])[];
  phrases: readonly Phrase[];
}
