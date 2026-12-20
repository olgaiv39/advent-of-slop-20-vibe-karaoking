import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
const { renderSong, renderVocalGuide, songs } = await vite.ssrLoadModule('/src/demo.ts');
const { barTime, guideNotes, songCues, vocalTiming } = await vite.ssrLoadModule('/src/songs/timing.ts');
const { analyse, referenceAt } = await vite.ssrLoadModule('/src/analytics.ts');
await vite.close();

const songbook = await readFile(new URL('../SONGBOOK.md', import.meta.url), 'utf8');
const lyrics = songbook.split(/^## /m).slice(1).map(entry => ({
  title: entry.split('\n')[0],
  lines: [...entry.matchAll(/~~~text\n([\s\S]*?)\n~~~/g)].flatMap(match => match[1].split('\n')),
}));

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
  test(song.title + ' matches the songbook and aligns the guide', () => {
    const lines = vocalTiming(song), cues = songCues(song), guide = guideNotes(song);
    assert.equal(song.title, lyrics[index].title);
    assert.deepEqual(lines.map(({ cue }) => cue.text), lyrics[index].lines);
    assert.deepEqual(cues.slice(0, 4).map(cue => cue.text), ['1', '2', '3', '4']);
    cues.forEach((cue, i) => { if (i) assert.ok(cue.time > cues[i - 1].time); });
    for (const [i, line] of lines.entries()) {
      const phrase = song.phrases[i], next = lines[i + 1];
      assert.equal(line.cue.words.length, line.cue.text.split(' ').length, line.cue.text);
      assert.equal([...phrase[3]].reduce((sum, count) => sum + Number(count), 0), line.notes.length, line.cue.text);
      if (line.cue.kind === 'lyric') assert.ok(line.notes.every(note => note.midi >= 57 && note.midi <= 74), line.cue.text);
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
    for (const octave of [-1, 1]) {
      assert.deepEqual(guideNotes(song, octave), guide.map(note => ({ ...note, midi: note.midi + octave * 12 })));
    }
    for (let i = 1; i < guide.length; i++) assert.ok(guide[i - 1].end < guide[i].start);
    const vocal = guide[0];
    assert.equal(analyse([{ time: vocal.start, segment: 1, midi: vocal.midi + 12, confidence: 1, reference: vocal }], true).accuracy, 100);
  });

  test(song.title + ' renders a bounded, continuous mix with intentional pauses', () => {
    const { backing, guide } = renderSong(ctx, song);
    const notes = guideNotes(song);
    assert.ok(backing.duration >= 150 && backing.duration <= 210, backing.duration);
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
      const quiet = section === 'pause';
      const peak = windowPeak(backing, at + .13, at + .45);
      assert.ok(quiet ? peak < .000001 : peak > .009, `bar ${bar} (${section}), peak ${peak}`);
    }
    for (const note of notes) assert.ok(windowPeak(guide, note.start + .018, note.end) > .019);
    if (index === 2) {
      for (const bar of [12, 32, 49]) assert.equal(windowPeak(backing, barTime(song, bar) - .24, barTime(song, bar) - .03), 0);
      for (const line of vocalTiming(song).filter(({ cue }) => cue.kind === 'spoken')) {
        assert.equal(windowPeak(guide, line.cue.time + .04, line.end), 0);
      }
    }
    console.log(song.title, backing.duration.toFixed(2) + 's', JSON.stringify(levels));
  });
}

test('guide octave rendering changes frequency without changing timing', () => {
  const song = songs[1], note = guideNotes(song)[0];
  const sampleRate = 24000;
  const start = note.start + .06, end = note.end - .04;
  const span = end - start;

  function crossings(octave) {
    const buffer = renderVocalGuide(ctx, song, note.end + .1, octave);
    const data = buffer.getChannelData(0);
    assert.ok(data.slice(0, Math.floor(note.start * sampleRate)).every(value => value === 0));
    let count = 0;
    for (let i = Math.ceil(start * sampleRate); i < Math.floor(end * sampleRate); i++) {
      if (data[i - 1] <= 0 && data[i] > 0) count++;
    }
    return count / span;
  }

  const base = crossings(0);
  assert.ok(Math.abs(crossings(-1) / base - .5) < .035);
  assert.ok(Math.abs(crossings(1) / base - 2) < .035);
});
