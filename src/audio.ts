interface Take {
  recorder: MediaRecorder;
  destination: MediaStreamAudioDestinationNode;
}

export class KaraokeAudio {
  private ctx?: AudioContext;
  private backing?: GainNode;
  private monitor?: GainNode;
  private mix?: WaveShaperNode;
  private buffer?: AudioBuffer;
  private source?: AudioBufferSourceNode;
  private guideBuffer?: AudioBuffer;
  private guideSource?: AudioBufferSourceNode;
  private guideGain?: GainNode;
  private guideEnabled = false;
  private micStream?: MediaStream;
  private micInput?: MediaStreamAudioSourceNode;
  private micFilter?: BiquadFilterNode;
  private micLevel?: GainNode;
  private take?: Take;
  private offset = 0;
  private started = 0;
  private playbackEpoch = 0;
  private micEpoch = 0;
  private volume = .7;
  analyser?: AnalyserNode;

  constructor(
    private readonly changed: () => void,
    private readonly saved: (blob: Blob) => void,
    private readonly failed: (message: string) => void,
  ) {}

  get context(): AudioContext {
    if (this.ctx) return this.ctx;
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    this.ctx = ctx;
    this.backing = ctx.createGain();
    this.monitor = ctx.createGain();
    this.monitor.gain.value = this.volume;
    this.backing.connect(this.monitor).connect(ctx.destination);
    this.guideGain = ctx.createGain();
    this.guideGain.gain.value = this.guideEnabled ? .54 : 0;
    this.guideGain.connect(this.monitor);

    this.mix = ctx.createWaveShaper();
    const curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) {
      const x = 2 * i / (curve.length - 1) - 1, magnitude = Math.abs(x);
      curve[i] = magnitude < .8 ? x : Math.sign(x) * (.8 + .17 * Math.tanh((magnitude - .8) / .17));
    }
    const backingLevel = ctx.createGain();
    backingLevel.gain.value = .46;
    this.backing.connect(backingLevel).connect(this.mix);
    return ctx;
  }

  get duration() { return this.buffer?.duration ?? 0; }
  get playing() { return !!this.source; }
  get recording() { return this.take?.recorder.state === 'recording'; }
  get saving() { return !!this.take && !this.recording; }
  get microphone() { return !!this.micStream; }
  get position() {
    const elapsed = this.source && this.ctx ? this.ctx.currentTime - this.started : 0;
    return Math.min(this.duration, this.offset + elapsed);
  }

  async decode(file: File) {
    return this.context.decodeAudioData(await file.arrayBuffer());
  }

  setBacking(buffer: AudioBuffer, guide?: AudioBuffer) {
    this.finishTake();
    this.pause();
    this.buffer = buffer;
    this.guideBuffer = guide;
    this.offset = 0;
    this.changed();
  }

  async play() {
    const ctx = this.context;
    if (this.source || !this.buffer) return;
    const request = ++this.playbackEpoch;
    if (ctx.state !== 'running') await ctx.resume();
    if (this.source || request !== this.playbackEpoch) return;
    if (this.offset >= this.duration - .015) this.offset = 0;
    const source = ctx.createBufferSource();
    source.buffer = this.buffer;
    source.connect(this.backing!);
    this.started = ctx.currentTime;
    this.source = source;
    source.onended = () => {
      source.disconnect();
      if (this.source !== source) return;
      this.source = undefined;
      this.stopGuide();
      this.offset = this.duration;
      this.finishTake();
      this.changed();
    };
    this.startGuide(this.started, this.offset);
    source.start(this.started, this.offset);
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
    this.pause();
    this.offset = Math.max(0, Math.min(this.duration, seconds));
    if (keepPlaying && this.offset < this.duration - .015) await this.play();
    else {
      if (this.offset >= this.duration - .015) this.finishTake();
      this.changed();
    }
  }

  replaceGuide(buffer: AudioBuffer) {
    this.stopGuide();
    this.guideBuffer = buffer;
    if (this.source && this.ctx) {
      const now = this.ctx.currentTime;
      const position = this.offset + now - this.started;
      this.startGuide(now, position);
    }
  }

  private startGuide(time: number, position: number) {
    if (!this.ctx || !this.guideBuffer || position >= this.guideBuffer.duration) return;
    const guide = this.ctx.createBufferSource();
    guide.buffer = this.guideBuffer;
    guide.connect(this.guideGain!);
    this.guideSource = guide;
    guide.start(time, position);
  }

  private stopGuide() {
    this.guideSource?.stop();
    this.guideSource?.disconnect();
    this.guideSource = undefined;
  }

  setGuide(enabled: boolean) {
    this.guideEnabled = enabled;
    if (this.guideGain && this.ctx) this.guideGain.gain.setTargetAtTime(enabled ? .54 : 0, this.ctx.currentTime, .02);
  }

  setVolume(volume: number) {
    this.volume = volume;
    if (this.monitor && this.ctx) this.monitor.gain.setTargetAtTime(volume, this.ctx.currentTime, .02);
  }

  async enableMic() {
    if (this.micStream) return;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone capture is unavailable.');
    const request = ++this.micEpoch;
    const ctx = this.context;
    const resumed = ctx.state === 'running' ? Promise.resolve() : ctx.resume();
    // Handle a rejected resume even if the permission prompt also rejects.
    void resumed.catch(() => {});
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, autoGainControl: false, noiseSuppression: false },
    });
    try {
      await resumed;
      if (request !== this.micEpoch) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      this.micStream = stream;
      this.micInput = ctx.createMediaStreamSource(stream);
      this.micFilter = ctx.createBiquadFilter();
      this.micFilter.type = 'highpass';
      this.micFilter.frequency.value = 60;
      this.micLevel = ctx.createGain();
      this.micLevel.gain.value = .50;
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 4096;
      this.micInput.connect(this.micFilter);
      this.micFilter.connect(this.analyser);
      // The microphone feeds the recorder only. There is no speaker connection.
      this.micFilter.connect(this.micLevel).connect(this.mix!);
      for (const track of stream.getAudioTracks()) track.addEventListener('ended', () => {
        if (this.micStream !== stream) return;
        this.disableMic();
        this.failed('The microphone disconnected. Backing playback is still available.');
      }, { once: true });
      this.changed();
    } catch (error) {
      if (this.micStream === stream) this.disableMic();
      else stream.getTracks().forEach(track => track.stop());
      throw error;
    }
  }

  disableMic() {
    this.micEpoch++;
    this.finishTake();
    const stream = this.micStream;
    this.micStream = undefined;
    stream?.getTracks().forEach(track => track.stop());
    this.micInput?.disconnect();
    this.micFilter?.disconnect();
    this.micLevel?.disconnect();
    this.analyser?.disconnect();
    this.micInput = undefined;
    this.micFilter = undefined;
    this.micLevel = undefined;
    this.analyser = undefined;
    this.changed();
  }

  async startTake() {
    if (!this.micStream || !this.buffer || this.take) return;
    if (typeof MediaRecorder === 'undefined') throw new Error('Recording is unavailable in this browser.');
    const ctx = this.context;
    if (ctx.state !== 'running') await ctx.resume();
    if (!this.micStream || this.take) return;
    const destination = ctx.createMediaStreamDestination();
    const types = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];
    const mimeType = types.find(type => MediaRecorder.isTypeSupported(type));
    let take: Take | undefined;
    try {
      const recorder = new MediaRecorder(destination.stream, mimeType ? { mimeType } : undefined);
      take = { recorder, destination };
      this.take = take;
      const current = take;
      const chunks: Blob[] = [];
      let error = false;
      recorder.ondataavailable = event => {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.onstop = () => {
        this.releaseTake(current);
        if (error) return;
        const blob = new Blob(chunks, { type: recorder.mimeType || chunks[0]?.type });
        if (blob.size) this.saved(blob);
        else this.failed('The take was empty. Try a longer recording.');
      };
      recorder.onerror = () => {
        error = true;
        this.releaseTake(current);
        this.failed('The recorder stopped unexpectedly. You can try another take.');
      };
      this.mix!.connect(destination);
      recorder.start(500);
      await this.play();
      this.changed();
    } catch (error) {
      if (take && this.take === take) {
        if (take.recorder.state !== 'inactive') this.finishTake();
        else this.releaseTake(take);
      } else destination.stream.getTracks().forEach(track => track.stop());
      throw error;
    }
  }

  finishTake() {
    const take = this.take;
    if (take && take.recorder.state !== 'inactive') {
      take.recorder.stop();
      this.changed();
    }
  }

  private releaseTake(take: Take) {
    try { this.mix?.disconnect(take.destination); } catch { /* The output was already detached. */ }
    take.destination.stream.getTracks().forEach(track => track.stop());
    if (this.take === take) {
      this.take = undefined;
      this.changed();
    }
  }
}

