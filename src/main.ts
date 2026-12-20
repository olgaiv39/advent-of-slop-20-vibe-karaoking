import './style.css';
import { KaraokeAudio } from './audio';
import { guideNotes, renderSong, songLyrics, songs, wordCues } from './demo';
import { lyricAt, parseLrc } from './lyrics';
import type { Lyric } from './lyrics';
import { noteName, PitchReader } from './pitch';
import { analyse, referenceAt } from './analytics';
import type { PitchFrame, ReferenceNote } from './analytics';

const root = document.querySelector<HTMLElement>('#app')!;
root.innerHTML = `
  <header class="masthead">
    <p class="eyebrow"><span aria-hidden="true"></span> Acoustic karaoke</p>
    <h1>Unplugged <em>After Midnight</em></h1>
    <p>Bring a backing track, follow the lyrics, and record a take.</p>
  </header>
  <div class="studio">
    <section class="deck" aria-labelledby="track-title">
      <div class="track-header">
        <div><p class="eyebrow">Backing track</p><h2 id="track-title">No track loaded</h2></div>
        <div class="song-controls">
          <label class="sr-only" for="song">Original song</label>
          <select id="song">${songs.map((song,i) => `<option value="${i}">${song.title}</option>`).join('')}</select>
          <button id="demo" class="primary">Play song</button>
        </div>
      </div>
      <div class="lyrics">
        <p id="previous" class="previous"></p>
        <p id="current">The lyrics will appear here.</p>
        <p id="upcoming" class="upcoming"></p>
      </div>
      <div class="transport">
        <label class="sr-only" for="seek">Playback position</label>
        <input id="seek" type="range" min="0" max="0" value="0" step=".01" disabled>
        <div class="time"><span id="elapsed">0:00</span><span id="duration">0:00</span></div>
        <div class="buttons">
          <button id="play" disabled>Play</button>
          <button id="restart" disabled>Restart</button>
          <label class="guide"><input id="guide" type="checkbox" disabled> Vocal guide</label>
          <label class="volume" for="volume">Volume <input id="volume" type="range" min="0" max="1" value=".7" step=".01"></label>
        </div>
      </div>
      <div class="files">
        <label class="file"><span>Open MP3 or WAV</span><input id="audio-file" type="file" accept=".mp3,.wav,audio/mpeg,audio/wav,audio/x-wav"></label>
        <label class="file"><span>Import LRC</span><input id="lyrics-file" type="file" accept=".lrc,text/plain"></label>
        <small id="lyrics-label">No lyric file loaded</small>
      </div>
    </section>
    <section class="voice" aria-labelledby="voice-title">
      <div class="voice-header">
        <div><p class="eyebrow">Voice input</p><h2 id="voice-title">Live pitch</h2></div>
        <span id="mic-state" class="mic-state">Mic off</span>
      </div>
      <div class="reading"><strong id="note">—</strong><span id="frequency">Waiting for voice</span></div>
      <svg class="chart" viewBox="0 0 360 112" role="img" aria-label="Eight-second vocal pitch trace from C2 to C6">
        <path class="grid" d="M25 10H356M25 32.5H356M25 55H356M25 77.5H356M25 100H356"/>
        <g><text x="0" y="13">C6</text><text x="0" y="36">C5</text><text x="0" y="58">C4</text><text x="0" y="81">C3</text><text x="0" y="103">C2</text></g>
        <path id="trace"/>
      </svg>
      <div class="buttons">
        <button id="mic">Enable mic</button>
        <button id="record" disabled><span class="dot" aria-hidden="true"></span><span id="record-label">Record take</span></button>
      </div>
      <section id="review" class="review" aria-labelledby="review-title" hidden>
        <h3 id="review-title">Last take</h3>
        <audio id="take-player" controls preload="metadata" aria-label="Recorded performance"></audio>
        <a id="download" class="download">Download last take</a>
        <dl id="vocal-stats"></dl>
        <figure id="take-timeline" hidden>
          <figcaption id="take-legend"></figcaption>
          <svg viewBox="0 0 360 96" role="img" aria-label="Pitch over time in the recorded take">
            <path class="grid" d="M2 12H358M2 44H358M2 76H358"/>
            <path id="reference-path"/><path id="detected-path"/>
          </svg>
          <span id="timeline-end"></span>
        </figure>
        <small id="score-note"></small>
      </section>
      <p class="tip">Use headphones to keep the backing track out of the microphone.</p>
    </section>
  </div>
  <p id="status" role="status">Audio and lyrics stay on this device.</p>
`;

