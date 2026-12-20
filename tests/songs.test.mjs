import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
const { renderSong, songs } = await vite.ssrLoadModule('/src/demo.ts');
const { barTime, guideNotes, songCues, vocalTiming } = await vite.ssrLoadModule('/src/songs/timing.ts');
const { analyse, referenceAt } = await vite.ssrLoadModule('/src/analytics.ts');
await vite.close();

const lyrics = [
`I still buy coffee for two
I still sleep on the right
I changed the locks in April
But I leave them open every night
Leave the last light on the landing
Let the neighbours think you’re home
I’ve got good at understanding
Everything except alone
Your mother called last Sunday
I almost told her we were fine
It’s strange how long a house remembers
Someone who’s forgotten where it is
Leave the last light on the landing
I’m not ready for the dark`,
`My father taught me how to stand
How to shake a stranger’s hand
How to take a decent punch
We never talked about the rest
Rust and silence in my chest
All this iron, all this weight
I spent my life becoming strong
And learned to feel a little late
My boy came home with swollen eyes
I heard my father in my voice
I nearly told him not to cry
Then sat beside him on the stairs
Rust and silence in my chest
All this iron, all this weight
I couldn’t say the words I needed
But I stayed`,
`Wake up, dress up, sell another hour
Buy your freedom with your purchasing power
Smile for the camera, straighten your tie
Everybody’s living the dream, right?
Congratulations!
You survived another week
Here’s your little weekend
Try to get some sleep
My daughter drew the family today
A house, a dog, a tree
I asked her where her daddy was
She drew a little screen for me
Please hold the line
Your life is important to us
Congratulations!
You’ve been promoted again
You can finally afford the time
You’ll never get to spend`,
];

const ctx = {
  createBuffer(channels, length, sampleRate) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { duration: length / sampleRate, sampleRate, getChannelData: (i) => data[i] };
  },
};

function windowPeak(buffer, from, to) {
  const values = buffer.getChannelData(0);
  let peak = 0;
  for (let i = Math.floor(from * buffer.sampleRate); i < Math.min(values.length, Math.ceil(to * buffer.sampleRate)); i++) {
    peak = Math.max(peak, Math.abs(values[i]));
  }
  return peak;
}

for (const [index, song] of songs.entries()) {
  test(song.title + ' keeps the approved words and aligns the guide', () => {
    const lines = vocalTiming(song), cues = songCues(song), guide = guideNotes(song);
    assert.deepEqual(lines.map(({ cue }) => cue.text), lyrics[index].split('\n'));
    assert.deepEqual(cues.slice(0, 4).map(cue => cue.text), ['1', '2', '3', '4']);
    cues.forEach((cue, i) => { if (i) assert.ok(cue.time > cues[i - 1].time); });
    for (const [i, line] of lines.entries()) {
      const phrase = song.phrases[i], next = lines[i + 1];
      assert.equal(line.cue.words.length, line.cue.text.split(' ').length, line.cue.text);
      assert.equal([...phrase[3]].reduce((sum, count) => sum + Number(count), 0), line.notes.length, line.cue.text);
      assert.ok(line.notes.every(note => note.midi >= 45 && note.midi <= 70), line.cue.text);
      assert.ok(!next || next.cue.time - line.end > .18, line.cue.text);
      for (const word of line.cue.words) {
        assert.ok(Number.isFinite(word.start) && word.end > word.start);
        assert.equal(referenceAt(guide, word.start) !== undefined, line.cue.kind !== 'spoken');
      }
    }
    const spoken = lines.filter(({ cue }) => cue.kind === 'spoken');
    assert.equal(spoken.length, index === 2 ? 2 : 0);
    for (const line of spoken) {
      const frames = line.notes.map(note => ({ time: note.start, segment: 1, midi: 60, confidence: 1, reference: referenceAt(guide, note.start) }));
      assert.equal(analyse(frames, true).accuracy, undefined);
    }
    const vocal = guide[0];
    assert.equal(analyse([{ time: vocal.start, segment: 1, midi: vocal.midi + 12, confidence: 1, reference: vocal }], true).accuracy, 100);
  });

  test(song.title + ' renders a bounded, continuous mix with intentional pauses', () => {
    const { backing, guide } = renderSong(ctx, song);
    const notes = guideNotes(song);
    assert.ok(backing.duration >= 90 && backing.duration <= 130, backing.duration);
    assert.equal(backing.duration, guide.duration);
    assert.ok(notes.at(-1).end < guide.duration);
    const levels = [];
    for (let channel = 0; channel < 2; channel++) {
      let peak = 0, power = 0, leap = 0;
      const data = backing.getChannelData(channel);
      for (let i = 0; i < data.length; i++) {
        const sample = data[i];
        assert.ok(Number.isFinite(sample));
        peak = Math.max(peak, Math.abs(sample));
        power += sample * sample;
        if (i) leap = Math.max(leap, Math.abs(sample - data[i - 1]));
      }
      const rms = Math.sqrt(power / data.length);
      assert.ok(peak >= .19 && peak < .751, peak);
      assert.ok(rms >= .041 && rms < .068, rms);
      assert.ok(leap < .37, leap);
      assert.equal(data.at(-1), 0);
      levels.push({ peak: peak.toFixed(3), rms: rms.toFixed(3), maxStep: leap.toFixed(3) });
    }
    const bars = song.sections.flatMap(([section, progression]) => progression.split(' ').map(() => section));
    for (const [bar, section] of bars.entries()) {
      const at = barTime(song, bar);
      if (at + .45 > backing.duration) break;
      const quiet = section === 'pause' || (index === 1 && bar === 33);
      const peak = windowPeak(backing, at + .13, at + .45);
      assert.ok(quiet ? peak < .000001 : peak > .009, `bar ${bar} (${section}), peak ${peak}`);
    }
    for (const note of notes) assert.ok(windowPeak(guide, note.start + .018, note.end) > .019);
    if (index === 2) {
      for (const bar of [10, 31]) assert.equal(windowPeak(backing, barTime(song, bar) - .24, barTime(song, bar) - .03), 0);
      for (const line of vocalTiming(song).filter(({ cue }) => cue.kind === 'spoken')) {
        assert.equal(windowPeak(guide, line.cue.time + .04, line.end), 0);
      }
    }
    console.log(song.title, backing.duration.toFixed(2) + 's', JSON.stringify(levels));
  });
}
