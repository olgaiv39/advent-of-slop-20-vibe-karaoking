import './style.css';
import { KaraokeAudio } from './audio';
import type { CompletedTake } from './audio';
import { AudioImports } from './audio-input';
import { renderSong, renderVocalGuide, songs } from './demo';
import { guideNotes, songCues } from './songs/timing';
import type { GuideOctave, SongCue } from './songs/timing';
import { lyricAt, parseLrc } from './lyrics';
import type { Lyric } from './lyrics';
import { noteName, PitchReader } from './pitch';
import { analyse, referenceAt } from './analytics';
import type { PitchFrame } from './analytics';

const root = document.querySelector<HTMLElement>('#app')!;
const songStyles = ['Acoustic grunge', 'Acoustic metal ballad', 'Alternative rock'];
root.innerHTML = `
  <header id="opening" class="opening">
    <h1>Unplugged <em>After Midnight</em></h1>
    <p>Bring your own track or choose an original from the acoustic setlist.</p>
    <div class="opening-actions">
      <button id="bring-track" class="primary">Open backing track</button>
      <button id="open-setlist">Acoustic setlist</button>
    </div>
  </header>
  <section id="performance" class="performance" aria-labelledby="track-title" hidden>
    <header class="performance-header">
      <button id="change-track" class="metal-button">Change track</button>
      <h2 id="track-title" tabindex="-1">No track loaded</h2>
      <button id="fullscreen" class="metal-button">Fullscreen</button>
    </header>
    <div class="lyrics" aria-label="Karaoke lyrics">
      <p id="previous" class="previous"></p>
      <p id="current">Open a track, then import its timed lyrics.</p>
      <p id="upcoming" class="upcoming"></p>
    </div>
    <section class="console" aria-label="Recording console">
      <div class="console-strip">
        <div class="meter" aria-hidden="true"><div class="meter-scale"><span>−24</span><span>−12</span><span>−6</span><span>0</span></div><div class="meter-track"><i></i></div></div>
        <div class="transport">
          <span id="elapsed">0:00</span>
          <label class="sr-only" for="seek">Playback position</label>
          <input id="seek" type="range" min="0" max="0" value="0" step=".01" disabled>
          <span id="duration">0:00</span>
        </div>
        <label class="volume" for="volume">Volume <input id="volume" type="range" min="0" max="1" value=".7" step=".01"></label>
      </div>
      <div class="console-controls">
        <button id="play" class="primary" disabled>Play</button>
        <button id="restart" class="metal-button" disabled>Restart</button>
        <label class="switch guide"><input id="guide" type="checkbox" disabled> Vocal guide</label>
        <label class="switch octave">Guide octave
          <select id="guide-octave" disabled>
            <option value="-1">Lower</option>
            <option value="0" selected>Alto / mezzo</option>
            <option value="1">Higher</option>
          </select>
        </label>
        <button id="mic" class="metal-button">Enable mic</button>
        <button id="record" class="metal-button" disabled><span class="dot" aria-hidden="true"></span><span id="record-label">Record take</span></button>
        <button id="last-take" class="metal-button" hidden>Last take</button>
      </div>
      <div class="console-extras">
        <button id="full-text" class="console-link" hidden>Lyrics</button>
        <button id="change-song" type="button" class="console-link">Acoustic setlist</button>
        <details id="files">
          <summary>Import files</summary>
          <div class="console-popover">
            <label class="file"><span>Open MP3 or WAV</span><input id="audio-file" type="file" accept=".mp3,.wav,audio/mpeg,audio/wav,audio/x-wav"></label>
            <label class="file"><span>Import LRC</span><input id="lyrics-file" type="file" accept=".lrc,text/plain"></label>
            <small id="lyrics-label">No lyric file loaded</small>
          </div>
        </details>
        <details id="pitch-monitor">
          <summary>Pitch monitor</summary>
          <div class="console-popover pitch-popover">
            <span id="mic-state" class="mic-state">Mic off</span>
      <div class="reading"><strong id="note">—</strong><span id="frequency">Waiting for voice</span></div>
      <svg class="chart" viewBox="0 0 360 112" role="img" aria-label="Eight-second vocal pitch trace from C2 to C6">
        <path class="grid" d="M25 10H356M25 32.5H356M25 55H356M25 77.5H356M25 100H356"/>
        <g><text x="0" y="13">C6</text><text x="0" y="36">C5</text><text x="0" y="58">C4</text><text x="0" y="81">C3</text><text x="0" y="103">C2</text></g>
        <path id="trace"/>
      </svg>
            <p class="tip">Use headphones to keep the backing track out of the microphone.</p>
          </div>
        </details>
        <span id="status" role="status">Audio and lyrics stay on this device.</span>
      </div>
    </section>
  </section>
  <dialog id="songbook" class="setlist-dialog" aria-labelledby="book-title">
    <div class="setlist-paper">
      <header><h2 id="book-title"></h2><form method="dialog"><button class="close-button" aria-label="Close lyrics">×</button></form></header>
      <div id="book-lines" tabindex="0"></div>
    </div>
  </dialog>
  <dialog id="setlist" class="setlist-dialog" aria-labelledby="setlist-title">
    <div class="setlist-paper">
      <header><h2 id="setlist-title">Tonight’s setlist</h2><form method="dialog"><button class="close-button" aria-label="Close setlist">×</button></form></header>
      <ol>
        ${songs.map((song, i) => `<li><button type="button" class="song-choice" data-song="${i}" aria-pressed="false"><span class="song-number">0${i + 1}</span><span><strong>${song.title}</strong><small>${songStyles[i]} · ${song.bpm} BPM</small></span><span class="song-arrow" aria-hidden="true">↗</span></button><button class="read-song" data-index="${i}" aria-label="Lyrics for ${song.title}">Lyrics</button></li>`).join('')}
      </ol>
    </div>
  </dialog>
  <dialog id="review" class="review" aria-labelledby="review-title">
    <header class="review-heading"><div><p>Recorded after midnight</p><h2 id="review-title">Your Session</h2></div><form method="dialog"><button class="close-button" aria-label="Close session">×</button></form></header>
        <dl id="vocal-stats"></dl>
        <figure id="take-timeline" hidden>
          <figcaption id="take-legend"></figcaption>
          <svg viewBox="0 0 360 96" role="img" aria-label="Pitch over time in the recorded take">
            <path class="grid" d="M28 12H358M28 44H358M28 76H358"/>
            <text id="pitch-axis-high" x="0" y="15"></text><text id="pitch-axis-low" x="0" y="80"></text>
            <path id="reference-path"/><path id="detected-path"/>
          </svg>
          <span id="timeline-end"></span>
        </figure>
        <small id="score-note"></small>
    <label class="sr-only" for="take-player">Listen to your take</label>
    <audio id="take-player" controls preload="metadata" aria-label="Recorded performance"></audio>
    <div class="review-actions">
      <a id="download" class="primary">Download recording</a>
      <button id="try-again" class="metal-button">Try again</button>
      <button id="review-track" class="metal-button">Open another track</button>
      <button id="review-setlist" class="metal-button">Acoustic setlist</button>
    </div>
  </dialog>
`;

