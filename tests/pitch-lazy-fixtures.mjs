import {createHash} from 'node:crypto';

// Bounded deterministic diagnostic windows. Quantised phase and integer noise
// keep all input samples reproducible across runtimes and architectures.
function triangle(step) {
  const x = step - Math.floor(step);
  return x < .25 ? x * 4 : x < .75 ? (0.5 - x) * 4 : (x - 1) * 4;
}

export function* groups() {
  for (const rate of [8000,16000,22050,32000,44100,48000,88200,96000]) {
    const rows = [];
    let state = rate;
    for (const [j, hz] of [63.96,64,69.3,146.82,220,261.624,439.96,440*2**(.5/12),800,1049.95,1051,1111.25].entries()) {
      for (let h=1;h<=3;h++) {
        const input = Float32Array.from({length: j%5===1 ? 2049 : 4096},(_,i)=>{
          state = (Math.imul(state,1664525)+1013904223)>>>0;
          const phase = i*hz/rate+j/21;
          const signal = h===1 ? triangle(phase) : .15*triangle(phase)+triangle(h*phase+1/13);
          return Math.round((.25*signal + (state/2**32-.5)*.004)*32768)/32768;
        });
        rows.push({input,rate});
        if (j%3===0 && h===2) {
          const corrupted=input.slice();
          corrupted[237]=NaN;
          rows.push({input:corrupted,rate}, {input:new Float32Array(2),rate}, {input,rate:NaN});
          rows.push({input:new Float32Array(4096),rate}, {input,rate});
        }
      }
    }
    yield {name:String(rate),rows};
  }
  const rows=[];
  for(const period of [8,15,28,63,70,127,150]){
    const rate=8000, size=period*12, signal=(scale)=>Float32Array.from({length:size},(_,i)=>((i%period)<period/2?scale:-scale));
    for(const scale of [.0079999995,.008,.0080000005,.26])rows.push({input:signal(scale),rate});
  }
  yield {name:'short-and-rms-edges',rows};
}

export function fingerprint(estimator,rows,check) {
  const bytes=createHash('sha256');
  const triple=Buffer.alloc(24);
  for(const {input,rate} of rows){
    const value=estimator.estimate(input,rate);
    check?.(value);
    triple.writeDoubleLE(value?.hz??-1,0);
    triple.writeDoubleLE(value?.confidence??-1,8);
    triple.writeDoubleLE(estimator.rms,16);
    bytes.update(triple).update(value?.name??'').update('\0');
  }
  return bytes.digest('hex');
}
