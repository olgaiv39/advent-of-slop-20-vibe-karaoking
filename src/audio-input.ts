// These ceilings apply to app-owned input and PCM. Native decoder overhead is browser-managed.
const MiB = 2 ** 20;
export const MAX_FILE_BYTES = 64 * MiB;
const MAX_SECONDS = 600;
const MAX_PCM_BYTES = 112 * MiB;
const MAX_REPLACEMENT_PCM = 192 * MiB;
const fileError = 'Choose a complete MP3 or a PCM WAV file.';
const durationError = 'This track exceeds 10 minutes. Choose a shorter track.';
const lengthError = 'Could not verify the track length. Try exporting it again as MP3 or PCM WAV.';
const memoryError = 'This track is too large to play at this sample rate. Try a shorter or mono track.';

type Shape = { channels: number; frames: number; rate: number };

export function estimatePcmBytes({ channels, frames, rate }: Shape, outputRate = rate) {
  if (channels !== 1 && channels !== 2) throw Error('Choose a mono or stereo backing track.');
  for (const sampleRate of [rate, outputRate]) {
    if (!Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 96000) {
      throw Error('Choose a backing track with a supported sample rate (8–96 kHz).');
    }
  }
  if (!Number.isSafeInteger(frames) || frames < 1) throw Error(lengthError);
  if (frames > rate * MAX_SECONDS) throw Error(durationError);
  const bytes = Math.ceil(frames * outputRate / rate) * channels * 4;
  if (bytes > MAX_PCM_BYTES) throw Error(memoryError);
  return bytes;
}

function readWav(bytes: DataView): Shape {
  const invalid = () => Error('This WAV file is incomplete or inconsistent. Try exporting it again as PCM WAV.');
  if (bytes.getUint32(4, true) !== bytes.byteLength - 8) throw invalid();
  let shape: Omit<Shape, 'frames'> | undefined;
  let frameBytes = 0, dataBytes: number | undefined;
  let chunks = 0;
  for (let offset = 12; offset < bytes.byteLength;) {
    if (++chunks > 4096 || offset + 8 > bytes.byteLength) throw invalid();
    const id = bytes.getUint32(offset);
    const length = bytes.getUint32(offset + 4, true);
    const start = offset + 8;
    offset = start + length + (length % 2);
    if (offset > bytes.byteLength) throw invalid();
    if (id === 0x666d7420) { // fmt
      if (shape || length < 16) throw invalid();
      let format = bytes.getUint16(start, true);
      const channels = bytes.getUint16(start + 2, true);
      const rate = bytes.getUint32(start + 4, true);
      const average = bytes.getUint32(start + 8, true);
      frameBytes = bytes.getUint16(start + 12, true);
      const bits = bytes.getUint16(start + 14, true);
      if (format === 0xfffe) { // WAVE_FORMAT_EXTENSIBLE with the standard PCM or float subtype
        if (length < 40 || bytes.getUint16(start + 16, true) < 22
          || bytes.getUint32(start + 28) !== 0x00001000
          || bytes.getUint32(start + 32) !== 0x800000aa
          || bytes.getUint32(start + 36) !== 0x00389b71) throw invalid();
        format = bytes.getUint32(start + 24, true);
      }
      if (!(format === 1 && [8, 16, 24, 32].includes(bits) || format === 3 && [32, 64].includes(bits))) {
        throw Error('This WAV encoding is unsupported. Export the track as PCM WAV or MP3.');
      }
      if (!channels || frameBytes !== channels * bits / 8 || average !== rate * frameBytes) throw invalid();
      shape = { channels, rate };
    } else if (id === 0x64617461) { // data
      if (!shape || dataBytes !== undefined) throw invalid();
      dataBytes = length;
    }
  }
  if (!shape || !dataBytes) throw Error(lengthError);
  if (dataBytes % frameBytes) throw invalid();
  return { ...shape, frames: dataBytes / frameBytes };
}

const rates = [44100, 48000, 32000];
const bitratesV1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const bitratesV2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];

function readMp3(bytes: DataView): Shape {
  const invalid = () => Error('This MP3 does not have a verifiable frame layout. Export it again as MP3 or PCM WAV.');
  let offset = 0;
  if ((bytes.getUint32(0) >>> 8) === 0x494433) { // ID3v2
    const version = bytes.getUint8(3);
    if (version < 2 || version > 4) throw invalid();
    offset = 10;
    let size = 0;
    for (let i = 6; i < 10; i++) {
      const part = bytes.getUint8(i);
      if (part > 127) throw invalid();
      size = size * 128 + part;
    }
    offset += size + (version === 4 && bytes.getUint8(5) & 0x10 ? 10 : 0);
  }
  let rate = 0, channels = 0, frames = 0, packets = 0;
  let end = bytes.byteLength;
  if (end >= 128 && (bytes.getUint32(end - 128) >>> 8) === 0x544147) end -= 128; // ID3v1
  while (offset + 4 <= end) {
    const header = bytes.getUint32(offset);
    const version = (header >>> 19) & 3;
    const layer = (header >>> 17) & 3;
    const rateIndex = (header >>> 10) & 3;
    const bitrateIndex = (header >>> 12) & 15;
    if (header >>> 21 !== 0x7ff || version === 1 || layer !== 1
      || rateIndex === 3 || !bitrateIndex || bitrateIndex === 15) throw invalid();
    const nextRate = rates[rateIndex]! / (version === 3 ? 1 : version === 2 ? 2 : 4);
    const nextChannels = ((header >>> 6) & 3) === 3 ? 1 : 2;
    if (rate && (rate !== nextRate || channels !== nextChannels)) throw invalid();
    rate = nextRate;
    channels = nextChannels;
    const bitrate = (version === 3 ? bitratesV1 : bitratesV2)[bitrateIndex]!;
    offset += Math.floor((version === 3 ? 144000 : 72000) * bitrate / rate) + ((header >>> 9) & 1);
    frames += version === 3 ? 1152 : 576;
    if (frames > rate * MAX_SECONDS) throw Error(durationError);
    packets++;
  }
  if (offset !== end) throw invalid();
  if (packets < 2) throw Error(lengthError);
  return { rate, channels, frames };
}

