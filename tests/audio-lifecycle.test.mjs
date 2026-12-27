import test from 'node:test';
import assert from 'node:assert/strict';
import { KaraokeAudio, TAKE_BYTES_STOP, TAKE_MILLISECONDS } from '../src/audio.ts';
import { installMedia, buffer, deferred, stream } from './media-doubles.mjs';

const flush = () => new Promise(resolve => setImmediate(resolve));
const chunk = (data = 'synthetic take') => new Blob([data], { type: 'audio/webm' });
function setup() {
  const env = installMedia();
  const saved = [], failed = [];
  const audio = new KaraokeAudio(() => {}, take => saved.push(take), (...error) => failed.push(error));
  return { env, saved, failed, audio };
}
async function ready(audio) {
  audio.setBacking(buffer('A'));
  await audio.enableMic();
}
test('invalidating while resume waits immediately stops granted mic', async () => {
  const { audio, env } = setup();
  const input = stream(), gate = deferred();
  audio.context.state = 'suspended';
  env.resume = () => gate.promise;
  env.permission = async () => input;
  const pending = audio.enableMic();
  await flush();
  audio.disableMic();
  assert.equal(input.track.stops, 1);
  gate.resolve();
  await pending;
  assert.equal(audio.microphone, false);
  assert.equal(input.track.stops, 1);
});
test('late permission after replacement and disposal cannot install a mic', async () => {
  const { audio, env } = setup();
  audio.setBacking(buffer('A'));
  for (const invalidate of [() => audio.setBacking(buffer('B')), () => audio.dispose()]) {
    const gate = deferred(), input = stream();
    env.permission = () => gate.promise;
    const pending = audio.enableMic();
    invalidate();
    gate.resolve(input);
    await pending;
    assert.equal(input.track.stops, 1);
    assert.equal(audio.microphone, false);
  }
  assert.equal(env.graphs[0].closed, true);
});
test('partially built audio graph is closed, and context creation can retry', () => {
  const { audio, env } = setup();
  env.badGain = 2;
  assert.throws(() => audio.context, /gain failed/);
  assert.equal(env.graphs[0].closed, true);
  env.badGain = -1;
  assert.equal(audio.context, env.graphs[1]);
  assert.equal(audio.context.shaper.curve, null);
  audio.dispose();
});
test('delayed recording startup cannot capture new backing or mutate a new attempt', async () => {
  const { audio, env } = setup();
  await ready(audio);
  const gate = deferred();
  audio.context.state = 'suspended';
  env.resume = () => gate.promise;
  const recording = audio.startTake();
  audio.setBacking(buffer('B'));
  gate.resolve();
  assert.equal(await recording, false);
  assert.equal(env.recorders.length, 0);
  assert.equal(audio.recording, false);
  audio.dispose();
});
test('failed playback rolls back transport and suppresses partial take', async () => {
  const { audio, env, saved } = setup();
  await ready(audio);
  env.badStart = true;
  await assert.rejects(audio.startTake(), /source start failed/);
  env.recorders[0].end(chunk());
  assert.equal(audio.playing, false);
  assert.equal(saved.length, 0);
  assert.equal(env.captures[0].stream.track.stops, 1);
  env.badStart = false;
  assert(await audio.startTake());
  audio.dispose();
});
test('stop includes final chunk and reports captured time independent of event latency', async () => {
  const { audio, env, saved } = setup();
  await ready(audio);
  audio.context.currentTime = 10;
  await audio.startTake();
  env.recorders[0].deliver(chunk('early'));
  audio.context.currentTime = 12;
  audio.finishTake();
  audio.finishTake();
  audio.context.currentTime = 27;
  env.recorders[0].end(chunk('final'));
  assert.equal(saved[0].duration, 2);
  assert.equal(await saved[0].blob.text(), 'earlyfinal');
  assert.equal(env.recorders[0].stops, 1);
  assert.equal(env.captures[0].stream.track.stops, 1);
  audio.dispose();
});
test('time and byte limits finalize a complete take and preserve final data', async () => {
  const { audio, env, saved } = setup();
  await ready(audio);
  await audio.startTake();
  env.recorders[0].deliver({ size: TAKE_BYTES_STOP });
  assert.equal(audio.saving, true);
  env.recorders[0].end(chunk('tail'));
  assert.equal(saved[0].limit, 'size');
  assert.equal(env.recorders[0].stops, 1);
  await audio.startTake();
  audio.pause();
  audio.context.currentTime += TAKE_MILLISECONDS / 1000;
  env.recorders[1].deliver(chunk());
  env.recorders[1].end(chunk());
  assert.equal(saved[1].limit, 'time');
  assert.equal(env.recorders[1].stops, 1);
  audio.dispose();
});
test('errors and late callbacks cannot replace the last valid result', async () => {
  const { audio, env, saved, failed } = setup();
  await ready(audio);
  await audio.startTake();
  audio.finishTake();
  const old = env.recorders[0].onstop;
  env.recorders[0].end(chunk());
  await audio.startTake();
  env.recorders[1].fail();
  env.recorders[1].end(chunk());
  old();
  assert.equal(saved.length, 1);
  assert.equal(failed.length, 1);
  audio.dispose();
});
test('an oversized native chunk never publishes a truncated file or drops the prior take', async () => {
  const { audio, env, saved, failed } = setup();
  await ready(audio);
  await audio.startTake();
  audio.finishTake();
  env.recorders[0].end(chunk());
  await audio.startTake();
  const deliverLate = env.recorders[1].ondataavailable;
  env.recorders[1].deliver({ size: 32 * 2 ** 20 + 1 });
  deliverLate({ data: chunk() });
  env.recorders[1].end(chunk());
  assert.equal(saved.length, 1);
  assert.match(failed[0][0], /more recording data than can be saved/);
  assert.equal(env.captures[1].stream.track.stops, 1);
  audio.dispose();
});
test('repeated capture, cancellation and source switching leave no owned native tracks', async () => {
  const { audio, env } = setup();
  const tracks = [];
  for (let i = 0; i < 15; i++) {
    const input = stream();
    env.permission = async () => input;
    tracks.push(input.track);
    await ready(audio);
    await audio.startTake();
    audio.setBacking(buffer('B'));
    env.recorders[i].end(chunk());
    audio.disableMic();
    audio.disableMic();
  }
  audio.dispose();
  audio.dispose();
  assert.equal(env.recorders.length, 15);
  assert(tracks.every(track => track.stops === 1));
  assert(env.captures.every(node => node.stream.track.stops === 1));
  assert(env.sources.every(source => source.connections.length === 0));
  assert.equal(env.graphs[0].closed, true);
});


