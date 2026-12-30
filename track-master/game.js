(() => {
'use strict';
const $ = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
const BOT = query.has('auto');                               // ?auto: a bot plays, nothing is saved
const COARSE = matchMedia('(pointer: coarse)').matches;
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const INK = '#17183b';
const LANES = ['#ffd02b', '#ffffff', '#3dbbff', '#ff77b7'], SHADE = ['#d79a00', '#b9bdd0', '#1580c4', '#cf3f86'];
const DEEP = ['#a86f00', '#8d92ae', '#0c5a94', '#992560'], FACE = ['#ffbe0b', '#eef1fa', '#1ea8f2', '#ff5fa8'], SHINE = ['#ffe27a', '#ffffff', '#86d8ff', '#ffa9d0'];   // side in shade, top, top in the light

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
  if (mode === 'survival') { run.gates.push([base, k ? 'Lap ' + (k + 1) : '']); if (run.best > 5 && run.laid < run.best && run.laid + add.length >= run.best) run.gates.push([add[run.best - run.laid - 1].beat, 'Your best']); }
  run.laid += add.length;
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
  run = { notes: [], sources: [], bot: [0, 0, 0, 0], glow: [0, 0, 0, 0], puffs: [], flyers: [], rings: [], paper: [], bits: [], gates: [], field: [], laid: 0, best: (store.get(bestKey(), null) || { v: 0 }).v, strays: 0, dist: 0, split: [[0, 0], [0, 0], [0, 0], [0, 0]], perfects: 0, place: 0, words: [], offs: [], audioLap: 0, laps: 0, lap: 0, points: 0, hits: 0, misses: 0, streak: 0, bestStreak: 0, total: 0, end: 0, frozen: null, wave: null, called: 0, loop, coach: !BOT && store.get('runs', 0) < 1 };
  if (!loop) { layLap(0); run.laps = 1; run.end = LEAD + lapBeats; run.total = run.notes.length;
    const bar = 4 * (chart.bar || 4), q = i => LEAD + Math.round(lapBeats * i / 4 / bar) * bar; run.gates = [[LEAD, ''], [q(1), 'One quarter'], [q(2), 'Halfway'], [q(3), 'Last stretch'], [run.end, 'Finish']];
    if (mode === 'perf') run.field = lineUp(run.total); }
  run.t0 = ac.currentTime + .25; tick(true); state = 'playing';
  const b = beatLen(0); for (let i = 0; i < 4; i++) woodblock(run.t0 + i * b, i % 2 ? 900 : 1200); gun(run.t0 + LEAD * b);
  document.activeElement && document.activeElement.blur && document.activeElement.blur();
  for (const id of ['menu', 'result', 'paused']) $(id).hidden = true; $('hud').hidden = false;
  $('place').hidden = !run.field.length; race(0); scoreboard(); clearInterval(pumpId); pumpId = setInterval(pump, 40); pump();
}
const quarterOf = n => Math.max(0, Math.min(3, Math.floor(4 * (n.beat - LEAD) / lapBeats)));
function hit(n, late) {                                      // late: seconds, negative when early
  const a = Math.abs(late), before = multOf(run.streak);
  n.state = n.hold ? 2 : 1; run.hits++; run.streak++; run.bestStreak = Math.max(run.bestStreak, run.streak); run.points += (a < .045 ? 100 : a < .09 ? 75 : 50) * before;
  const part4 = run.split[quarterOf(n)]; part4[0]++; part4[1]++; run.dist += a < .045 ? 1 : a < .09 ? .75 : .5; if (a < .045) run.perfects++;
  if (!BOT) run.offs.push(late * 1000); run.bot[n.lane] = BOT && n.hold ? 1 : 0;
  run.glow[n.lane] = 1; chalk(n.lane, 7); if (rich()) run.rings.push({ lane: n.lane, t: 0, good: a < .045 }); if (rich() && !CALM) shatter(n.lane); else if (!lite && !CALM && !n.hold) run.flyers.push({ lane: n.lane, t: 0, spin: (Math.random() - .5) * 5, dx: (Math.random() - .5) * 90 });
  say(n.lane, a < .045 ? 'Perfect' : late < 0 ? 'Early' : 'Late', a < .045);
  if (ticks) woodblock(ac.currentTime, 1700, .16);
  const m = multOf(run.streak); if (mode !== 'survival' && m > before) { call('Times ' + ['two', 'three', 'four'][m - 2]); run.wave = -.2; }
  if (mode === 'survival' && run.hits % 100 === 0) { call(run.hits + ' tiles'); run.wave = -.2; }
  scoreboard();
}
// A few stray taps are free. After that each one counts against you, so hitting every key at once is no way to win.
const spare = () => Math.max(5, Math.round((run.total || 100) * .04));
const accuracy = of => run.hits / Math.max(1, of + Math.max(0, run.strays - spare()));

/* the race: seven regulars. Each can hold a level, has good days and bad days, and gets a head start you have to run down. */
const CAST = [
  { name: 'Big Dennis', hold: .42, vest: '#e2513a', trim: '#ffffff', skin: '#e9b58c', hair: '#8a4b2a', wide: 1.4, band: '#ffd02b' },
  { name: 'Kevin from Accounts', short: 'Kevin', hold: .53, vest: '#dfe6f2', sleeve: '#dfe6f2', trim: '#39415f', leg: '#39415f', skin: '#f2c9a4', hair: '#5b3a22', bag: '#7a4a2b', shoe: '#1c1420' },
  { name: 'The Banana', hold: .62, vest: '#ffd83a', trim: '#e0a800', skin: '#ffd83a', hair: '#6b4a12', leg: '#f4c7a0', shape: 'banana' },
  { name: 'Terry (postman)', short: 'Terry', hold: .70, vest: '#c4302b', sleeve: '#c4302b', trim: '#23285e', skin: '#8d5a3a', hair: '#1c1420', cap: '#23285e', sack: '#d9c49a' },
  { name: 'Biscuit', hold: .77, shape: 'dog', vest: '#d9934a', trim: '#fff3e0' },
  { name: 'Nan', hold: .82, vest: '#b48bd0', sleeve: '#b48bd0', trim: '#6b4a8c', skin: '#f4d3b4', hair: '#dfe1ea', bun: true, skirt: '#6b4a8c', shoe: '#ffffff' },
  { name: 'Colette', hold: .88, vest: '#17183b', trim: '#ffd02b', skin: '#6b4430', hair: '#20161c', tail: true, shoe: '#ffd02b' },
];
const known = c => c.short || c.name;
const dice = (text, n = 0) => { let h = 2166136261 ^ n * 7919; for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); h = Math.imul(h ^ h >>> 15, 2246822507); return ((h ^ h >>> 13) >>> 0) / 4294967296; };   // the same answer for the same song, always
function lineUp(total) {
  const ease = { easy: .08, normal: .03, hard: 0 }[diff], caught = [.07, .17, .29, .42, .55, .68, .82];   // caught: how far in a perfect run draws level
  const field = CAST.map((c, id) => ({ id, c, f: Math.min(.9, c.hold - ease + (dice(song.id, id) - .5) * .3), u: 2.55 + (id * 3 % 7) * .11, no: 11 + id * 13 % 80, off: id * .37 % 1, d: null, ahead: true }));
  [...field].sort((a, b) => a.f - b.f).forEach((r, i) => { r.lead = (1 - r.f) * total * caught[i] / (1 - caught[i]); }); return field;
}
let tellId = 0;
function tell(text) { const e = $('place').lastElementChild; e.textContent = text; clearTimeout(tellId); tellId = setTimeout(() => { e.textContent = 'of 8'; }, 1700); }
function race(dt, beat = 0) {
  if (!run || !run.field.length) return; const judged = run.hits + run.misses, p = Math.min(1, judged / run.total); let ahead = 0;
  for (const r of run.field) { const g = r.f * judged + r.lead * (1 - p) + (p < 1 ? Math.sin(beat * .17 + r.off * 40) * .5 : 0) - run.dist, was = r.ahead; r.ahead = p < 1 ? g > (was ? -.4 : .9) : g > 0; if (r.ahead) ahead++;
    if (was !== r.ahead && run.place) tell(was ? 'past ' + known(r.c) : known(r.c) + ' passed you');
    const to = g >= 0 ? .05 + 1.3 * g / (g + 16) : g * .045; r.d = r.d == null ? to : r.d + (to - r.d) * Math.min(1, dt * 1.6); }
  const place = ahead + 1; if (place === run.place) return; const was = run.place; run.place = place; $('place').firstElementChild.textContent = nth(place);
  if (was && !CALM) $('place').animate([{ transform: `scale(${place < was ? 1.45 : .85})` }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
  if (was && place === 1 && !run.led) { run.led = true; call('In the lead'); run.wave = -.2; clap(.35); }
}
function slip(lane, word) { if (run.streak >= 10) duck(); run.streak = 0; if (word) say(lane, word, false); scoreboard(); }
function fall(why, lane, now) { run.frozen = now; run.why = why; run.fallLane = lane; state = 'ending'; clearInterval(pumpId); if (navigator.vibrate) try { navigator.vibrate(90); } catch (e) {}
  const s = run.sources[run.sources.length - 1]; if (s) try { s.playbackRate.linearRampToValueAtTime(.05, ac.currentTime + .55); } catch (e) {} closeBus(.6); setTimeout(showResult, 900); }
function step(now) {
  const beat = beatOf(now), surv = mode === 'survival';
  const calls = [[0, 'On your marks'], [2, 'Set']]; while (run.called < 2 && beat >= calls[run.called][0]) call(calls[run.called++][1]);
  if (run.loop) while (LEAD + run.laps * lapBeats < beat + look() * 1.5 + 4) layLap(run.laps++);
  else if (beat >= run.end + 2 && !run.notes.some(n => n.state === 2)) { run.frozen = now; state = 'ending'; clearInterval(pumpId); const a = run.hits / run.total; clap(a >= .75 ? .9 : .4); run.wave = -.2; race(1); if (a >= .75 && rich() && !CALM) for (let i = 0; i < 70; i++) scrap(Math.random() * W, V.vanY * Math.random() * .8); setTimeout(showResult, 700); return; }
  const lap = Math.max(0, Math.floor((beat - LEAD) / lapBeats)); if (run.loop && lap !== run.lap) { run.lap = lap; call(surv ? 'Lap ' + (lap + 1) : 'And again'); run.wave = -.2; scoreboard(); }
  for (const n of run.notes) {
    if (n.state === 0) {
      if (BOT) { if (now >= n.time) hit(n, 0); else break; }
      else if (now > n.time + windowOf(n)) { n.state = 3; if (surv) return fall('missed', n.lane, now); run.misses++; run.split[quarterOf(n)][1]++; slip(n.lane, 'Missed'); }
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
  if (mode === 'survival') fall('stray', lane, t); else { if (++run.strays > spare()) run.dist = Math.max(0, run.dist - .3); if (run.streak) slip(lane, ''); }
}

/* ------------------------------------------------------------- drawing */
const cv = $('play'), g = cv.getContext('2d'), V = World.view, K = World.DEPTH;
let W, H, dpr, laneW, back = -.2, quality = 0, slow = 0, ema = 16;
const look = () => Math.max(2.5, (2.75 - speed * .19) * (chart ? chart.bpm / 60 : 2));    // beats of track in view
function layout() {
  W = innerWidth; H = innerHeight; const caps = COARSE ? [1.75, 1.4, 1.1, .9] : [2, 1.5, 1.2, 1], ratio = window.devicePixelRatio || 1;
  dpr = Math.min(ratio, lite ? 1.1 : caps[quality]); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const tall = H > W, road = Math.min(W * (tall ? .92 : .8), 680, tall || !COARSE ? H * .86 : 1e4); laneW = road / 4;
  World.resize(W, H, Math.min(ratio, lite ? .75 : COARSE ? [1.25, 1, .8, .66][quality] : [1.5, 1.25, 1, .8][quality]), { cx: W / 2, hitY: H * (tall ? .8 : .8), vanY: H * (tall ? .33 : .37), lane: laneW }, !lite && quality < 1);
  back = ((V.hitY - V.vanY) / (H + 60 - V.vanY) - 1) / K;
}
const rich = () => !lite && quality < 1;                      // the extra touches go first when a phone can't keep up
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
function shatter(lane) { const x = V.cx + (lane - 1.5) * laneW, y = V.hitY - laneW * .13; for (let i = 0; i < 7; i++) { const a = Math.random() * 6.3, r = laneW * (.09 + Math.random() * .11);
  run.bits.push({ x: x + (i / 6 - .5) * laneW * .7, y: y + (Math.random() - .5) * laneW * .2, vx: (i / 6 - .5) * 520 + (Math.random() - .5) * 120, vy: -190 - Math.random() * 300, a, spin: (Math.random() - .5) * 16, r, c: [FACE, SHINE, SHADE][i % 3][lane], pts: [0, 1, 2, i % 2 ? 3 : 2].map(k => k * 1.7 + Math.random() * .6), t: 0 }); } }
function scrap(x, y) { run.paper.push({ x, y, vx: (Math.random() - .5) * 50, vy: 60 + Math.random() * 90, a: Math.random() * 6, w: 5 + Math.random() * 6, c: World.venue.crowd[Math.floor(Math.random() * 4)], t: 0 }); }

// A runner seen from behind. The stride is tied to the beat: one step a beat.
function runner(u, d, r, beat) {
  const c = r.c, [x, y, s] = P(u, d), h = laneW * (c.shape === 'dog' ? 1.15 : 1.5) * s; if (h < 7 || x < -h || x > W + h) return; const small = h < 34, ph = (beat + r.off * .12) * Math.PI, lean = (P(u, d + .12)[0] - x) / h * .1, up = Math.abs(Math.sin(ph)) * (c.shape === 'dog' ? .08 : .035), F = c.wide || 1;
  g.fillStyle = 'rgba(15,12,40,.3)'; g.beginPath(); g.ellipse(x - h * .06, y, h * .2 * F, h * .035, 0, 0, 7); g.fill();
  const X = (a, b) => x + (a * F + lean * b) * h, Y = b => y - (b + up) * h, limb = (q, wd, ...p) => { g.strokeStyle = q; g.lineWidth = wd * h; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(X(p[i], p[i + 1]), Y(p[i + 1])); g.stroke(); };
  const blob = (q, a, b, rx, ry, t = 0) => { for (const ink of small ? [0] : [1, 0]) { g.fillStyle = ink ? INK : q; g.beginPath(); g.ellipse(X(a, b), Y(b), (rx * F + ink * .013) * h, (ry + ink * .013) * h, t, 0, 7); g.fill(); } };
  const shape = (q, ...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(X(p[i], p[i + 1]), Y(p[i + 1])); g.closePath(); if (!small) { g.strokeStyle = INK; g.lineWidth = h * .026; g.stroke(); } g.fillStyle = q; g.fill(); };
  g.lineCap = g.lineJoin = 'round';
  if (c.shape === 'dog') {                                      // Biscuit
    const w = Math.sin(ph) * .05; for (const ink of small ? [0] : [.026, 0]) for (const k of [-1, 1]) limb(ink ? INK : c.trim, .07 + ink, k * .1, .3, k * .12, .04 - Math.abs(w) + (k > 0 ? w : -w));
    blob(c.vest, 0, .52, .13, .12); for (const k of [-1, 1]) blob('#a8672c', k * .13, .53 + w * .5, .045, .1, k * -.5); blob(c.vest, 0, .33, .17, .17); g.fillStyle = c.trim; g.beginPath(); g.ellipse(X(0, .25), Y(.25), h * .075, h * .085, 0, 0, 7); g.fill();
    const t = Math.sin(ph * 2) * .13; for (const ink of small ? [0] : [.026, 0]) limb(ink ? INK : c.vest, .055 + ink, 0, .4, t * .5, .54, t, .66); blob('#e2513a', 0, .435, .11, .022); return;
  }
  const leg = c.leg || c.skin, parts = [];
  for (const k of [-1, 1]) { const w = Math.sin(ph) * k, lift = Math.max(0, w), arm = -w, foot = k * (.075 - lift * .02);
    parts.push([leg, .062, k * .068, .47, k * .078, .26 + lift * .05, foot, .05 + lift * .23]); parts.push([c.shoe || c.trim, .07, foot, .045 + lift * .24, foot + k * .01, .035 + lift * .2]);
    parts.push([c.sleeve || c.skin, .05, k * .15, .77, k * (.215 + .02 * arm), .62, k * (.17 - .03 * arm), .64 + arm * .1]); if (c.sleeve) parts.push([c.skin, .046, k * (.17 - .03 * arm), .64 + arm * .1, k * (.167 - .03 * arm), .645 + arm * .1]); }
  if (!small) for (const [, wd, ...p] of parts) limb(INK, wd + .026, ...p); for (const [q, wd, ...p] of parts) limb(q, wd, ...p);
  if (c.shape === 'banana') { const b = Math.sin(ph) * .015; for (const ink of small ? [0] : [1, 0]) { const o = ink * .014; g.fillStyle = ink ? INK : c.vest; g.beginPath(); g.moveTo(X(-.03 + b, 1.13 + o), Y(1.13 + o)); g.quadraticCurveTo(X(-.2 - o, .95), Y(.95), X(-.17 - o, .62), Y(.62)); g.quadraticCurveTo(X(-.14 - o, .4), Y(.4), X(.02, .36 - o), Y(.36 - o)); g.quadraticCurveTo(X(.17 + o, .42), Y(.42), X(.16 + o, .66), Y(.66)); g.quadraticCurveTo(X(.15 + o, .95), Y(.95), X(.05 + b, 1.13 + o), Y(1.13 + o)); g.closePath(); g.fill(); }
    limb(c.trim, .018, .01, 1.06, -.05, .8, -.02, .42); limb(c.trim, .014, .04, 1.04, .09, .75, .06, .45); limb(c.hair, .055, 0, 1.12, .015, 1.17); return; }
  shape(c.vest, -.15, .815, .15, .815, .105, .53, .125, .41, -.125, .41, -.105, .53);
  if (c.skirt) shape(c.skirt, -.11, .54, .11, .54, .17 + Math.sin(ph) * .015, .3, -.17 + Math.sin(ph) * .015, .3); else { g.fillStyle = c.trim; g.beginPath(); for (const [a, b] of [[-.107, .53], [.107, .53], [.125, .41], [-.125, .41]]) g.lineTo(X(a, b), Y(b)); g.fill(); }
  if (c.sack) { limb(c.sack, .03, -.13, .8, .1, .55); shape(c.sack, .03, .62, .2, .6, .21, .42, .05, .42); }
  else if (!small) { g.fillStyle = '#fff'; g.fillRect(X(-.075 / F, .67), Y(.735), h * .15, h * .125); if (h > 60) { g.fillStyle = INK; g.font = `850 ${Math.round(h * .1)}px Archivo, Arial Black, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(r.no, X(0, .67), Y(.668)); } }
  if (c.bag) { const by = .5 - Math.sin(ph) * .05; shape(c.bag, .13, by, .33, by, .33, by - .15, .13, by - .15); limb(INK, .02, .2, by + .005, .2, by + .035, .26, by + .035, .26, by + .005); }
  limb(c.skin, .06, 0, .82, 0, .87); blob(c.skin, 0, .92, .075 / F, .075); const hx = X(0, .92), hy = Y(.92); g.fillStyle = c.hair; g.beginPath(); g.arc(hx, hy - h * .008, h * .076, Math.PI * .92, Math.PI * 2.08); g.fill();
  if (c.bun) blob(c.hair, 0, 1.0, .042, .04); if (c.tail) for (const ink of small ? [0] : [.02, 0]) limb(ink ? INK : c.hair, .045 + ink, 0, .95, .06 * Math.sin(ph), .85, .09 * Math.sin(ph), .76);
  if (c.band) { g.fillStyle = c.band; g.fillRect(hx - h * .077, hy - h * .022, h * .154, h * .03); }
  if (c.cap) { g.fillStyle = c.cap; g.beginPath(); g.arc(hx, hy - h * .012, h * .082, Math.PI, 0); g.fill(); g.fillRect(hx - h * .082, hy - h * .014, h * .164, h * .022); }
}
// An arch over the track. Its beam sits just above eye level, so however near it gets it never covers the lanes.
const signs = {};
function sign(text) { const id = text + World.venue.track; if (signs[id]) return signs[id]; const c = Object.assign(document.createElement('canvas'), { width: 1360, height: 150 }), k = c.getContext('2d'), v = World.venue;
  k.fillStyle = INK; k.beginPath(); k.roundRect(0, 0, 1360, 150, 34); k.fill(); k.fillStyle = v.track; k.beginPath(); k.roundRect(9, 9, 1342, 132, 27); k.fill(); k.save(); k.clip(); k.fillStyle = 'rgba(255,255,255,.2)'; k.fillRect(0, 9, 1360, 30); k.fillStyle = 'rgba(15,12,40,.2)'; k.fillRect(0, 112, 1360, 40);
  for (let r = 0; r < 4; r++) for (let i = 0; i < (text ? 6 : 19); i++) for (const x of text ? [70 + i * 33, 1092 + i * 33] : [53 + i * 66, 86 + i * 66]) { k.fillStyle = ((text ? i : (x - 53) / 33) + r) % 2 ? '#fff' : INK; k.fillRect(x, 9 + r * 33, 33, 33); } k.restore();
  k.fillStyle = '#fff'; k.font = '900 104px Archivo, Arial Black, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(text, 680, 82, 760); return signs[id] = c; }
function gate(d, text) {
  const A = P(-3.72, d), B = P(3.72, d), top = (V.hitY - V.vanY) * 1.07, thick = laneW * .7; g.globalAlpha = Math.min(1, (1.6 - d) * 4);
  for (const [x, y, s] of [A, B]) { const w = laneW * .3 * s, h = (top + thick * .5) * s; g.fillStyle = INK; g.fillRect(x - w / 2 - 2.5 * s, y - h, w + 5 * s, h + 2 * s); g.fillStyle = World.venue.track; g.fillRect(x - w / 2, y - h, w, h); g.fillStyle = 'rgba(255,255,255,.24)'; g.fillRect(x + w * .12, y - h, w * .22, h); g.fillStyle = '#fff'; for (let i = 1; i < 5; i++) g.fillRect(x - w / 2, y - h * i / 5, w, h * .07); }
  const e = laneW * .22, ax = A[0] - e * A[2], ay = A[1] - (top + thick) * A[2], bx = B[0] + e * B[2], by = B[1] - (top + thick) * B[2], t = thick * (A[2] + B[2]) / 2;
  g.save(); g.transform((bx - ax) / 1360, (by - ay) / 1360, 0, t / 150, ax, ay); g.drawImage(sign(text), 0, 0); g.restore(); g.globalAlpha = 1;
}
function say(lane, s, good) { run.words = run.words.filter(w => w.lane !== lane); run.words.push({ lane, s, good, t: 0 }); }

function draw(beat, dt) {
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  if (state === 'menu') { if (rich()) for (let i = 6; i >= 0; i--) runner([-1.5, .5, 1.5, -.5, -1.5, .5, 1.5][i], .1 + i * .13 + Math.sin(beat * .11 + i * 2) * .04, { c: CAST[[5, 2, 4, 1, 0, 3, 6][i]], no: 11 + i * 13 % 80, off: i * .37 % 1 }, beat * 2); return; }
  if (!run || !chart) return; race(dt, beat);
  const L = look(), dB = b => (b - beat) / L; g.lineJoin = 'round';
  // finish line and keys
  for (let r = 0; r < 2; r++) for (let i = 0; i < 24; i++) { slab(-2 + i / 6, -2 + (i + 1) / 6, r ? 0 : .026, r ? -.026 : 0, 0); g.fillStyle = (i + r) % 2 ? '#fff' : INK; g.fill(); }
  if (state === 'playing') { const f = beat - Math.floor(beat), one = (Math.floor(beat) - LEAD) % (chart.bar || 4) === 0, a = Math.exp(-f * 5) * (one ? .95 : .5) * (CALM ? .4 : 1);   // the line beats with the song, hardest on one
    if (a > .04) { g.globalAlpha = a; g.fillStyle = '#ffd02b'; for (const [q, r] of [[.026, .042], [-.042, -.026]]) { slab(-2.1, 2.1, r, q, 0); g.fill(); } g.globalAlpha = 1; } }
  for (let l = 0; l < 4; l++) {
    const on = held(l), f = Math.max(run.glow[l], on ? .55 : 0), bad = state === 'ending' && run.fallLane === l;
    if (f > .02 || bad) { if (rich() && !bad) { const y0 = P(l - 1.5, -.02)[1], y1 = P(l - 1.5, .62)[1], q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, LANES[l]); q.addColorStop(1, LANES[l] + '00'); ribbon(l, -.14, .62, .49); g.globalAlpha = f * .72; g.fillStyle = q; }
      else { ribbon(l, -.14, on ? .5 : .25, .5); g.globalAlpha = bad ? .85 : f * .5; g.fillStyle = bad ? INK : LANES[l]; } g.fill(); g.globalAlpha = 1; }
    if (!COARSE) { const [x, y] = P(l - 1.5, -.088); g.save(); g.translate(x, Math.min(H - laneW * .15 - 4, y)); g.scale(1, .72); g.font = `900 ${Math.round(laneW * .42)}px Archivo, Arial Black, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = World.venue.line; g.fillText(keys[l], 0, 0); g.restore(); }
    run.glow[l] *= Math.exp(-dt * 9);
  }
  for (const r of run.rings) { r.t += dt; const p = Math.min(1, r.t / .32), e = 1 - (1 - p) * (1 - p), [x, y] = P(r.lane - 1.5, 0); g.globalAlpha = 1 - p; g.strokeStyle = r.good ? '#ffffff' : LANES[r.lane]; g.lineWidth = laneW * .09 * (1 - p) + 1; g.beginPath(); g.ellipse(x, y, laneW * (.35 + .6 * e), laneW * (.35 + .6 * e) * .42, 0, 0, 7); g.stroke(); } run.rings = run.rings.filter(r => r.t < .32); g.globalAlpha = 1;
  if (rich()) {                                                 // arches and the other runners, far ones first
    const far = []; for (const [b, text] of run.gates) { const d = dB(b); if (d > -.2 && d < 1.6) far.push([d, text]); } if (state !== 'result') for (const r of run.field) if (r.d > -.2) far.push([r.d, null, r]);
    far.sort((a, b) => b[0] - a[0]); for (const [d, text, r] of far) if (r) runner(r.u, d, r, beat); else gate(d, text);
  }
  // tiles, far ones first
  const TH = .034, up = laneW * .13, seen = []; for (const n of run.notes) { if (n.beat - beat > L * 1.6) break; if (n.state !== 1) seen.push(n); }
  for (let i = seen.length - 1; i >= 0; i--) {
    const n = seen[i], miss = n.state === 3; let d = n.state === 2 ? 0 : dB(n.beat); const e = dB(n.endBeat), u = n.lane - 1.5, far = Math.min(1, (1.6 - d) * 4);
    if (Math.max(d, e) < back + .04 || far <= 0) continue; d = Math.max(d, back + .04);
    g.globalAlpha = far * (miss ? .35 : 1); const s = P(u, d)[2], lw = Math.max(.8, 3 * s);
    if (n.hold && e > d) { ribbon(n.lane, d, Math.min(e, 1.6), .25); g.fillStyle = SHADE[n.lane]; g.fill(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
      if (!lite) { g.fillStyle = n.state === 2 && rich() ? '#ffffff' : LANES[n.lane]; for (let b = Math.ceil(n.beat * 2) / 2; b < n.endBeat; b += .5) { const q = dB(b); if (q > d && q < 1.4) { ribbon(n.lane, q, Math.min(q + .24 / L, e), .2); g.fill(); } } } else { ribbon(n.lane, d, Math.min(e, 1.6), .12); g.fillStyle = LANES[n.lane]; g.fill(); } }
    if (n.pair && n.state === 0) { const a = Math.min(n.lane, n.pair.lane) - 1.5, b = Math.max(n.lane, n.pair.lane) - 1.5; g.strokeStyle = INK; g.lineWidth = 9 * s; g.beginPath(); const A = P(a, d), B = P(b, d); g.moveTo(A[0], A[1] - up * s * .5); g.lineTo(B[0], B[1] - up * s * .5); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 4 * s; g.stroke(); }
    const l = u - .41, r = u + .41;
    slab(l + .02, r + .05, d + TH, d - TH * 1.25, 0, 9); g.fillStyle = 'rgba(15,12,40,.32)'; g.fill();
    const layers = Math.max(1, Math.ceil(up * s / 2.5)); g.strokeStyle = INK; g.lineWidth = lw * 2; g.fillStyle = SHADE[n.lane];   // a solid block: outline every layer, then fill every layer
    for (let k = 0; k <= layers; k++) { slab(l, r, d + TH, d - TH, up * k / layers, 9); g.stroke(); }
    for (let k = 0; k < layers; k++) { slab(l, r, d + TH, d - TH, up * k / layers, 9); g.fillStyle = rich() && k < layers * .45 ? DEEP[n.lane] : SHADE[n.lane]; g.fill(); } g.lineWidth = lw;
    slab(l, r, d + TH, d - TH, up, 9); g.fillStyle = rich() ? FACE[n.lane] : LANES[n.lane]; g.fill(); g.stroke();
    if (rich() && s > .22) {                                    // light on the top face, and a glint in the corner
      slab(l + .045, r - .045, d + TH * .8, d - TH * .42, up, 7); g.fillStyle = SHINE[n.lane]; g.fill();
      slab(l + .075, r - .075, d + TH * .45, d - TH * .66, up, 7); g.fillStyle = FACE[n.lane]; g.fill();
      if (s > .4) { slab(r - .3, r - .1, d + TH * .3, d + TH * .02, up, 3); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill(); slab(r - .4, r - .345, d + TH * .3, d + TH * .02, up, 2); g.fill(); }
    }
  }
  g.globalAlpha = 1;
  if (rich() && !CALM && multOf(run.streak) === 4 && mode !== 'survival' && state === 'playing' && run.paper.length < 44 && Math.random() < dt * 26) { const side = Math.random() < .5 ? -1 : 1; scrap(W / 2 + side * W * (.16 + Math.random() * .34), V.vanY * (.25 + Math.random() * .4)); }
  for (const b of run.bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 1100 * dt; b.a += b.spin * dt; g.globalAlpha = Math.min(1, (.5 - b.t) * 5); g.beginPath(); for (const q of b.pts) g.lineTo(b.x + Math.cos(b.a + q) * b.r, b.y + Math.sin(b.a + q) * b.r * .8); g.closePath(); g.fillStyle = b.c; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); } run.bits = run.bits.filter(b => b.t < .5); g.globalAlpha = 1;
  for (const p of run.paper) { p.t += dt; p.x += (p.vx + Math.sin(p.t * 4 + p.a) * 40) * dt; p.y += p.vy * dt; const c = Math.cos(p.a), s = Math.sin(p.a), k = Math.cos(p.t * 7 + p.a) * dpr; g.globalAlpha = Math.min(1, (2.6 - p.t) * 2); g.setTransform(c * dpr, s * dpr, -s * k, c * k, p.x * dpr, p.y * dpr); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.w * .35, p.w, p.w * .7); } run.paper = run.paper.filter(p => p.t < 2.6); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1;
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
function weather(dt) { if (lite) return; if (World.venue.snow) snow(dt); else if (rich() && !CALM && AIR[World.venue.back]) air(dt, AIR[World.venue.back]); }
function snow(dt) { g.fillStyle = '#fff'; for (const f of flakes) { f[1] += f[3] * dt * 1.6; f[0] += Math.sin(f[1] * 9 + f[2]) * dt * .02; if (f[1] > 1) { f[1] = -.02; f[0] = Math.random(); } g.globalAlpha = .9; g.beginPath(); g.arc(f[0] * W, f[1] * H, f[2], 0, 7); g.fill(); } g.globalAlpha = 1; }

// What's in the air at each stadium. A couple of dozen small shapes at most.
const AIR = { hills: 'petal', chimneys: 'leaf', volcano: 'ember', camp: 'firefly', reef: 'bubble', mesas: 'dust', cranes: 'gull', pier: 'gull', city: 'firefly', poplars: 'petal' };
const specks = Array.from({ length: 24 }, (_, i) => ({ x: Math.random(), y: Math.random(), z: .4 + Math.random() * .6, a: Math.random() * 6, i }));
function air(dt, kind) {
  const T = performance.now() / 1000;
  for (const p of specks) { if (kind === 'gull' && p.i > 5) break; const S = p.z * Math.min(W, 1100) / 1100 + .35; let x = p.x * W, y = p.y * H; g.globalAlpha = .9;
    if (kind === 'petal' || kind === 'leaf') { p.y += dt * .07 * p.z; p.x += dt * (.02 + .03 * Math.sin(T + p.a)); g.fillStyle = kind === 'leaf' ? ['#e07b2a', '#c4482b', '#ffc04a'][p.i % 3] : World.venue.back === 'hills' ? ['#ffd3df', '#ffffff', '#f7a8c0'][p.i % 3] : '#ffffff'; g.beginPath(); g.ellipse(x, y, (kind === 'leaf' ? 8 : 6) * S, 3.6 * S * (.3 + .7 * Math.abs(Math.sin(T * 2 + p.a))), p.a + T * .8, 0, 7); g.fill(); }
    else if (kind === 'ember' || kind === 'firefly') { const fly = kind === 'firefly'; p.y -= dt * (fly ? .012 : .1) * p.z; p.x += dt * .03 * Math.sin(T * 1.3 + p.a); const b = .35 + .65 * Math.abs(Math.sin(T * (fly ? 1.1 : 5) + p.a)); g.globalAlpha = b * .28; g.fillStyle = fly ? '#ffe27a' : '#ff8a3a'; g.beginPath(); g.arc(x, y, 8 * S, 0, 7); g.fill(); g.globalAlpha = b; g.fillStyle = fly ? '#fff6c4' : '#ffd08a'; g.beginPath(); g.arc(x, y, 2.6 * S, 0, 7); g.fill(); }
    else if (kind === 'bubble') { p.y -= dt * .09 * p.z; p.x += dt * .015 * Math.sin(T * 2 + p.a); const r = (4 + p.i % 5 * 2) * S; g.globalAlpha = .7; g.strokeStyle = '#eaffff'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + r * .35, y - r * .35, r * .22, 0, 7); g.fill(); }
    else if (kind === 'dust') { p.x += dt * .16 * p.z; y = V.vanY + p.y * (H - V.vanY); g.globalAlpha = .3; g.strokeStyle = '#fff3d0'; g.lineWidth = 2 * S; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 34 * S, y + 2); g.stroke(); }
    else { p.x += dt * .028 * p.z; y = V.vanY * (.1 + p.y * .36); const f = Math.sin(T * 5 * p.z + p.a) * 5 * S, r = 13 * S; g.strokeStyle = '#ffffff'; g.lineWidth = 3 * S; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - r, y - f); g.quadraticCurveTo(x - r * .4, y - 5 * S - f * .4, x, y); g.quadraticCurveTo(x + r * .4, y - 5 * S - f * .4, x + r, y - f); g.stroke(); }
    if (p.y > 1.03) p.y = -.03; if (p.y < -.03) p.y = 1.03; if (p.x > 1.06) p.x = -.05; if (p.x < -.06) p.x = 1.05; }
  g.globalAlpha = 1;
}
const heat = () => run && state === 'playing' && !CALM ? (multOf(run.streak) - 1) / 3 : 0;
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
  World.draw({ beat, bar: chart && chart.bar, look: L, mood, progress, dt, wave: run && run.wave, heat: heat() });
  draw(beat, dt); weather(dt);
  if (state === 'playing') { ema += (dt * 1000 - ema) * .05; slow = ema > 21 ? slow + dt : 0; if (slow > 1.5 && quality < 3) { quality++; slow = 0; ema = 16; layout(); } }
}

