import './style.css';
import { KaraokeAudio } from './audio';
import { renderSong, songLyrics, songs } from './demo';
import { lyricAt, parseLrc } from './lyrics';
import type { Lyric } from './lyrics';
import { PitchReader } from './pitch';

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
      <a id="download" class="download" hidden>Download last take</a>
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

const message = (text: string) => { status.textContent = text; };
const engine = new KaraokeAudio(refresh, saveTake, message);

function saveTake(blob: Blob) {
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(blob);
  const extension = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm';
  download.href = url;
  download.download = `midnight-take.${extension}`;
  download.hidden = false;
  message('Take ready to download.');
}

function timeLabel(seconds: number) {
  const rounded = Math.floor(seconds);
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`;
}

function showLyrics(time: number) {
  const index = lyricAt(lyrics, time + .025);
  if (index === lastLyric) return;
  lastLyric = index;
  element('previous').textContent = lyrics[index - 1]?.text || '';
  element('current').textContent = lyrics[index]?.text || (lyrics.length ? '♪' : 'The lyrics will appear here.');
  element('upcoming').textContent = lyrics[index + 1]?.text || '';
}

function setLyrics(lines: Lyric[], label: string) {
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
    setLyrics(parseLrc(songLyrics(song)), `${song.bpm} BPM · Original lyrics`);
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
    drawPitch(now);
  }
  requestAnimationFrame(frame);
}

refresh();
requestAnimationFrame(frame);
