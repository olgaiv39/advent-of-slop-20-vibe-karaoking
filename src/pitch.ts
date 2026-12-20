export interface Pitch {
  hz: number;
  confidence: number;
  midi: number;
  name: string;
}

const notes = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

export function noteName(midi: number) {
  const note = Math.round(midi);
  return `${notes[note % 12]}${Math.floor(note / 12) - 1}`;
}

export class PitchReader {
  rms = 0;
  private readonly time = new Float32Array(4096);
  private readonly wave = new Float32Array(4096);
  private readonly difference = new Float32Array(512);

  read(analyser: AnalyserNode): Pitch | null {
    analyser.getFloatTimeDomainData(this.time);
    return this.estimate(this.time, analyser.context.sampleRate);
  }

  estimate(input: Float32Array, sampleRate: number): Pitch | null {
    // Average adjacent samples before decimation. Work at roughly 12 kHz.
    const stride = Math.max(1, Math.floor(sampleRate / 12000));
    const rate = sampleRate / stride;
    const length = Math.min(this.wave.length, Math.floor(input.length / stride));
    let power = 0;
    for (let i = 0; i < length; i++) {
      let sum = 0;
      for (let j = 0; j < stride; j++) sum += input[i * stride + j]!;
      const value = sum / stride;
      this.wave[i] = value;
      power += value * value;
    }
    this.rms = length ? Math.sqrt(power / length) : 0;
    if (this.rms < .008) return null;

    // YIN cumulative mean normalized difference and first reliable minimum.
    const minLag = Math.max(2, Math.floor(rate / 1050));
    const maxLag = Math.min(this.difference.length - 2, Math.ceil(rate / 64), Math.floor(length / 2));
    if (minLag >= maxLag) return null;
    const window = length - maxLag;
    let running = 0;
    this.difference[0] = 1;
    for (let lag = 1; lag <= maxLag; lag++) {
      let sum = 0;
      for (let i = 0; i < window; i++) {
        const delta = this.wave[i]! - this.wave[i + lag]!;
        sum += delta * delta;
      }
      running += sum;
      this.difference[lag] = running ? sum * lag / running : 1;
    }
    let period = minLag;
    while (period < maxLag && this.difference[period]! >= .17) period++;
    if (period === maxLag) return null;
    while (period < maxLag && this.difference[period + 1]! < this.difference[period]!) period++;
    const center = this.difference[period]!;
    const left = this.difference[period - 1]!, right = this.difference[Math.min(period + 1, maxLag)]!;
    const curve = left - 2 * center + right;
    const refined = period + (curve > 0 ? Math.max(-.5, Math.min(.5, (left - right) / (2 * curve))) : 0);
    const hz = rate / refined;
    if (hz < 64 || hz > 1050) return null;
    const midi = 69 + 12 * Math.log2(hz / 440);
    return { hz, confidence: 1 - center, midi, name: noteName(midi) };
  }
}
