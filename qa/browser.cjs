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
const verses = ['I still reach left to pass you things', 'I saw my name beneath the loan', 'I told my wife I wouldn’t stay'];
const verseTimes = [16.8, 13.9, 13.3];
const introCountdownSeconds = [13, 10, 9];

function tone(hz, seconds) {
  const size = 48000 * seconds * 2, bytes = Buffer.alloc(44 + size);
  bytes.write('RIFF', 0); bytes.writeUInt32LE(36 + size, 4); bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(48000, 24); bytes.writeUInt32LE(96000, 28); bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34); bytes.write('data', 36); bytes.writeUInt32LE(size, 40);
  for (let n = 0; n < size / 2; n++) bytes.writeInt16LE(Math.round(6000 * Math.sin(2 * Math.PI * hz * n / 48000)), 44 + 2 * n);
  return bytes;
}

function stereoTone(side) {
  // At the meter's 3 ms tap spacing, 250 Hz gives evenly spaced phases at 48 kHz.
  const mono = tone(250, 3);
  const bytes = Buffer.alloc(44 + (mono.length - 44) * 2);
  mono.copy(bytes, 0, 0, 44);
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.writeUInt16LE(2, 22);
  bytes.writeUInt32LE(192000, 28);
  bytes.writeUInt16LE(4, 32);
  bytes.writeUInt32LE(bytes.length - 44, 40);
  for (let n = 0; n < (mono.length - 44) / 2; n++) {
    bytes.writeInt16LE(mono.readInt16LE(44 + n * 2), 44 + n * 4 + side * 2);
  }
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

  // Drive real File change events while keeping fixture data and the browser decoder bounded.
  async function importFixture(name, options = {}) {
    await page.locator('#audio-file').evaluate((input, { name, bytes, oversized }) => {
      const file = new File([new Uint8Array(bytes)], name, { type: 'audio/wav' });
      if (oversized) {
        Object.defineProperty(file, 'size', { value: 64 * 2 ** 20 + 1 });
        file.slice = () => { throw Error('Oversized fixture reached its header read'); };
      }
      const transfer = new DataTransfer();
      transfer.items.add(file);
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, { name, bytes: Array.from(options.bytes ?? tone(330, .04)), oversized: options.oversized });
  }

  async function stereoMeterJourney() {
    const readEnergy = () => {
      const meter = document.querySelector('.meter-track i');
      return Number(meter.style.transform.match(/scaleX\(([0-9.]+)\)/)?.[1] ?? 0);
    };
    const levels = [];
    for (const [side, name] of [[0, 'left-only'], [1, 'right-only']]) {
      // Start from a fresh page so residual left-channel smoothing cannot validate the right channel.
      await open(1440,900);
      const picker = page.waitForEvent('filechooser');
      await page.locator('#bring-track').click();
      await (await picker).setFiles({ name: name + '.wav', mimeType: 'audio/wav', buffer: stereoTone(side) });
      await exact('#track-title', name);
      await exact('#mic-state','Mic off');
      await page.locator('#play').click();
      await exact('#play','Pause');
      await page.waitForFunction(() => Number(document.querySelector('#seek').value) >= .9);
      const level = await page.evaluate(readEnergy);
      assert.ok(level > .25 && level < .65, name + ' level ' + level);
      levels.push(level);
      await page.locator('#play').click();
      await exact('#play','Play');
      await page.waitForFunction(() => Number(document.querySelector('.meter-track i').style.transform.match(/scaleX\(([0-9.]+)\)/)?.[1]) < .02);
      await page.close();
    }
    assert.ok(Math.abs(levels[0] - levels[1]) < .08, 'Stereo meter levels ' + levels.join(', '));
  }

  async function resourceJourney() {
    await open(1440,900);
    const picker = page.waitForEvent('filechooser');
    await page.locator('#bring-track').click();
    await (await picker).setFiles(tmp+'/concert-backing.wav');
    await exact('#track-title', 'concert-backing');
    await page.locator('#play').click();
    await exact('#play','Pause');
    await importFixture('oversized.wav', { oversized: true });
    await page.getByText('This file exceeds 64 MiB.', { exact: false }).waitFor();
    await exact('#track-title','concert-backing');
    assert.equal(await page.locator('#play').isEnabled(), true);
    await exact('#play','Pause');
    await importFixture('invalid.wav', { bytes: Buffer.alloc(20) });
    await page.getByText('Choose a complete MP3 or a PCM WAV file.', { exact: true }).waitFor();
    await exact('#track-title','concert-backing');
    await exact('#play','Pause');
    await page.evaluate(() => {
      const prototype = AudioContext.prototype;
      const decode = prototype.decodeAudioData;
      let first = true;
      window.qaDecodeCalls = 0;
      prototype.decodeAudioData = async function (bytes) {
        window.qaDecodeCalls++;
        if (first) {
          first = false;
          await new Promise(resolve => { window.qaReleaseDecode = resolve; });
        }
        return decode.call(this, bytes);
      };
    });
    await importFixture('older.wav');
    await page.waitForFunction(() => window.qaDecodeCalls === 1);
    await importFixture('middle.wav');
    await page.locator('#audio-file').setInputFiles({ name: 'latest.wav', mimeType: 'audio/wav', buffer: tone(330, 7) });
    assert.equal(await page.evaluate(() => window.qaDecodeCalls), 1);
    await page.evaluate(() => window.qaReleaseDecode());
    await exact('#track-title','latest');
    assert.equal(await page.evaluate(() => window.qaDecodeCalls), 2);
    await page.locator('#play').click();
    await exact('#play','Pause');
    await page.locator('#play').click();
    await page.evaluate(() => {
      const prototype = AudioContext.prototype;
      const source = prototype.createMediaStreamSource;
      prototype.createMediaStreamSource = function (stream) {
        window.qaContext = this;
        return source.call(this, stream);
      };
    });
    await page.locator('#mic').click();
    await exact('#mic-state','Mic active');
    await page.evaluate(async () => {
      const context = window.qaContext, resume = context.resume.bind(context);
      await context.suspend();
      context.resume = () => new Promise(resolve => {
        window.qaReleaseResume = () => { delete context.resume; resolve(resume()); };
      });
    });
    await page.locator('#record').click();
    await exact('#record-label','Cancel take');
    await page.locator('#record').click();
    await exact('#record-label','Record take');
    await page.evaluate(() => window.qaReleaseResume());
    await page.evaluate(() => {
      const schedule = window.setTimeout;
      window.setTimeout = (...args) => {
        if (args[1] === 600000) window.qaHitTakeLimit = args[0];
        return schedule.apply(window, args);
      };
    });
    await page.locator('#record').click();
    await exact('#record-label','End take');
    await page.waitForTimeout(1400);
    await page.evaluate(() => window.qaHitTakeLimit());
    await page.getByRole('heading', { name: 'Your Session' }).waitFor();
    await exact('#status','Recording reached its 10-minute limit. Take ready to review or download.');
    const download = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Download recording' }).click();
    const file = await download;
    assert.ok((await fs.stat(await file.path())).size > 0);
    await page.close();
  }

  try {
    await open(1440,900);
    if (process.env.CAPTURE_PREVIEW === '1') {
      await page.setViewportSize({width:1200,height:630});
      await page.screenshot({path:'public/preview.png'});
      await page.setViewportSize({width:1440,height:900});
    }
    for (let i = 0; i < 3; i++) {
      await choose(i);
      if (i===0) await exact('#current','1');
      await seek(verseTimes[i]);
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
      await exact('#previous', `Vocals in ${introCountdownSeconds[i]}s`);
      await seek(verseTimes[i]);
      await exact('#current', verses[i]);
      assert.ok(await page.evaluate(()=>window.maxSources<=2));
    }
    await seek(110.4);
    await exact('#current','She asked how much');
    await page.waitForFunction(()=>document.querySelector('#current').dataset.cue==='spoken' && document.body.dataset.lighting==='spoken');
    await seek(105.3);
    await exact('#current','I asked for more room');
    await seek(115.6);
    await exact('#current','Instrumental');
    await exact('#previous','Vocals in 13s');
    await page.locator('#fullscreen').click();
    await full();
    await page.locator('#fullscreen').click();
    await page.waitForFunction(() => !document.fullscreenElement);

    await choose(0);
    await seek(108.3);
    await exact('#current','Instrumental');
    await seek(16.55);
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
    await closeReport();

    await page.locator('#audio-file').setInputFiles(tmp+'/concert-backing.mp3');
    await exact('#status','Backing track ready. Add an LRC file or press Play.');
    assert.equal(await page.locator('#guide-octave').isDisabled(),true);
    await page.locator('#audio-file').setInputFiles(tmp+'/concert-backing.wav');
    await exact('#status','Backing track ready. Add an LRC file or press Play.');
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

    await resourceJourney();
    await stereoMeterJourney();
    await require('./maintenance.cjs')(browser, url, tmp + '/concert-backing.wav');

    for (const [w,h] of [[1280,800],[768,1024],[390,844],[375,667],[844,390]]) {
      await open(w,h,w<900,w===390);
      if (w===390) {
        const picker = page.waitForEvent('filechooser');
        await page.locator('#bring-track').tap();
        await (await picker).setFiles(tmp+'/concert-backing.wav');
        await exact('#status','Backing track ready. Add an LRC file or press Play.');
        await importFixture('oversized-mobile.wav', { oversized: true });
        await page.getByText('This file exceeds 64 MiB.', { exact: false }).waitFor();
        await exact('#track-title','concert-backing');
      }
      await choose(1);
      assert.equal(await page.locator('#files').evaluate(details=>details.open),false);
      await seek(verseTimes[1]);
      await exact('#current',verses[1]);
      await frame(true);
      if (w===390) {
        await page.locator('#mic').tap();
        await page.getByText('Microphone permission was denied.',{exact:false}).waitFor();
      }
      await page.close();
      console.log('Layout verified:',w,h);
    }
    const fullTracks = [];
    for (let i = 0; i < titles.length; i++) {
      await open(1280,800);
      await choose(i);
      if (i === 0) {
        await seek(verseTimes[i]);
        await exact('#current', verses[i]);
        await page.locator('#restart').click();
        await exact('#current','1');
      }
      const duration = Number(await page.locator('#seek').getAttribute('max'));
      assert.ok(duration >= 150 && duration <= 210);
      fullTracks.push({ page, duration, title: titles[i] });
    }
    await Promise.all(fullTracks.map(async ({ page: trackPage, duration, title }) => {
      await trackPage.waitForFunction(() => document.querySelector('#play').textContent === 'Play'
        && window.activeSources.size === 0, undefined, { timeout: 220_000 });
      assert.equal(await trackPage.locator('#elapsed').textContent(), await trackPage.locator('#duration').textContent());
      await trackPage.close();
      console.log('Played to the natural end:', title, duration.toFixed(2) + 's');
    }));
    assert.deepEqual(errors,[]);
    console.log('All songs, synchronized lyrics, seeks, guide, fullscreen, imports, microphone fallback, mixed take and analytics verified.');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
