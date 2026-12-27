import type { PitchFrame, ReferenceNote } from './analytics';

export const TAKE_MILLISECONDS = 10 * 60 * 1000;
export const TAKE_BYTES_STOP = 24 * 2 ** 20;
const TAKE_BYTES_MAX = 32 * 2 ** 20;
const TAKE_CHUNKS_STOP = 1400;
const TAKE_CHUNKS_MAX = 1600;
const MAX_PITCH_FRAMES = 8000;

type Capture = {
  source: number;
  score?: ReferenceNote[];
  frames: PitchFrame[];
  segment: number;
  last?: { time: number; position: number };
};

type Limit = 'time' | 'size';
export type CompletedTake = {
  blob: Blob;
  capture: Capture;
  duration: number;
  limit?: Limit;
};

type Input = { stream?: MediaStream; events: AbortController };
const hasLiveAudio = (input?: Input) =>
  input?.stream?.getAudioTracks().some(track => track.readyState === 'live') ?? false;
type Take = {
  capture: Capture;
  destination?: MediaStreamAudioDestinationNode;
  recorder?: MediaRecorder;
  phase: 'starting' | 'recording' | 'saving';
  startedAt: number;
  startedClock: number;
  duration: number;
  bytes: number;
  chunks: Blob[];
  timer?: ReturnType<typeof setTimeout>;
  limit?: Limit;
};

type Graph = {
  context: AudioContext;
  backing: GainNode;
  monitor: GainNode;
  guide: GainNode;
  mix: WaveShaperNode;
};

export class KaraokeAudio {
  private graph?: Graph;
  private disposed = false;
  private buffer?: AudioBuffer;
  private guideBuffer?: AudioBuffer;
  private source?: AudioBufferSourceNode;
  private playbackEpoch = 0;
  private guideSource?: AudioBufferSourceNode;
  private started = 0;
  private offset = 0;
  private volume = .7;
  private guideEnabled = false;
  private pendingMic?: Input;
  private micInput?: Input;
  private micNodes: AudioNode[] = [];
  analyser?: AnalyserNode;
  private take?: Take;
  private readonly stageWindow = new Float32Array(4321);
  private readonly changed: () => void;
  private readonly saved: (take: CompletedTake) => void;
  private readonly failed: (message: string, capture?: Capture) => void;

  constructor(
    changed: () => void,
    saved: (take: CompletedTake) => void,
    failed: (message: string, capture?: Capture) => void,
  ) {
    this.changed = changed;
    this.saved = saved;
    this.failed = failed;
  }

  get context(): AudioContext {
    if (this.disposed) throw Error('This audio session has ended.');
    if (this.graph) return this.graph.context;
    const context = new AudioContext({ latencyHint: 'interactive' });
    try {
      const backing = context.createGain();
      const monitor = context.createGain();
      monitor.gain.value = this.volume;
      backing.connect(monitor).connect(context.destination);
      const guide = context.createGain();
      guide.gain.value = this.guideEnabled ? .54 : 0;
      guide.connect(monitor);

      // Preserve the published linear mix. The former computed curve was never attached.
      const mix = context.createWaveShaper();
      const backingLevel = context.createGain();
      backingLevel.gain.value = .46;
      backing.connect(backingLevel).connect(mix);
      this.graph = { context, backing, monitor, guide, mix };
      return context;
    } catch (problem) {
      void context.close().catch(() => {});
      throw problem;
    }
  }

  get duration() { return this.buffer?.duration ?? 0; }
  get retainedBytes() {
    return (this.buffer ? this.buffer.length * this.buffer.numberOfChannels * 4 : 0)
      + (this.guideBuffer ? this.guideBuffer.length * this.guideBuffer.numberOfChannels * 4 : 0);
  }
  get playing() { return !!this.source; }
  get recording() { return this.take?.phase === 'recording'; }
  get startingTake() { return this.take?.phase === 'starting'; }
  get saving() { return this.take?.phase === 'saving'; }
  get microphone() { return hasLiveAudio(this.micInput); }
  get micPending() { return !!this.pendingMic; }
  get position() {
    const elapsed = this.source && this.graph ? this.graph.context.currentTime - this.started : 0;
    return Math.min(this.duration, this.offset + elapsed);
  }

