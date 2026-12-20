const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const { path: ffmpeg } = require('@ffmpeg-installer/ffmpeg');

const live = process.env.KARAOKE_URL;
const url = live || 'http://127.0.0.1:4173/advent-of-slop-20-vibe-karaoking/';
const sampleRate=48000;
function tone(hz, seconds) {
  const size=sampleRate*seconds*2;
  const bytes=Buffer.alloc(44+size);
  bytes.write('RIFF',0);bytes.writeUInt32LE(36+size,4);bytes.write('WAVEfmt ',8);
  bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);
  bytes.writeUInt32LE(sampleRate,24);bytes.writeUInt32LE(96000,28);bytes.writeUInt16LE(2,32);
  bytes.writeUInt16LE(16,34);bytes.write('data',36);bytes.writeUInt32LE(size,40);
  for(let n=0;n<size/2;n++)bytes.writeInt16LE(Math.round(6000*Math.sin(2*Math.PI*hz*n/sampleRate)),44+n*2);
  return bytes;
}

(async()=>{
  const tmp=process.env.RUNNER_TEMP || '/tmp';
  await fs.writeFile(tmp+'/virtual-mic.wav',tone(164.81,10));
  await fs.writeFile(tmp+'/backing.wav',tone(330,7));
  execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-i',tmp+'/backing.wav',tmp+'/backing.mp3']);
  const opts={executablePath:process.env.CHROME_BIN || undefined,args:['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+tmp+'/virtual-mic.wav']};
  const browser=await chromium.launch(opts);
  try{
    const browserErrors=[];
    async function open(w,h,mobile=false) {
      const page=await browser.newPage({viewport:{width:w,height:h},isMobile:mobile,hasTouch:mobile,acceptDownloads:true});
      page.on('pageerror',error=>browserErrors.push(error.message));
      page.on('response',response=>{if(response.status()>=400)browserErrors.push(response.url());});
      assert.ok((await page.goto(url)).ok());
      assert.equal(await page.title(),'Unplugged After Midnight');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      return page;
    }
    const page=await open(1200,630);
    assert.equal(await page.locator('advent-badge').getAttribute('day'),'20');
    const play=page.locator('#play');
    const expectText=async (selector,value)=>page.waitForFunction(([s,v])=>document.querySelector(s).textContent===v,[selector,value]);
    await page.addInitScript(()=>{
      window.starts=[];
      window.gains=[];
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(t,o){
        window.starts.push([t,o,this.buffer.duration,this.buffer.numberOfChannels]);
        return start.call(this,t,o);
      };
      const target=AudioParam.prototype.setTargetAtTime;
      AudioParam.prototype.setTargetAtTime=function(v,...args){
        window.gains.push(v);return target.call(this,v,...args);
      };
    });
    await page.reload();
    async function seek(seconds) {
      await page.locator('#seek').evaluate((input,n)=>{
        input.value=String(n);
        input.dispatchEvent(new Event('input',{bubbles:true}));
        input.dispatchEvent(new Event('change',{bubbles:true}));
      },seconds);
    }
    const songs=[
      ['Last Light on the Landing','The hall light burns through the frosted glass'],
      ['Rust and Silence','Under the bridge where the freight trains sleep'],
      ['The Wrong Side of Sunday','Half a cup of coffee, quarter after four'],
    ];
    for(let i=0;i<songs.length;i++){
      await page.locator('#song').selectOption(String(i));
      await page.locator('#demo').click();
      await expectText('#play','Pause');
      await expectText('#track-title',songs[i][0]);
      const duration=Number(await page.locator('#seek').getAttribute('max'));
      assert.ok(duration>=90&&duration<=120);
      await expectText('#current','1');
      await page.locator('#guide').check();
      await seek(11);
      await expectText('#current',songs[i][1]);
      const instruments=await page.evaluate(()=>window.starts.slice(-2));
      assert.equal(instruments[0][0],instruments[1][0]);
      assert.equal(instruments[0][1],instruments[1][1]);
      assert.deepEqual(instruments.map(a=>a[3]),[1,2]);
      await page.locator('#guide').uncheck();
      assert.deepEqual(await page.evaluate(()=>window.gains.slice(-2)),[.54,0]);
      await play.click();
      await expectText('#play','Play');
      await page.locator('#restart').click();
      await expectText('#elapsed','0:00');
      console.log('Verified',songs[i][0],duration.toFixed(1)+'s');
    }
    await page.locator('#song').selectOption('0');
    await seek(9.55);
    await page.locator('#mic').click();
    await expectText('#mic-state','Mic active');
    await page.locator('#record').click();
    await expectText('#record-label','End take');
    await page.waitForTimeout(1450);
    await page.locator('#record').click();
    await page.locator('#review').waitFor();
    assert.match(await page.locator('#vocal-stats').textContent(),/E3 – E3.*Pitch accuracy.*% within 50 cents/);
    const ref=await page.locator('#reference-path').getAttribute('d');
    assert.ok(ref.includes('L'));
    await page.locator('#play').click();
    if(!live){await page.evaluate(()=>scrollTo(0,98));await page.screenshot({path:'public/preview.png'});}
    await page.locator('#mic').click();
    await expectText('#mic-state','Mic off');
    await page.locator('#audio-file').setInputFiles(tmp+'/backing.mp3');
    await expectText('#track-title','backing');
    await expectText('#status','Backing track ready.');
    assert.equal(await page.locator('#guide').isDisabled(),true);
    await page.locator('#audio-file').setInputFiles(tmp+'/backing.wav');
    await expectText('#status','Backing track ready.');
    await page.locator('#lyrics-file').setInputFiles({name:'fixture.lrc',mimeType:'text/plain',buffer:Buffer.from('[offset:+150]\n[00:00.40][00:03.40] First line\n[00:02.30] Second line')});
    await expectText('#lyrics-label','fixture.lrc');
    await seek(2.6);
    await expectText('#current','Second line');
    await seek(4);
    await expectText('#current','First line');
    await page.locator('#restart').click();
    await page.locator('#mic').click();
    await expectText('#mic-state','Mic active');
    await expectText('#note','E3');
    await page.waitForFunction(()=>{const reading=document.querySelector('#frequency').textContent.match(/(\d+) Hz · (\d+)%/);return reading&&Math.abs(Number(reading[1])-164.81)<2&&Number(reading[2])>=90;});
    await page.waitForFunction(()=>document.querySelector('#trace').getAttribute('d').includes('L'));
    await page.locator('#record').click();
    await expectText('#record-label','End take');
    await page.waitForTimeout(1700);
    await page.locator('#record').click();
    const link=page.getByRole('link',{name:'Download last take'});
    await expectText('#status','Take ready to review or download.');
    await page.waitForFunction(()=>!document.querySelector('#vocal-stats').textContent.includes('Pitch accuracy'));
    assert.match(await page.locator('#vocal-stats').textContent(),/E3 – E3.*cents variation/);
    await page.locator('#take-player').evaluate(audio=>audio.play());
    await page.waitForFunction(()=>document.querySelector('#take-player').currentTime>.1);
    await page.locator('#take-player').evaluate(audio=>audio.pause());
    await link.waitFor();
    const pending=page.waitForEvent('download');
    await link.click();
    const take=await pending;
    assert.equal(await take.failure(),null);
    const decoded=execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-i',await take.path(),'-f','f32le','-ac','1','-ar','16000','pipe:1']);
    const start=4800, stop=16000;
    assert.ok(decoded.length/4>stop,'The mix decodes and contains a full second.');
    let peak=0;
    for(let i=0;i<decoded.length/4;i++)peak=Math.max(peak,Math.abs(decoded.readFloatLE(i*4)));
    function amplitude(hz) {
      let x=0,y=0;
      for(let i=start;i<stop;i++){
        const s=decoded.readFloatLE(i*4), phase=2*Math.PI*hz*i/16000;
        x+=Math.cos(phase)*s;y+=Math.sin(phase)*s;
      }
      return 2*Math.hypot(x,y)/(stop-start);
    }
    const mic=amplitude(164.81), backing=amplitude(330);
    assert.ok(mic>.012 && backing>.012 && peak<.97,JSON.stringify({peak,mic,backing}));
    await page.locator('#mic').click();
    await expectText('#mic-state','Mic off');
    await expectText('#note','—');
    await page.close();

    const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await mobile.addInitScript(()=>Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{throw new DOMException('Denied','NotAllowedError');}}));
    mobile.on('pageerror',error=>browserErrors.push(error.message));
    await mobile.goto(url);
    await mobile.locator('#mic').tap();
    await mobile.getByText('Microphone permission was denied.',{exact:false}).waitFor();
    await mobile.locator('#demo').tap();
    await mobile.getByRole('button',{name:'Pause',exact:true}).waitFor();
    assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(browserErrors,[]);
    if(live){
      const png=await mobile.request.get(url+'preview.png');
      assert.ok(png.ok());
      const b=await png.body();
      assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
      assert.deepEqual([b.readUInt32BE(16),b.readUInt32BE(20)],[1200,630]);
    }
    console.log('PASS demo, seek/restart/pause, MP3/WAV, LRC offset/repeated cues, E3 detection, mixed download, denied mic fallback and 390px mobile. Recorded amplitude:',{mic,backing,peak});
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
