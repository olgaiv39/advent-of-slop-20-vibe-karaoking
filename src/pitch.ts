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
  private computedLag = 0;
  private runningDifference = 0;

  read(analyser: AnalyserNode): Pitch | null {
    analyser.getFloatTimeDomainData(this.time);
    return this.estimate(this.time, analyser.context.sampleRate);
  }

  estimate(input: Float32Array, sampleRate: number): Pitch | null {
    this.rms = 0;
    if (!Number.isFinite(sampleRate) || sampleRate <= 0) return null;
    // Average adjacent samples before decimation. Work at roughly 12 kHz.
    const stride = Math.max(1, Math.floor(sampleRate / 12000));
    const rate = sampleRate / stride;
    const length = Math.min(this.wave.length, Math.floor(input.length / stride));
    let power = 0;
    for (let i = 0; i < length; i++) {
      let sum = 0;
      for (let j = 0; j < stride; j++) sum += input[i * stride + j]!;
      const value = sum / stride;
      if (!Number.isFinite(value)) return null;
      this.wave[i] = value;
      power += value * value;
    }
    this.rms = length ? Math.sqrt(power / length) : 0;
    if (this.rms < .008) return null;

    // YIN cumulative mean normalized difference and first reliable minimum.
    // Look for periods above the display band too, before accepting a longer multiple.
    const minLag = Math.max(2, Math.floor(rate / 2500));
    const maxLag = Math.min(this.difference.length - 2, Math.ceil(rate / 64) + 2, Math.floor(length / 2));
    if (minLag >= maxLag) return null;
    const window = length - maxLag;
    // Each normalized difference uses the original fixed window and running
    // denominator. Compute lags only when a search or fit needs them.
    this.difference[0] = 1;
    this.computedLag = 0;
    this.runningDifference = 0;
    let period = minLag;
    this.computeTo(period, window);
    while (period < maxLag && this.difference[period]! >= .17) {
      this.computeTo(++period, window);
    }
    if (period === maxLag) return null;
    while (period < maxLag) {
      this.computeTo(period + 1, window);
      if (!(this.difference[period + 1]! < this.difference[period]!)) break;
      period++;
    }
    // Compare fitted minima. At short periods the integer lag alone can make a pure
    // high tone look less periodic than an integer-friendly octave-down candidate.
    const firstPeriod = period;
    let shift = this.shift(period, maxLag);
    const short = this.trough(period, shift, maxLag);
    if (short > .025 && 2 * period < maxLag) {
      this.computeTo(Math.min(2 * period + 2, maxLag - 1) + 1, window);
      let longer = 2 * period;
      for (let lag = longer - 2; lag <= Math.min(2 * period + 2, maxLag - 1); lag++) {
        if (this.difference[lag]! < this.difference[longer]!) longer = lag;
      }
      const longerShift = this.shift(longer, maxLag);
      const full = this.trough(longer, longerShift, maxLag);
      if (full < .35 * short && short - full > .025
        && this.difference[longer]! <= this.difference[longer - 1]!
        && this.difference[longer]! <= this.difference[longer + 1]!) {
        period = longer;
        shift = longerShift;
      }
    }
    // A dominant third harmonic can make the one-third period win first.
    if (period === firstPeriod && short > .009) {
      const centre = Math.round(3 * (period + shift));
      if (centre < maxLag) {
        this.computeTo(Math.min(centre + 2, maxLag - 1) + 1, window);
        let longer = centre;
        for (let lag = centre - 2; lag <= Math.min(centre + 2, maxLag - 1); lag++) {
          if (this.difference[lag]! < this.difference[longer]!) longer = lag;
        }
        const longerShift = this.shift(longer, maxLag);
        const full = this.trough(longer, longerShift, maxLag);
        if (full < .28 * short && short - full > .009
          && this.difference[longer]! <= this.difference[longer - 1]!
          && this.difference[longer]! <= this.difference[longer + 1]!
          && this.hasFundamental(longer + longerShift, length)) {
          period = longer;
          shift = longerShift;
        }
      }
    }
    const estimate = rate / (period + shift);
    // The discrete parabolic fit has a small positive bias near the upper edge.
    if (estimate < 64 * .999 || estimate > 1050 * 1.004) return null;
    const hz = Math.min(1050, Math.max(64, estimate));
    const midi = 69 + 12 * Math.log2(hz / 440);
    return { hz, confidence: 1 - this.difference[period]!, midi, name: noteName(midi) };
  }


  private computeTo(last: number, window: number) {
    const wave = this.wave, difference = this.difference;
    let running = this.runningDifference;
    for (let lag = this.computedLag + 1; lag <= last; lag++) {
      let sum = 0;
      for (let i = 0; i < window; i++) {
        const delta = wave[i]! - wave[i + lag]!;
        sum += delta * delta;
      }
      running += sum;
      difference[lag] = running ? sum * lag / running : 1;
    }
    if (last > this.computedLag) {
      this.computedLag = last;
      this.runningDifference = running;
    }
  }

  private hasFundamental(period: number, length: number) {
    // Check coherent energy at the proposed fundamental over whole cycles.
    const count = Math.floor(Math.floor(length / period) * period);
    if (count < 2 * period) return false;
    const step = 2 * Math.PI / period;
    const c = Math.cos(step), s = Math.sin(step);
    let x = 1, y = 0, real = 0, imaginary = 0;
    for (let i = 0; i < count; i++) {
      const sample = this.wave[i]!;
      real += sample * x;
      imaginary += sample * y;
      const next = x * c - y * s;
      y = x * s + y * c;
      x = next;
    }
    return 4 * (real ** 2 + imaginary ** 2) > .01 * (count * this.rms) ** 2;
  }

  private shift(period: number, maxLag: number) {
    const center = this.difference[period]!;
    const left = this.difference[period - 1]!, right = this.difference[Math.min(period + 1, maxLag)]!;
    const curve = left - 2 * center + right;
    return curve > 0 ? Math.max(-.5, Math.min(.5, (left - right) / (2 * curve))) : 0;
  }

  private trough(period: number, shift: number, maxLag: number) {
    const gradient = this.difference[Math.min(period + 1, maxLag)]! - this.difference[period - 1]!;
    return Math.max(0, this.difference[period]! + gradient * shift / 4);
  }
}