function validateSize(size: number) {
  if (!Number.isSafeInteger(size) || size < 12) throw Error(fileError);
  if (size > MAX_FILE_BYTES) throw Error('This file exceeds 64 MiB. Choose a smaller MP3 or WAV.');
}

export async function inspectAudio(file: Blob, outputRate: number | (() => number), current = () => true) {
  validateSize(file.size);
  const header = new DataView(await file.slice(0, 12).arrayBuffer());
  if (!current()) return undefined;
  if (header.byteLength !== 12) throw Error(fileError);
  const marker = header.getUint32(0);
  const wav = marker === 0x52494646 && header.getUint32(8) === 0x57415645;
  if (!wav && marker >>> 8 !== 0x494433 && marker >>> 21 !== 0x7ff) throw Error(fileError);
  const encoded = await file.arrayBuffer();
  if (!current()) return undefined;
  if (encoded.byteLength !== file.size) throw Error(fileError);
  const shape = wav ? readWav(new DataView(encoded)) : readMp3(new DataView(encoded));
  const decodedRate = typeof outputRate === 'number' ? outputRate : outputRate();
  return { ...shape, decodedRate, pcmBytes: estimatePcmBytes(shape, decodedRate), encoded };
}

export function validateDecoded(buffer: AudioBuffer) {
  const bytes = estimatePcmBytes({ channels: buffer.numberOfChannels, frames: buffer.length, rate: buffer.sampleRate });
  if (!Number.isFinite(buffer.duration) || Math.abs(buffer.duration - buffer.length / buffer.sampleRate) > 1 / buffer.sampleRate) {
    throw Error('The decoder returned inconsistent audio. Try exporting the track again.');
  }
  return bytes;
}

type Request = {
  file: File;
  epoch: number;
  resolve: (buffer?: AudioBuffer) => void;
  reject: (problem: unknown) => void;
};

// Native decoding cannot be interrupted. Pending selections share one waiting slot.
export class AudioImports {
  private epoch = 0;
  private work?: Promise<void>;
  private waiting?: Request;
  private readonly decode: (bytes: ArrayBuffer) => Promise<AudioBuffer>;
  private readonly rate: () => number;
  private readonly retainedBytes: () => number;

  constructor(
    decode: (bytes: ArrayBuffer) => Promise<AudioBuffer>,
    rate: () => number,
    retainedBytes: () => number,
  ) {
    this.decode = decode;
    this.rate = rate;
    this.retainedBytes = retainedBytes;
  }

  async load(file: File) {
    this.cancel();
    validateSize(file.size);
    return new Promise<AudioBuffer | undefined>((resolve, reject) => {
      this.waiting = { file, epoch: this.epoch, resolve, reject };
      this.work ??= this.drain();
    });
  }

  cancel() {
    this.epoch++;
    this.waiting?.resolve();
    this.waiting = undefined;
  }

  get pendingDecode() { return this.work; }

  private async drain() {
    try {
      while (this.waiting) {
        const job = this.waiting;
        this.waiting = undefined;
        const current = () => job.epoch === this.epoch;
        try {
          const metadata = await inspectAudio(job.file, this.rate, current);
          if (!metadata || !current()) { job.resolve(); continue; }
          const checkReplacement = (bytes: number) => {
            if (bytes + this.retainedBytes() > MAX_REPLACEMENT_PCM) {
              throw Error('This track is too large alongside the current backing. Choose a smaller track or switch to the setlist first.');
            }
          };
          checkReplacement(metadata.pcmBytes);
          let buffer: AudioBuffer;
          try { buffer = await this.decode(metadata.encoded); }
          catch (cause) { throw Error('Could not decode this track. Try exporting it as MP3 or PCM WAV.', { cause }); }
          if (!current()) { job.resolve(); continue; }
          const decoded = validateDecoded(buffer);
          checkReplacement(decoded);
          if (buffer.sampleRate !== metadata.decodedRate || buffer.numberOfChannels !== metadata.channels
            || decoded > metadata.pcmBytes + 4 * metadata.channels) {
            throw Error('The decoded track does not match its verified dimensions. Try exporting it again.');
          }
          job.resolve(buffer);
        } catch (problem) {
          if (current()) job.reject(problem);
          else job.resolve();
        }
      }
    } finally { this.work = undefined; }
  }
}