const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const button = (id: string) => element<HTMLButtonElement>(id);
const input = (id: string) => element<HTMLInputElement>(id);
const status = element('status');
const download = element<HTMLAnchorElement>('download');
const takePlayer = element<HTMLAudioElement>('take-player');
const seek = input('seek');
const setlist = element<HTMLDialogElement>('setlist');
const review = element<HTMLDialogElement>('review');
const songChoices = [...document.querySelectorAll<HTMLButtonElement>('.song-choice')];
const stage = document.querySelector<HTMLElement>('.stage-backdrop')!;
const meter = document.querySelector<HTMLElement>('.meter-track i')!;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let meterLevel = 0;
const trace = document.getElementById('trace')!;
const pitch = new PitchReader();
const history: { time: number; midi?: number }[] = [];
let lastPitch = 0;
let lyrics: Lyric[] = [];
let builtIn: number | null = null;
let lastLyric = -2;
let loading = false;
let scrubbing = false;
let loadEpoch = 0;
let lyricEpoch = 0;
let url = '';
let micAction = 0;
let transportAction = 0;
let raf = 0;

const message = (text: string) => { status.textContent = text; };
const engine = new KaraokeAudio(refresh, saveTake, (text, capture) => {
  if (!loading && (!capture || capture.source === loadEpoch)) message(text);
});
const imports = new AudioImports(bytes => engine.context.decodeAudioData(bytes),
  () => engine.context.sampleRate, () => engine.retainedBytes);

function cancelImport() {
  imports.cancel();
  loading = false;
  return ++loadEpoch;
}

