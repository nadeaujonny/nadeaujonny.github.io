(() => {
'use strict';
const $ = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
const BOT = query.has('auto');                               // ?auto: a bot plays, nothing is saved
const COARSE = matchMedia('(pointer: coarse)').matches;
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const INK = '#17183b';
const LANES = ['#ffd02b', '#ffffff', '#3dbbff', '#ff77b7'], SHADE = ['#d79a00', '#b9bdd0', '#1580c4', '#cf3f86'];

const store = {
  get(k, d) { try { const v = localStorage.getItem('trackmaster2.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('trackmaster2.' + k, JSON.stringify(v)); } catch (e) {} },
};
const ALL = SETLIST.flatMap(g => g.songs);
ALL.forEach(s => Object.assign(s, FACTS[s.id]));
let song = ALL.find(s => s.id === (query.get('song') || store.get('song', 'surf'))) || ALL[0];
let slowTo = store.get('slowTo', .7), part = 0;
let mode = store.get('mode', 'perf'), diff = store.get('diff', 'normal');
let speed = store.get('speed', 5), sync = store.get('sync', 0), ticks = store.get('ticks', false), vol = store.get('vol', 100), keys = store.get('keys', 'FGHJ'), lite = store.get('lite', false);

/* ---------------------------------------------------------------- time */
// Positions are counted in beats. Beat 0 of a run is the first of four count-in beats; the song's first bar starts at LEAD.
const LEAD = 4, GROW = 1.07, MAX_RATE = 2.2;
const HIT_MIN = 0.14, HIT_MAX = 0.2, LETGO = 0.18;           // seconds either side
let chart = null, warp = null, lapBeats = 0, grow = 1, lapAt = [];
let pace = 1;                                                 // practice slows everything down by this much
const rate = k => Math.min(MAX_RATE, pace * Math.pow(grow, k));
const beatLen = k => 60 / (chart.bpm * rate(k));
function useChart(c, survival) { chart = c; warp = c.beats; lapBeats = warp.length - 1; grow = survival ? GROW : 1; lapAt = [LEAD * beatLen(0)]; }
function lapStart(k) { while (lapAt.length <= k) { const j = lapAt.length - 1; lapAt.push(lapAt[j] + (warp[lapBeats] - warp[0]) / rate(j)); } return lapAt[k]; }
function fileTime(p) { const i = Math.max(0, Math.min(lapBeats - 1, Math.floor(p))); return warp[i] + (p - i) * (warp[i + 1] - warp[i]); }
function timeOf(b) { if (b < LEAD) return b * beatLen(0); const k = Math.floor((b - LEAD) / lapBeats); return lapStart(k) + (fileTime(b - LEAD - k * lapBeats) - warp[0]) / rate(k); }
function beatOf(t) {
  if (t < lapAt[0]) return t / beatLen(0);
  let k = 0; while (lapStart(k + 1) <= t) k++;
  const f = warp[0] + (t - lapStart(k)) * rate(k); let lo = 0, hi = lapBeats;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (warp[m] <= f) lo = m; else hi = m; }
  return LEAD + k * lapBeats + lo + (f - warp[lo]) / (warp[lo + 1] - warp[lo]);
}

/* --------------------------------------------------------------- sound */
const loud = () => (vol / 100) ** 2;                          // ears hear loudness as a curve, so the slider is one too
let ac = null, out, songBus, muffle, noise, cheer = null, pumpId = 0;
function wakeAudio() {
  if (ac) { ac.resume(); return; }
  ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  out = ac.createGain(); out.gain.value = loud(); out.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  fetch('applause.mp3').then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => { cheer = b; }).catch(() => {});
  ac.resume();
}
function woodblock(t, f = 1100, v = 0.35) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .7, t + .04);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .07); o.connect(g).connect(out); o.start(t); o.stop(t + .08); }
function gun(t) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = 'lowpass'; f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(300, t + .22);
  g.gain.setValueAtTime(.42, t); g.gain.exponentialRampToValueAtTime(.001, t + .26); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + .3); }
function clap(v) { if (!cheer) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = cheer; g.gain.value = v; s.connect(g).connect(out); s.start(); if (run) run.sources.push(s); }
function openBus() { songBus = ac.createGain(); muffle = ac.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 20000; songBus.gain.value = .92; songBus.connect(muffle).connect(out); }
function closeBus(fade) { if (!songBus) return; const b = songBus, src = run ? run.sources : [], t = ac.currentTime; b.gain.cancelScheduledValues(t); b.gain.setTargetAtTime(0, t, fade / 4);
  setTimeout(() => { b.disconnect(); src.forEach(s => { try { s.stop(); } catch (e) {} }); }, fade * 1000 + 60); songBus = null; }
function duck() { if (!muffle) return; const f = muffle.frequency, t = ac.currentTime; f.cancelScheduledValues(t); f.setValueAtTime(600, t); f.setValueAtTime(600, t + .16); f.exponentialRampToValueAtTime(20000, t + .5); }

// Browsers pad the start of an MP3 differently. The chart stores when the song's running energy crosses a few levels; compare and shift.
function padding(buf, marks) {
  const sr = buf.sampleRate, a = buf.getChannelData(0), b = buf.numberOfChannels > 1 ? buf.getChannelData(1) : a, off = []; let sum = 0, m = 0;
  for (let i = 0; i < Math.min(a.length, sr * 90) && m < marks.length; i++) { const x = (a[i] + b[i]) / 2; sum += x * x / sr; while (m < marks.length && sum >= marks[m][0]) off.push(i / sr - marks[m++][1]); }
  off.sort((x, y) => x - y); const d = off.length ? off[off.length >> 1] : 0; return Math.abs(d) < .25 ? d : 0;
}
const grab = url => fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r; });
function fetchSong(s) { if (!s.raw) { s.raw = Promise.all([grab(`songs/${s.id}.json`).then(r => r.json()), grab(`songs/${s.id}.mp3`).then(r => r.arrayBuffer())]); s.raw.catch(() => { s.raw = null; }); } return s.raw; }
async function loadSong(s) { if (s.buffer) return; const [c, bytes] = await fetchSong(s), buf = await ac.decodeAudioData(bytes.slice(0));
  ALL.forEach(o => { if (o !== s) o.buffer = null; }); s.chart = c; s.pad = padding(buf, c.marks); s.buffer = buf; }

const preview = new Audio(); preview.preload = 'none'; let previewId = 0;
function playPreview(s) { clearInterval(previewId); preview.pause(); preview.src = `songs/${s.id}.mp3`; preview.volume = 0; const from = s.preview || 20;
  preview.addEventListener('loadedmetadata', () => { preview.currentTime = from; }, { once: true });
  preview.play().then(() => { previewId = setInterval(() => { const at = preview.currentTime - from, v = at > 20 ? 0 : at > 18 ? (20 - at) / 2 : Math.min(1, at / .5); preview.volume = Math.max(0, Math.min(1, v)) * .7 * loud(); if (at > 20.2) preview.currentTime = from; }, 40); }).catch(() => {}); }
function stopPreview() { clearInterval(previewId); preview.pause(); }

