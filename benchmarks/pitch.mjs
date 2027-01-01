import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpus, platform, release, arch } from 'node:os';
import { fileURLToPath } from 'node:url';
import { PitchReader } from '../src/pitch.ts';
import { plan, render } from './pitch-fixtures.mjs';
import { distribution } from './summary.mjs';

export const cents=(observation, expected)=>1200*Math.log2(observation/expected);
export const harmonics = ['octaveDown','fundamental','second','third','fourth','other','rejected'];
export function confusion(hz,expected) {
  if(hz===null)return 'rejected';
  const ratios = [['octaveDown',.5],['fundamental',1],['second',2],['third',3],['fourth',4]];
  return ratios.find(([,ratio])=>Math.abs(cents(hz,expected*ratio))<=50)?.[0]??'other';
}
export function summarize(rows) {
  const labelled=rows.filter(row=>row.label==='unique');
  const positives=labelled.filter(row=>row.hz!==null);
  const negatives=rows.filter(row=>row.label==='negative');
  const correct=positives.filter(row=>Math.abs(row.errorCents)<=50).length;
  return {windows:rows.length, detected:rows.filter(row=>row.hz!==null).length, labelled:labelled.length, labelledDetected:positives.length,
    correct, missed:labelled.length-positives.length, falsePositives:negatives.filter(row=>row.hz!==null).length,
    negative:negatives.length, ambiguous:rows.length-labelled.length-negatives.length,
    detectedAccuracy:positives.length?correct/positives.length:null, coverageAccuracy:labelled.length?correct/labelled.length:null,
    detectedCoverage:labelled.length?positives.length/labelled.length:null,
    falsePositiveRate:negatives.length?negatives.filter(row=>row.hz!==null).length/negatives.length:null,
    falseNegativeRate:labelled.length?(labelled.length-positives.length)/labelled.length:null,
    octaveErrors:positives.filter(row=>row.confusion==='octaveDown'||row.confusion==='second').length,
    octaveErrorRate:positives.length?positives.filter(row=>row.confusion==='octaveDown'||row.confusion==='second').length/positives.length:null,
    error:distribution(positives.map(row=>Math.abs(row.errorCents))),
    costMs:distribution(rows.map(row=>row.costMs)),
    confusion:Object.fromEntries(harmonics.map(name=>[name,labelled.filter(row=>row.confusion===name).length]))};
}
export function evaluate(seed, reps) {
  const cases=plan(seed,reps);
  const reader=new PitchReader();
  const frozenPlanHash=createHash('sha256').update(JSON.stringify(cases)).digest('hex');
  for(const sample of cases.slice(0,40))reader.estimate(render(sample),sample.rate);
  const rows=cases.filter(sample=>sample.family!=='transition').map(sample=>{
    const window=render(sample);
    const at=performance.now();
    const outcome=reader.estimate(window,sample.rate);
    const costMs=performance.now()-at;
    const hz=outcome?.hz??null;
    assert(hz===null||Number.isFinite(hz)&&hz>=64&&hz<=1050, sample.id);
    return {...sample,hz,costMs,confidence:outcome?.confidence??null,
      errorCents:hz===null||sample.expected===null?null:cents(hz,sample.expected),
      confusion:sample.expected===null?null:confusion(hz,sample.expected)};
  });
  const transitions=cases.filter(sample=>sample.family==='transition').map(sample=>{
    const events=[];
    for(const startMs of [0,20,40,60,80,100,120,130,140,150,160,180,200,220]){
      const offset=Math.round(startMs*sample.rate/1000);
      const hz=reader.estimate(render(sample,offset),sample.rate)?.hz??null;
      const endMs=(offset+sample.size)*1000/sample.rate;
      const expected=startMs>=130?sample.frequency*1.41:endMs<=130?sample.frequency:null;
      events.push({startMs,endMs,hz,expected});
    }
    const first=events.find(event=>event.startMs>=130&&event.hz!==null&&Math.abs(cents(event.hz,event.expected))<=50);
    return {id:sample.id, rate:sample.rate, size:sample.size, seed:sample.seed, boundaryMs:130,
      latencyMs:first?first.endMs-130:null, events};
  });
  const groups=Object.fromEntries([...new Set(rows.map(r=>r.family))].map(family=>[family,summarize(rows.filter(r=>r.family===family))]));
  const noise=Object.fromEntries([-5,0,5,10,20,35].map(snr=>[snr,summarize(rows.filter(r=>r.snr===snr&&['white','coloured'].includes(r.family)))]));
  const dominance=Object.fromEntries([3,7,12,25].map(ratio=>[ratio,summarize(rows.filter(r=>r.harmonicRatio===ratio))]));
  return {schema:1,seed,reps,frozenPlanHash,environment:{node:process.version,v8:process.versions.v8,cpu:cpus()[0]?.model,arch:arch(),os:platform(),release:release()},
    summary:summarize(rows),groups,noise,dominance,transitions,transitionLatencyMs:distribution(transitions.map(r=>r.latencyMs).filter(v=>v!==null)),rows};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const [seed='32020271',reps='32',mode]=process.argv.slice(2);
  assert(Number.isInteger(+seed)&&+seed>0&&+seed<=0xffffffff&&Number.isInteger(+reps)&&+reps>0&&+reps<=100);
  if(mode==='--plan')process.stdout.write(JSON.stringify(plan(+seed,+reps))+'\n');
  else process.stdout.write(JSON.stringify(evaluate(+seed,+reps))+'\n');
}