function saveTake({ blob, capture, duration, limit }: CompletedTake) {
  const previous = url;
  try { url = URL.createObjectURL(blob); } catch {
    if (capture.source === loadEpoch && !loading) message('Could not prepare this take for download. You can try another take.');
    return;
  }
  const container = blob.type.split(';', 1)[0];
  const extensions: Record<string, string> = {
    'audio/webm': 'webm', 'video/webm': 'webm', 'audio/mp4': 'm4a', 'video/mp4': 'mp4',
    'audio/ogg': 'ogg', 'application/ogg': 'ogg', 'audio/wav': 'wav', 'audio/mpeg': 'mp3',
    'audio/aac': 'aac', 'audio/flac': 'flac',
  };
  takePlayer.pause();
  takePlayer.src = url;
  download.href = url;
  download.download = `midnight-take.${extensions[container ?? ''] ?? 'bin'}`;
  if (previous) URL.revokeObjectURL(previous);
  showReview(capture.frames, !!capture.score, duration);
  const limitNote = limit === 'size' ? 'Recording reached its size limit.' : limit ? 'Recording reached its 10-minute limit.' : '';
  if (limitNote) element('score-note').textContent += ' ' + limitNote;
  button('last-take').hidden = false;
  if (capture.source === loadEpoch && !loading) {
    if (!setlist.open && !element('performance').hidden) openReview();
    message(limitNote ? limitNote + ' Take ready to review or download.' : 'Take ready to review or download.');
  }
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
  add('Performance duration', timeLabel(duration));
  add('Pitch stability', result.stability === undefined ? 'No sustained notes measured' : `${Math.round(result.stability)} cents variation`);
  element('score-note').textContent = hasReference
    ? 'Accuracy uses clear voiced samples during guide notes and allows octave shifts. The pitch chart follows the selected guide octave.'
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
  document.getElementById('pitch-axis-high')!.textContent = noteName(bottom + span);
  document.getElementById('pitch-axis-low')!.textContent = noteName(bottom);
  for (const type of ['detected', 'reference'] as const) {
    let path = '', lastTime = -1, segment = -1, previousNote: number | undefined;
    for (const point of result.timeline) {
      const value = type === 'reference' ? point.reference?.midi : point.detected;
      if (value === undefined) { lastTime = -1; continue; }
      const x = 28 + point.time / end * 330, y = 76 - (value - bottom) / span * 64;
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

let builtInCues: SongCue[] = [];
let lastWord = -2;

const book = element<HTMLDialogElement>('songbook');
const pages = element('book-lines');
let following = false;
function highlightLine(index: number) {
  pages.querySelector('[aria-current]')?.removeAttribute('aria-current');
  const line = pages.querySelector<HTMLElement>('[data-line="' + index + '"]');
  if (!line) return;
  line.setAttribute('aria-current', 'true');
  pages.scrollTop += line.getBoundingClientRect().top - pages.getBoundingClientRect().top
    - (pages.clientHeight - line.offsetHeight) / 2;
}

function readLyrics(title: string, lines: Lyric[], cues: SongCue[], live: boolean) {
  following = live;
  element('book-title').textContent = title;
  pages.replaceChildren();
  lines.forEach((line, i) => {
    if (!line.text || cues[i]?.kind === 'count') return;
    const p = document.createElement('p');
    p.dataset.line = String(i);
    p.textContent = line.text;
    pages.append(p);
  });
  book.showModal();
  pages.scrollTop = 0;
  if (live) highlightLine(lastLyric);
}
for (const link of document.querySelectorAll<HTMLButtonElement>('.read-song')) {
  link.onclick = () => {
    const song = songs[Number(link.dataset.index)]!;
    const cues = songCues(song);
    readLyrics(song.title, cues, cues, false);
  };
}
button('full-text').onclick = () => readLyrics(element('track-title').textContent || 'Lyrics', lyrics, builtInCues, true);

function showLyrics(time: number) {
  const index = lyricAt(lyrics, time + .025);
  const cue = builtInCues[index];
  const words = cue?.words;
  const word = words?.findIndex(c => time + .025 >= c.start && time < c.end) ?? -1;
  if (cue?.kind === 'instrumental' || cue?.kind === 'count') {
    const next = builtInCues.find((line, i) => i > index && line.kind !== 'count' && line.text);
    const label = next ? 'Vocals in ' + Math.max(1, Math.ceil(next.time - time)) + 's' : '';
    if (element('previous').textContent !== label) element('previous').textContent = label;
  }
  if (book.open && following && index !== lastLyric) highlightLine(index);
  if (index === lastLyric && word === lastWord) return;
  lastWord = word;
  lastLyric = index;
  const text = lyrics[index]?.text;
  const instrumental = cue?.kind === 'instrumental' || (lyrics.length > 0 && !text);
  const countIn = cue?.kind === 'count';
  const current = element('current');
  current.dataset.cue = instrumental ? 'instrumental' : cue?.kind ?? 'lyric';
  const previous = builtInCues[index - 1];
  if (!countIn && cue?.kind !== 'instrumental') element('previous').textContent = instrumental || (previous && !previous.words)
    ? '' : lyrics[index - 1]?.text || '';
  current.textContent = instrumental ? 'Instrumental' : text || (engine.duration ? 'Import LRC to display lyrics.' : 'Open an MP3 or WAV to begin.');
  if (words && text) {
    current.replaceChildren(...text.split(' ').flatMap((token, i) => {
      const span = document.createElement('span');
      span.textContent = token;
      const completed = time >= (words[i]?.end ?? Infinity);
      span.className = i === word ? 'word-active' : completed ? 'word-sung' : 'word-next';
      return i ? [' ', span] : [span];
    }));
  }
  element('upcoming').textContent = lyrics.slice(index + 1).find((line, i) => line.text && builtInCues[index + 1 + i]?.kind !== 'count')?.text ?? '';
}

function setLyrics(lines: Lyric[], label: string, cues: SongCue[] = []) {
  builtInCues = cues;
  lyrics = lines;
  button('full-text').hidden = !lines.length;
  if (book.open && following) book.close();
  element('lyrics-label').textContent = label || 'No lyric file loaded';
  lastLyric = -2;
  showLyrics(engine.position);
}

function showPosition(time: number) {
  element('elapsed').textContent = timeLabel(time);
  showLyrics(time);
  const mood = builtInCues[lastLyric]?.kind === 'spoken' ? 'spoken' : '';
  if (document.body.dataset.lighting !== mood) document.body.dataset.lighting = mood;
}

function refresh() {
  const hasTrack = !!engine.duration;
  if (engine.playing) takePlayer.pause();
  if (!engine.playing) engine.resetTakeSegment();
  button('play').disabled = !hasTrack;
  button('play').textContent = engine.playing ? 'Pause' : 'Play';
  button('restart').disabled = !hasTrack;
  seek.disabled = !hasTrack;
  seek.max = String(engine.duration);
  element('duration').textContent = timeLabel(engine.duration);
  button('record').classList.toggle('is-recording', engine.recording);
  songChoices.forEach((choice, index) => {
    choice.setAttribute('aria-pressed', String(index === builtIn));
  });
  input('lyrics-file').disabled = loading;
  input('guide').disabled = loading || builtIn === null;
  octaveSelect.disabled = loading || builtIn === null;
  button('mic').textContent = engine.micPending ? 'Cancel mic request' : engine.microphone ? 'Disable mic' : 'Enable mic';
  element('mic-state').textContent = engine.microphone ? 'Mic active' : engine.micPending ? 'Waiting for permission' : 'Mic off';
  element('mic-state').classList.toggle('on', engine.microphone);
  button('record').disabled = engine.saving || !(engine.recording || engine.startingTake || !loading && hasTrack && engine.microphone);
  button('record').setAttribute('aria-pressed', String(engine.recording));
  element('record-label').textContent = engine.recording ? 'End take' : engine.startingTake ? 'Cancel take' : engine.saving ? 'Saving take…' : 'Record take';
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
  const centreDelay = analyser.fftSize / (2 * analyser.context.sampleRate);
  const sample = engine.sampleTake(analyser.context.currentTime - centreDelay,
    Math.max(0, engine.position - centreDelay));
  if (sample) {
    const { capture, time, position } = sample;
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

const octaveSelect = element<HTMLSelectElement>('guide-octave');
let guideOctave: GuideOctave = 0;
let cachedSong: { index: number; octave: GuideOctave; track: ReturnType<typeof renderSong> } | undefined;

async function loadSong(index: number) {
  const request = cancelImport();
  const nativeDecode = imports.pendingDecode;
  if (nativeDecode) {
    loading = true;
    refresh();
    message('Opening the setlist track…');
    await nativeDecode;
  }
  if (request !== loadEpoch) return;
  loading = false;
  const song = songs[index]!;
  try {
    if (builtIn !== index) {
      ++lyricEpoch;
      if (cachedSong?.index !== index) {
        cachedSong = { index, octave: guideOctave, track: renderSong(engine.context, song, guideOctave) };
      } else if (cachedSong.octave !== guideOctave) {
        const { backing } = cachedSong.track;
        cachedSong.track.guide = renderVocalGuide(engine.context, song, backing.duration, guideOctave);
        cachedSong.octave = guideOctave;
      }
      const { backing, guide } = cachedSong.track;
      builtIn = index;
      element('track-title').textContent = song.title;
      document.body.dataset.song = String(index);
      engine.setBacking(backing, guide);
      const cues = songCues(song);
      setLyrics(cues, `${song.bpm} BPM · Original lyrics`, cues);
    }
    await engine.play();
    if (request === loadEpoch && engine.playing) message(`${song.title} · ${song.bpm} BPM. Four beats before the instrumental intro.`);
  } catch {
    if (request === loadEpoch) message('The song could not start.');
  } finally { if (request === loadEpoch) refresh(); }
}

function enterPerformance() {
  element('opening').hidden = true;
  element('performance').hidden = false;
  document.body.dataset.scene = 'performance';
  element('track-title').focus({ preventScroll: true });
}

function openReview() {
  if (!review.open && !setlist.open) {
    engine.pause();
    review.showModal();
  }
}

function openSetlist() {
  if (review.open) review.close();
  if (!setlist.open) setlist.showModal();
}

button('open-setlist').addEventListener('click', openSetlist);
button('change-song').addEventListener('click', openSetlist);
button('review-setlist').addEventListener('click', openSetlist);
button('last-take').addEventListener('click', openReview);
button('try-again').addEventListener('click', () => {
  review.close();
  engine.pause();
  restart();
  button('play').focus();
});
function chooseTrack() {
  if (review.open) review.close();
  enterPerformance();
  element<HTMLDetailsElement>('files').open = true;
  input('audio-file').click();
}
for (const id of ['bring-track', 'change-track', 'review-track']) {
  button(id).addEventListener('click', chooseTrack);
}
for (const choice of songChoices) {
  choice.addEventListener('click', () => {
    setlist.close();
    element<HTMLDetailsElement>('files').open = false;
    enterPerformance();
    void loadSong(Number(choice.dataset.song));
  });
}

const fullscreen = button('fullscreen');
fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    message('Fullscreen is unavailable in this browser.');
  }
});
document.addEventListener('fullscreenchange', () => {
  fullscreen.textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
});
for (const id of ['files', 'pitch-monitor']) {
  const panel = element<HTMLDetailsElement>(id);
  panel.addEventListener('toggle', () => {
    if (panel.open) element<HTMLDetailsElement>(id === 'files' ? 'pitch-monitor' : 'files').open = false;
  });
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !book.open && !setlist.open && !review.open) {
    for (const id of ['files', 'pitch-monitor']) element<HTMLDetailsElement>(id).open = false;
  }
});
input('guide').addEventListener('change', () => engine.setGuide(input('guide').checked));
octaveSelect.addEventListener('change', () => {
  const octave = Number(octaveSelect.value);
  if (builtIn === null || !cachedSong || (octave !== -1 && octave !== 0 && octave !== 1)) return;
  const song = songs[builtIn]!;
  const guide = renderVocalGuide(engine.context, song, cachedSong.track.backing.duration, octave);
  guideOctave = octave;
  cachedSong.octave = octave;
  cachedSong.track.guide = guide;
  engine.replaceGuide(guide);
  engine.resetTakeSegment(guideNotes(song, octave));
});

