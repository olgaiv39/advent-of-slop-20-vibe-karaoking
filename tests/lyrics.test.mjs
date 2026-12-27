import test from 'node:test';
import assert from 'node:assert/strict';
import * as lyrics from '../src/lyrics.ts';
import { deferred } from './media-doubles.mjs';

const { parseLrc, createLyricImport } = lyrics;
const MiB = 2 ** 20;
const good = '[00:01.25] Fixture café';
const longLine = '[00:00]' + 'x'.repeat(4096 - 7);
const eventLine = '[00:01]'.repeat(60) + 'Fixture';
const file = (name, source = good) => ({ name, size: Buffer.byteLength(source), text: async () => source });
function setup() {
  const state = { lines: parseLrc(good), label: 'previous.lrc', error: '', accepted: [] };
  const loader = createLyricImport((lines, name) => {
    state.lines = lines;
    state.label = name;
    state.accepted.push(name);
  }, error => { state.error = error; });
  return { loader, state };
}

test('LRC retains Unicode, metadata, offset, timestamp separators and multiple stamps', () => {
  const source = '\ufeff[ar:Synthetic]\r\n[offset: -100]\r\n[00:02.5][00:03:25] café 星 🌙\r\n[00:04] Fixture';
  assert.deepEqual(parseLrc(source), [
    { time: 2.4, text: 'café 星 🌙' }, { time: 3.15, text: 'café 星 🌙' }, { time: 3.9, text: 'Fixture' },
  ]);
  assert.deepEqual(parseLrc('[00:01] A\n[00:01] B'), [{ time: 1, text: 'A / B' }]);
});

test('LRC ignores malformed and non-finite times and an empty file has no cues', () => {
  assert.deepEqual(parseLrc(''), []);
  assert.deepEqual(parseLrc('[foo]\n[00:60] Invalid\n[' + '9'.repeat(400) + ':02] Invalid'), []);
});

test('LRC accepts exact text, line, stamp and event ceilings and rejects one over', () => {
  const text = (' '.repeat(4095) + '\n').repeat(256);
  assert.equal(text.length, MiB);
  assert.deepEqual(parseLrc(text), []);
  assert.throws(() => parseLrc(text + 'x'), /text is too long/i);
  assert.deepEqual(parseLrc('\n'.repeat(9999)), []);
  assert.throws(() => parseLrc('\n'.repeat(10000)), /too many lines/i);
  assert.equal(parseLrc(longLine)[0].text.length, 4089);
  assert.throws(() => parseLrc(longLine + 'x'), /line is too long/i);
  assert.equal(parseLrc('[00:01]'.repeat(64) + 'Fixture').length, 1);
  assert.throws(() => parseLrc('[00:01]'.repeat(65) + 'Fixture'), /timestamps per line/i);
  const events = Array(200).fill(eventLine).join('\n');
  assert.equal(parseLrc(events).length, 1);
  assert.throws(() => parseLrc(events + '\n[00:01] Fixture'), /too many timed entries/i);
});

test('LRC bounds repeated text after timestamp expansion', () => {
  const line = '[00:01]'.repeat(32) + 'x'.repeat(1021);
  const boundary = Array(64).fill(line).join('\n');
  assert.equal(parseLrc(boundary).length, 1);
  assert.throws(() => parseLrc(boundary + '\n[00:02] x'), /expanded lyrics are too long/i);
});

test('oversized LRC fails before reading and the exact encoded byte ceiling is accepted', async () => {
  const { loader, state } = setup();
  let reads = 0;
  const candidate = size => ({ size, name: 'boundary.lrc', text: async () => { reads++; return good; } });
  await loader.load(candidate(MiB + 1));
  assert.equal(reads, 0);
  assert.equal(state.label, 'previous.lrc');
  assert.match(state.error, /exceeds 1 MiB/i);
  await loader.load(candidate(MiB));
  assert.equal(reads, 1);
  assert.equal(state.label, 'boundary.lrc');
});

test('empty, malformed and unreadable LRC replacements preserve the previous lyrics', async () => {
  const { loader, state } = setup();
  const previous = state.lines;
  await loader.load(file('empty.lrc', ''));
  assert.match(state.error, /no timed lyrics/i);
  await loader.load(file('bad.lrc', '[00:60] Fixture'));
  assert.match(state.error, /no timed lyrics/i);
  await loader.load(file('long.lrc', longLine + 'x'));
  assert.match(state.error, /line is too long/i);
  await loader.load({ name: 'failed.lrc', size: 12, text: async () => { throw Error('unreadable'); } });
  assert.match(state.error, /could not read/i);
  assert.equal(state.lines, previous);
  assert.equal(state.label, 'previous.lrc');
  assert.deepEqual(state.accepted, []);
  await loader.load(file('next.lrc', '[00:06] New fixture'));
  assert.deepEqual(state.lines, [{ time: 6, text: 'New fixture' }]);
  assert.equal(state.label, 'next.lrc');
});

test('LRC keeps just the newest queued selection while an obsolete read finishes', async () => {
  for (const fail of [false, true]) {
    const { loader, state } = setup();
    const gate = deferred();
    const active = loader.load({ name: 'old.lrc', size: 12, text: () => gate.promise });
    let middleReads = 0, newestReads = 0;
    await loader.load({ name: 'middle.lrc', size: 12, text: async () => { middleReads++; return good; } });
    await loader.load({ name: 'newest.lrc', size: 12, text: async () => { newestReads++; return good; } });
    assert.equal(newestReads, 0);
    if (fail) gate.reject(Error('obsolete read'));
    else gate.resolve('[00:02] Stale fixture');
    await active;
    assert.equal(middleReads, 0);
    assert.equal(newestReads, 1);
    assert.deepEqual(state.accepted, ['newest.lrc']);
    assert.equal(state.error, '');
  }
});

test('cancelling an LRC import suppresses late installation when the backing changes', async () => {
  const { loader, state } = setup();
  const gate = deferred();
  const pending = loader.load({ name: 'old.lrc', size: 12, text: () => gate.promise });
  loader.cancel();
  gate.resolve(good);
  await pending;
  assert.equal(state.label, 'previous.lrc');
  assert.equal(state.error, '');
  assert.deepEqual(state.accepted, []);
});