function playLap(k) {
  const r = rate(k), s = ac.createBufferSource(); s.buffer = song.buffer; s.playbackRate.value = r;
  const zero = run.t0 + lapStart(k) - warp[0] / r - song.pad / r;       // when the file's own 0:00 would sound
  const when = Math.max(zero, ac.currentTime + .01), at = Math.max(0, (when - zero) * r);
  s.connect(songBus); if (k && at > 0) { s.start(Math.max(when, run.t0 + lapStart(k)), Math.max(0, (Math.max(when, run.t0 + lapStart(k)) - zero) * r)); }
  else if (k) s.start(run.t0 + lapStart(k), Math.max(0, (run.t0 + lapStart(k) - zero) * r)); else s.start(when, at);
  if (!run.end) s.stop(run.t0 + lapStart(k + 1) + .02);
  run.sources.push(s);
}
function pump() {
  if (state !== 'playing') return;
  while (run.t0 + lapStart(run.audioLap) < ac.currentTime + 1.5 + warp[0] && (!run.end || run.audioLap === 0)) playLap(run.audioLap++);
}

// performance.now() is smoother than the audio clock, so follow the difference between them.
let offset = 0, delay = -1;
const outDelay = () => Math.min(.3, Math.max(0, ac.outputLatency || ac.baseLatency || 0));
function tick(force) { const raw = ac.currentTime - performance.now() / 1000; if (force || Math.abs(raw - offset) > .15) { offset = raw; delay = outDelay(); } else { offset += (raw - offset) * .02; delay += (outDelay() - delay) * .01; } }
const songNow = ms => run.frozen != null ? run.frozen : ms / 1000 + offset - run.t0 - delay - sync / 1000;

/* ----------------------------------------------------------------- run */
let state = 'menu', run = null;                               // menu | playing | paused | ending | result
const down = [0, 0, 0, 0], pointers = new Map();
const held = l => down[l] > 0 || (run && run.bot[l]);
const multOf = n => Math.min(4, 1 + Math.floor(n / 10));

function layLap(k) {
  const base = LEAD + k * lapBeats, add = [];
  const top = b => mode !== 'survival' ? { easy: 1, normal: 2, hard: 3 }[diff] : diff === 'easy' ? 1 : Math.min(3, (diff === 'hard' ? 2 : 1) + Math.floor((k * lapBeats + b) / 64));
  for (const [b, lane, hold, tier] of chart.notes) if (tier <= top(b)) {
    const beat = base + b; add.push({ beat, lane, hold, time: timeOf(beat), endBeat: beat + hold, endTime: timeOf(beat + hold), state: 0 }); }   // 0 coming, 1 done, 2 being held, 3 missed
  add.sort((a, b) => a.time - b.time);
  for (let i = 1; i < add.length; i++) if (add[i].beat - add[i - 1].beat < .02) add[i].pair = add[i - 1];
  run.notes.push(...add);
}
const windowOf = n => n.win || (n.win = Math.min(HIT_MAX, Math.max(HIT_MIN, .42 * (timeOf(n.beat + .5) - timeOf(n.beat - .5)))));

// One quarter of a chart, cut on a four-bar line, so practice can go round and round it.
function quarter(c, q) {
  const n = c.beats.length - 1, four = 4 * (c.bar || 4), cut = i => i === 4 ? n : Math.round(n * i / 4 / four) * four, a = cut(q - 1), b = cut(q);
  return { ...c, beats: c.beats.slice(a, b + 1), energy: c.energy.slice(a, b), notes: c.notes.filter(([t, , hold]) => t >= a - .1 && t + hold < b - .1).map(([t, ...rest]) => [Math.max(0, t - a), ...rest]) };
}
async function start() {
  if (state === 'playing' || state === 'ending' || start.busy) return;
  wakeAudio(); stopPreview();
  if (!song.buffer) { start.busy = true; $('startBtn').disabled = $('againBtn').disabled = true; $('startBtn').textContent = 'Warming up…';
    let ok = true; try { await loadSong(song); } catch (e) { ok = false; }
    start.busy = false; $('startBtn').disabled = $('againBtn').disabled = false; $('startBtn').textContent = ok ? 'Start' : 'Didn’t load. Try again'; if (!ok) return; }
  closeBus(0); openBus(); pace = mode === 'practice' ? slowTo : 1; useChart(mode === 'practice' && part ? quarter(song.chart, part) : song.chart, mode === 'survival'); const loop = mode === 'survival' || (mode === 'practice' && part > 0);
  run = { notes: [], sources: [], bot: [0, 0, 0, 0], glow: [0, 0, 0, 0], puffs: [], flyers: [], words: [], offs: [], audioLap: 0, laps: 0, lap: 0, points: 0, hits: 0, misses: 0, streak: 0, bestStreak: 0, total: 0, end: 0, frozen: null, wave: null, called: 0, loop, coach: !BOT && store.get('runs', 0) < 1 };
  if (!loop) { layLap(0); run.laps = 1; run.end = LEAD + lapBeats; run.total = run.notes.length; }
  run.t0 = ac.currentTime + .25; tick(true); state = 'playing';
  const b = beatLen(0); for (let i = 0; i < 4; i++) woodblock(run.t0 + i * b, i % 2 ? 900 : 1200); gun(run.t0 + LEAD * b);
  document.activeElement && document.activeElement.blur && document.activeElement.blur();
  for (const id of ['menu', 'result', 'paused']) $(id).hidden = true; $('hud').hidden = false;
  scoreboard(); clearInterval(pumpId); pumpId = setInterval(pump, 40); pump();
}
function hit(n, late) {                                      // late: seconds, negative when early
  const a = Math.abs(late), before = multOf(run.streak);
  n.state = n.hold ? 2 : 1; run.hits++; run.streak++; run.bestStreak = Math.max(run.bestStreak, run.streak); run.points += (a < .045 ? 100 : a < .09 ? 75 : 50) * before;
  if (!BOT) run.offs.push(late * 1000); run.bot[n.lane] = BOT && n.hold ? 1 : 0;
  run.glow[n.lane] = 1; chalk(n.lane, 7); if (!lite && !CALM && !n.hold) run.flyers.push({ lane: n.lane, t: 0, spin: (Math.random() - .5) * 5, dx: (Math.random() - .5) * 90 });
  say(n.lane, a < .045 ? 'Perfect' : late < 0 ? 'Early' : 'Late', a < .045);
  if (ticks) woodblock(ac.currentTime, 1700, .16);
  const m = multOf(run.streak); if (mode !== 'survival' && m > before) { call('Times ' + ['two', 'three', 'four'][m - 2]); run.wave = -.2; }
  if (mode === 'survival' && run.hits % 100 === 0) { call(run.hits + ' tiles'); run.wave = -.2; }
  scoreboard();
}
function slip(lane, word) { if (run.streak >= 10) duck(); run.streak = 0; if (word) say(lane, word, false); scoreboard(); }
function fall(why, lane, now) { run.frozen = now; run.why = why; run.fallLane = lane; state = 'ending'; clearInterval(pumpId); if (navigator.vibrate) try { navigator.vibrate(90); } catch (e) {}
  const s = run.sources[run.sources.length - 1]; if (s) try { s.playbackRate.linearRampToValueAtTime(.05, ac.currentTime + .55); } catch (e) {} closeBus(.6); setTimeout(showResult, 900); }
