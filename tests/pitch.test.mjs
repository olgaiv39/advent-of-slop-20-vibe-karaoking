import test from 'node:test';
import assert from 'node:assert/strict';
import { PitchReader } from '../src/pitch.ts';

function signal(rate, hz, phase, amplitude = .3, harmonic = 0) {
  return Float32Array.from({ length: 4096 }, (_, index) => {
    const angle = 2 * Math.PI * hz * index / rate + phase;
    return amplitude * Math.sin(angle) + harmonic * Math.sin(2 * angle);
  });
}
function error(hz, target) { return Math.abs(1200 * Math.log2(hz / target)); }

test('a range of clean inputs and both nominal band edges retain accurate pitch', () => {
  const pitch = new PitchReader();
  for (const rate of [32000, 44100, 48000, 96000]) {
    for (const phase of [0, .37, 1.14, 2.67]) {
      for (const hz of [64, 70, 80, 110, 147, 165, 196, 220, 247, 262, 330, 392, 440, 523, 660, 880, 1000, 1040, 1050]) {
        const result = pitch.estimate(signal(rate, hz, phase), rate);
        assert(result && error(result.hz, hz) < 12, `${rate} Hz sample rate, ${hz} Hz input`);
      }
    }
  }
});

test('dominant second harmonic does not hide a supported fundamental', () => {
  const pitch = new PitchReader();
  for (const rate of [32000, 44100, 48000, 96000]) {
    for (const harmonic of [.2, .4, .6]) {
      const result = pitch.estimate(signal(rate, 220, 0, .12, harmonic), rate);
      assert(result && error(result.hz, 220) < 12);
    }
    const pure = pitch.estimate(signal(rate, 440, 0), rate);
    assert(pure && error(pure.hz, 440) < 12);
    for (const hz of [1100, 1560, 2200]) {
      assert.equal(pitch.estimate(signal(rate, hz, 0), rate), null);
    }
  }
});

test('silence, seeded noise and non-finite data cannot seed a displayed pitch or RMS', () => {
  const pitch = new PitchReader();
  assert.equal(pitch.estimate(new Float32Array(4096), 48000), null);
  let seed = 1201;
  const noise = Float32Array.from({ length: 4096 }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 31 - 1;
  });
  assert.equal(pitch.estimate(noise, 48000), null);
  for (const value of [Infinity, NaN, -Infinity]) {
    const invalid = signal(48000, 220, 0);
    invalid[100] = value;
    assert.equal(pitch.estimate(invalid, 48000), null);
    assert.equal(pitch.rms, 0);
    assert.equal(pitch.estimate(signal(48000, 220, 0), value), null);
    assert.equal(pitch.rms, 0);
  }
});

function mixture(rate, hz, amplitudes, phases) {
  return Float32Array.from({ length: 4096 }, (_, index) => {
    const angle = 2 * Math.PI * hz * (index - 2047.5) / rate;
    return amplitudes.reduce((sample, amplitude, harmonic) =>
      sample + amplitude * Math.sin((harmonic + 1) * angle + phases[harmonic]), 0);
  });
}

test('strong third harmonics recover a supported lower fundamental across sample rates and phases', () => {
  const pitch = new PitchReader();
  for (const rate of [22050, 32000, 44100, 48000, 88200, 96000]) {
    for (const phase of [.2, 1.7]) {
      const hz = 147.63;
      const reading = pitch.estimate(mixture(rate, hz, [.08, .016, .5], [phase, 1.1, 2.4]), rate);
      assert(reading && error(reading.hz, hz) < 15);
      const pure = pitch.estimate(mixture(rate, hz, [0, 0, .5], [phase, 1.1, 2.4]), rate);
      assert(pure && error(pure.hz, hz * 3) < 12);
    }
  }
});

test('a better repeated lag alone cannot introduce an unsupported octave-down estimate', () => {
  const hz = 497.41688607865945, rate = 44100;
  // Diagnostic example in which tripling the first fitted lag proposes half the true frequency.
  const input = mixture(rate, hz,
    [.11857920764246956, .026087425681343302, .35617634338415116],
    [1.2757193440884413, 4.439561201292586, 2.0505711072259865]);
  const result = new PitchReader().estimate(input, rate);
  assert(!result || error(result.hz, hz / 2) > 50);
});