/* ---------------------------------------------------------- scoreboard */
const FONT = { 0: '0E1113151911 0E'.replace(' ', ''), 1: '040C040404040E', 2: '0E11010204081F', 3: '1F02040201110E', 4: '02060A121F0202', 5: '1F101E0101110E', 6: '0608101E11110E', 7: '1F010204080808', 8: '0E11110E11110E', 9: '0E11110F01020C' };
const dots = $('digits').getContext('2d'); let shown = '';
function bulbs(n) { const s = String(n).padStart(6, ' '); if (s === shown) return; shown = s; const c = dots, step = 11; c.clearRect(0, 0, 400, 92);
  for (let i = 0; i < 6; i++) for (let y = 0; y < 7; y++) { const row = s[i] === ' ' ? 0 : parseInt(FONT[s[i]].substr(y * 2, 2), 16); for (let x = 0; x < 5; x++) { c.fillStyle = row >> (4 - x) & 1 ? '#ffc42e' : '#2b2d5c'; c.beginPath(); c.arc(8 + (i * 6 + x) * step + 3, 9 + y * 12.3, 4.7, 0, 7); c.fill(); } } }
function scoreboard() { const perf = mode !== 'survival', judged = run.hits + run.misses; bulbs(perf ? run.points : run.hits);
  const [l, r] = perf ? [`${run.streak} in a row, ×${multOf(run.streak)}`, (judged ? Math.round(100 * accuracy(judged)) : 100) + '%'] : [`Lap ${run.lap + 1}`, `${Math.round(chart.bpm * rate(run.lap))} bpm`]; $('boardLine').children[0].textContent = l; $('boardLine').children[1].textContent = r; }
