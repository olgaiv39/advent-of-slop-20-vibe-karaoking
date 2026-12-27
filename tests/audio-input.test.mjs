import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AudioImports, MAX_FILE_BYTES, estimatePcmBytes, inspectAudio, validateDecoded,
} from '../src/audio-input.ts';

function wav({ samples = 32, rate = 48000, channels = 2, actualBytes = samples * channels * 2 } = {}) {
  const block = channels * 2;
  const bytes = Buffer.alloc(44 + actualBytes);
  bytes.write('RIFF', 0);
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(channels, 22);
  bytes.writeUInt32LE(rate, 24);
  bytes.writeUInt32LE(rate * block, 28);
  bytes.writeUInt16LE(block, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(samples * block, 40);
  return file(bytes);
}
function file(bytes) {
  return new Blob([bytes], { type: 'application/octet-stream' });
}
const buffer = (frames = 32, numberOfChannels = 2, sampleRate = 48000) =>
  ({ duration: frames / sampleRate, length: frames, numberOfChannels, sampleRate });
function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

test('oversized input never reads either its header or content', async () => {
  const never = () => assert.fail('oversized file was read');
  await assert.rejects(inspectAudio({ size: MAX_FILE_BYTES + 1, slice: never, arrayBuffer: never }, 48000), /64 MiB/);
});
test('input recognizes valid WAV by content and verifies data accounting', async () => {
  const { channels, frames, rate, pcmBytes } = await inspectAudio(wav(), 44100);
  assert.deepEqual({ channels, frames, rate, pcmBytes }, { channels: 2, frames: 32, rate: 48000, pcmBytes: 240 });
  await assert.rejects(inspectAudio(wav({ samples: 4000, actualBytes: 8 }), 48000), /WAV/);
  await assert.rejects(inspectAudio(wav({ channels: 6 }), 48000), /mono or stereo/);
  await assert.rejects(inspectAudio(wav({ rate: 0 }), 48000), /sample rate/);
  await assert.rejects(inspectAudio(file(Buffer.from('foobarfoobar')), 48000), /MP3.*WAV/);
});
test('MP3 uses verified frame counts and rejects inconsistent or declared-small invalid inputs', async () => {
  const frame = Buffer.alloc(384);
  frame.set([0xff, 0xfb, 0x94, 0]); // MPEG-1 Layer III stereo, 128 kb/s, 48 kHz
  const tracks = Buffer.concat([frame, frame, frame]);
  const input = await inspectAudio(file(tracks), 48000);
  assert.equal(input.frames, 3456);
  assert.equal(input.rate, 48000);
  await assert.rejects(inspectAudio(file(tracks.subarray(0, -1)), 48000), /MP3/);
  const conflict = Buffer.from(tracks);
  conflict[387] = 0xc0;
  await assert.rejects(inspectAudio(file(conflict), 48000), /MP3/);
});
test('a small compressed file cannot bypass decoded duration limits', async () => {
  const frame = Buffer.alloc(24);
  frame.set([0xff, 0xf3, 0x14, 0xc0]); // 8 kb/s MPEG-2 at 24 kHz, no musical data
  const frames = Math.ceil(601 * 24000 / 576);
  const bytes = Buffer.alloc(frame.length * frames);
  for (let i = 0; i < frames; i++) frame.copy(bytes, i * frame.length);
  assert(bytes.length < 610000);
  const imports = new AudioImports(() => assert.fail('long input reached the native decoder'), () => 48000, () => 0);
  await assert.rejects(imports.load(file(bytes)), /exceeds 10 minutes/);
});
test('decoded dimensions and output memory are independently verified', () => {
  validateDecoded(buffer());
  for (const candidate of [buffer(0), buffer(Infinity), buffer(32, 3), buffer(32, 2, NaN),
    buffer(600 * 48000), buffer(300 * 96000, 2, 96000), { ...buffer(), duration: 35 }]) {
    assert.throws(() => validateDecoded(candidate));
  }
});
test('one decode holds the slot and only the newest queued input reads', async () => {
  const gate = deferred(), entered = deferred();
  let calls = 0;
  const imports = new AudioImports(async () => {
    calls++;
    if (calls === 1) { entered.resolve(); await gate.promise; }
    return buffer();
  }, () => 48000, () => 0);
  const a = imports.load(wav());
  await entered.promise;
  let supersededReads = 0;
  const bytes = await wav().arrayBuffer();
  const b = imports.load({ size: 12, slice: () => {
    supersededReads++;
    return new Blob([]);
  } });
  const c = imports.load({
    size: bytes.byteLength, arrayBuffer: async () => bytes,
    slice: (start, end) => ({ arrayBuffer: async () => bytes.slice(start, end) }),
  });
  try {
    assert.equal(await b, undefined);
    // Let observable reads/decodes proceed while A is still deliberately held.
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(supersededReads, 0);
    assert.equal(calls, 1);
  } finally { gate.resolve(); }
  assert.equal(await a, undefined);
  assert.deepEqual(await c, buffer());
  assert.equal(calls, 2);
});
test('cancelled decode never publishes and a failed replacement can recover', async () => {
  const gate = deferred(), entered = deferred();
  let calls = 0;
  const imports = new AudioImports(async () => {
    if (++calls === 1) { entered.resolve(); await gate.promise; }
    if (calls === 2) throw Error('native decode rejected');
    return buffer();
  }, () => 48000, () => 0);
  const old = imports.load(wav());
  await entered.promise;
  imports.cancel();
  gate.resolve();
  assert.equal(await old, undefined);
  await assert.rejects(imports.load(wav()), error => /Could not decode/.test(error.message) && error.cause.message === 'native decode rejected');
  assert.deepEqual(await imports.load(wav()), buffer());
});
test('an oversized replacement is rejected without waiting for a stalled native decode', async () => {
  const gate = deferred(), entered = deferred();
  const imports = new AudioImports(async () => {
    entered.resolve();
    await gate.promise;
    return buffer();
  }, () => 48000, () => 0);
  const a = imports.load(wav());
  await entered.promise;
  await assert.rejects(imports.load({ size: MAX_FILE_BYTES + 1 }), /64 MiB/);
  gate.resolve();
  assert.equal(await a, undefined);
});
test('replacement budget rejects before native decode and leaves current ownership untouched', async () => {
  const imports = new AudioImports(() => assert.fail('replacement decoded'), () => 48000, () => 224 * 2 ** 20);
  await assert.rejects(imports.load(wav()), /current backing/);
});


function mp3Frames(seconds, channels) {
  // 32 kb/s at 48 kHz, simulated frame layout only, no encoded recording.
  const length = Math.round(seconds * 48000 / 1152);
  const bytes = Buffer.alloc(length * 96);
  for (let i = 0; i < length; i++) bytes.set([255,251,20,channels === 1 ? 192 : 0], i * 96);
  return file(bytes);
}

test('ten-minute 48 kHz mono is eligible when it fits, stereo is rejected before decode', async () => {
  const mono = mp3Frames(600, 1);
  const stereo = mp3Frames(600, 2);
  const decoded = buffer(48000 * 600, 1);
  let jobs = 0;
  const imports = new AudioImports(async () => { jobs++; return decoded; }, () => 48000, () => 0);
  assert.equal((await inspectAudio(mono,48000)).pcmBytes, 115200000);
  assert.equal(await imports.load(mono), decoded);
  await assert.rejects(imports.load(stereo), /too large to play/);
  assert.equal(jobs, 1);
  await assert.rejects(imports.load(mp3Frames(600.024, 1)), /exceeds 10 minutes/);
  assert.equal(jobs, 1);
});

test('matrix enforces duration and PCM against the decoded rate, including rounded frames', () => {
  const rates = [8000,44100,48000,88200,96000];
  for (const seconds of [180,300,360,420,480,540,600,600.001,720]) {
    for (const rate of rates) for (const decodedRate of rates) for (const channels of [1,2]) {
      const frames = Math.round(seconds * rate);
      const bytes = Math.ceil(frames * decodedRate / rate) * channels * 4;
      const run = () => estimatePcmBytes({ channels,frames,rate }, decodedRate);
      if (seconds > 600) assert.throws(run, /exceeds 10 minutes/);
      else if (bytes > 112 * 2 ** 20) assert.throws(run, /too large to play/);
      else assert.equal(run(), bytes);
    }
  }
  assert.equal(estimatePcmBytes({ frames: 1, channels: 2, rate: 44100 }, 48000),16);
  assert.equal(estimatePcmBytes({ frames: 14680064, channels: 2, rate: 48000 }),112 * 2 ** 20);
  assert.throws(() => estimatePcmBytes({ frames:14680065, channels: 2, rate: 48000 }), /too large to play/);
  assert.throws(() => estimatePcmBytes({ frames:Infinity, channels: 2, rate: 48000 }), /verify the track length/);
  assert.throws(() => estimatePcmBytes({ frames:1, channels: 2, rate: 48000 }, NaN), /sample rate/);
});

test('replacement budget accepts its exact boundary and rejects one byte over without a second decode', async () => {
  const decoded = buffer(48000 * 600, 1);
  let jobs = 0, retained = 192 * 2 ** 20 - 115200000;
  const imports = new AudioImports(async () => { jobs++; return decoded; }, () => 48000, () => retained);
  const mono = mp3Frames(600, 1);
  assert.equal(await imports.load(mono), decoded);
  retained++;
  await assert.rejects(imports.load(mono), /alongside the current backing/);
  assert.equal(jobs,1);
});

test('encoded byte ceiling is inclusive, and missing duration is distinct from invalid format', async () => {
  let read = false;
  const formatHeader = await wav().slice(0,12).arrayBuffer();
  await assert.rejects(inspectAudio({ size: MAX_FILE_BYTES,
    slice: () => ({ arrayBuffer: async () => formatHeader }),
    arrayBuffer: async () => { read = true; return new ArrayBuffer(16); },
  },48000));
  assert.equal(read,true);
  await assert.rejects(inspectAudio(wav({ samples:0 }),48000), /verify the track length/);
  await assert.rejects(inspectAudio(wav({ samples:15, actualBytes:20 }),48000), /incomplete or inconsistent/);
});

test('post-decode sample rate must agree with the context used for the estimate', async () => {
  const imports = new AudioImports(async () => buffer(16, 2, 44100), () => 48000, () => 0);
  await assert.rejects(imports.load(wav()), /verified dimensions/);
});
