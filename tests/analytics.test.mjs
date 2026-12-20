import test from 'node:test';
import assert from 'node:assert/strict';
import { analyse, referenceAt } from '../src/analytics.ts';

const note = { start: 2, end: 3, midi: 60 };
const frames = (pitches, reference, segment = 1, start = 0) => pitches.map((midi, i) => ({
  midi, confidence: .96, time: start + i * .1, reference, segment,
}));

test('guide boundaries exclude rests from scoring', () => {
  assert.equal(referenceAt([note], 1.99), undefined);
  assert.equal(referenceAt([note], 2), note);
  assert.equal(referenceAt([note], 3), undefined);
  const silence = frames([undefined, 12, 15], note);
  silence[1].confidence = .7;
  silence[2].reference = undefined;
  const report = analyse([...silence, ...frames([72.39, 61], note, 2, .4)], true);
  assert.deepEqual(report.range, [61, 72.39]);
  assert.equal(report.voiced, 2);
  assert.equal(report.accuracy, 50);
  assert.equal(report.timeline[0].reference, note);
  assert.equal(report.timeline[2].detected, undefined);
});

test('sustained note variation separates offset and notes after a seek', () => {
  const steady = frames([72, 72.1, 72, 72.1, 72], note);
  const report = analyse([...steady, ...frames([60, 60, 60, 60, 60], note, 2, .6)], true);
  assert.equal(report.accuracy, 100);
  assert.ok(Math.abs(report.stability - Math.sqrt(12)) < .001);
  assert.equal(analyse(steady.map((frame, i) => ({...frame, segment: i})), true).stability, undefined);
});

test('imports have measured range and stability without a reference score', () => {
  const report = analyse(frames([55, 55, 55, 55, 55, 62]), false);
  assert.deepEqual(report.range, [55, 62]);
  assert.equal(report.stability, 0);
  assert.equal(report.accuracy, undefined);
  assert.equal(analyse(frames([undefined, undefined]), false).range, undefined);
  assert.equal(analyse(frames([undefined, undefined], note), true).accuracy, undefined);
});