  stageRms() {
    const buffer = this.buffer;
    if (!buffer || !this.playing) return 0;
    const channels = buffer.numberOfChannels;
    if (channels !== 1 && channels !== 2) return 0;
    const start = Math.floor(this.position * buffer.sampleRate);
    const step = Math.max(1, Math.floor(buffer.sampleRate * .003));
    const limit = Math.min(buffer.length - start, 15 * step + 1, this.stageWindow.length);
    if (!Number.isFinite(limit) || start < 0 || limit <= 0 || !Number.isFinite(step)) return 0;
    let sum = 0;
    for (let channel = 0; channel < channels; channel++) {
      buffer.copyFromChannel(this.stageWindow, channel, start);
      for (let i = 0; i < limit; i += step) sum += this.stageWindow[i]! ** 2;
    }
    // Average channel powers and keep the original zero padding at the end of a track.
    return Number.isFinite(sum) ? Math.sqrt(sum / (16 * channels)) : 0;
  }

  setBacking(buffer: AudioBuffer, guide?: AudioBuffer) {
    if (this.disposed) return;
    this.finishTake();
    this.pause();
    if (this.buffer) this.cancelPendingMic();
    this.buffer = buffer;
    this.guideBuffer = guide;
    this.offset = 0;
    this.changed();
  }

  play() { return this.playBacking(); }

  private async playBacking(take?: Take) {
    if (this.source || !this.buffer || this.disposed) return;
    const context = this.context;
    const request = ++this.playbackEpoch;
    if (context.state !== 'running') {
      try { await context.resume(); } catch (problem) {
        if (request === this.playbackEpoch) throw problem;
        return;
      }
    }
    if (this.source || request !== this.playbackEpoch || (take && this.take !== take)) return;
    if (this.offset >= this.duration - .015) this.offset = 0;
    const source = context.createBufferSource();
    try {
      source.buffer = this.buffer;
      source.connect(this.graph!.backing);
      const started = context.currentTime;
      this.startGuide(started, this.offset);
      source.start(started, this.offset);
      this.started = started;
      this.source = source;
    } catch (problem) {
      this.stopGuide();
      source.disconnect();
      throw problem;
    }
    source.onended = () => {
      source.disconnect();
      if (this.source !== source) return;
      this.source = undefined;
      this.stopGuide();
      this.offset = this.duration;
      this.finishTake();
      this.changed();
    };
    this.changed();
  }

  pause() {
    this.playbackEpoch++;
    this.stopGuide();
    this.offset = this.position;
    const source = this.source;
    this.source = undefined;
    if (source) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    this.changed();
  }

  async seek(seconds: number) {
    const keepPlaying = this.playing;
    if (this.startingTake) this.finishTake();
    this.pause();
    this.offset = Math.max(0, Math.min(this.duration, Number.isFinite(seconds) ? seconds : 0));
    if (keepPlaying && this.offset < this.duration - .015) await this.play();
    else {
      if (this.offset >= this.duration - .015) this.finishTake();
      this.changed();
    }
  }

  replaceGuide(buffer: AudioBuffer) {
    this.stopGuide();
    this.guideBuffer = buffer;
    if (this.source && this.graph) this.startGuide(this.graph.context.currentTime, this.position);
  }

  private startGuide(time: number, position: number) {
    if (!this.graph || !this.guideBuffer || position >= this.guideBuffer.duration) return;
    const guide = this.graph.context.createBufferSource();
    try {
      guide.buffer = this.guideBuffer;
      guide.connect(this.graph.guide);
      guide.start(time, position);
      this.guideSource = guide;
    } catch (problem) {
      guide.disconnect();
      throw problem;
    }
  }

  private stopGuide() {
    this.guideSource?.stop();
    this.guideSource?.disconnect();
    this.guideSource = undefined;
  }

  setGuide(enabled: boolean) {
    this.guideEnabled = enabled;
    if (this.graph) this.graph.guide.gain.setTargetAtTime(enabled ? .54 : 0, this.graph.context.currentTime, .02);
  }

  setVolume(volume: number) {
    this.volume = volume;
    if (this.graph) this.graph.monitor.gain.setTargetAtTime(volume, this.graph.context.currentTime, .02);
  }