let callAnim = null;
function call(s) { const e = $('call'); e.textContent = s; if (callAnim) callAnim.cancel(); callAnim = e.animate([{ opacity: 1, transform: CALM ? 'none' : 'scale(1.12)' }, { opacity: 1, transform: 'none', offset: .12 }, { opacity: 1, offset: .75 }, { opacity: 0 }], { duration: 950 }); }

/* --------------------------------------------------------------- pages */
const MEDALS = { gold: ['Gold', '#eeb111', '#b98000'], silver: ['Silver', '#b4bac6', '#7f8797'], bronze: ['Bronze', '#c67c3a', '#8d5020'] };
const medalFor = a => a >= 95 ? 'gold' : a >= 88 ? 'silver' : a >= 75 ? 'bronze' : '';
const bestKey = (s = song, m = mode, d = diff) => `best.${s.id}.${m}.${d}`;
const mmss = t => Math.floor(t / 60) + ':' + String(Math.round(t % 60)).padStart(2, '0');
function showResult() {
  if (state !== 'ending') return; state = 'result'; const perf = mode !== 'survival', drill = mode === 'practice', old = drill ? null : store.get(bestKey(), null); $('hud').hidden = true;
  $('resTop').textContent = (drill ? 'Practice: ' : '') + song.title; const acc = perf ? Math.floor(1000 * accuracy(run.total)) / 10 : 0, value = perf ? acc : run.hits, better = !BOT && !drill && value > 0 && (!old || value > old.v || (value === old.v && run.points > old.p)); if (better) store.set(bestKey(), { v: value, p: run.points });
  const name = { easy: 'Easy', normal: 'Normal', hard: 'Hard' }[diff], m = perf && !drill ? medalFor(acc) : '';
  $('resBig').textContent = perf ? (acc === 100 ? '100' : acc.toFixed(1)) + '%' : run.hits; $('resUnit').textContent = (perf ? `${run.points.toLocaleString('en-US')} points` : run.hits === 1 ? 'tile' : 'tiles') + (better ? (old ? ', your best yet' : ', your first finish') : '');
  $('medal').innerHTML = m ? `<svg viewBox="0 0 100 130" role="img" aria-label="${MEDALS[m][0]} medal"><path d="M22 0h22l16 46-14 12z" fill="var(--track)"/><path d="M78 0H56L40 46l14 12z" fill="${INK}"/><circle cx="50" cy="88" r="38" fill="${MEDALS[m][1]}" stroke="${INK}" stroke-width="4"/><circle cx="50" cy="88" r="28" fill="none" stroke="${MEDALS[m][2]}" stroke-width="3"/><text x="50" y="102" text-anchor="middle" font-family="Archivo" font-weight="900" font-size="38" fill="${INK}">${{ gold: 1, silver: 2, bronze: 3 }[m]}</text></svg>` : '';
  const why = { missed: 'You missed one in lane', dropped: 'You let go early in lane', stray: 'You tapped with nothing there in lane' }[run.why];
  $('resLine').textContent = perf ? `${run.field.length ? remark() + ' ' : ''}${name}, ${run.hits} of ${run.total} tiles, ${run.perfects} perfect, longest streak ${run.bestStreak}.${run.strays > spare() ? ` ${run.strays} stray taps cost you accuracy.` : ''}` + (drill ? (acc >= 90 ? (slowTo < .9 ? ' That’s clean. Go up a notch.' : ' That’s clean. Try it at full speed.') : ` That was ${Math.round(slowTo * 100)}% speed.`) : m || acc < 60 ? '' : ' Bronze starts at 75%.') : `${name}. ${why} ${run.fallLane + 1}, on lap ${run.lap + 1}.` + (!better && old ? ` Your best is ${old.v}.` : '');
  finishTable(); splits(acc);
  $('shareBtn').hidden = drill; if (perf && !BOT && isDaily()) { const n = dayNo(), d = store.get('daily', {}); store.set('daily', { day: n, v: d.day === n ? Math.max(d.v, acc) : acc, run: d.day === n ? d.run : d.day === n - 1 ? d.run + 1 : 1 }); $('resTop').textContent = 'Today’s race: ' + song.title; }
  if (!BOT) store.set('runs', store.get('runs', 0) + 1);
  $('standing').hidden = !Board.on || BOT || drill || !run.hits; if (!$('standing').hidden) { run.card = { song: song.id, mode, diff, hits: run.hits, points: perf ? run.points : 0, day: isDaily() ? isoDay() : null }; standing(); }
  $('newTrophy').hidden = true; if (!BOT && !drill) award();
  $('shareBtn').textContent = 'Share this run'; timing(); if (cupOn) $('timing').hidden = true; $('result').hidden = false; $('result').scrollTop = 0; $(cupOn ? 'nextBtn' : 'againBtn').focus({ preventScroll: true });
}
/* the finishing order, a word from the commentary box, and where it went wrong */
const REMARKS = {
  1: ['Nobody saw that coming, least of all Colette.', 'First. Somebody find the good trophy.', 'You won, and Nan is demanding a recount.', 'First past the post, with your shoelace undone.'],
  2: ['Second. So close they had to check twice.', 'Second place, or as Kevin calls it, first loser.', 'Second. The good kind of annoyed.'],
  3: ['Third. There’s a podium, and you’re on it.', 'Third. Ahead of the dog, some days.', 'Third, and a very dignified collapse at the line.'],
  4: ['Fourth. The worst place to finish, everyone says so.', 'Fourth. Plenty of sympathy, no cake.'],
  5: ['Fifth. Solidly in the middle of things.', 'Fifth. You looked good doing it, mostly.'],
  6: ['Sixth. The dog had a head start, in fairness.', 'Sixth. Warm-up lap, let’s call it.'],
  7: ['Seventh. At least somebody was behind you.', 'Seventh. Big Dennis sends his regards.'],
  8: ['Last, but the crowd stayed to clap.', 'Eighth of eight. They were stacking the chairs.', 'Last. Dennis waited for you, which was nice.'] };