function step(now) {
  const beat = beatOf(now), surv = mode === 'survival';
  const calls = [[0, 'On your marks'], [2, 'Set']]; while (run.called < 2 && beat >= calls[run.called][0]) call(calls[run.called++][1]);
  if (run.loop) while (LEAD + run.laps * lapBeats < beat + look() * 1.5 + 4) layLap(run.laps++);
  else if (beat >= run.end + 2 && !run.notes.some(n => n.state === 2)) { run.frozen = now; state = 'ending'; clearInterval(pumpId); const a = run.hits / run.total; clap(a >= .75 ? .9 : .4); run.wave = -.2; setTimeout(showResult, 700); return; }
  const lap = Math.max(0, Math.floor((beat - LEAD) / lapBeats)); if (run.loop && lap !== run.lap) { run.lap = lap; call(surv ? 'Lap ' + (lap + 1) : 'And again'); run.wave = -.2; scoreboard(); }
  for (const n of run.notes) {
    if (n.state === 0) {
      if (BOT) { if (now >= n.time) hit(n, 0); else break; }
      else if (now > n.time + windowOf(n)) { n.state = 3; if (surv) return fall('missed', n.lane, now); run.misses++; slip(n.lane, 'Missed'); }
      else if (n.time - now > .5) break;
    } else if (n.state === 2) {
      const done = now >= n.endTime - .03 || (!held(n.lane) && now >= n.endTime - LETGO);
      if (done) { n.state = 1; run.bot[n.lane] = 0; run.points += 50 * multOf(run.streak); run.glow[n.lane] = 1; chalk(n.lane, 10); scoreboard(); }
      else if (!held(n.lane)) { n.state = 3; if (surv) return fall('dropped', n.lane, now); slip(n.lane, 'Let go'); }
      else if (Math.random() < .25) chalk(n.lane, 1);
    }
  }
  while (run.notes.length && (run.notes[0].state === 1 || run.notes[0].state === 3) && run.notes[0].endTime < now - 1.5) run.notes.shift();
}
function press(lane, ms) {
  if (state !== 'playing' || BOT) return;
  run.glow[lane] = Math.max(run.glow[lane], .6);
  const t = songNow(ms); let best = null;
  for (const n of run.notes) { if (n.time - t > HIT_MAX) break; if (n.lane === lane && n.state === 0 && Math.abs(n.time - t) <= windowOf(n)) { best = n; break; } }
  if (best) return hit(best, t - best.time);
  if (beatOf(t) < LEAD - .5) return;
  if (mode === 'survival') fall('stray', lane, t); else if (run.streak) slip(lane, '');
}

/* ------------------------------------------------------------- drawing */
const cv = $('play'), g = cv.getContext('2d'), V = World.view, K = World.DEPTH;
let W, H, dpr, laneW, back = -.2, quality = 0, slow = 0, ema = 16;
const look = () => Math.max(2.5, (2.75 - speed * .19) * (chart ? chart.bpm / 60 : 2));    // beats of track in view
function layout() {
  W = innerWidth; H = innerHeight; const caps = COARSE ? [1.75, 1.4, 1.1, .9] : [2, 1.5, 1.2, 1], ratio = window.devicePixelRatio || 1;
  dpr = Math.min(ratio, lite ? 1.1 : caps[quality]); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const tall = H > W, road = Math.min(W * (tall ? .92 : .8), 680, tall || !COARSE ? H * .86 : 1e4); laneW = road / 4;
  World.resize(W, H, Math.min(ratio, lite ? .75 : COARSE ? [1.25, 1, .8, .66][quality] : [1.5, 1.25, 1, .8][quality]), { cx: W / 2, hitY: H * (tall ? .8 : .8), vanY: H * (tall ? .33 : .37), lane: laneW });
  back = ((V.hitY - V.vanY) / (H + 60 - V.vanY) - 1) / K;
}
const P = World.place;                                       // (lanes from the middle, distance) -> [x, y, size] on screen
function slab(l, r, far, near, lift, round) {
  const p = [P(l, far), P(r, far), P(r, near), P(l, near)].map(([x, y, s]) => [x, y - lift * s, s]);
  g.beginPath(); if (!round) { p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); return; }
  let area = 0, long = 1; p.forEach((a, i) => { const b = p[(i + 1) % 4]; area += a[0] * b[1] - b[0] * a[1]; long = Math.max(long, Math.hypot(a[0] - b[0], a[1] - b[1])); });
  const cap = Math.abs(area) / 2 / long * .45; g.moveTo((p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2);
  for (let i = 1; i <= 4; i++) { const a = p[i % 4], b = p[(i + 1) % 4]; g.arcTo(a[0], a[1], b[0], b[1], Math.min(cap, round * a[2])); } g.closePath();
}
function ribbon(lane, from, to, w) {
  const N = Math.max(3, Math.min(14, Math.ceil((to - from) * 12))), u = lane - 1.5; g.beginPath();
  for (let i = 0; i <= N; i++) { const p = P(u - w, from + (to - from) * i / N); g.lineTo(p[0], p[1]); }
  for (let i = N; i >= 0; i--) { const p = P(u + w, from + (to - from) * i / N); g.lineTo(p[0], p[1]); } g.closePath();
}
function chalk(lane, n) { if (lite) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) run.puffs.push({ x: V.cx + (lane - 1.5 + (Math.random() - .5) * .8) * laneW, y: V.hitY, vx: (Math.random() - .5) * 240, vy: -60 - Math.random() * 230, r: 3 + Math.random() * 7, t: 0, c: i % 3 ? '#ffffff' : LANES[lane] }); }
function say(lane, s, good) { run.words = run.words.filter(w => w.lane !== lane); run.words.push({ lane, s, good, t: 0 }); }