async function runTransport(action: () => void | Promise<void>, error: string) {
  const request = ++transportAction, source = loadEpoch;
  try { await action(); } catch {
    if (request === transportAction && source === loadEpoch && !loading) message(error);
  }
}
function restart() {
  if (loading) {
    cancelImport();
    message('Opening cancelled. The current backing track is still available.');
  }
  void runTransport(() => engine.seek(0), 'Could not restart playback.');
}
button('play').addEventListener('click', () => {
  void runTransport(() => engine.playing ? engine.pause() : engine.play(), 'Playback could not start.');
});
button('restart').addEventListener('click', restart);
seek.addEventListener('input', () => {
  scrubbing = true;
  showPosition(seek.valueAsNumber);
});
seek.addEventListener('change', () => {
  scrubbing = false;
  void runTransport(() => engine.seek(seek.valueAsNumber), 'Could not seek to that position.');
});
seek.addEventListener('blur', () => { scrubbing = false; });
input('volume').addEventListener('input', () => engine.setVolume(input('volume').valueAsNumber));

input('audio-file').addEventListener('change', async () => {
  const picker = input('audio-file'), file = picker.files?.[0];
  picker.value = '';
  if (!file) return;
  const request = ++loadEpoch;
  loading = true;
  if (engine.startingTake) engine.finishTake();
  refresh();
  message(`Opening ${file.name}…`);
  try {
    const buffer = await imports.load(file);
    if (!buffer || request !== loadEpoch) return;
    const replacingTrack = engine.duration > 0;
    builtIn = null;
    element('track-title').textContent = file.name.replace(/\.(mp3|wav)$/i, '');
    cachedSong = undefined;
    document.body.dataset.song = 'local';
    engine.setBacking(buffer);
    if (replacingTrack) ++lyricEpoch;
    setLyrics(replacingTrack ? [] : lyrics, replacingTrack ? '' : element('lyrics-label').textContent || '');
    message('Backing track ready. Add an LRC file or press Play.');
  } catch (problem) {
    if (request === loadEpoch) message(problem instanceof Error && !(problem instanceof DOMException)
      ? problem.message : 'Could not open this audio file. Try exporting it as MP3 or PCM WAV.');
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
    element<HTMLDetailsElement>('files').open = false;
    message('Synced lyrics ready.');
  } catch {
    if (request === lyricEpoch) message('No timed lyrics found. Use an LRC file with lines such as [00:12.50] Your lyric.');
  }
});

