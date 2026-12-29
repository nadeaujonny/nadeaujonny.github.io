// Things that stand beside the track, and the clouds or stars behind each stadium.
// All of it is painted once, when a stadium loads, so detail here costs nothing while you play.
const Scenery = (() => {
  // Each prop is drawn in a 100 x 100 box, standing on (50, 92). Light comes from the right.
  const poly = (c, q, ...p) => { c.fillStyle = q; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
  const ball = (c, q, x, y, r, s = 1) => { c.fillStyle = q; c.beginPath(); c.ellipse(x, y, r, r * s, 0, 0, 7); c.fill(); };
  const box = (c, q, x, y, w, h) => { c.fillStyle = q; c.fillRect(x, y, w, h); };
  const line = (c, q, w, ...p) => { c.strokeStyle = q; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
  const leafy = (dark, mid, light) => c => { box(c, '#6b4226', 46, 62, 8, 30); box(c, '#8a5a35', 51, 62, 3, 30);
    for (const [x, y, r] of [[34, 48, 19], [66, 50, 18], [50, 30, 22], [50, 52, 20]]) ball(c, dark, x, y, r);
    for (const [x, y, r] of [[38, 45, 15], [68, 47, 14], [53, 28, 18], [54, 48, 14]]) ball(c, mid, x, y, r);
    for (const [x, y, r] of [[59, 21, 8], [72, 42, 6], [45, 40, 5], [62, 46, 4]]) ball(c, light, x, y, r); };
  const conifer = (dark, light, snow) => c => { box(c, '#5d3a22', 46, 80, 8, 12); for (let i = 0; i < 4; i++) { const y = 84 - i * 19, w = 33 - i * 6.5; poly(c, dark, 50 - w, y, 50, y - 32, 50 + w, y); poly(c, light, 50, y, 50, y - 32, 50 + w, y);
      if (snow) poly(c, '#ffffff', 50 - w * .45, y - 18, 50, y - 32, 50 + w * .45, y - 18, 50 + w * .2, y - 14, 50, y - 19, 50 - w * .2, y - 14); } };
  const P = {
    tree: leafy('#256b3a', '#3a8f47', '#74bb52'), blossom: leafy('#c25783', '#f08fb0', '#ffd3df'), autumn: leafy('#a8431f', '#e07b2a', '#ffc04a'), bush(c) { for (const [x, y, r, q] of [[32, 78, 15, '#256b3a'], [68, 79, 14, '#256b3a'], [50, 72, 19, '#2f7d41'], [55, 68, 12, '#58a64b'], [71, 75, 7, '#58a64b']]) ball(c, q, x, y, r, .95); },
    poplar(c) { box(c, '#6b4226', 47, 74, 6, 18); ball(c, '#256b3a', 50, 44, 15, 2.7); ball(c, '#3a8f47', 53, 43, 11, 3.2); ball(c, '#74bb52', 57, 36, 4, 5); },
    pine: conifer('#1b5a3e', '#2c7a4e'), snowpine: conifer('#1d5247', '#2e7361', true),
    palm(c) { c.lineCap = 'round'; c.strokeStyle = '#7a4a2b'; c.lineWidth = 6; c.beginPath(); c.moveTo(47, 91); c.quadraticCurveTo(45, 55, 53, 27); c.stroke(); c.strokeStyle = '#a56b3f'; c.lineWidth = 2; c.beginPath(); c.moveTo(49, 91); c.quadraticCurveTo(47, 55, 55, 27); c.stroke();
      for (const [x, y, q] of [[12, 40, '#1d7a45'], [92, 42, '#1d7a45'], [22, 14, '#25914f'], [84, 14, '#3fb35f'], [28, 56, '#1d7a45'], [79, 57, '#25914f'], [54, 3, '#3fb35f']]) { c.fillStyle = q; c.beginPath(); c.moveTo(53, 27); c.quadraticCurveTo((53 + x) / 2, Math.min(y, 27) - 13, x, y); c.quadraticCurveTo((53 + x) / 2, Math.min(y, 27) + 5, 53, 27); c.fill(); } ball(c, '#6d3f22', 50, 30, 4); ball(c, '#8c5631', 57, 31, 4); },
    cactus(c) { for (const [q, w, o] of [['#1f6b4c', 15, 0], ['#3a9a68', 5, 4]]) { line(c, q, w, 50 + o, 90, 50 + o, 20); line(c, q, w * .75, 50, 62, 26 + o, 62, 26 + o, 40); line(c, q, w * .75, 50, 52, 75 + o * .7, 52, 75 + o * .7, 28); } ball(c, '#ff77a0', 50, 11, 5); },
    rock(c) { poly(c, '#8d4a2c', 14, 92, 22, 62, 44, 46, 70, 54, 88, 92); poly(c, '#c97545', 44, 46, 70, 54, 88, 92, 56, 92, 50, 66); poly(c, '#e79a62', 44, 46, 70, 54, 60, 64, 50, 66); },
    moonrock(c) { poly(c, '#77748f', 12, 92, 24, 66, 46, 54, 72, 62, 88, 92); poly(c, '#d3d1e2', 46, 54, 72, 62, 88, 92, 58, 92, 52, 72); ball(c, '#9d9ab4', 34, 80, 6, .7); },
    lava(c) { poly(c, '#232b42', 10, 92, 26, 58, 40, 44, 62, 48, 90, 92); poly(c, '#4a5878', 40, 44, 62, 48, 90, 92, 60, 92, 48, 66); line(c, '#ff7a2e', 3.5, 41, 46, 46, 60, 40, 72, 47, 90); line(c, '#ffd25a', 1.4, 41, 46, 46, 60, 40, 72, 47, 90); },
    flag(c, v) { box(c, '#c9ccd8', 48, 6, 4, 86); box(c, '#ffffff', 50.5, 6, 1.5, 86); ball(c, '#ffd02b', 50, 6, 4); c.fillStyle = v.crowd[3]; c.beginPath(); c.moveTo(52, 10); c.bezierCurveTo(66, 4, 74, 18, 94, 10); c.lineTo(94, 36); c.bezierCurveTo(74, 44, 66, 30, 52, 37); c.fill();
      c.fillStyle = v.crowd[0]; c.beginPath(); c.moveTo(52, 19); c.bezierCurveTo(66, 13, 74, 27, 94, 19); c.lineTo(94, 27); c.bezierCurveTo(74, 35, 66, 21, 52, 28); c.fill(); },
    banner(c, v) { box(c, '#23244d', 47, 10, 5, 82); box(c, '#5d5f8d', 50, 10, 2, 82); poly(c, v.crowd[1], 53, 14, 76, 14, 76, 66, 64.5, 58, 53, 66); poly(c, v.crowd[3], 53, 24, 76, 24, 76, 32, 53, 32); poly(c, 'rgba(255,255,255,.35)', 70, 14, 76, 14, 76, 66, 70, 62); },
    lamp(c) { box(c, '#14183f', 46.5, 16, 7, 76); box(c, '#3d4688', 51, 16, 2, 76); box(c, '#14183f', 26, 4, 48, 20); for (let i = 0; i < 8; i++) { ball(c, '#ffcf5a', 32 + i % 4 * 12, 9.5 + (i >> 2) * 9, 4.4); ball(c, '#fffbe0', 32.6 + i % 4 * 12, 9 + (i >> 2) * 9, 3); } },
    crates(c, v) { const q = [v.crowd[3], v.crowd[2], v.crowd[1]]; [[12, 66, 0], [44, 66, 1], [26, 40, 2]].forEach(([x, y, k]) => { const w = k === 2 ? 48 : k ? 44 : 32; box(c, q[k], x, y, w, 26); c.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 3; i < w; i += 6) c.fillRect(x + i, y + 3, 2.4, 20); box(c, 'rgba(255,255,255,.3)', x, y, w, 2.5); }); },
    bollard(c) { poly(c, '#173a6e', 34, 92, 38, 58, 62, 58, 66, 92); poly(c, '#3f6cab', 53, 58, 62, 58, 66, 92, 54, 92); box(c, '#ffffff', 36.4, 66, 27, 9); ball(c, '#173a6e', 50, 55, 17, .45); ball(c, '#5b86c2', 53, 53, 11, .3); },
    chimney(c) { poly(c, '#6d3530', 36, 92, 41, 14, 59, 14, 64, 92); poly(c, '#9b5046', 52, 14, 59, 14, 64, 92, 53, 92); box(c, '#ece5d5', 40, 20, 20, 6); box(c, '#4b2523', 38, 9, 24, 7); },
    barrel(c, v) { box(c, v.crowd[2], 30, 50, 40, 40); ball(c, v.crowd[2], 50, 90, 20, .2); box(c, 'rgba(255,255,255,.22)', 57, 50, 7, 41); box(c, v.crowd[3], 30, 62, 40, 6); box(c, v.crowd[3], 30, 78, 40, 6); ball(c, '#f1ece2', 50, 50, 20, .22); },
    umbrella(c, v) { box(c, '#8b6a45', 48.5, 24, 3.5, 68); for (let i = 0; i < 6; i++) { const a = 8 + i * 14; c.fillStyle = i % 2 ? '#fff8e6' : v.crowd[3]; c.beginPath(); c.moveTo(50, 12); c.quadraticCurveTo(50 + (a - 50) * .85, 20, a, 48); c.quadraticCurveTo(a + 7, 42, a + 14, 48); c.quadraticCurveTo(50 + (a - 36) * .85, 20, 50, 12); c.fill(); } },
    balloons(c, v) { const b = [[34, 30, v.crowd[3]], [66, 28, v.crowd[1]], [50, 16, '#3dc7d9'], [50, 42, '#ff77b7']]; for (const [x, y] of b) line(c, 'rgba(255,255,255,.8)', 1, x, y + 12, 50, 84); box(c, '#5b2c86', 44, 82, 12, 10); for (const [x, y, q] of b) { ball(c, q, x, y, 13, 1.18); ball(c, 'rgba(255,255,255,.6)', x + 5, y - 6, 3, 1.4); } },
    coral(c) { for (const [q, w, o] of [['#d64f5d', 9, 0], ['#ff9a86', 3, 2.5]]) { line(c, q, w, 50 + o, 90, 50 + o, 26); line(c, q, w, 50, 72, 26 + o, 54, 24 + o, 32); line(c, q, w, 50, 62, 74 + o, 46, 76 + o, 22); line(c, q, w * .7, 27 + o, 54, 14 + o, 44); line(c, q, w * .7, 74 + o, 46, 88 + o, 38); } },
    weed(c) { for (const [x, h, q] of [[30, 58, '#1f7d62'], [44, 78, '#2fa277'], [58, 66, '#1f7d62'], [70, 50, '#54c08b']]) { c.strokeStyle = q; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(50 + (x - 50) * .6, 90); c.bezierCurveTo(x - 16, 90 - h * .4, x + 16, 90 - h * .65, x, 92 - h); c.stroke(); } },
    shell(c) { for (let i = 0; i < 7; i++) { const a = Math.PI * (1.08 + i * .14); c.fillStyle = i % 2 ? '#ffd9c4' : '#ff9d84'; c.beginPath(); c.moveTo(50, 90); c.arc(50, 88, 32, a - .23, a + .23); c.fill(); } ball(c, '#e47a68', 50, 89, 9, .5); },
    rocket(c) { poly(c, '#ff7a4d', 34, 92, 38, 62, 62, 62, 66, 92, 56, 82, 44, 82); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(38, 82); c.quadraticCurveTo(32, 34, 50, 8); c.quadraticCurveTo(68, 34, 62, 82); c.fill(); c.fillStyle = '#c4c6dc'; c.beginPath(); c.moveTo(38, 82); c.quadraticCurveTo(32, 34, 50, 8); c.quadraticCurveTo(40, 40, 46, 82); c.fill(); poly(c, '#ff7a4d', 42.5, 24, 50, 8, 57.5, 24); ball(c, '#2b2a63', 51, 42, 7); ball(c, '#4a9be0', 52, 41, 4.6); },
    snowman(c) { ball(c, '#c9d8e6', 50, 74, 19); ball(c, '#ffffff', 53, 72, 16); ball(c, '#c9d8e6', 50, 44, 14); ball(c, '#ffffff', 52, 43, 12); box(c, '#c43a31', 37, 54, 27, 6); box(c, '#a02c26', 40, 57, 7, 14); box(c, '#17183b', 36, 30, 28, 4); box(c, '#17183b', 41, 13, 18, 18); box(c, '#c43a31', 41, 26, 18, 4); poly(c, '#f08a2c', 50, 43, 64, 46, 50, 48); ball(c, '#17183b', 46, 40, 1.8); ball(c, '#17183b', 55, 40, 1.8); },
    tent(c, v) { poly(c, '#7d3b1c', 6, 92, 48, 34, 94, 92); poly(c, v.crowd[3], 48, 34, 94, 92, 60, 92); poly(c, v.crowd[1], 6, 92, 48, 34, 60, 92); poly(c, '#4a2412', 26, 92, 46, 54, 50, 92); },
    fire(c) { line(c, '#4f2d1a', 8, 28, 90, 70, 80); line(c, '#7a4a2b', 8, 72, 90, 30, 80); for (const [w, h, q] of [[21, 56, '#f0523a'], [14, 40, '#ff9d2e'], [7, 24, '#ffe58a']]) { c.fillStyle = q; c.beginPath(); c.moveTo(50 - w, 78); c.quadraticCurveTo(50 - w, 78 - h * .5, 51, 82 - h); c.quadraticCurveTo(50 + w, 78 - h * .4, 50 + w, 78); c.quadraticCurveTo(50, 90, 50 - w, 78); c.fill(); } },
    speaker(c, v) { box(c, '#120d30', 26, 12, 48, 80); box(c, '#3b2f78', 68, 12, 6, 80); for (const [y, r] of [[32, 14], [68, 18]]) { ball(c, v.crowd[1], 48, y, r); ball(c, '#1c1547', 48, y, r * .8); ball(c, '#6a5ac0', 50, y - 1, r * .35); } },
    star(c, v) { box(c, '#e9e6f7', 48, 46, 4, 46); for (const [r, q] of [[31, v.crowd[3]], [22, '#ffd02b'], [11, '#fff3b8']]) { c.fillStyle = q; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * .48 : r; c.lineTo(50 + k * Math.cos(a), 34 + k * Math.sin(a)); } c.fill(); } },
    lantern(c) { box(c, '#3a2a22', 48, 18, 4, 74); box(c, '#3a2a22', 38, 10, 24, 6); box(c, '#ffb52e', 40, 16, 20, 26); box(c, '#fff0a8', 48, 18, 9, 22); box(c, '#3a2a22', 38, 42, 24, 5); },
  };
  // Four props a stadium, with how tall each one stands, in lane widths.
  const SETS = {
    poplars: [['tree', 2.3], ['poplar', 2.7], ['banner', 1.9], ['bush', 1]], cranes: [['crates', 1.7], ['bollard', .9], ['flag', 2.3], ['tree', 2]], chimneys: [['chimney', 2.8], ['autumn', 2.1], ['barrel', .9], ['banner', 1.9]],
    hills: [['blossom', 2.4], ['blossom', 1.9], ['bush', 1], ['banner', 1.9]], mesas: [['cactus', 2], ['rock', 1.5], ['cactus', 1.4], ['flag', 2.2]], city: [['lamp', 2.8], ['tree', 2.1], ['banner', 2], ['bush', 1]],
    floodlights: [['lamp', 3], ['banner', 2], ['tree', 2.1], ['flag', 2.2]], moon: [['moonrock', 1.4], ['rocket', 2.5], ['flag', 2.1], ['moonrock', .9]], pier: [['umbrella', 1.8], ['palm', 2.7], ['balloons', 2.1], ['flag', 2.1]],
    reef: [['coral', 1.9], ['weed', 2.1], ['shell', 1], ['coral', 1.3]], volcano: [['palm', 2.8], ['lava', 1.5], ['palm', 2.2], ['banner', 1.9]], alps: [['snowpine', 2.7], ['snowpine', 2], ['snowman', 1.4], ['flag', 2.2]],
    village: [['snowpine', 2.6], ['snowman', 1.4], ['lantern', 1.9], ['snowpine', 1.9]], rink: [['speaker', 1.9], ['star', 2], ['balloons', 2.1], ['lamp', 2.7]], parade: [['balloons', 2.3], ['flag', 2.4], ['tree', 2.1], ['banner', 2]],
    camp: [['pine', 2.8], ['tent', 1.6], ['fire', 1.1], ['pine', 2.1]],
  };
  const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  function props(v) {
    const cv = sheet(2048, 512), c = cv.getContext('2d'), set = SETS[v.back];
    set.forEach(([name], i) => { c.save(); c.translate(i * 512, 0); c.beginPath(); c.rect(2, 2, 508, 508); c.clip(); c.scale(5.12, 5.12);
      c.fillStyle = 'rgba(15,12,40,.28)'; c.beginPath(); c.ellipse(41, 92.5, 34, 5, 0, 0, 7); c.fill(); P[name](c, v); c.restore(); });
    rough(cv, 2.1); const under = sheet(2048, 512), u = under.getContext('2d');           // a sliver of paper shows where the colour doesn't quite meet the cut
    set.forEach((_, i) => u.drawImage(cv, i * 512 + 4, 0, 504, 470, i * 512, 0, 504, 470)); u.globalCompositeOperation = 'source-in'; u.fillStyle = dark(v) ? 'rgba(200,210,240,.35)' : 'rgba(255,250,235,.8)'; u.fillRect(0, 0, 2048, 512);
    u.globalCompositeOperation = 'source-over'; u.drawImage(cv, 0, 0);
    return { sheet: under, tall: set.map(s => s[1]) };
  }
  // Cut with scissors and printed by hand: edges wander a little, and the ink misses a few spots.
  function rough(src, amp) {
    const w = src.width, h = src.height, a = sheet(w, h), c = a.getContext('2d'), wob = (t, k) => (Math.sin(t * 3 * k + 1) + Math.sin(t * 7 * k + 4) * .8 + Math.sin(t * 13 * k) * .45) * amp;
    for (let y = 0; y < h; y += 3) { const d = wob(y / h * 6.28318, 1); for (const o of [-w, 0, w]) c.drawImage(src, 0, y, w, 3, d + o, y, w, 3); }
    const g = src.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); for (let x = 0; x < w; x += 4) g.drawImage(a, x, 0, 4, h, x, wob(x / w * 6.28318, 3), 4, h);
    let seed = 99; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647; g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.34)';
    for (let i = 0; i < w * h / 1500; i++) { g.beginPath(); g.ellipse(R() * w, R() * h, .7 + R() * R() * 3.2, .6 + R() * 1.3, R() * 3, 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over'; return src;
  }
  // The far sky: clouds by day, stars by night, light shafts under water. 2048 x 512, repeats sideways.
  const NIGHT = ['floodlights', 'moon', 'village', 'camp', 'rink', 'city'];
  function sky(v) {
    const cv = sheet(2048, 512), c = cv.getContext('2d'), kind = v.back, dark = NIGHT.includes(kind); let seed = 7; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    if (dark && kind !== 'city') for (let i = 0; i < 190; i++) { const x = R() * 2048, y = R() * 430, r = 1 + R() * R() * 4.2; c.fillStyle = i % 7 ? '#ffffff' : '#ffe08a'; c.globalAlpha = .35 + R() * .6; c.beginPath(); if (r > 3.4) for (let k = 0; k < 8; k++) { const q = k % 2 ? r * .7 : r * 2.8, a = k * Math.PI / 4; c.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); } else c.arc(x, y, r, 0, 7); c.fill(); }
    c.globalAlpha = 1;
    if (kind === 'reef') { for (let i = 0; i < 60; i++) { const x = R() * 2048, y = R() * 500, r = 3 + R() * 9; c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(x + r * .3, y - r * .3, r * .22, 0, 7); c.fill(); } return cv; }
    if (kind === 'moon' || kind === 'rink') return cv;
    const cloud = (x, y, s, a) => { const puffs = [[-70, 0, 26], [-38, -18, 36], [4, -34, 46], [48, -14, 36], [80, 2, 24]];
      for (const off of [-2048, 0, 2048]) { const X = x + off; if (X < -200 || X > 2248) continue; c.save(); c.globalAlpha = a; c.translate(X, y); c.scale(s, s);
        for (const [q, dx, dy, k] of [[mixed(v.sky[0], dark ? '#b9c4ea' : '#ffffff', dark ? .22 : .52), 0, 0, 1], [mixed(v.sky[1], dark ? '#b9c4ea' : '#ffffff', dark ? .3 : .86), 5, -6, .9]]) { c.fillStyle = q; c.beginPath(); c.roundRect(-96, -14 + dy, 200, 40 * k, 20); c.fill(); for (const [px, py, r] of puffs) { c.beginPath(); c.arc(px + dx, py + dy, r * k, 0, 7); c.fill(); } }
        c.restore(); } };
    for (let i = 0; i < (dark ? 6 : 11); i++) cloud(i * 2048 / (dark ? 6 : 11) + R() * 90, 80 + R() * 330, .5 + R() * .75, dark ? .8 : 1);
    return cv;
  }
  const mixed = (a, b, t) => { const n = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = n(a), B = n(b); return `rgb(${A.map((x, i) => Math.round(x + (B[i] - x) * t))})`; };
  // Give a flat skyline some light: sun on right-hand edges, shade on the left, and haze near the ground.
  function light(src, v) {
    const w = src.width, h = src.height, edge = (dx, dy, q) => { const m = sheet(w, h), c = m.getContext('2d'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'destination-in'; c.drawImage(src, 0, 0); c.globalCompositeOperation = 'destination-out'; c.drawImage(src, dx, dy); return m; };
    const sun = edge(-7, 5, 'rgba(255,246,214,.55)'), shade = edge(9, -2, 'rgba(18,14,56,.3)'), c = src.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(shade, 0, 0); c.drawImage(sun, 0, 0);
    c.globalCompositeOperation = 'source-atop'; const g = c.createLinearGradient(0, h * .35, 0, h); g.addColorStop(0, mixed(v.sky[1], v.sky[1], 0).replace(')', ',0)').replace('rgb', 'rgba')); g.addColorStop(1, mixed(v.sky[1], v.sky[1], 0).replace(')', ',.22)').replace('rgb', 'rgba')); c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; return src;
  }
  function dark(v) { return NIGHT.includes(v.back) || v.back === 'reef'; }
  return { props, sky, light, dark, rough };
})();