let lastWord = ''; const remark = () => { const l = REMARKS[run.place].filter(t => t !== lastWord); return lastWord = l[Math.floor(Math.random() * l.length)]; };
const clock = t => Math.floor(t / 60) + ':' + (t % 60).toFixed(1).padStart(4, '0');
function finishTable() {
  const box = $('finish'); box.hidden = !run.field.length; $('nextBtn').hidden = mode === 'practice'; $('againBtn').hidden = cupOn; $('nextBtn').textContent = 'Next song'; $('nextBtn').className = 'plain'; $('menuBtn').textContent = cupOn ? 'Leave it for now' : 'Song list'; if (box.hidden) return;
  const rows = run.field.map(r => ({ id: r.id, name: r.c.name, q: r.f, ahead: r.ahead })); rows.push({ id: 7, name: 'You', q: Math.min(1, run.dist / run.total) });
  rows.sort((a, b) => b.q - a.q || (a.id === 7) - (b.id === 7)); const table = $('finishList'); table.textContent = ''; $('finishTitle').textContent = 'At ' + VENUES[song.venue].name;
  if (cupOn) { rows.forEach((r, i) => { cup.pts[r.id] += r.won = PRIZE[i]; }); cup.at++; }
  rows.forEach((r, i) => { const li = document.createElement('li'); if (r.id === 7) li.className = 'you'; for (const [tag, text] of [['b', i + 1], ['span', r.name], ['span', cupOn ? '+' + r.won : clock(song.length * (1 + (1 - r.q) * .09))]]) { const e = document.createElement(tag); e.textContent = text; li.append(e); } table.append(li); });
  $('cupBox').hidden = !cupOn; if (!cupOn) return;
  const c = CUPS.find(x => x.id === cup.id), names = [...CAST.map(known), 'You'], order = cup.pts.map((p, id) => ({ p, id })).sort((a, b) => b.p - a.p || (b.id === 7) - (a.id === 7)), mine = order.findIndex(o => o.id === 7) + 1, over = cup.at >= c.songs.length;
  $('cupTitle').textContent = over ? (mine === 1 ? `You won the ${c.name}!` : `${c.name}: you finished ${nth(mine)}`) : `${c.name}, after race ${cup.at} of ${c.songs.length}`;
  $('cupList').textContent = ''; order.forEach((o, i) => { if (i > 2 && o.id !== 7) return; const li = document.createElement('li'); if (o.id === 7) li.className = 'you'; for (const [tag, text] of [['b', i + 1], ['span', names[o.id]], ['span', o.p + ' pts']]) { const e = document.createElement(tag); e.textContent = text; li.append(e); } $('cupList').append(li); });
  $('nextBtn').className = 'go'; $('nextBtn').textContent = over ? 'Back to the cups' : 'Next race';
  if (over) $('menuBtn').textContent = 'Song list';
  if (over) { if (mine === 1) { clap(.9); if (rich() && !CALM) for (let i = 0; i < 90; i++) scrap(Math.random() * W, V.vanY * Math.random() * .8); } if (!BOT) { const best = store.get('cups', {}); best[c.id] = Math.min(best[c.id] || 9, mine); store.set('cups', best); } cup = null; }
  if (!BOT) store.set('cup', cup);
}
let weak = -1;
function splits(acc) {
  const box = $('splits'), part4 = run.split; box.hidden = cupOn || mode === 'survival' || run.loop || part4.some(p => !p[1]); if (box.hidden) return; const pc = part4.map(p => p[0] / p[1]), names = ['First quarter', 'Second quarter', 'Third quarter', 'Last quarter'];
  $('splitBars').innerHTML = pc.map((v, i) => `<div><i style="height:${Math.max(4, Math.round((v - .4) / .6 * 100))}%"></i><b>${Math.floor(v * 100)}%</b></div>`).join('');
  weak = pc.indexOf(Math.min(...pc)); const lost = part4[weak][1] - part4[weak][0], up = { easy: 'Normal', normal: 'Hard' }[diff], down1 = { hard: 'Normal', normal: 'Easy' }[diff];
  $('splitLine').textContent = lost < 1 ? 'No misses at all.' + (up ? ` Try it on ${up}.` : '') : acc >= 96 && up ? `Hardly a miss. You’re ready for ${up}.` : acc < 60 && down1 ? `Tough one. ${down1} is a good way to learn it.` : `The ${names[weak].toLowerCase()} cost you most: ${lost} ${lost === 1 ? 'tile' : 'tiles'}.`;
  $('drillBtn').hidden = cupOn || lost < 3; $('drillBtn').textContent = 'Practice that part';
}
$('drillBtn').onclick = () => { mode = 'practice'; part = weak + 1; store.set('mode', mode); showSong(); start(); };
$('nextBtn').onclick = async () => {
  const b = $('nextBtn'); if (start.busy) return; if (cupOn && !cup) { toMenu(); showCups(); return; }
  const to = cupOn ? ALL.find(s => s.id === CUPS.find(c => c.id === cup.id).songs[cup.at]) : ALL[(ALL.indexOf(song) + 1) % ALL.length]; choose(b.to || to, false); b.to = song; b.textContent = 'Warming up…'; await start(); if (state === 'result') b.textContent = 'Didn’t load. Try again'; else b.to = null;
};