button('mic').addEventListener('click', async () => {
  const request = ++micAction, source = loadEpoch;
  if (engine.microphone || engine.micPending) {
    engine.disableMic();
    message('Microphone off.');
    return;
  }
  try {
    await engine.enableMic();
    if (request === micAction && source === loadEpoch && !loading && engine.microphone) {
      message('Microphone active. Record a take when ready.');
    }
  } catch (error) {
    if (request !== micAction || source !== loadEpoch || loading) return;
    message(error instanceof DOMException && error.name === 'NotAllowedError'
      ? 'Microphone permission was denied. You can still play the track and follow the lyrics.'
      : 'No microphone is available. You can still use playback and lyrics.');
  }
});

button('record').addEventListener('click', async () => {
  if (engine.recording || engine.startingTake) { engine.finishTake(); return; }
  const source = loadEpoch;
  try {
    takePlayer.pause();
    const started = await engine.startTake({
      source, score: builtIn === null ? undefined : guideNotes(songs[builtIn]!, guideOctave),
      frames: [], segment: 0,
    });
    if (started && source === loadEpoch && !loading) message('Recording the microphone and backing track.');
  } catch (error) {
    if (source === loadEpoch && !loading) message(error instanceof Error ? error.message : 'Recording could not start in this browser.');
  }
});

