// Plan labels are derived from signal construction before estimation.
export const sampleRates = [16000, 44100, 48000, 96000];
export const families = ['clean','edge','weak','harmonic2','harmonic3','harmonic4','mixed','missing','purePartial',
  'white','coloured','noiseOnly','silence','nearSilence','gainStep','clip','short','long','vibrato','transition'];
export function randomFrom(seed) {
  let bits = seed >>> 0;
  return () => {
    bits = (Math.imul(1664525, bits) + 1013904223) >>> 0;
    return bits / 4294967296;
  };
}
export function plan(seed, repetitions) {
  const choose = randomFrom(seed);
  return sampleRates.flatMap(rate => families.flatMap(family => Array.from({length: repetitions}, (_, index) => {
    const tone = 76 + choose()*174;
    const amplitude = .2 + .26*choose();
    const snr = [-5,0,5,10,20,35][index%6];
    const sampleSeed = Math.floor(choose()*4294967296);
    const hz = family === 'edge' ? [64,64.5,1049,1050][index%4] : family === 'clean' ? 100+choose()*880 : tone;
    const ambiguous = ['missing','vibrato','transition'].includes(family);
    const negative = ['silence','nearSilence','noiseOnly'].includes(family);
    const expected = ambiguous || negative ? null : family === 'purePartial' ? hz*3 : hz;
    return {id:rate+'/'+family+'/'+index, family, rate, seed:sampleSeed, frequency:hz, expected,
      label:ambiguous?'ambiguous':negative?'negative':'unique', amplitude, snr,
      harmonicRatio:family==='weak' ? 25 : family.startsWith('harmonic') ? [3,7,12][index%3] : null,
      size:family==='short'?1024:family==='long'?8192:4096};
  })));
}
export function render(fixture,offset=0) {
  const {family, frequency, rate, amplitude, seed, snr, harmonicRatio, size}=fixture;
  const random=randomFrom(seed);
  const phase=[random(),random(),random(),random()].map(x=>2*Math.PI*x);
  const salt=randomFrom((seed+offset)>>>0);
  let colour=0;
  const tone=(harmonic,t)=>Math.sin(2*Math.PI*frequency*harmonic*t+phase[harmonic-1]);
  const input=new Float32Array(size);
  const noise=new Float64Array(size);
  for(let i=0;i<size;i++){
    const t=(i+offset)/rate;
    const fundamental=tone(1,t);
    let signal=fundamental;
    if(family==='weak')signal=fundamental/harmonicRatio+tone(2,t);
    if(family.startsWith('harmonic'))signal=fundamental/harmonicRatio+tone(Number(family.at(-1)),t);
    if(family==='mixed')signal=.35*fundamental+.7*tone(2,t)+.45*tone(3,t)+.28*tone(4,t);
    if(family==='missing')signal=.7*tone(2,t)+.55*tone(3,t);
    if(family==='purePartial')signal=tone(3,t);
    if(family==='vibrato')signal=Math.sin(2*Math.PI*frequency*t+.8*(1-Math.cos(2*Math.PI*5*t))+phase[0]);
    if(family==='transition'){
      const change=.13, after=frequency*1.41;
      signal=Math.sin(2*Math.PI*(frequency*Math.min(t,change)+after*Math.max(0,t-change))+phase[0]);
    }
    const white=salt()*2-1;
    colour=.93*colour+white*.07;
    noise[i]=family==='coloured'?colour:white;
    if(family==='noiseOnly') signal=white;
    let gain=amplitude;
    if(family==='silence')gain=0;
    if(family==='nearSilence')gain=.002;
    if(family==='gainStep')gain*=i<size/2?.22:1;
    input[i]=family==='clip'?Math.max(-1,Math.min(1,2.4*signal)):gain*signal;
  }
  if(family==='white'||family==='coloured'){
    const power=values=>values.reduce((sum,value)=>sum+value*value,0);
    const gain=Math.sqrt(power(input)/power(noise))*10**(-snr/20);
    for(let i=0;i<size;i++)input[i]+=gain*noise[i];
  }
  return input;
}