  async enableMic() {
    if (this.microphone || this.pendingMic || this.disposed) return;
    if (this.micInput) this.disableMic();
    if (!navigator.mediaDevices?.getUserMedia) throw Error('Microphone capture is unavailable.');
    const context = this.context;
    const graph = this.graph!;
    const request: Input = { events: new AbortController() };
    let nodes: AudioNode[] = [];
    this.pendingMic = request;
    this.changed();
    try {
      const permission = navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, autoGainControl: false, noiseSuppression: false },
      }).then(stream => {
        if (this.pendingMic !== request) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        request.stream = stream;
        for (const track of stream.getAudioTracks()) track.addEventListener('ended', () => {
          this.checkMic(request);
        }, { once: true, signal: request.events.signal });
        this.checkMic(request);
      });
      const resume = async () => { if (context.state !== 'running') await context.resume(); };
      await Promise.all([permission, resume()]);
      if (this.pendingMic !== request || !this.checkMic(request)) return;
      const stream = request.stream!;
      const mic = graph.context.createMediaStreamSource(stream);
      nodes.push(mic);
      const filter = graph.context.createBiquadFilter();
      nodes.push(filter);
      filter.type = 'highpass';
      filter.frequency.value = 60;
      const level = graph.context.createGain();
      nodes.push(level);
      level.gain.value = .50;
      const analyser = graph.context.createAnalyser();
      nodes.push(analyser);
      analyser.fftSize = 4096;
      mic.connect(filter).connect(analyser);
      filter.connect(level).connect(graph.mix);
      if (this.pendingMic !== request || !this.checkMic(request)) return;
      this.pendingMic = undefined;
      this.micInput = request;
      this.micNodes = nodes;
      nodes = [];
      this.analyser = analyser;
      this.changed();
    } catch (problem) {
      if (this.pendingMic !== request) return;
      this.disableMic();
      throw problem;
    } finally {
      for (const node of nodes) node.disconnect();
    }
  }

  private checkMic(input: Input) {
    if (this.pendingMic !== input && this.micInput !== input) return false;
    if (hasLiveAudio(input)) return true;
    this.disableMic();
    this.failed('The microphone disconnected. Backing playback is still available.');
    return false;
  }

  private cancelPendingMic() {
    const request = this.pendingMic;
    this.pendingMic = undefined;
    request?.events.abort();
    request?.stream?.getTracks().forEach(track => track.stop());
  }

  disableMic() {
    this.cancelPendingMic();
    this.finishTake();
    const input = this.micInput;
    this.micInput = undefined;
    input?.events.abort();
    input?.stream?.getTracks().forEach(track => track.stop());
    for (const node of this.micNodes) node.disconnect();
    this.micNodes = [];
    this.analyser = undefined;
    this.changed();
  }

  async startTake(capture: Capture = { source: 0, frames: [], segment: 0 }) {
    const input = this.micInput;
    if (!input || !this.buffer || this.take || this.disposed || !this.checkMic(input)) return false;
    if (typeof MediaRecorder === 'undefined') throw Error('Recording is unavailable in this browser.');
    const context = this.context;
    const take: Take = {
      capture, phase: 'starting', startedAt: 0, startedClock: 0, duration: 0,
      bytes: 0, chunks: [],
    };
    this.take = take;
    this.changed();
    try {
      if (context.state !== 'running') await context.resume();
      if (this.take !== take || !this.checkMic(input)) return false;
      const destination = context.createMediaStreamDestination();
      take.destination = destination;
      const types = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];
      const mimeType = types.find(type => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(destination.stream, {
        ...(mimeType && { mimeType }), audioBitsPerSecond: 128000,
      });
      take.recorder = recorder;
      recorder.ondataavailable = event => this.collect(take, event.data);
      recorder.onstop = () => this.complete(take);
      recorder.onerror = () => this.failTake(take, 'The recorder stopped unexpectedly. You can try another take.');
      this.graph!.mix.connect(destination);
      if (!this.checkMic(input)) return false;
      take.startedAt = context.currentTime;
      take.startedClock = performance.now();
      recorder.start(500);
      take.timer = setTimeout(() => {
        if (this.take !== take) return;
        if (take.phase === 'starting') this.failTake(take, 'The recording did not start. Try again.');
        else this.finishTake('time');
      }, TAKE_MILLISECONDS);
      await this.playBacking(take);
      if (this.take !== take || !this.checkMic(input)) return false;
      take.phase = 'recording';
      this.changed();
      return true;
    } catch (problem) {
      if (this.take !== take) return false;
      this.releaseTake(take);
      throw problem;
    }
  }

  sampleTake(time: number, position: number) {
    const take = this.take;
    if (take?.phase !== 'recording' || !this.playing || take.capture.frames.length >= MAX_PITCH_FRAMES) return;
    return { capture: take.capture, time: Math.max(0, time - take.startedAt), position };
  }

  resetTakeSegment(score?: ReferenceNote[]) {
    const capture = this.take?.capture;
    if (!capture) return;
    if (score) capture.score = score;
    capture.last = undefined;
  }

  finishTake(limit?: Limit) {
    const take = this.take;
    if (!take || take.phase === 'saving') return;
    if (take.phase === 'starting') {
      this.releaseTake(take);
      this.playbackEpoch++;
      return;
    }
    take.phase = 'saving';
    take.limit = limit;
    take.duration = this.elapsed(take);
    clearTimeout(take.timer);
    try {
      if (take.recorder!.state !== 'inactive') take.recorder!.stop();
    } catch {
      this.failTake(take, 'The recording could not be finalized. You can try another take.');
      return;
    }
    this.changed();
  }

  private elapsed(take: Take) {
    return Math.max(0, (this.graph?.context.currentTime ?? take.startedAt) - take.startedAt);
  }

  private collect(take: Take, data: Blob) {
    if (this.take !== take) return;
    if (data.size > TAKE_BYTES_MAX - take.bytes || (data.size && take.chunks.length >= TAKE_CHUNKS_MAX)) {
      this.failTake(take, 'The browser delivered more recording data than can be saved. Try a shorter take.');
      return;
    }
    if (data.size) { take.chunks.push(data); take.bytes += data.size; }
    if (take.phase === 'recording') {
      if (take.bytes >= TAKE_BYTES_STOP || take.chunks.length >= TAKE_CHUNKS_STOP) this.finishTake('size');
      else if (performance.now() - take.startedClock >= TAKE_MILLISECONDS || this.elapsed(take) * 1000 >= TAKE_MILLISECONDS) {
        this.finishTake('time');
      }
    }
  }

  private complete(take: Take) {
    if (this.take !== take) return;
    const started = take.phase !== 'starting';
    const duration = take.phase === 'saving' ? take.duration : this.elapsed(take);
    let blob: Blob | undefined;
    if (started && take.bytes) {
      try {
        const type = take.chunks.find(part => part.type)?.type || take.recorder!.mimeType;
        blob = new Blob(take.chunks, { type });
      } catch {
        this.failTake(take, 'The recording could not be finalized. You can try another take.');
        return;
      }
    }
    this.releaseTake(take);
    if (blob?.size) this.saved({ blob, capture: take.capture, duration, limit: take.limit });
    else this.failed(started ? 'The take was empty. Try a longer recording.' : 'The recording did not start.', take.capture);
  }

  private failTake(take: Take, message: string) {
    if (this.take !== take) return;
    this.releaseTake(take);
    this.failed(message, take.capture);
  }

  private releaseTake(take: Take) {
    this.take = undefined;
    clearTimeout(take.timer);
    const recorder = take.recorder;
    if (recorder) {
      recorder.ondataavailable = recorder.onstop = recorder.onerror = null;
      if (recorder.state !== 'inactive') {
        try { recorder.stop(); } catch { /* Stop may race with native termination. */ }
      }
    }
    if (take.destination) {
      try { this.graph?.mix.disconnect(take.destination); } catch { /* No connection was installed. */ }
      take.destination.stream.getTracks().forEach(track => track.stop());
    }
    take.chunks.length = 0;
    this.changed();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.take) this.releaseTake(this.take);
    this.disableMic();
    this.pause();
    this.buffer = this.guideBuffer = undefined;
    const graph = this.graph;
    this.graph = undefined;
    if (graph) void graph.context.close().catch(() => {});
  }
}
