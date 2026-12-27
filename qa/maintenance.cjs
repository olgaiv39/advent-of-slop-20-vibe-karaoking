const assert = require('node:assert/strict');

async function verifyMaintenance(browser, url, backing) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
        writeText: async address => {
          window.maintenanceCopyAddress = address;
          if (window.maintenanceCopyMode === 'fail') throw Error('Fixture clipboard denial');
          if (window.maintenanceCopyMode === 'pending') {
            await new Promise((resolve, reject) => {
              window.maintenanceRejectCopy = () => reject(Error('Obsolete clipboard denial'));
            });
          }
        },
      } });
      window.maintenanceCopyMode = 'fail';
      const createSource = AudioContext.prototype.createBufferSource;
      AudioContext.prototype.createBufferSource = function () {
        window.maintenanceContext = this;
        return createSource.call(this);
      };
      const resume = AudioContext.prototype.resume;
      AudioContext.prototype.resume = function () {
        if (!window.maintenanceHoldResume) return resume.call(this);
        return new Promise(resolve => {
          window.maintenanceReleaseResume = () => resolve(resume.call(this));
        });
      };
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: async () => {
        const input = window.maintenanceContext.createMediaStreamDestination();
        window.maintenanceMicNode = input;
        return input.stream;
      } });
    });
    assert.ok((await page.goto(url)).ok());

    await page.getByRole('button', { name: 'Share', exact: true }).click();
    const copy = () => page.getByRole('button', { name: 'Copy link', exact: true });
    const copyError = page.getByText('Could not copy. Copy the address from your browser.', { exact: true });
    await copy().click();
    await copyError.waitFor();
    await page.evaluate(() => { window.maintenanceCopyMode = 'pending'; });
    await copy().click();
    await page.waitForFunction(() => !!window.maintenanceRejectCopy);
    await page.evaluate(() => { window.maintenanceCopyMode = 'success'; });
    await copy().click();
    await page.getByRole('button', { name: 'Link copied', exact: true }).waitFor();
    await page.evaluate(async () => {
      window.maintenanceRejectCopy();
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    assert.equal(await copyError.isVisible(), false);
    assert.ok(await page.getByRole('button', { name: 'Link copied', exact: true }).isVisible());
    const address = new URL(url);
    assert.equal(await page.evaluate(() => window.maintenanceCopyAddress), address.origin + address.pathname);
    await page.getByRole('button', { name: 'Share', exact: true }).click();

    const picker = page.waitForEvent('filechooser');
    await page.locator('#bring-track').click();
    await (await picker).setFiles(backing);
    await page.waitForFunction(() => !document.querySelector('#play').disabled);
    const title = await page.locator('#track-title').textContent();
    // Start and pause once to capture the real context, then control its next resume.
    await page.locator('#play').click();
    await page.getByRole('button', { name: 'Pause', exact: true }).waitFor();
    await page.locator('#play').click();
    await page.getByRole('button', { name: 'Play', exact: true }).waitFor();

    const exact = (selector, value) => page.waitForFunction(([selector, value]) =>
      document.querySelector(selector).textContent === value, [selector, value]);
    const lyrics = page.locator('#lyrics-file');
    await lyrics.setInputFiles({ name: 'fixture.lrc', mimeType: 'text/plain', buffer: Buffer.from('[00:00] Fixture café') });
    await exact('#current', 'Fixture café');
    await lyrics.evaluate(input => {
      const file = new File(['[00:00] Obsolete fixture'], 'too-large.lrc');
      Object.defineProperty(file, 'size', { value: 1024 * 1024 + 1 });
      file.text = () => { throw Error('Oversized lyrics reached full read'); };
      const transfer = new DataTransfer();
      transfer.items.add(file);
      input.files = transfer.files;
      input.dispatchEvent(new Event('change'));
    });
    await page.getByText('This lyric file exceeds 1 MiB. Choose a smaller LRC file.', { exact: true }).waitFor();
    await exact('#current', 'Fixture café');
    await exact('#lyrics-label', 'fixture.lrc');
    await exact('#track-title', title);
    await lyrics.setInputFiles({ name: 'replacement.lrc', mimeType: 'text/plain', buffer: Buffer.from('[00:00] Fixture 星') });
    await exact('#current', 'Fixture 星');

    await page.evaluate(async () => {
      await window.maintenanceContext.suspend();
      window.maintenanceHoldResume = true;
    });
    await page.locator('#mic').click();
    await exact('#mic-state', 'Waiting for permission');
    await page.waitForFunction(() => window.maintenanceReleaseResume && window.maintenanceMicNode);
    await page.evaluate(() => {
      const [track] = window.maintenanceMicNode.stream.getAudioTracks();
      track.stop();
      track.dispatchEvent(new Event('ended'));
    });
    await exact('#mic-state', 'Mic off');
    await page.getByText('The microphone disconnected. Backing playback is still available.', { exact: true }).waitFor();
    assert.equal(await page.locator('#record').isDisabled(), true);
    await page.evaluate(() => {
      window.maintenanceHoldResume = false;
      window.maintenanceReleaseResume();
    });
    await page.locator('#mic').click();
    await exact('#mic-state', 'Mic active');
    await page.locator('#mic').click();
    await exact('#mic-state', 'Mic off');
    assert.equal(await page.evaluate(() => window.maintenanceMicNode.stream.getAudioTracks()[0].readyState), 'ended');
    assert.deepEqual(errors, []);
    console.log('Day 20 maintenance journeys passed: clipboard ordering, LRC retention, microphone recovery.');
  } finally {
    await page.close();
  }
}

module.exports = verifyMaintenance;

if (require.main === module) {
  const { chromium } = require('playwright');
  (async () => {
    const [url, backing] = process.argv.slice(2);
    assert.ok(url && backing, 'Pass the local candidate URL and a synthetic backing WAV path.');
    const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
    try { await verifyMaintenance(browser, url, backing); } finally { await browser.close(); }
  })().catch(error => { console.error(error); process.exitCode = 1; });
}
