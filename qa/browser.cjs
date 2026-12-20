const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const { path: ffmpeg } = require('@ffmpeg-installer/ffmpeg');

const live = process.env.KARAOKE_URL;
const url = live || 'http://127.0.0.1:4173/advent-of-slop-20-vibe-karaoking/';
const tmp = process.env.RUNNER_TEMP || '/tmp';
const errors = [];
const titles = ['Last Light on the Landing', 'Rust and Silence', 'The Wrong Side of Sunday'];
const verses = ['I still buy coffee for two', 'My father taught me how to stand', 'Wake up, dress up, sell another hour'];

function tone(hz, seconds) {
  const size = 48000 * seconds * 2, bytes = Buffer.alloc(44 + size);
  bytes.write('RIFF', 0); bytes.writeUInt32LE(36 + size, 4); bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(48000, 24); bytes.writeUInt32LE(96000, 28); bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34); bytes.write('data', 36); bytes.writeUInt32LE(size, 40);
  for (let n = 0; n < size / 2; n++) bytes.writeInt16LE(Math.round(6000 * Math.sin(2 * Math.PI * hz * n / 48000)), 44 + 2 * n);
  return bytes;
}

async function soundFixture(decoded) {
  let peak = 0;
  for (let i = 0; i < decoded.length / 4; i++) peak = Math.max(peak, Math.abs(decoded.readFloatLE(i * 4)));
  function amplitude(hz) {
    let x = 0, y = 0;
    for (let i = 4800; i < 16000; i++) {
      const sample = decoded.readFloatLE(i * 4), phase = 2 * Math.PI * hz * i / 16000;
      x += Math.cos(phase) * sample; y += Math.sin(phase) * sample;
    }
    return 2 * Math.hypot(x, y) / 11200;
  }
  assert.ok(decoded.length / 4 > 16000);
  assert.ok(amplitude(164.81) > .012 && amplitude(330) > .012 && peak < .97);
}