test('a recorder error during deferred playback cannot start backing afterward', async () => {
  const { audio, env, saved, failed } = setup();
  await ready(audio);
  const gate = deferred();
  const start = MediaRecorder.prototype.start;
  MediaRecorder.prototype.start = function (interval) {
    start.call(this, interval);
    audio.context.state = 'suspended';
  };
  env.resume = () => gate.promise;
  try {
    const attempt = audio.startTake();
    env.recorders[0].fail();
    gate.resolve();
    assert.equal(await attempt, false);
    assert.equal(audio.playing, false);
    assert.equal(env.sources.length, 0);
    assert.equal(env.captures[0].stream.track.stops, 1);
    assert.equal(saved.length, 0);
    assert.equal(failed.length, 1);
  } finally { audio.dispose(); }
});

test('recording assembly failure releases the destination and allows another take', async () => {
  const { audio, env, saved, failed } = setup();
  await ready(audio);
  const finalChunk = chunk();
  const NativeBlob = globalThis.Blob;
  try {
    await audio.startTake();
    audio.finishTake();
    globalThis.Blob = class { constructor() { throw Error('Blob allocation failed'); } };
    env.recorders[0].end(finalChunk);
    assert.equal(audio.saving, false);
    assert.equal(env.captures[0].stream.track.stops, 1);
    assert.equal(saved.length, 0);
    assert.match(failed[0][0], /could not be finalized/);
  } finally {
    globalThis.Blob = NativeBlob;
    audio.dispose();
  }
});