window.addEventListener('pagehide', event => {
  const interruptedLoad = loading;
  cancelImport();
  ++lyricEpoch;
  ++micAction;
  if (event.persisted) {
    engine.disableMic();
    engine.pause();
    if (interruptedLoad) message(engine.duration
      ? 'Opening cancelled. The current backing track is still available.'
      : 'Opening cancelled. Choose a backing track to continue.');
  } else {
    cancelAnimationFrame(raf);
    engine.dispose();
    if (url) URL.revokeObjectURL(url);
    url = '';
    cachedSong = undefined;
  }
});

function updateStageLevel() {
  const rms = engine.microphone ? pitch.rms : engine.stageRms();
  const normalized = Math.min(1, rms * 5);
  meterLevel += (normalized - meterLevel) * (normalized > meterLevel ? .24 : .13);
  meter.style.transform = "scaleX(" + meterLevel.toFixed(3) + ")";
  if (!reducedMotion.matches) {
    stage.style.setProperty('--energy', meterLevel.toFixed(3));

  }
}

document.addEventListener('visibilitychange', () => {
  document.body.classList.toggle('page-hidden', document.hidden);
});

let lastDisplay = 0;
function frame(now: number) {
  if (!document.hidden && now - lastDisplay > 65) {
    lastDisplay = now;
    if (!scrubbing && engine.duration) {
      seek.value = String(engine.position);
      showPosition(engine.position);
    }
    updateStageLevel();
  }
  if (!document.hidden) drawPitch(now);
  raf = requestAnimationFrame(frame);
}

refresh();
raf = requestAnimationFrame(frame);
