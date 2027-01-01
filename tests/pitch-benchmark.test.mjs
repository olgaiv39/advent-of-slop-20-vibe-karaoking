import assert from 'node:assert/strict';
import test from 'node:test';
import { PitchReader } from '../src/pitch.ts';
import { cents, confusion, summarize } from '../benchmarks/pitch.mjs';
import { plan, render } from '../benchmarks/pitch-fixtures.mjs';
import { distribution } from '../benchmarks/summary.mjs';

test('benchmark treats no estimate as missing and reports conditional errors separately',()=>{
  const rows=[
    {label:'unique',hz:220,errorCents:0,confusion:'fundamental',costMs:3},
    {label:'unique',hz:null,errorCents:null,confusion:'rejected',costMs:2},
    {label:'negative',hz:null,costMs:4},
    {label:'ambiguous',hz:220,costMs:1},
  ];
  const stats=summarize(rows);
  assert.equal(stats.detectedAccuracy,1);
  assert.equal(stats.coverageAccuracy,.5);
  assert.equal(stats.falseNegativeRate,.5);
  assert.equal(stats.falsePositiveRate,0);
  assert.equal(cents(220,110),1200);
  assert.equal(confusion(330,110),'third');
  assert.deepEqual(distribution([4,1,3,2]),{n:4,median:2.5,p90:4,p95:4,p99:null,max:4});
});

test('benchmark fixtures distinguish pure partials, undefined pitch and silence',()=>{
  const generated=plan(32020271,2);
  const choose=name=>generated.find(r=>r.rate===48000&&r.family===name);
  const reader=new PitchReader();
  for(const kind of ['clean','purePartial']){
    const row=choose(kind);
    const outcome=reader.estimate(render(row),row.rate);
    assert.ok(outcome&&Math.abs(cents(outcome.hz,row.expected))<25);
  }
  const silence=choose('silence');
  assert.equal(reader.estimate(render(silence),silence.rate),null);
  assert.equal(choose('missing').label,'ambiguous');
  assert.equal(choose('missing').expected,null);
});
