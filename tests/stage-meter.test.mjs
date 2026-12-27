import test from 'node:test';
import assert from 'node:assert/strict';
import { KaraokeAudio } from '../src/audio.ts';
import { installMedia } from './media-doubles.mjs';

const rate = 48000;
const samples = (hz, gain = 1, n = 3000) =>
  Float32Array.from({ length: n }, (_, index) => gain * Math.sin(2 * Math.PI * hz * index / rate));
const silence = length => new Float32Array(length);
function backing(...channels) {
  const length = channels[0]?.length ?? 0;
  const copies = [];
  return {
    numberOfChannels: channels.length, sampleRate: rate, length, duration: length / rate, copies,
    copyFromChannel(target, channel, start) {
      copies.push({ target, channel, start });
      // A partial browser copy only replaces the available prefix.
      target.set(channels[channel].subarray(start, start + target.length));
    },
  };
}
async function stage(data) {
  installMedia();
  const audio = new KaraokeAudio(() => {}, () => {}, () => {});
  audio.setBacking(data);
  await audio.play();
  return audio;
}
function equal(actual, expected) {
  assert(Number.isFinite(actual));
  assert(Math.abs(actual - expected) < 1e-8, `${actual} differs from ${expected}`);
}

test('stage RMS preserves mono silence, stereo silence and the original mono RMS scale', async () => {
  const mono = samples(311, .3);
  const audio = await stage(backing(silence(mono.length)));
  equal(audio.stageRms(), 0);
  audio.setBacking(backing(silence(mono.length), silence(mono.length)));
  await audio.play();
  equal(audio.stageRms(), 0);
  audio.setBacking(backing(mono));
  await audio.play();
  equal(audio.stageRms(), Math.sqrt(Array.from({ length: 16 }, (_, i) => mono[i * 144] ** 2)
    .reduce((a, b) => a + b, 0) / 16));
  audio.dispose();
});

test('one-sided tones are symmetric, and dual mono and anti-phase stereo retain mono energy', async () => {
  const wave = samples(313, .3);
  const dry = wave.slice();
  const off = silence(wave.length);
  const audio = await stage(backing(wave));
  const mono = audio.stageRms();
  assert(mono > .15);
  for (const [channels, expected] of [
    [[wave,off],mono/Math.SQRT2], [[off,wave],mono/Math.SQRT2],
    [[wave,wave],mono], [[wave,wave.map(value=>-value)],mono],
  ]) {
    audio.setBacking(backing(...channels));
    await audio.play();
    equal(audio.stageRms(), expected);
  }
  assert.deepEqual(wave, dry);
  audio.dispose();
});

test('unequal, unrelated and unusually quiet channels aggregate by mean square', async () => {
  const a = samples(241, .000001), b = samples(418, .000007);
  const audio = await stage(backing(a));
  const energyA = audio.stageRms();
  audio.setBacking(backing(b));
  await audio.play();
  const energyB = audio.stageRms();
  audio.setBacking(backing(a, b));
  await audio.play();
  equal(audio.stageRms(), Math.hypot(energyA, energyB) / Math.SQRT2);
  assert(audio.stageRms() > energyA);
  audio.dispose();
});

test('short final windows use only available samples and reuse one scratch array', async () => {
  const left = new Float32Array(3000).fill(.8);
  const right = new Float32Array(3000).fill(.4);
  const data = backing(left, right);
  const audio = await stage(data);
  equal(audio.stageRms(), Math.sqrt((left[0] ** 2 + right[0] ** 2) / 2));
  // Exactly one sampled frame remains. Unavailable positions are zero padded.
  audio.context.currentTime = (left.length - 1) / rate;
  const tail = Math.sqrt((left[0] ** 2 + right[0] ** 2) / 32);
  equal(audio.stageRms(), tail);
  equal(audio.stageRms(), tail);
  assert.deepEqual(data.copies.map(copy => copy.channel), [0,1,0,1,0,1]);
  assert(data.copies.every(copy => copy.target === data.copies[0].target && copy.target.length <= 4321));
  audio.context.currentTime = data.duration;
  equal(audio.stageRms(), 0);
  audio.pause();
  equal(audio.stageRms(), 0);
  audio.dispose();
  equal(audio.stageRms(), 0);
});

test('unavailable and nonfinite metering inputs return finite silence without retaining energy', async () => {
  const audio = await stage(backing());
  equal(audio.stageRms(), 0);
  const left = samples(310, .4);
  const right = samples(230, .7);
  right[144] = Infinity;
  audio.setBacking(backing(left, right));
  await audio.play();
  equal(audio.stageRms(), 0);
  audio.setBacking(backing(silence(left.length), silence(left.length)));
  await audio.play();
  equal(audio.stageRms(), 0);
  audio.dispose();
});