function draw(beat, dt) {
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  if (state === 'menu' || !run || !chart) return;
  const L = look(), dB = b => (b - beat) / L; g.lineJoin = 'round';
  // finish line and keys
  for (let r = 0; r < 2; r++) for (let i = 0; i < 24; i++) { slab(-2 + i / 6, -2 + (i + 1) / 6, r ? 0 : .026, r ? -.026 : 0, 0); g.fillStyle = (i + r) % 2 ? '#fff' : INK; g.fill(); }
  if (state === 'playing') { const f = beat - Math.floor(beat), one = (Math.floor(beat) - LEAD) % (chart.bar || 4) === 0, a = Math.exp(-f * 5) * (one ? .95 : .5) * (CALM ? .4 : 1);   // the line beats with the song, hardest on one
    if (a > .04) { g.globalAlpha = a; g.fillStyle = '#ffd02b'; for (const [q, r] of [[.026, .042], [-.042, -.026]]) { slab(-2.1, 2.1, r, q, 0); g.fill(); } g.globalAlpha = 1; } }
  for (let l = 0; l < 4; l++) {
    const on = held(l), f = Math.max(run.glow[l], on ? .55 : 0), bad = state === 'ending' && run.fallLane === l;
    if (f > .02 || bad) { ribbon(l, -.14, on ? .5 : .25, .5); g.globalAlpha = bad ? .85 : f * .5; g.fillStyle = bad ? INK : LANES[l]; g.fill(); g.globalAlpha = 1; }
    if (!COARSE) { const [x, y] = P(l - 1.5, -.088); g.save(); g.translate(x, Math.min(H - laneW * .15 - 4, y)); g.scale(1, .72); g.font = `900 ${Math.round(laneW * .42)}px Archivo, Arial Black, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = World.venue.line; g.fillText(keys[l], 0, 0); g.restore(); }
    run.glow[l] *= Math.exp(-dt * 9);
  }
  // tiles, far ones first
  const TH = .034, up = laneW * .13, seen = []; for (const n of run.notes) { if (n.beat - beat > L * 1.6) break; if (n.state !== 1) seen.push(n); }
  for (let i = seen.length - 1; i >= 0; i--) {
    const n = seen[i], miss = n.state === 3; let d = n.state === 2 ? 0 : dB(n.beat); const e = dB(n.endBeat), u = n.lane - 1.5, far = Math.min(1, (1.6 - d) * 4);
    if (Math.max(d, e) < back + .04 || far <= 0) continue; d = Math.max(d, back + .04);
    g.globalAlpha = far * (miss ? .35 : 1); const s = P(u, d)[2], lw = Math.max(.8, 3 * s);
    if (n.hold && e > d) { ribbon(n.lane, d, Math.min(e, 1.6), .25); g.fillStyle = SHADE[n.lane]; g.fill(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
      if (!lite) { g.fillStyle = LANES[n.lane]; for (let b = Math.ceil(n.beat * 2) / 2; b < n.endBeat; b += .5) { const q = dB(b); if (q > d && q < 1.4) { ribbon(n.lane, q, Math.min(q + .24 / L, e), .2); g.fill(); } } } else { ribbon(n.lane, d, Math.min(e, 1.6), .12); g.fillStyle = LANES[n.lane]; g.fill(); } }
    if (n.pair && n.state === 0) { const a = Math.min(n.lane, n.pair.lane) - 1.5, b = Math.max(n.lane, n.pair.lane) - 1.5; g.strokeStyle = INK; g.lineWidth = 9 * s; g.beginPath(); const A = P(a, d), B = P(b, d); g.moveTo(A[0], A[1] - up * s * .5); g.lineTo(B[0], B[1] - up * s * .5); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 4 * s; g.stroke(); }
    const l = u - .41, r = u + .41;
    slab(l + .02, r + .05, d + TH, d - TH * 1.25, 0, 9); g.fillStyle = 'rgba(15,12,40,.32)'; g.fill();
    const layers = Math.max(1, Math.ceil(up * s / 2.5)); g.strokeStyle = INK; g.lineWidth = lw * 2; g.fillStyle = SHADE[n.lane];   // a solid block: outline every layer, then fill every layer
    for (let k = 0; k <= layers; k++) { slab(l, r, d + TH, d - TH, up * k / layers, 9); g.stroke(); }
    for (let k = 0; k < layers; k++) { slab(l, r, d + TH, d - TH, up * k / layers, 9); g.fill(); } g.lineWidth = lw;
    slab(l, r, d + TH, d - TH, up, 9); g.fillStyle = LANES[n.lane]; g.fill(); g.stroke();
  }
  g.globalAlpha = 1;
  for (const f of run.flyers) { f.t += dt; const p = f.t / .38; g.save(); g.translate(V.cx + (f.lane - 1.5) * laneW + f.dx * p, V.hitY - up - laneW * (2.1 * p - 1.5 * p * p)); g.rotate(f.spin * p); g.scale(1 - p * .45, (1 - p * .45) * (.42 + .5 * Math.abs(Math.cos(p * 7)))); g.globalAlpha = Math.min(1, (1 - p) * 2.5);
    g.beginPath(); g.rect(-laneW * .41, -laneW * .2, laneW * .82, laneW * .4); g.fillStyle = LANES[f.lane]; g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); g.restore(); } run.flyers = run.flyers.filter(f => f.t < .38);
  for (const p of run.puffs) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt; g.globalAlpha = .85; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r * Math.max(0, 1 - p.t / .45), 0, 7); g.fill(); } run.puffs = run.puffs.filter(p => p.t < .45); g.globalAlpha = 1;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; if (run.coach) coach(beat);
  for (const w of run.words) { w.t += dt; const pop = CALM ? 0 : Math.max(0, 1 - w.t / .09); g.globalAlpha = Math.min(1, (.55 - w.t) * 6); g.font = `850 ${Math.round(Math.min(24, laneW * .23) * (1 + pop * .3))}px Archivo, Arial Black, sans-serif`; const x = V.cx + (w.lane - 1.5) * laneW, y = V.hitY + laneW * .36; g.strokeStyle = INK; g.lineWidth = 5; g.strokeText(w.s, x, y); g.fillStyle = w.good ? '#ffd02b' : '#fff'; g.fillText(w.s, x, y); } run.words = run.words.filter(w => w.t < .55); g.globalAlpha = 1;
}
// First run only: say what to do, at the moment it matters.
function coach(beat) {
  const long = run.notes.find(n => n.hold && (n.state === 0 || n.state === 2) && n.beat - beat < 5);
  const s = long ? 'Long ones: hold until the end' : beat < LEAD + 10 ? (COARSE ? 'Tap a lane when its tile hits the line' : `Press ${keys[0]}, ${keys[1]}, ${keys[2]} or ${keys[3]} when a tile hits the line`) : ''; if (!s) return;
  g.font = `800 ${Math.min(30, W / 20)}px Archivo, Arial Black, sans-serif`; const y = V.vanY + (V.hitY - V.vanY) * .16; g.strokeStyle = INK; g.lineWidth = 7; g.strokeText(s, W / 2, y); g.fillStyle = '#fff'; g.fillText(s, W / 2, y);
}
const flakes = Array.from({ length: 46 }, () => [Math.random(), Math.random(), 1.5 + Math.random() * 3, .04 + Math.random() * .07]);
function snow(dt) { g.fillStyle = '#fff'; for (const f of flakes) { f[1] += f[3] * dt * 1.6; f[0] += Math.sin(f[1] * 9 + f[2]) * dt * .02; if (f[1] > 1) { f[1] = -.02; f[0] = Math.random(); } g.globalAlpha = .9; g.beginPath(); g.arc(f[0] * W, f[1] * H, f[2], 0, 7); g.fill(); } g.globalAlpha = 1; }

let filming = false, last = performance.now(), idle = 0, ovalAt = -1;
function frame(ms) {
  if (filming) return; requestAnimationFrame(frame); const dt = Math.min(.05, (ms - last) / 1000); last = ms; if (document.hidden) return;
  let beat, L = 6, mood = .25, progress = .1;
  if (run && state !== 'menu') {
    if (state === 'playing') { tick(false); step(songNow(ms)); }
    beat = beatOf(songNow(ms)); L = look(); const p = Math.max(0, (beat - LEAD) / lapBeats), e = +chart.energy[Math.floor(Math.max(0, beat - LEAD) % lapBeats)] / 9 || 0;
    mood = state === 'playing' ? .15 + .5 * e + .13 * (multOf(run.streak) - 1) : state === 'paused' ? 0 : run.why ? 0 : 1; progress = !run.loop ? Math.min(1, p) : (p % 2 < 1 ? p % 1 : 1 - p % 1);
    const o = Math.round((!run.loop ? Math.min(1, p) : p % 1) * 200) / 2; if (o !== ovalAt) { ovalAt = o; $('ovalRun').style.strokeDasharray = o ? o + ' 200' : '0 200'; }
    if (run.wave != null) { run.wave += dt * 1.1; if (run.wave > 1.4) run.wave = null; }
  } else beat = idle += dt * (song.bpm || 120) / 60 * .5;
  World.draw({ beat, bar: chart && chart.bar, look: L, mood, progress, dt, wave: run && run.wave });
  draw(beat, dt); if (World.venue.snow && !lite) snow(dt);
  if (state === 'playing') { ema += (dt * 1000 - ema) * .05; slow = ema > 21 ? slow + dt : 0; if (slow > 1.5 && quality < 3) { quality++; slow = 0; ema = 16; layout(); } }
}

/* ---------------------------------------------------------- scoreboard */
const FONT = { 0: '0E1113151911 0E'.replace(' ', ''), 1: '040C040404040E', 2: '0E11010204081F', 3: '1F02040201110E', 4: '02060A121F0202', 5: '1F101E0101110E', 6: '0608101E11110E', 7: '1F010204080808', 8: '0E11110E11110E', 9: '0E11110F01020C' };
const dots = $('digits').getContext('2d'); let shown = '';
function bulbs(n) { const s = String(n).padStart(6, ' '); if (s === shown) return; shown = s; const c = dots, step = 11; c.clearRect(0, 0, 400, 92);
  for (let i = 0; i < 6; i++) for (let y = 0; y < 7; y++) { const row = s[i] === ' ' ? 0 : parseInt(FONT[s[i]].substr(y * 2, 2), 16); for (let x = 0; x < 5; x++) { c.fillStyle = row >> (4 - x) & 1 ? '#ffc42e' : '#2b2d5c'; c.beginPath(); c.arc(8 + (i * 6 + x) * step + 3, 9 + y * 12.3, 4.7, 0, 7); c.fill(); } } }
function scoreboard() { const perf = mode !== 'survival', judged = run.hits + run.misses; bulbs(perf ? run.points : run.hits);
  const [l, r] = perf ? [`${run.streak} in a row, ×${multOf(run.streak)}`, (judged ? Math.round(100 * run.hits / judged) : 100) + '%'] : [`Lap ${run.lap + 1}`, `${Math.round(chart.bpm * rate(run.lap))} bpm`]; $('boardLine').children[0].textContent = l; $('boardLine').children[1].textContent = r; }
let callAnim = null;
function call(s) { const e = $('call'); e.textContent = s; if (callAnim) callAnim.cancel(); callAnim = e.animate([{ opacity: 1, transform: CALM ? 'none' : 'scale(1.12)' }, { opacity: 1, transform: 'none', offset: .12 }, { opacity: 1, offset: .75 }, { opacity: 0 }], { duration: 950 }); }

/* --------------------------------------------------------------- pages */
const MEDALS = { gold: ['Gold', '#eeb111', '#b98000'], silver: ['Silver', '#b4bac6', '#7f8797'], bronze: ['Bronze', '#c67c3a', '#8d5020'] };
const medalFor = a => a >= 95 ? 'gold' : a >= 88 ? 'silver' : a >= 75 ? 'bronze' : '';
const bestKey = (s = song, m = mode, d = diff) => `best.${s.id}.${m}.${d}`;
const mmss = t => Math.floor(t / 60) + ':' + String(Math.round(t % 60)).padStart(2, '0');
function showResult() {
  if (state !== 'ending') return; state = 'result'; const perf = mode !== 'survival', drill = mode === 'practice', old = drill ? null : store.get(bestKey(), null); $('hud').hidden = true;
  $('resTop').textContent = (drill ? 'Practice: ' : '') + song.title; const acc = perf ? Math.floor(1000 * run.hits / run.total) / 10 : 0, value = perf ? acc : run.hits, better = !BOT && !drill && value > 0 && (!old || value > old.v || (value === old.v && run.points > old.p)); if (better) store.set(bestKey(), { v: value, p: run.points });
  const name = { easy: 'Easy', normal: 'Normal', hard: 'Hard' }[diff], m = perf && !drill ? medalFor(acc) : '';
  $('resBig').textContent = perf ? (acc === 100 ? '100' : acc.toFixed(1)) + '%' : run.hits; $('resUnit').textContent = (perf ? `${run.points.toLocaleString('en-US')} points` : run.hits === 1 ? 'tile' : 'tiles') + (better ? (old ? ', your best yet' : ', your first finish') : '');
  $('medal').innerHTML = m ? `<svg viewBox="0 0 100 130" role="img" aria-label="${MEDALS[m][0]} medal"><path d="M22 0h22l16 46-14 12z" fill="var(--track)"/><path d="M78 0H56L40 46l14 12z" fill="${INK}"/><circle cx="50" cy="88" r="38" fill="${MEDALS[m][1]}" stroke="${INK}" stroke-width="4"/><circle cx="50" cy="88" r="28" fill="none" stroke="${MEDALS[m][2]}" stroke-width="3"/><text x="50" y="102" text-anchor="middle" font-family="Archivo" font-weight="900" font-size="38" fill="${INK}">${{ gold: 1, silver: 2, bronze: 3 }[m]}</text></svg>` : '';
  const why = { missed: 'You missed one in lane', dropped: 'You let go early in lane', stray: 'You tapped with nothing there in lane' }[run.why];
  $('resLine').textContent = perf ? `${name}. ${run.hits} of ${run.total} tiles, longest streak ${run.bestStreak}.` + (drill ? (acc >= 90 ? (slowTo < .9 ? ' That’s clean. Go up a notch.' : ' That’s clean. Try it at full speed.') : ` That was ${Math.round(slowTo * 100)}% speed.`) : m || acc < 60 ? '' : ' Bronze starts at 75%.') : `${name}. ${why} ${run.fallLane + 1}, on lap ${run.lap + 1}.` + (!better && old ? ` Your best is ${old.v}.` : '');
  $('shareBtn').hidden = drill; if (perf && !BOT && isDaily()) { const n = dayNo(), d = store.get('daily', {}); store.set('daily', { day: n, v: d.day === n ? Math.max(d.v, acc) : acc, run: d.day === n ? d.run : d.day === n - 1 ? d.run + 1 : 1 }); $('resTop').textContent = 'Today’s race: ' + song.title; }
  if (!BOT) store.set('runs', store.get('runs', 0) + 1);
  $('standing').hidden = !Board.on || BOT || drill || !run.hits; if (!$('standing').hidden) { run.card = { song: song.id, mode, diff, hits: run.hits, points: perf ? run.points : 0, day: isDaily() ? isoDay() : null }; standing(); }
  $('newTrophy').hidden = true; if (!BOT && !drill) award();
  $('shareBtn').textContent = 'Share this run'; timing(); $('result').hidden = false; $('againBtn').focus({ preventScroll: true });
}
function timing() {                                           // like a photo finish: where every tap landed around the beat
  const o = run.offs, box = $('timing'); box.hidden = o.length < 8; if (box.hidden) return; const N = 31, bins = Array(N).fill(0); for (const v of o) bins[Math.max(0, Math.min(N - 1, Math.round(v / 10) + 15))]++;
  const top = Math.max(...bins), col = getComputedStyle(document.documentElement).getPropertyValue('--track'); $('timingPlot').innerHTML = bins.map((b, i) => `<rect x="${i * 300 / N + 1}" y="${50 - 46 * b / top}" width="${300 / N - 2}" height="${46 * b / top}" fill="${Math.abs(i - 15) <= 4 ? col : '#b9bacb'}"/>`).join('') + `<path d="M150 0V56" stroke="${INK}" stroke-width="1.5"/>`;
  const mid = [...o].sort((a, b) => a - b)[o.length >> 1], ms = Math.round(Math.abs(mid)); $('timingLine').textContent = ms < 8 ? 'Your taps are centred right on the beat.' : `You tap about ${ms} milliseconds ${mid > 0 ? 'late' : 'early'}. Early is left, late is right.`;
  const fix = $('timingFix'), was = sync, to = Math.max(-150, Math.min(250, Math.round((sync + mid) / 5) * 5)), s = [...o].sort((x, y) => x - y), tight = s[Math.floor(o.length * .75)] - s[Math.floor(o.length * .25)] < 70;
  const line = v => { sync = v; store.set('sync', v); }; fix.hidden = !(o.length >= 40 && ms >= 20); if (fix.hidden) return;
  if (tight && store.get('sync', null) == null) {              // never set by hand: line the game up by itself, once, and say so
    line(to); $('timingLine').textContent = `You tapped about ${ms} milliseconds ${mid > 0 ? 'late' : 'early'}, so the next run is shifted to match.`; fix.textContent = 'Put it back'; fix.onclick = () => { line(was); fix.hidden = true; $('timingLine').textContent = 'Back to how it was. You can change it in Settings.'; };
  } else { fix.textContent = 'Adjust the game to match'; fix.onclick = () => { line(to); fix.hidden = true; $('timingLine').textContent = 'Done. The next run will line up with your taps.'; }; }
}
$('shareBtn').onclick = async () => { const perf = mode === 'perf', acc = Math.floor(1000 * run.hits / run.total) / 10, m = perf && medalFor(acc), url = 'https://nadeaujonny.github.io/track-master/?song=' + song.id;
  const text = perf ? `${isDaily() ? 'Today’s race: ' : ''}${acc}%${m ? ' and a ' + m + ' medal' : ''} on ${song.title} in Track Master (${diff}).` : `${run.hits} tiles without a miss on ${song.title} in Track Master (${diff}).`, b = $('shareBtn');
  try { if (COARSE && navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(text + ' ' + url); b.textContent = 'Copied. Paste it anywhere.'; } } catch (e) { if (e.name !== 'AbortError') b.textContent = 'Couldn’t copy'; } };
/* trophies */
const medals = () => { const n = { gold: 0, any: 0, hard: 0, full: 0, songs: new Set() }; for (const s of ALL) for (const d of ['easy', 'normal', 'hard']) { const b = store.get(bestKey(s, 'perf', d), null), m = b && medalFor(b.v); if (!m) continue; n.any++; n.songs.add(s.id); if (m === 'gold') n.gold++; if (d === 'hard') n.hard++; if (b.v === 100) n.full++; } return n; };
const TROPHIES = [                                            // name, how to get it, how far along, how far to go
  ['Off the blocks', 'Finish a song in Performance', s => s.done, 1],
  ['On the podium', 'Win a medal', (s, m) => m.any, 1],
  ['Hard yards', 'Win a medal on Hard', (s, m) => m.hard, 1],
  ['Century', 'Hit 100 tiles in a row', s => s.streak, 100],
  ['Not a foot wrong', 'Finish a song with 100%', (s, m) => m.full, 1],
  ['Second wind', 'Reach lap 2 in Survival', s => s.lap, 2],
  ['Iron legs', 'Hit 500 tiles in one Survival run', s => s.surv, 500],
  ['Regular', 'Run today’s race seven days in a row', s => s.days, 7],
  ['All-rounder', 'Win a medal in every section', (s, m) => SETLIST.filter(g => g.songs.some(x => m.songs.has(x.id))).length, SETLIST.length],
  ['Gold rush', 'Win ten golds', (s, m) => m.gold, 10],
  ['Long haul', 'Hit 10,000 tiles in all', s => s.tiles, 10000],
  ['Grand slam', 'Win a medal on every song', (s, m) => m.songs.size, ALL.length],
];
const stats = () => ({ done: 0, streak: 0, lap: 0, surv: 0, days: 0, tiles: 0, ...store.get('stats', {}) });
function award() {                                            // after a run: note it down, and say if anything was won
  const s = stats(), had = store.get('trophies', []); s.tiles += run.hits; s.streak = Math.max(s.streak, run.bestStreak);
  if (mode === 'survival') { s.lap = Math.max(s.lap, run.lap + 1); s.surv = Math.max(s.surv, run.hits); } else if (mode === 'perf') s.done++;
  s.days = Math.max(s.days, store.get('daily', {}).run || 0); store.set('stats', s);
  const m = medals(), won = TROPHIES.filter(t => t[2](s, m) >= t[3]).map(t => t[0]), fresh = won.filter(t => !had.includes(t)); if (fresh.length) store.set('trophies', [...had, ...fresh]);
  $('newTrophy').hidden = !fresh.length; $('newTrophy').textContent = (fresh.length > 1 ? 'New trophies: ' : 'New trophy: ') + fresh.join(', ');
}
$('trophyBtn').onclick = () => {
  const s = stats(), m = medals(), had = store.get('trophies', []), list = $('trophyList'); $('trophyCount').textContent = `${had.length} of ${TROPHIES.length} won`; list.textContent = '';
  for (const [name, how, got, need] of TROPHIES) { const li = document.createElement('li'), done = had.includes(name); li.className = done ? 'got' : ''; li.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M9 4h14v3h5c0 7-3 10-7 11-1 2-2 3-4 3v4h5v3H10v-3h5v-4c-2 0-3-1-4-3-4-1-7-4-7-11h5zM9 10H7c0 3 1 4 3 5zM23 10l-1 5c2-1 3-2 3-5z" fill-rule="evenodd"/></svg><b></b><span></span><i></i>';
    li.children[1].textContent = name; li.children[2].textContent = how; li.children[3].textContent = done ? 'Won' : need > 1 ? `${Math.min(got(s, m), need).toLocaleString('en-US')} / ${need.toLocaleString('en-US')}` : ''; list.append(li); }
  $('trophies').showModal();
};

/* leaderboard: only here when leaderboard.js has an address */
const isoDay = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
async function standing() {
  const me = Board.me, p = $('standing').firstElementChild, card = run.card, mine = run; $('joinBtn').hidden = $('dealBtn').hidden = me.join; $('seeBtn').hidden = !me.join;
  if (!me.join) { p.textContent = 'You’d be on the leaderboard as ' + Board.name(me) + '.'; return; }
  p.textContent = 'Sending your run…';
  try {
    const b = await Board.post(card.song, card.mode, card.diff, card.hits, card.points), d = card.day ? await Board.post(card.song, card.mode, card.diff, card.hits, card.points, card.day) : null; if (run !== mine) return;
    p.textContent = (d ? `${Board.name(me)} is ${nth(d.you.place)} of ${d.runners} in today’s race and ` : `${Board.name(me)} is `) + `${nth(b.you.place)} of ${b.runners} on this song.`;
  } catch (e) { if (run === mine) p.textContent = 'Couldn’t reach the leaderboard. Your best is still saved here.'; }
}
$('joinBtn').onclick = () => { Board.join(); standing(); }; $('dealBtn').onclick = () => { Board.redeal(); standing(); };
let boardAsk = 0;
async function showBoard(today) {
  const id = ++boardAsk, list = $('boardList'), note = $('boardNote'); $('boardTitle').textContent = song.title; const m = mode === 'survival' ? 'survival' : 'perf';
  $('boardWhat').textContent = `${m === 'perf' ? 'Performance' : 'Survival'}, ${diff}`; $('boardDay').hidden = !isDaily(); for (const r of $('boardDay').querySelectorAll('input')) r.checked = (r.value === 'today') === !!today;
  list.textContent = ''; note.textContent = 'Loading…'; if (!$('board2').open) $('board2').showModal();
  try {
    const b = await Board.top(song.id, m, diff, today ? isoDay() : null); if (id !== boardAsk) return;
    const rows = [...b.top]; if (b.you && !rows.some(r => r.you)) rows.push({ ...b.you, you: true });
    for (const r of rows) { const li = document.createElement('li'); li.className = r.you ? 'you' : ''; for (const [tag, text] of [['b', r.place], ['span', Board.name(r) + (r.you ? ' (you)' : '')], ['span', m === 'perf' ? (+r.points).toLocaleString('en-US') : ''], ['b', m === 'perf' ? (+r.value).toFixed(1).replace('100.0', '100') + '%' : +r.value + ' tiles']]) { const e = document.createElement(tag); e.textContent = text; li.append(e); } list.append(li); }
    note.textContent = b.runners ? (b.runners === 1 ? '1 runner so far' : `${b.runners} runners so far`) : 'Nobody has run this one yet. Go first.';
  } catch (e) { if (id === boardAsk) note.textContent = 'Couldn’t reach the leaderboard. Try again in a minute.'; }
}
$('boardBtn').hidden = !Board.on; $('boardBtn').onclick = () => showBoard(isDaily()); $('seeBtn').onclick = () => showBoard(!!run.card.day); $('boardDay').onchange = e => showBoard(e.target.value === 'today');
function toMenu() { closeBus(.1); clearInterval(pumpId); if (ac && ac.state === 'suspended') ac.resume(); state = 'menu'; run = null; $('call').textContent = ''; for (const id of ['result', 'paused', 'hud']) $(id).hidden = true; $('menu').hidden = false; drawList(); showSong(); }
function pause() { if (state !== 'playing') return; run.frozen = songNow(performance.now()); state = 'paused'; ac.suspend(); $('paused').hidden = false; $('resumeBtn').focus({ preventScroll: true }); }
function resume() { if (state !== 'paused' || resume.busy) return; resume.busy = true; $('paused').hidden = true; let n = 3; const go = () => { if (state !== 'paused') { resume.busy = false; return; } if (n) { call(String(n--)); setTimeout(go, 600); return; }
  ac.resume().then(() => { resume.busy = false; run.frozen = null; tick(true); state = 'playing'; }); }; go(); }

// One song a day, the same for everybody. Days are counted in the player's own time zone.
const dayNo = () => { const d = new Date(); return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 22)) / 864e5); };
const dailySong = n => ALL[((n * 17 + 3) % ALL.length + ALL.length) % ALL.length];           // 17 shares no factor with the number of songs, so every song comes up before a repeat
const isDaily = () => song === dailySong(dayNo()) && mode === 'perf' && diff === 'normal';
function drawDaily() {
  const n = dayNo(), s = dailySong(n), d = store.get('daily', {}), b = $('daily'); b.children[0].textContent = 'Today’s race: ' + s.title;
  b.children[1].textContent = d.day === n ? `${d.v}%${d.run > 1 ? `, ${d.run} days running` : ', done'}` : d.day === n - 1 ? `Keep your ${d.run}-day run going` : 'New song every day';
}
$('daily').onclick = () => { mode = 'perf'; diff = 'normal'; store.set('mode', mode); store.set('diff', diff); choose(dailySong(dayNo()), true); drawList(); document.querySelector('.song[aria-pressed=true]').scrollIntoView({ block: 'center' }); };
function drawList() {
  drawDaily();
  const box = $('list'), at = box.scrollTop; box.textContent = '';
  for (const grp of SETLIST) { const h = document.createElement('h3'); h.textContent = grp.name; box.append(h);
    for (const s of grp.songs) { const b = document.createElement('button'), best = store.get(bestKey(s, 'perf'), null); b.type = 'button'; b.className = 'song'; b.dataset.id = s.id; b.setAttribute('aria-pressed', s === song);
      b.innerHTML = '<b></b><span></span><i><em></em><u style="text-decoration:none"></u></i>'; b.children[0].textContent = s.title; b.children[1].textContent = s.by; b.querySelector('u').textContent = s.length ? mmss(s.length) : ''; if (best && medalFor(best.v)) { b.querySelector('em').className = medalFor(best.v); b.querySelector('em').title = MEDALS[medalFor(best.v)][0] + ' on ' + diff; }
      b.onclick = () => choose(s, true); b.ondblclick = start; box.append(b); } }
  box.scrollTop = at;
  if (!$('jump').children.length) for (const h of box.querySelectorAll('h3')) { const b = document.createElement('button'); b.type = 'button'; b.className = 'text'; b.textContent = h.textContent; b.onclick = () => { const t = [...box.querySelectorAll('h3')].find(x => x.textContent === b.textContent); box.scrollTop = t.offsetTop - box.offsetTop; }; $('jump').append(b); }
  const won = { gold: 0, silver: 0, bronze: 0 }; for (const s of ALL) { const b = store.get(bestKey(s, 'perf'), null), m = b && medalFor(b.v); if (m) won[m]++; }
  $('tally').innerHTML = `<span>${ALL.length} songs</span>` + (won.gold + won.silver + won.bronze ? Object.keys(won).map(m => `<span><em class="${m}"></em>${won[m]} ${m}</span>`).join('') : '<span style="font-weight:400">Win a medal on each one</span>');
}
function choose(s, listen) { song = s; store.set('song', s.id); for (const b of document.querySelectorAll('.song')) b.setAttribute('aria-pressed', b.dataset.id === s.id); showSong(); fetchSong(s).catch(() => {}); if (listen) playPreview(s); }
function showSong() {
  const v = VENUES[song.venue]; document.documentElement.style.setProperty('--track', v.track); World.visit(song.venue, [song.by.split(',')[0], 'Track Master', song.title, song.style]);
  $('bibBy').textContent = song.by; $('bibTitle').textContent = song.title; $('bibFacts').textContent = `${song.style}, ${Math.round(song.bpm)} beats a minute, ${mmss(song.length)}`;
  const e = [...song.shape].map(Number), lo = Math.min(...e), hi = Math.max(...e, lo + 1); $('bibShape').firstElementChild.setAttribute('d', 'M0 20' + e.map((c, i) => `L${(i / (e.length - 1) * 100).toFixed(1)} ${(16 - 15 * (c - lo) / (hi - lo)).toFixed(1)}`).join('') + 'L100 20Z');
  $('drill').hidden = mode !== 'practice'; $('slowTo').value = slowTo; $('part').value = part; $('modeNote').hidden = mode === 'practice';
  $('modeNote').textContent = mode !== 'survival' ? 'The whole song at one speed. A miss costs you the streak, not the run.' : 'Miss once and it’s over. Every lap is faster, with more tiles.';
  const b = store.get(bestKey(), null); $('bestLine').textContent = mode === 'practice' ? 'Not saved' : b ? 'Your best: ' + (mode === 'perf' ? b.v + '%' : b.v + ' tiles') : COARSE ? 'Tap the four lanes' : 'Keys ' + [...keys].join(' ');
  for (const r of document.querySelectorAll('#modes input')) r.checked = r.value === mode; for (const r of document.querySelectorAll('#diffs input')) r.checked = r.value === diff;
}

/* -------------------------------------------------------------- inputs */
addEventListener('keydown', e => {
  const l = keys.indexOf(e.code.replace(/^Key(?=.$)/, '')); if (document.querySelector('dialog[open]')) return;
  if (l >= 0 && !e.ctrlKey && !e.metaKey && state !== 'menu') { e.preventDefault(); if (!e.repeat) { down[l] |= 1; press(l, e.timeStamp || performance.now()); } return; }
  if (e.code === 'Escape') { if (state === 'playing') pause(); else if (state === 'paused') resume(); else if (state === 'result') toMenu(); }
  if (state === 'menu' && !/INPUT|SELECT/.test(e.target.tagName) && (e.code === 'ArrowDown' || e.code === 'ArrowUp')) { e.preventDefault(); const i = (ALL.indexOf(song) + (e.code === 'ArrowDown' ? 1 : -1) + ALL.length) % ALL.length; choose(ALL[i], true); const b = document.querySelector(`.song[data-id="${song.id}"]`); b.scrollIntoView({ block: 'nearest' }); b.focus({ preventScroll: true }); }
  if (state === 'menu' && e.code === 'Enter' && !/BUTTON|A|SELECT/.test(e.target.tagName) || (state === 'menu' && e.code === 'Enter' && e.target.classList.contains('song'))) { e.preventDefault(); start(); }
});
addEventListener('keyup', e => { const l = /^Key.$/.test(e.code) ? keys.indexOf(e.code[3]) : -1; if (l >= 0) down[l] &= ~1; });
const laneOf = x => Math.max(0, Math.min(3, Math.floor((x - V.cx) / laneW + 2)));
cv.addEventListener('pointerdown', e => { if (state !== 'playing') return; e.preventDefault(); const l = laneOf(e.clientX); pointers.set(e.pointerId, l); down[l] += 2; press(l, e.timeStamp || performance.now()); });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { const l = pointers.get(e.pointerId); if (l != null) { pointers.delete(e.pointerId); down[l] = Math.max(0, down[l] - 2); } });
addEventListener('blur', () => { down.fill(0); pointers.clear(); pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); stopPreview(); } });
addEventListener('resize', layout); addEventListener('contextmenu', e => { if (state !== 'menu') e.preventDefault(); });
$('startBtn').onclick = $('againBtn').onclick = start; $('menuBtn').onclick = $('quitBtn').onclick = toMenu; $('pauseBtn').onclick = pause; $('resumeBtn').onclick = resume;
$('modes').onchange = e => { mode = e.target.value; store.set('mode', mode); showSong(); }; $('slowTo').onchange = e => { slowTo = +e.target.value; store.set('slowTo', slowTo); }; $('part').onchange = e => { part = +e.target.value; };
$('diffs').onchange = e => { diff = e.target.value; store.set('diff', diff); drawList(); showSong(); };

/* settings */
function showSettings() { $('vol').value = vol; $('volOut').textContent = vol + '%'; $('keys').value = keys; $('speed').value = speed; $('speedOut').textContent = speed; $('sync').value = sync; $('syncOut').textContent = sync + ' ms'; $('ticks').checked = ticks; $('lite').checked = lite; }
$('settingsBtn').onclick = () => { showSettings(); $('calOut').textContent = ''; $('settings').showModal(); };
$('vol').oninput = e => { vol = +e.target.value; store.set('vol', vol); if (out) out.gain.value = loud(); showSettings(); }; $('keys').onchange = e => { keys = e.target.value; store.set('keys', keys); down.fill(0); showSong(); };
$('speed').oninput = e => { speed = +e.target.value; store.set('speed', speed); showSettings(); }; $('sync').oninput = e => { sync = +e.target.value; store.set('sync', sync); showSettings(); };
$('ticks').onchange = e => { ticks = e.target.checked; store.set('ticks', ticks); }; $('lite').onchange = e => { lite = e.target.checked; store.set('lite', lite); layout(); };
let cal = null;
$('calBtn').addEventListener('pointerdown', () => { if (!cal) return; tick(true); const t = performance.now() / 1000 + offset - outDelay() - cal.t0, n = Math.round(t / .6); if (n >= 0 && n < 16) cal.taps.push((t - n * .6) * 1000); });
$('calBtn').onclick = () => { if (cal) return; stopPreview(); wakeAudio(); cal = { t0: ac.currentTime + .7, taps: [] }; for (let i = 0; i < 16; i++) woodblock(cal.t0 + i * .6, i % 4 ? 900 : 1250, .5); $('calBtn').textContent = 'Tap here'; $('calOut').textContent = 'Tap on every click';
  setTimeout(() => { const t = cal.taps.slice(3).sort((a, b) => a - b); cal = null; $('calBtn').textContent = 'Listen'; if (t.length < 6) { $('calOut').textContent = 'Not enough taps. Try once more.'; return; } sync = Math.max(-150, Math.min(250, Math.round(t[t.length >> 1] / 5) * 5)); store.set('sync', sync); showSettings(); $('calOut').textContent = 'Set.'; }, 11000); };
$('creditsBtn').onclick = () => { const by = {}; for (const s of ALL) (by[s.by] = by[s.by] || []).push(s); $('creditList').innerHTML = ''; for (const k in by) { const h = document.createElement('h3'), p = document.createElement('p'); h.textContent = k; by[k].forEach((s, i) => { const a = document.createElement('a'); a.href = s.from; a.target = '_blank'; a.rel = 'noopener'; a.textContent = s.title; p.append(i ? ', ' : '', a); }); $('creditList').append(h, p); } $('credits').showModal(); };
for (const d of document.querySelectorAll('dialog')) { const open = d.showModal.bind(d); d.showModal = () => { open(); d.scrollTop = 0; }; }
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();

layout(); drawList(); showSong(); document.querySelector('.song[aria-pressed=true]').scrollIntoView({ block: 'center' });
document.fonts && document.fonts.load('800 40px Archivo').then(() => { World.visit(song.venue, [song.by.split(',')[0], 'Track Master', song.title, song.style, '']); });
requestAnimationFrame(frame);
if (BOT || query.has('debug')) window.trackmaster = () => ({ sim(t) { filming = true; run.frozen = t; step(t); return state; }, film(t, dt) { filming = true; run.frozen = t; step(t); const b = beatOf(t), p = (b - LEAD) / lapBeats, e = +chart.energy[Math.floor(Math.max(0, b - LEAD))] / 9 || 0; if (run.wave != null && (run.wave += dt * 1.1) > 1.4) run.wave = null; World.draw({ beat: b, look: look(), mood: .2 + .5 * e + .13 * (multOf(run.streak) - 1), progress: Math.max(0, p), dt, wave: run.wave }); draw(b, dt); if (World.venue.snow) snow(dt); return b < LEAD ? 0 : fileTime(b - LEAD); }, state, run, song, mult: 0, hits: run && run.hits, misses: run && run.misses, total: run && run.total, why: run && run.why, beat: run && beatOf(songNow(performance.now())), quality, ema, clock: ac && ac.currentTime, now: run && songNow(performance.now()), t0: run && run.t0, warp0: warp && warp[0], pad: song.pad, audioLap: run && run.audioLap, lap: run && run.lap });
})();
