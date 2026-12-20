import { landing } from './songs/landing';
import { rust } from './songs/rust';
import { sunday } from './songs/sunday';
import type { Song } from './songs/score';
import type { ReferenceNote } from './analytics';

export const songs = [landing, rust, sunday];
const voicings: Record<string, number[]> = {
  Em:[40,47,52,55,59,64], Cmaj7:[48,52,55,59,64], G:[43,47,50,55,59,67],
  Dsus:[50,57,62,67,69], Am:[45,52,57,60,64], B7:[47,51,57,59,66],
  C:[48,52,55,60,64], D:[50,57,62,66,69], Dm:[50,57,62,65,69],
  Bb:[46,53,58,62,65], Gm:[43,50,55,58,62,67], A:[45,52,57,61,64],
  F:[41,48,53,57,60,65], E7:[40,47,50,56,59,64],
};
const rate = 24000;
const tau = Math.PI * 2;
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
function midi(note: string) {
  return 12 * (Number(note.at(-1)) + 1) + ({C:0,D:2,E:4,F:5,G:7,A:9,B:11}[note[0]!] ?? 0)
    + (note[1] === '#' ? 1 : note[1] === 'b' ? -1 : 0);
}

export function guideNotes(song: Song): ReferenceNote[] {
  const beat = 60 / song.bpm;
  return song.phrases.flatMap(([bar,,phrase]) => {
    let position = bar * 4 + 4;
    return phrase.split(' ').map(entry => {
      const [note, value] = entry.split(':') as [string, string];
      const duration = Number(value);
      const event = { start: position * beat, end: (position + duration * .84) * beat, midi: midi(note) };
      position += duration;
      return event;
    });
  });
}

export function wordCues(song: Song) {
  const notes = guideNotes(song);
  let cursor = 0;
  return song.phrases.map(([,,, counts]) => Array.from(counts, count => {
    const start = notes[cursor]!.start;
    cursor += Number(count);
    return {start, end: notes[cursor - 1]!.end};
  }));
}

export function songLyrics(song: Song) {
  const cue = (beat: number, text: string) => {
    const ms = Math.round(beat * 60000 / song.bpm);
    const minute = String(Math.floor(ms / 60000)).padStart(2, '0');
    const second = (ms % 60000 / 1000).toFixed(3).padStart(6, '0');
    return `[${minute}:${second}]${text}`;
  };
  return [
    ...['1','2','3','4','Instrumental intro'].map((line, i) => cue(i, line)),
    ...song.phrases.map(([bar, text]) => cue(bar * 4 + 4, text)),
    cue((song.phrases.at(-1)![0] + 2) * 4 + 4, ''),
  ].join('\n');
}