(async () => {
  await fs.writeFile(tmp + '/concert-mic.wav', tone(164.81, 10));
  await fs.writeFile(tmp + '/concert-backing.wav', tone(330, 7));
  execFileSync(ffmpeg, ['-hide_banner','-loglevel','error','-y','-i',tmp+'/concert-backing.wav',tmp+'/concert-backing.mp3']);
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined,
    args: ['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+tmp+'/concert-mic.wav'] });
  const imagePath = '.stage-frame img';
  let page;
  async function open(w, h, mobile = false, denied = false) {
    page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: mobile, isMobile: mobile, acceptDownloads: true });
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
    await page.addInitScript(deny => {
      if (deny) Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: async () => { throw new DOMException('Denied', 'NotAllowedError'); } });
      window.activeSources = new Set();
      window.maxSources = 0;
      const start = AudioBufferSourceNode.prototype.start, stop = AudioBufferSourceNode.prototype.stop;
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.activeSources.add(this);
        window.maxSources = Math.max(window.maxSources, window.activeSources.size);
        this.addEventListener('ended', () => window.activeSources.delete(this), { once: true });
        return start.apply(this, args);
      };
      AudioBufferSourceNode.prototype.stop = function (...args) {
        window.activeSources.delete(this);
        return stop.apply(this, args);
      };
    }, denied);
    assert.ok((await page.goto(url)).ok());
    await page.locator(imagePath).evaluate(img => img.decode());
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator('advent-badge').getAttribute('day'), '20');
    assert.equal(await page.locator('#performance').isVisible(), false);
    await frame();
  }
  const exact = (selector, value) => page.waitForFunction(([s,v])=>document.querySelector(s).textContent===v,[selector,value]);
  const full = () => page.waitForFunction(() => !!document.fullscreenElement);
  const closeReport = () => page.getByRole('button', {name:'Close session'}).click();
  async function frame(inPerformance = false) {
    const metrics = await page.evaluate(() => ({
      w: innerWidth, actual: document.documentElement.scrollWidth,
      h: innerHeight, console: document.querySelector('.console').getBoundingClientRect().bottom
    }));
    assert.ok(metrics.actual <= metrics.w, JSON.stringify(metrics));
    if (inPerformance) assert.ok(metrics.console <= metrics.h + 12, JSON.stringify(metrics));
  }
  async function choose(index) {
    const opening = await page.locator('#opening').isVisible();
    await page.locator(opening ? '#open-setlist' : '#change-song').click();
    await page.getByRole('heading', { name: 'Tonight’s setlist' }).waitFor();
    assert.equal(await page.locator('.song-choice').count(), 3);
    if(opening && index === 0) await screenshot('qa-output/setlist.jpg');
    await page.locator('.song-choice').nth(index).click();
    await exact('#track-title', titles[index]);
    await exact('#play','Pause');
  }
  async function seek(seconds) {
    await page.locator('#seek').evaluate((input,n)=>{
      input.value = String(n);
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.dispatchEvent(new Event('change',{bubbles:true}));
    },seconds);
  }
  async function screenshot(path) { if (!live) await page.screenshot({path}); }

  try {
    await fs.mkdir('qa-output', { recursive: true });
    await open(1440,900);
    await screenshot('qa-output/desktop.jpg');
    await page.setViewportSize({width:1200,height:630});
    await screenshot('public/preview.png');
    await page.setViewportSize({width:1440,height:900});
    for (let i = 0; i < 3; i++) {
      await choose(i);
      if (i===0) await exact('#current','1');
      await seek([10,11,8][i]);
      await exact('#current', verses[i]);
      await page.locator('.word-active').waitFor();
      await page.locator('#play').click();
      const elapsed = await page.locator('#elapsed').textContent();
      await page.waitForTimeout(100);
      assert.equal(await page.locator('#elapsed').textContent(), elapsed);
      await page.locator('#guide').check();
      await page.locator('#play').click();
      await exact('#play','Pause');
      const monitor = await page.evaluateHandle(()=>[...window.activeSources].find(node=>node.buffer.numberOfChannels===2));
      await page.locator('#guide-octave').selectOption('-1');
      await page.locator('#guide-octave').selectOption('1');
      await page.locator('#guide-octave').selectOption('0');
      assert.ok(await monitor.evaluate(node=>window.activeSources.has(node)));
      await monitor.dispose();
      await page.locator('#guide').uncheck();
      await page.locator('#play').click();
      await exact('#play','Play');
      await seek(3.9);
      await exact('#current', 'Instrumental');
      await exact('#previous', '');
      await seek([10,11,8][i]);
      await exact('#current', verses[i]);
      if (i===0) await screenshot('qa-output/performance.jpg');
      assert.ok(await page.evaluate(()=>window.maxSources<=2));
    }
    await seek(75.45);
    await exact('#current','Your life is important to us');
    await page.waitForFunction(()=>document.querySelector('#current').dataset.cue==='spoken' && document.body.dataset.lighting==='spoken');
    await seek(70.45);
    await exact('#current','Please hold the line');
    await seek(67.9);
    await exact('#current','Instrumental');
    await exact('#previous','');
    await page.locator('#fullscreen').click();
    await full();
    await page.locator('#fullscreen').click();
    await page.waitForFunction(() => !document.fullscreenElement);

    await choose(0);
    await seek(73.55);
    await exact('#current','Instrumental');
    await seek(9.55);
    await page.locator('#mic').click();
    await exact('#mic-state','Mic active');
    await page.getByText('Pitch monitor',{exact:true}).click();
    await exact('#note','E3');
    await page.getByText('Pitch monitor',{exact:true}).click();
    await page.locator('#record').click();
    await exact('#record-label','End take');
    await page.waitForTimeout(1550);
    await page.locator('#record').click();
    await page.getByRole('heading',{name:'Your Session'}).waitFor();
    assert.match(await page.locator('#vocal-stats').textContent(), /Vocal range.*Pitch accuracy.*Performance duration/s);
    await page.locator('#take-timeline').waitFor();
    await screenshot('qa-output/session.jpg');
    await closeReport();

    await page.locator('#audio-file').setInputFiles(tmp+'/concert-backing.mp3');
    await exact('#status','Backing track ready.');
    assert.equal(await page.locator('#guide-octave').isDisabled(),true);
    await page.locator('#audio-file').setInputFiles(tmp+'/concert-backing.wav');
    await exact('#status','Backing track ready.');
    await page.locator('#lyrics-file').setInputFiles({name:'fixture.lrc',mimeType:'text/plain',buffer:Buffer.from('[00:00.40] First line\n[00:02.30] Second line')});
    await exact('#lyrics-label','fixture.lrc');
    await seek(2.6);
    await exact('#current','Second line');
    assert.equal(await page.locator('.word-active').count(),0);
    await page.locator('#restart').click();
    await page.locator('#record').click();
    await exact('#record-label','End take');
    await page.waitForTimeout(1700);
    await page.locator('#record').click();
    await page.getByRole('heading',{name:'Your Session'}).waitFor();
    assert.match(await page.locator('#vocal-stats').textContent(),/E3/);
    assert.doesNotMatch(await page.locator('#vocal-stats').textContent(),/Pitch accuracy/);
    await page.locator('#take-player').evaluate(audio=>audio.play());
    await page.waitForFunction(()=>document.querySelector('#take-player').currentTime>.1);
    await page.locator('#take-player').evaluate(audio=>audio.pause());
    const pending = page.waitForEvent('download');
    await page.getByRole('link',{name:'Download recording'}).click();
    const take = await pending;
    await soundFixture(execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-i',await take.path(),'-f','f32le','-ac','1','-ar','16000','pipe:1']));
    await closeReport();
    await page.locator('#mic').click();
    await exact('#mic-state','Mic off');
    await page.close();

    for (const [w,h] of [[1280,800],[768,1024],[390,844],[375,667],[844,390]]) {
      await open(w,h,w<900,w===390);
      if (w===390) {
        await screenshot('qa-output/mobile.jpg');
        const picker = page.waitForEvent('filechooser');
        await page.locator('#bring-track').tap();
        await (await picker).setFiles(tmp+'/concert-backing.wav');
        await exact('#status','Backing track ready.');
      }
      await choose(1);
      assert.equal(await page.locator('#files').evaluate(details=>details.open),false);
      await seek(11);
      await exact('#current',verses[1]);
      await frame(true);
      if (w===390) {
        await page.locator('#mic').tap();
        await page.getByText('Microphone permission was denied.',{exact:false}).waitFor();
        await screenshot('qa-output/mobile-performance.jpg');
      }
      await page.close();
      console.log('Layout verified:',w,h);
    }
    assert.deepEqual(errors,[]);
    console.log('All songs, synchronized lyrics, seeks, guide, fullscreen, imports, microphone fallback, mixed take and analytics verified.');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