/* cups: four races, points for each, same seven rivals */
const PRIZE = [10, 8, 6, 5, 4, 3, 2, 1];
const CUPS = [
  { id: 'sunday', name: 'Sunday League', note: 'Friendly. Mostly.', songs: ['rocknroll', 'country', 'dirtyshoes', 'surf'] },
  { id: 'seaside', name: 'Seaside Trophy', note: 'Sand gets everywhere.', songs: ['anarchobliss', 'gonefishin', 'actiontrack', 'rollerfever'] },
  { id: 'winter', name: 'Winter Shield', note: 'Bring gloves. Not for typing.', songs: ['snowboard', 'thechallenge', 'feast', 'punk'] },
  { id: 'big', name: 'The Big One', note: 'Loud, fast, and Colette has been training.', songs: ['megametal', 'bossfight', 'metalcircuit', 'megasong'] },
];
let cup = store.get('cup', null), cupOn = false; if (cup && !(CUPS.find(c => c.id === cup.id) && cup.pts && cup.pts.length === 8 && cup.at < 4)) cup = null;
function runCup(id) { if (start.busy) return; if (!cup || cup.id !== id) cup = { id, at: 0, pts: Array(8).fill(0), diff }; if (!BOT) store.set('cup', cup); diff = cup.diff; store.set('diff', diff); mode = 'perf'; store.set('mode', mode); cupOn = true; $('cups').close(); choose(ALL.find(s => s.id === CUPS.find(c => c.id === id).songs[cup.at]), false); start().then(() => { if (state === 'menu') cupOn = false; }); }
function showCups() {
  const best = store.get('cups', {}), list = $('cupsList'); list.textContent = '';
  for (const c of CUPS) { const li = document.createElement('li'), live = cup && cup.id === c.id; li.innerHTML = '<b></b><span></span><i></i><button type="button" class="plain"></button>'; li.children[0].textContent = c.name; li.children[1].textContent = c.note + ' ' + c.songs.map(id => ALL.find(s => s.id === id).title).join(', ') + '.';
    li.children[2].textContent = live ? `Race ${cup.at + 1} of 4 next, on ${cup.diff}` : best[c.id] ? (best[c.id] === 1 ? 'Won it' : 'Best: ' + nth(best[c.id])) : 'Not entered yet'; li.children[3].textContent = live ? 'Carry on' : best[c.id] ? 'Enter again' : 'Enter'; li.children[3].onclick = () => runCup(c.id); list.append(li); }
  $('cupsNote').textContent = 'Four races each, on ' + { easy: 'Easy', normal: 'Normal', hard: 'Hard' }[diff] + '. Entering a new cup drops the one you’re in.'; stopPreview(); $('cups').showModal();
}
$('cupsBtn').onclick = showCups;
$('luckyBtn').onclick = () => { const fresh = ALL.filter(s => s !== song && !store.get(bestKey(s, 'perf'), null)), from = fresh.length ? fresh : ALL.filter(s => s !== song); choose(from[Math.floor(Math.random() * from.length)], true); $('find').value = ''; sift(); document.querySelector('.song[aria-pressed=true]').scrollIntoView({ block: 'center' }); };
function sift() { const q = $('find').value.trim().toLowerCase(); let any = false; for (const h of $('list').querySelectorAll('h3')) { let some = false; for (let e = h.nextElementSibling; e && e.tagName !== 'H3'; e = e.nextElementSibling) { if (!e.dataset.id) continue; const s = ALL.find(x => x.id === e.dataset.id); e.hidden = !!q && !`${s.title} ${s.by} ${s.style} ${h.textContent}`.toLowerCase().includes(q); if (!e.hidden) some = any = true; } h.hidden = !some; } $('none').hidden = any; }
$('find').oninput = sift; $('find').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { const b = [...document.querySelectorAll('.song')].find(x => !x.hidden); if (b) b.click(); e.target.blur(); } });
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
$('shareBtn').onclick = async () => { const perf = mode === 'perf', acc = Math.floor(1000 * accuracy(run.total)) / 10, m = perf && medalFor(acc), url = 'https://nadeaujonny.github.io/track-master/?song=' + song.id;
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
  ['Grand slam', 'Win a medal on every song', (s, m) => ALL.filter(x => m.songs.has(x.id)).length, ALL.length],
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
function toMenu() { cupOn = false; closeBus(.1); clearInterval(pumpId); if (ac && ac.state === 'suspended') ac.resume(); state = 'menu'; run = null; $('call').textContent = ''; for (const id of ['result', 'paused', 'hud']) $(id).hidden = true; $('menu').hidden = false; drawList(); showSong(); }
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
  if ($('find').value) sift(); box.scrollTop = at;
  if (!$('jump').children.length) for (const h of box.querySelectorAll('h3')) { const b = document.createElement('button'); b.type = 'button'; b.className = 'text'; b.textContent = h.textContent; b.onclick = () => { const t = [...box.querySelectorAll('h3')].find(x => x.textContent === b.textContent); box.scrollTop = t.offsetTop - box.offsetTop; }; $('jump').append(b); }
  const won = { gold: 0, silver: 0, bronze: 0 }; for (const s of ALL) { const b = store.get(bestKey(s, 'perf'), null), m = b && medalFor(b.v); if (m) won[m]++; }
  $('tally').innerHTML = `<span>${ALL.length} songs</span>` + (won.gold + won.silver + won.bronze ? Object.keys(won).map(m => `<span><em class="${m}"></em>${won[m]} ${m}</span>`).join('') : '<span style="font-weight:400">Win a medal on each one</span>');
}
function choose(s, listen) { song = s; store.set('song', s.id); for (const b of document.querySelectorAll('.song')) b.setAttribute('aria-pressed', b.dataset.id === s.id); showSong(); fetchSong(s).catch(() => {}); if (listen) playPreview(s); }
function showSong() {
  const v = VENUES[song.venue]; document.documentElement.style.setProperty('--track', v.track); World.visit(song.venue, [song.by.split(',')[0], 'Track Master', song.title, song.style]);
  $('bibBy').textContent = song.by; $('bibTitle').textContent = song.title; $('bibFacts').textContent = `${song.style}, ${Math.round(song.bpm)} beats a minute, ${mmss(song.length)}. At ${v.name}.`;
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
  if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey && (state === 'paused' && !resume.busy || state === 'result' && !cupOn)) { e.preventDefault(); start(); return; }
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
$('startBtn').onclick = $('againBtn').onclick = start; $('menuBtn').onclick = $('quitBtn').onclick = toMenu; $('pauseBtn').onclick = pause; $('resumeBtn').onclick = resume; $('restartBtn').onclick = start;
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
if (BOT || query.has('debug')) window.trackmaster = () => ({ sim(t) { filming = true; run.frozen = t; step(t); return state; }, film(t, dt) { filming = true; run.frozen = t; step(t); const b = beatOf(t), p = (b - LEAD) / lapBeats, e = +chart.energy[Math.floor(Math.max(0, b - LEAD))] / 9 || 0; if (run.wave != null && (run.wave += dt * 1.1) > 1.4) run.wave = null; World.draw({ beat: b, look: look(), mood: .2 + .5 * e + .13 * (multOf(run.streak) - 1), progress: Math.max(0, p), dt, wave: run.wave, heat: heat() }); draw(b, dt); weather(dt); return b < LEAD ? 0 : fileTime(b - LEAD); }, state, run, song, mult: 0, hits: run && run.hits, misses: run && run.misses, total: run && run.total, why: run && run.why, beat: run && beatOf(songNow(performance.now())), quality, ema, clock: ac && ac.currentTime, now: run && songNow(performance.now()), t0: run && run.t0, warp0: warp && warp[0], pad: song.pad, audioLap: run && run.audioLap, lap: run && run.lap });
})();