export function renderSong(ctx: BaseAudioContext, song: Song) {
  const beat = 60 / song.bpm;
  const bars = song.sections.flatMap(([section, progression]) => progression.split(' ').map(chord => ({section,chord})));
  const length = Math.ceil(rate * ((bars.length * 4 + 4) * beat + 1.4));
  const backing = ctx.createBuffer(2, length, rate), guide = ctx.createBuffer(1, length, rate);
  const left = backing.getChannelData(0), right = backing.getChannelData(1), melody = guide.getChannelData(0);
  let seed = 39117 + song.bpm;
  function noise() {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  }
  function voice(note: number, time: number, gain: number, pan: number, hold: number, kind: 'guitar'|'bass'|'bow'|'guide') {
    const f = hz(note);
    const start = Math.round(time * rate), end = Math.min(length, start + Math.round((hold + .24) * rate));
    if (kind === 'bow' || kind === 'guide') {
      const bow = kind === 'bow';
      for (let i = start; i < end; i++) {
        const t = (i-start)/rate;
        const phase = tau*f*t + (bow ? .42 : .22) * Math.sin(tau*5.1*t) * Math.min(1,t*3);
        const tone = Math.sin(phase)*.55 + Math.sin(phase*2+.23)*.23 + Math.sin(phase*3+.4)*.11 + Math.sin(phase*4)*.05;
        const level = Math.min(1,t*(bow?4:20)) * Math.exp(-Math.max(0,t-hold)*(bow?12:19));
        const wave = tone * level * gain;
        if (bow) { left[i]! += wave*(1-pan); right[i]! += wave*(1+pan); }
        else melody[i]! += wave;
      }
      return;
    }
    const bass = kind === 'bass';
    const period = rate / f + .5;
    const size = Math.floor(period), fraction = period - size;
    const string = new Float32Array(size + 1);
    let filtered = 0, cursor = 0;
    for (let j=0; j<string.length; j++) {
      filtered += (bass ? .29 : .65) * (noise() - filtered);
      string[j] = filtered;
    }
    let body = 0;
    for (let i=start; i<end; i++) {
      const next = (cursor+1)%string.length, after=(next+1)%string.length;
      const observed = string[cursor]!;
      const delayed = string[next]! * fraction + string[after]! * (1-fraction);
      string[cursor] = (.51*observed+.49*delayed)*(bass?.9988:.9984);
      cursor = next;
      const t = (i-start)/rate;
      body += .08*(observed-body);
      const fundamental = Math.sin(tau*f*t + .08)*Math.exp(-t*(bass?2.3:3.3));
      const release = Math.max(0, Math.min(1,t*210,(end-i)/(rate*.18)));
      const wave = (observed*(bass?.22:.60)+body*.22 + fundamental*(bass?.59:.31))*gain*release;
      left[i]! += wave*(1-pan);
      right[i]! += wave*(1+pan);
    }
  }
  function tap(time: number, gain: number, type: 'stick'|'kick'|'brush') {
    const start = Math.round(time*rate), end = Math.min(length,start+Math.round(.23*rate));
    let colored = 0;
    for(let i=start;i<end;i++){
      const t=(i-start)/rate, random=noise();
      colored += .23*(random-colored);
      const tone = type==='kick' ? Math.sin(tau*(53*t+44*(1-Math.exp(-34*t))/34))*Math.exp(-21*t)
        : type==='stick' ? (Math.sin(tau*920*t)*.46+Math.sin(tau*1570*t)*.23+colored*.3)*Math.exp(-95*t)
        : (random-colored)*Math.exp(-27*t)*.58;
      const wave=tone*gain*Math.min(1,t*950);
      left[i]!+=wave; right[i]!+=wave*(type==='brush'?.76:1);
    }
  }

  for(let i=0;i<4;i++)tap(i*beat,i===0?.19:.12,'stick');
  for(const [bar,{section,chord}] of bars.entries()){
    const notes=voicings[chord]!, at=(bar*4+4)*beat;
    const chorus=section==='chorus', ending=bar===bars.length-1;
    const level=chorus?.86:section==='bridge'?.70:section==='intro'||section==='outro'?.48:.60;
    const metal=song.feel==='metal', alt=song.feel==='alternative';
    const pattern = metal ? [0,2,4,3,1,3,5,4] : alt&&!chorus ? [0,3,4,2,5,3] : [0,2,4,1,3,5];
    if (!chorus && !ending) {
      pattern.forEach((s,i)=>{
        const offset=alt&&!metal ? [0,.5,1.5,2,2.5,3.5][i]! : i*(metal?.5:.59);
        const dynamic=(i===0?1:.76)+noise()*.10;
        voice(notes[s%notes.length]!,at+offset*beat+.009+noise()*.007,level*.27*dynamic,-.24+s*.06,.84,'guitar');
      });
    } else {
      const accents=ending?[0]:alt?[0,1.5,3,3.5]:metal?[0,1.5,2.75]:[0,1.75,2.5];
      accents.forEach((point,i)=>{
        const up=i%2===1, strings=up?[...notes].reverse():notes;
        strings.forEach((note,s)=>{
          const position=at+point*beat+s*(up?.015:.024);
          const volume=level*(i===0?.16:.11)*(1-s*.065);
          voice(note,position,volume,-.23,ending?2.45:.66,'guitar');
          if(!ending && s>0)voice(note,position+.015+noise()*.006,volume*.55,.31,.52,'guitar');
        });
      });
    }
    if(section!=='intro'){
      const bottom=notes[0]! > 45 ? notes[0]!-12 : notes[0]!;
      voice(bottom,at+.011,level*.31,0,ending?2.25:.81,'bass');
      if(!ending)voice(chorus?bottom+7:bottom,at+beat*(alt?1.5:2.5),level*.21,.02,.59,'bass');
    }
    if(metal && bar>=4){
      const root=notes[0]!, next=bars[bar+1]?.chord;
      voice(chorus?notes[2]!:root,at+.16,level*.24,.29,beat*(ending?3.5:3.05),'bow');
      if(next && (chorus || section==='bridge')){
        const leading=voicings[next]![0]!;
        voice(leading,at+beat*3.2,level*.13,.26,beat*.61,'bow');
      }
    }
    if(!ending && !metal && bar>=3 && section!=='outro'){
      tap(at,level*.23,'kick');
      tap(at+beat*(alt?1.5:2),level*.13,'brush');
      if(chorus){tap(at+beat*(alt?3:2.5),level*.19,'kick');tap(at+beat*3.5,level*.16,'brush');}
    }
  }
  // Brief band cut before both Sunday choruses, leaving the guide intact.
  if (song.feel === 'alternative') {
    for (const [bar, line] of song.phrases) {
      if (line !== 'Congratulations!') continue;
      const end = Math.round((bar * 4 + 4) * beat * rate);
      for (let i = end - Math.round(beat * rate); i < end; i++) {
        const gain = Math.max(0, 1 - (i - end + Math.round(beat * rate)) / 500);
        left[i]! *= gain;
        right[i]! *= gain;
      }
    }
  }
  for (const note of guideNotes(song)) {
    voice(note.midi, note.start, .22, 0, note.end - note.start, 'guide');
  }
  const short=Math.round(rate*.039), long=Math.round(rate*.074);
  let peak=0;
  for(let i=length-1;i>=0;i--){
    if(i>=long){
      left[i]!+=right[i-short]!*.13+left[i-long]!*.073;
      right[i]!+=left[i-short]!*.13+right[i-long]!*.073;
    }
    peak=Math.max(peak,Math.abs(left[i]!),Math.abs(right[i]!));
  }
  const gain=.69/Math.max(peak,.55);
  for(let i=0;i<length;i++){ left[i]!*=gain;right[i]!*=gain; }
  return {backing,guide};
}
