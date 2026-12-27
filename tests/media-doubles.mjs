export function deferred() {
  let resolve, reject;
  const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
  return { promise, resolve, reject };
}

export class Track extends EventTarget {
  stops = 0;
  readyState = 'live';
  stop() { this.stops++; this.readyState = 'ended'; }
  end() {
    this.readyState = 'ended';
    this.dispatchEvent(new Event('ended'));
  }
}

export function stream() {
  const track = new Track();
  return { track, getTracks: () => [track], getAudioTracks: () => [track] };
}

export const buffer = (id, duration = 10) => ({
  id, duration, numberOfChannels: 2, sampleRate: 48000, length: 48000 * duration,
});

export function installMedia() {
  const env = {
    graphs: [], sources: [], captures: [], recorders: [], decoded: [],
    permission: async () => stream(), resume: async () => {},
    supports: () => true, recorderType: 'audio/webm;codecs=opus',
  };
  class Node {
    connections = [];
    context;
    constructor(context) { this.context = context; }
    connect(node) {
      if (!node) throw new TypeError('Missing destination');
      this.connections.push(node);
      return node;
    }
    disconnect(node) {
      this.connections = node ? this.connections.filter(edge => edge !== node) : [];
    }
  }
  class Context {
    state = 'running';
    currentTime = 0;
    sampleRate = 48000;
    destination = new Node(this);
    gainCount = 0;
    constructor() {
      if (env.contextError) throw Error('context unavailable');
      env.graphs.push(this);
    }
    async resume() { await env.resume(); this.state = 'running'; }
    async close() { this.closed = true; this.state = 'closed'; }
    decodeAudioData(bytes) {
      const job = deferred();
      env.decoded.push({ bytes, job });
      return job.promise;
    }
    createGain() {
      if (++this.gainCount === env.badGain) throw Error('gain failed');
      return Object.assign(new Node(this), { gain: { value: 1, setTargetAtTime() {} } });
    }
    createWaveShaper() {
      this.shaper = Object.assign(new Node(this), { curve: null });
      return this.shaper;
    }
    createBufferSource() {
      const node = Object.assign(new Node(this), {
        start: () => {
          if (env.badStart) throw Error('source start failed');
          node.buffer?.acquireForPlayback?.();
          node.started = true;
        },
        stop: () => { node.stopped = true; },
      });
      env.sources.push(node);
      return node;
    }
    createMediaStreamSource() {
      if (env.badMicNode) throw Error('mic graph failed');
      this.micNode = new Node(this);
      return this.micNode;
    }
    createBiquadFilter() {
      return Object.assign(new Node(this), { frequency: { value: 0 } });
    }
    createAnalyser() { return new Node(this); }
    createMediaStreamDestination() {
      const node = Object.assign(new Node(this), { stream: stream() });
      env.captures.push(node);
      return node;
    }
  }
  class Recorder {
    state = 'inactive';
    mimeType = env.recorderType;
    static isTypeSupported(type) { return env.supports(type); }
    constructor(_stream, options) {
      if (env.badRecorder) throw Error('recorder unavailable');
      this.options = options;
      env.recorders.push(this);
    }
    start(interval) { this.interval = interval; this.state = 'recording'; }
    stop() {
      if (this.state === 'inactive') throw Error('already inactive');
      this.state = 'inactive';
      this.stops = (this.stops ?? 0) + 1;
    }
    deliver(data) { this.ondataavailable?.({ data }); }
    end(last = new Blob([])) { this.deliver(last); this.onstop?.(); }
    fail() { this.state = 'inactive'; this.onerror?.(new Error('mock recorder failure')); }
  }
  Object.defineProperties(globalThis, {
    AudioContext: { value: Context, configurable: true },
    navigator: { value: { mediaDevices: { getUserMedia: (...args) => env.permission(...args) } }, configurable: true },
    MediaRecorder: { value: Recorder, configurable: true },
  });
  return env;
}