const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const button = (id: string) => element<HTMLButtonElement>(id);
const input = (id: string) => element<HTMLInputElement>(id);
const status = element('status');
const download = element<HTMLAnchorElement>('download');
const takePlayer = element<HTMLAudioElement>('take-player');
const seek = input('seek');
const selector = element<HTMLSelectElement>('song');
const trace = document.getElementById('trace')!;
const pitch = new PitchReader();
const history: { time: number; midi?: number }[] = [];
let lastPitch = 0;
let lyrics: Lyric[] = [];
let builtIn: number | null = null;
let stockLyrics = false;
let lastLyric = -2;
let micPending = false;
let loading = false;
let scrubbing = false;
let loadEpoch = 0;
let lyricEpoch = 0;
let url = '';
let capture: {
  start: number;
  score?: ReferenceNote[];
  frames: PitchFrame[];
  segment: number;
  last?: { time: number; position: number };
} | undefined;

const message = (text: string) => { status.textContent = text; };
const engine = new KaraokeAudio(refresh, saveTake, message);

function saveTake(blob: Blob) {
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(blob);
  const extension = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm';
  takePlayer.pause();
  takePlayer.src = url;
  download.href = url;
  download.download = `midnight-take.${extension}`;
  showReview(capture?.frames ?? [], !!capture?.score, capture ? engine.context.currentTime - capture.start : 0);
  capture = undefined;
  element('review').hidden = false;
  message('Take ready to review or download.');
}

function showReview(frames: PitchFrame[], hasReference: boolean, duration: number) {
  const result = analyse(frames, hasReference);
  const stats = element('vocal-stats');
  stats.replaceChildren();
  function add(label: string, value: string) {
    const term = document.createElement('dt'), definition = document.createElement('dd');
    term.textContent = label;
    definition.textContent = value;
    stats.append(term, definition);
  }
  add('Vocal range', result.range ? result.range.map(noteName).join(' – ') : 'Too little clear pitch');
  if (hasReference) add('Pitch accuracy', result.accuracy === undefined ? 'No matched vocal samples' : `${Math.round(result.accuracy)}% within 50 cents`);
  add('Pitch stability', result.stability === undefined ? 'No sustained notes measured' : `${Math.round(result.stability)} cents variation`);
  element('score-note').textContent = hasReference
    ? 'Accuracy uses clear voiced samples during guide notes and allows octave shifts. Stability measures variation within sustained notes.'
    : 'This track has no reference melody. Stability uses continuous, steady-pitch passages.';
  const graph = element('take-timeline');
  graph.hidden = true;
  let low = Infinity, high = -Infinity;
  for (const point of result.timeline) {
    for (const value of [point.detected, point.reference?.midi]) {
      if (value !== undefined) { low = Math.min(low, value); high = Math.max(high, value); }
    }
  }
  if (!Number.isFinite(low)) return;
  const span = Math.max(4, high - low + 2), bottom = (high + low - span) / 2;
  const end = Math.max(.1, duration, result.timeline.at(-1)?.time ?? 0);
  for (const type of ['detected', 'reference'] as const) {
    let path = '', lastTime = -1, segment = -1, previousNote: number | undefined;
    for (const point of result.timeline) {
      const value = type === 'reference' ? point.reference?.midi : point.detected;
      if (value === undefined) { lastTime = -1; continue; }
      const x = 2 + point.time / end * 354, y = 76 - (value - bottom) / span * 64;
      const connected = lastTime >= 0 && point.time - lastTime <= .24 && point.segment === segment
        && (type !== 'reference' || point.reference?.start === previousNote);
      path += `${connected ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
      if (!connected) path += 'h.1';
      lastTime = point.time;
      segment = point.segment;
      previousNote = point.reference?.start;
    }
    document.getElementById(`${type}-path`)!.setAttribute('d', path);
  }
  element('take-legend').textContent = hasReference ? 'Gold · Your pitch / Dashed · Reference pitch' : 'Gold · Your pitch';
  element('timeline-end').textContent = `0:00 – ${timeLabel(end)}`;
  graph.hidden = false;
}

takePlayer.addEventListener('play', () => {
  if (engine.recording) takePlayer.pause();
  else engine.pause();
});

function timeLabel(seconds: number) {
  const rounded = Math.floor(seconds);
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`;
}

let timings: ReturnType<typeof wordCues> = [];
let lastWord = -2;

function showLyrics(time: number) {
  const index = lyricAt(lyrics, time + .025);
  // Four count-in beats and the instrumental intro precede the phrases.
  const cues = timings[index - 5];
  const word = cues?.findIndex(c => time + .025 >= c.start && time < c.end) ?? -1;
  if (index === lastLyric && word === lastWord) return;
  lastWord = word;
  lastLyric = index;
  element('previous').textContent = lyrics[index - 1]?.text || '';
  element('current').textContent = lyrics[index]?.text || (lyrics.length ? '♪' : 'The lyrics will appear here.');
  if (cues && word >= 0) {
    const line = element('current');
    const words = lyrics[index]!.text.split(' ');
    const active = document.createElement('span');
    active.textContent = words[word]!;
    active.style.cssText = 'color:#ffd185;text-decoration:underline;text-underline-offset:.14em';
    line.replaceChildren(words.slice(0, word).map(w => w + ' ').join(''), active,
      words.slice(word + 1).map(w => ' ' + w).join(''));
  }
  element('upcoming').textContent = lyrics[index + 1]?.text || '';
}

function setLyrics(lines: Lyric[], label: string, cues: typeof timings = []) {
  timings = cues;
  lyrics = lines;
  element('lyrics-label').textContent = label || 'No lyric file loaded';
  lastLyric = -2;
  showLyrics(engine.position);
}

function showPosition(time: number) {
  element('elapsed').textContent = timeLabel(time);
  showLyrics(time);
}

function refresh() {
  const hasTrack = !!engine.duration;
  if (engine.playing) takePlayer.pause();
  if (capture && !engine.playing) capture.last = undefined;
  button('play').disabled = loading || !hasTrack;
  button('play').textContent = engine.playing ? 'Pause' : 'Play';
  button('restart').disabled = loading || !hasTrack;
  seek.disabled = loading || !hasTrack;
  seek.max = String(engine.duration);
  element('duration').textContent = timeLabel(engine.duration);
  button('demo').disabled = loading;
  selector.disabled = loading;
  input('guide').disabled = builtIn === null;
  button('mic').disabled = micPending;
  button('mic').textContent = engine.microphone ? 'Disable mic' : 'Enable mic';
  element('mic-state').textContent = engine.microphone ? 'Mic active' : micPending ? 'Waiting for permission' : 'Mic off';
  element('mic-state').classList.toggle('on', engine.microphone);
  button('record').disabled = engine.saving || loading || !(hasTrack && engine.microphone);
  button('record').setAttribute('aria-pressed', String(engine.recording));
  element('record-label').textContent = engine.recording ? 'End take' : engine.saving ? 'Saving take…' : 'Record take';
  if (!engine.microphone) {
    history.length = 0;
    element('note').textContent = '—';
    element('frequency').textContent = 'Waiting for voice';
    trace.setAttribute('d', '');
  }
  showPosition(scrubbing ? seek.valueAsNumber : engine.position);
}

function drawPitch(now: number) {
  const analyser = engine.analyser;
  if (!analyser || now - lastPitch < 75) return;
  lastPitch = now;
  const reading = pitch.read(analyser);
  if (capture && engine.recording && engine.playing) {
    const centreDelay = analyser.fftSize / (2 * analyser.context.sampleRate);
    const time = Math.max(0, analyser.context.currentTime - capture.start - centreDelay);
    const position = Math.max(0, engine.position - centreDelay);
    const last = capture.last;
    if (!last || Math.abs((position - last.position) - (time - last.time)) > .18) capture.segment++;
    capture.last = { time, position };
    capture.frames.push({
      time, segment: capture.segment, midi: reading?.midi, confidence: reading?.confidence,
      reference: capture.score && referenceAt(capture.score, position),
    });
  }
  history.push({ time: now, midi: reading?.midi });
  while (history[0] && now - history[0].time > 8000) history.shift();
  element('note').textContent = reading?.name ?? '—';
  element('frequency').textContent = reading
    ? `${Math.round(reading.hz)} Hz · ${Math.round(reading.confidence * 100)}% confidence`
    : 'Listening for a clear note';
  let path = '', pen = false, prev = 0;
  for (const point of history) {
    if (point.midi === undefined) { pen = false; continue; }
    const x = 356 - (now - point.time) / 8000 * 331;
    const y = 100 - Math.max(0, Math.min(48, point.midi - 36)) * 90 / 48;
    path += `${pen && point.time - prev < 250 ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
    pen = true;
    prev = point.time;
  }
  trace.setAttribute('d', path);
}

async function loadSong(autoplay: boolean) {
  const index = Number(selector.value);
  const song = songs[index]!;
  if (builtIn !== index) {
    ++loadEpoch;
    ++lyricEpoch;
    const {backing,guide} = renderSong(engine.context, song);
    builtIn = index;
    element('track-title').textContent = song.title;
    engine.setBacking(backing, guide);
    setLyrics(parseLrc(songLyrics(song)), `${song.bpm} BPM · Original lyrics`, wordCues(song));
    stockLyrics = true;
  }
  if (autoplay) await engine.play();
  message(`${song.title} · ${song.bpm} BPM. Four beats before the instrumental intro.`);
}

button('demo').addEventListener('click', () => void loadSong(true).catch(() => message('The song could not start.')));
selector.addEventListener('change', () => void loadSong(false).catch(() => message('Could not load this song.')));
input('guide').addEventListener('change', () => engine.setGuide(input('guide').checked));

button('play').addEventListener('click', () => {
  if (engine.playing) engine.pause();
  else void engine.play().catch(() => message('Playback could not start.'));
});
button('restart').addEventListener('click', () => void engine.seek(0).catch(() => message('Could not restart playback.')));
seek.addEventListener('input', () => {
  scrubbing = true;
  showPosition(seek.valueAsNumber);
});
seek.addEventListener('change', () => {
  scrubbing = false;
  void engine.seek(seek.valueAsNumber).catch(() => message('Could not seek to that position.'));
});
seek.addEventListener('blur', () => { scrubbing = false; });
input('volume').addEventListener('input', () => engine.setVolume(input('volume').valueAsNumber));

input('audio-file').addEventListener('change', async () => {
  const picker = input('audio-file'), file = picker.files?.[0];
  picker.value = '';
  if (!file) return;
  const request = ++loadEpoch;
  loading = true;
  engine.finishTake();
  engine.pause();
  message(`Opening ${file.name}…`);
  try {
    const buffer = await engine.decode(file);
    if (request !== loadEpoch) return;
    if (stockLyrics) setLyrics([], '');
    stockLyrics = false;
    builtIn = null;
    element('track-title').textContent = file.name.replace(/\.(mp3|wav)$/i, '');
    engine.setBacking(buffer);
    message('Backing track ready.');
  } catch {
    if (request === loadEpoch) message('Could not open this audio file. Try a valid MP3 or WAV.');
  } finally {
    if (request === loadEpoch) { loading = false; refresh(); }
  }
});

input('lyrics-file').addEventListener('change', async () => {
  const picker = input('lyrics-file'), file = picker.files?.[0];
  picker.value = '';
  if (!file) return;
  const request = ++lyricEpoch;
  try {
    const lines = parseLrc(await file.text());
    if (request !== lyricEpoch) return;
    if (!lines.some(line => line.text)) throw new Error('Empty lyrics');
    setLyrics(lines, file.name);
    stockLyrics = false;
    message('Synced lyrics ready.');
  } catch {
    if (request === lyricEpoch) message('No timed lyrics found. Use an LRC file with lines such as [00:12.50] Your lyric.');
  }
});

button('mic').addEventListener('click', async () => {
  if (engine.microphone) { engine.disableMic(); message('Microphone off.'); return; }
  micPending = true;
  refresh();
  try {
    await engine.enableMic();
    if (engine.microphone) message('Microphone active. Record a take when ready.');
  } catch (error) {
    message(error instanceof DOMException && error.name === 'NotAllowedError'
      ? 'Microphone permission was denied. You can still play the track and follow the lyrics.'
      : 'No microphone is available. You can still use playback and lyrics.');
  } finally {
    micPending = false;
    refresh();
  }
});

button('record').addEventListener('click', async () => {
  if (engine.recording) { engine.finishTake(); return; }
  try {
    takePlayer.pause();
    capture = {
      start: engine.context.currentTime,
      score: builtIn === null ? undefined : guideNotes(songs[builtIn]!),
      frames: [], segment: 0,
    };
    await engine.startTake();
    if (engine.recording) message('Recording the microphone and backing track.');
  } catch (error) {
    message(error instanceof Error ? error.message : 'Recording could not start in this browser.');
  }
});

window.addEventListener('pagehide', () => {
  engine.disableMic();
  engine.pause();
});

let lastDisplay = 0;
function frame(now: number) {
  if (now - lastDisplay > 65) {
    lastDisplay = now;
    if (!scrubbing && engine.duration) {
      seek.value = String(engine.position);
      showPosition(engine.position);
    }
  }
  drawPitch(now);
  requestAnimationFrame(frame);
}

refresh();
requestAnimationFrame(frame);
