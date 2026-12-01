// Mini-games. Each one is played on a 144 × 192 pixel canvas; the HUD uses the top 12 rows.
const GW = 144, GH = 192;

function labBg(P, tableY = 150) {
  P.clear('n');
  for (let y = 12, row = 0; y < tableY; y += 12, row++) {
    P.rect(0, y, GW, 1, 'd');
    for (let x = (row % 2) * 12; x < GW; x += 24) P.rect(x, y, 1, 12, 'd');
  }
  P.rect(0, tableY, GW, 3, 'I'); P.rect(0, tableY + 3, GW, GH - tableY - 3, 'm'); P.rect(0, tableY + 3, GW, 1, 'k');
}
const timeScore = (t, free, perSec) => Math.max(0, t - free) * perSec;

// --------------------------------------------------------------------- game runner
function createGame(def, canvas, onEnd) {
  const P = new PX(canvas, GW, GH);
  const G = {
    P, def, t: 0, state: 'count', stateT: 0, progress: 0, dur: def.dur,
    ptr: { down: false, x: GW / 2, y: GH / 2, px: GW / 2, py: GH / 2 },
    parts: [], floats: [], shakeT: 0, score: 0, label: '',
    burst(x, y, c, n = 8, sp = 50, g = 120) {
      for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (0.4 + Math.random() * 0.8); G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.3, life: 0.4 + Math.random() * 0.4, c, g }); }
    },
    float(s, x, y, c = 'w') { G.floats.push({ s, x, y, c, life: 0.9 }); },
    shake(t = 0.25) { G.shakeT = Math.max(G.shakeT, t); if (navigator.vibrate) navigator.vibrate(40); },
    finish(score, label = 'OK!') {
      if (G.state !== 'play') return;
      G.state = 'over'; G.stateT = 0; G.score = Math.round(clamp(score, 0, 100)); G.label = label;
      SFX.hum(false); G.score >= 40 ? SFX.win() : SFX.bad();
    }
  };
  def.init(G);
  let cdBeep = 3;

  function update(dt) {
    G.stateT += dt;
    for (const p of G.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.life -= dt; }
    G.parts = G.parts.filter(p => p.life > 0);
    for (const f of G.floats) { f.y -= 14 * dt; f.life -= dt; }
    G.floats = G.floats.filter(f => f.life > 0);
    G.shakeT = Math.max(0, G.shakeT - dt);
    if (G.state === 'count') {
      const n = 3 - Math.floor(G.stateT / 0.55);
      if (n !== cdBeep && n > 0) { cdBeep = n; SFX.count(); }
      if (G.stateT >= 1.65) { G.state = 'play'; G.stateT = 0; SFX.go(); }
      return;
    }
    if (G.state === 'play') {
      G.t += dt;
      def.update(G, dt);
      G.ptr.px = G.ptr.x; G.ptr.py = G.ptr.y;
      if (G.state === 'play' && G.t >= G.dur) G.finish(def.timeup(G), def.timeLabel || 'TIME!');
    } else if (G.state === 'over' && G.stateT > 1.3) { G.state = 'done'; onEnd(G.score); }
  }

  function draw() {
    P.ox = G.shakeT > 0 ? Math.round((Math.random() - 0.5) * 4) : 0; P.oy = G.shakeT > 0 ? Math.round((Math.random() - 0.5) * 3) : 0;
    def.draw(P, G);
    for (const p of G.parts) P.rect(p.x, p.y, 2, 2, p.c);
    for (const f of G.floats) { const hw = f.s.length * 4; P.otext(f.s, clamp(f.x, hw + 1, GW - hw - 1), f.y, f.c, 2, 'center'); }
    P.ox = 0; P.oy = 0;
    // HUD
    P.rect(0, 0, GW, 14, 'k');
    const left = clamp(1 - G.t / G.dur);
    P.rect(3, 3, 88, 8, 'd');
    P.rect(3, 3, Math.round(88 * left), 8, left > 0.5 ? 't' : left > 0.2 ? 'y' : 'r');
    P.rect(3, 3, Math.round(88 * left), 2, 'w');
    P.text(Math.round(G.progress * 100) + '%', GW - 3, 2, 'y', 2, 'right');
    if (G.state === 'count') {
      const n = 3 - Math.floor(G.stateT / 0.55);
      P.rect(0, 80, GW, 34, 'k'); P.otext(n > 0 ? String(n) : 'GO!', GW / 2, 86, 'y', 4, 'center');
    } else if (G.state === 'over' || G.state === 'done') {
      P.rect(0, 80, GW, 34, 'k'); P.otext(G.label, GW / 2, 86, G.label === 'TIME!' ? 'o' : 'l', 4, 'center');
    }
  }

  function pos(e) {
    const r = canvas.getBoundingClientRect();
    return [clamp((e.clientX - r.left) / r.width, 0, 1) * GW, clamp((e.clientY - r.top) / r.height, 0, 1) * GH];
  }
  const onDown = e => {
    e.preventDefault(); canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
    const [x, y] = pos(e); G.ptr.x = G.ptr.px = x; G.ptr.y = G.ptr.py = y; G.ptr.down = true;
    if (G.state === 'play' && def.down) def.down(G, x, y);
  };
  const onMove = e => { const [x, y] = pos(e); G.ptr.x = x; G.ptr.y = y; if (G.state === 'play' && def.move) def.move(G, x, y); };
  const onUp = () => { G.ptr.down = false; if (G.state === 'play' && def.up) def.up(G); };
  canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp);
  return {
    G, update, draw,
    destroy() { SFX.hum(false); canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointercancel', onUp); }
  };
}

// --------------------------------------------------------------------- the games
const GAMES = {};

// 1. Bowl & spatula — stir in circles, not too fast
GAMES.spatula = {
  dur: 25,
  init(G) {
    G.cx = 72; G.cy = 96; G.R = 42; G.acc = 0; G.prevA = null; G.speed = 0; G.frame = 0; G.splash = 0; G.cd = 0;
    G.lumps = Array.from({ length: 16 }, (_, k) => { const a = Math.random() * TAU, r = 6 + Math.random() * 28; return { x: G.cx + Math.cos(a) * r, y: G.cy + Math.sin(a) * r * 0.9, alive: true, k }; });
    G.lumps.sort(() => Math.random() - 0.5).forEach((l, i) => l.k = i);
  },
  move(G, x, y) {
    if (!G.ptr.down) { G.prevA = null; return; }
    const d = dist(x, y, G.cx, G.cy);
    if (d < 5 || d > G.R + 10) { G.prevA = null; return; }
    const a = Math.atan2(y - G.cy, x - G.cx);
    if (G.prevA !== null) { let da = a - G.prevA; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU; G.acc += Math.abs(da); G.frame += Math.abs(da); }
    G.prevA = a;
  },
  up(G) { G.prevA = null; },
  update(G, dt) {
    G.speed = lerp(G.speed, G.frame / dt, Math.min(1, dt * 8)); G.frame = 0; G.cd -= dt;
    if (G.speed > 15 && G.cd <= 0) {
      G.splash++; G.cd = 0.7; G.shake(0.2); SFX.bad();
      const a = Math.random() * TAU; G.burst(G.cx + Math.cos(a) * G.R, G.cy + Math.sin(a) * G.R, 'w', 10, 70); G.float('-10', G.cx, G.cy - 50, 'R');
    }
    G.progress = clamp(G.acc / 50);
    for (const l of G.lumps) if (l.alive && G.progress > (l.k + 1) / 17) { l.alive = false; G.burst(l.x, l.y, 'i', 4, 20, 0); SFX.tick(); }
    if (G.progress >= 1) G.finish(100 - G.splash * 10 - timeScore(G.t, 10, 4));
  },
  timeup: G => G.progress * 60 - G.splash * 10,
  draw(P, G) {
    labBg(P, 150);
    P.circle(G.cx, G.cy, G.R + 7, 'k'); P.circle(G.cx, G.cy, G.R + 6, 's'); P.circle(G.cx, G.cy, G.R + 1, 'r');
    const mixCol = G.progress < 0.4 ? 'I' : G.progress < 0.85 ? 'i' : 'w';
    P.circle(G.cx, G.cy, G.R, mixCol);
    for (let k = 0; k < 3; k++) for (let j = 0; j < 14; j++) {
      const a = G.acc * 0.6 + k * TAU / 3 + j * 0.12, r = 8 + j * 2.2;
      P.px(G.cx + Math.cos(a) * r, G.cy + Math.sin(a) * r, G.progress < 0.85 ? 'I' : 'i');
    }
    for (const l of G.lumps) if (l.alive) { P.rect(l.x - 1, l.y - 1, 4, 3, 'G'); P.rect(l.x - 1, l.y - 1, 2, 1, 'g'); }
    if (G.ptr.down) {
      const x = G.ptr.x, y = G.ptr.y;
      P.line(x + 3, y - 3, x + 40, y - 46, 'k', 4); P.line(x + 3, y - 3, x + 40, y - 46, 'g', 2);
      P.box(x - 4, y - 3, 9, 7, 'g', 'k', 'w');
    }
    // speed meter
    P.rect(20, 166, 104, 10, 'k'); P.rect(21, 167, 66, 8, 't'); P.rect(87, 167, 22, 8, 'y'); P.rect(109, 167, 14, 8, 'r');
    const sx = 21 + clamp(G.speed / 18) * 101; P.rect(sx - 1, 162, 3, 18, 'w'); P.rect(sx - 2, 162, 5, 2, 'w');
    P.text('SPEED', 20, 180, 'i', 2);
  }
};

// 2. Vibrator — pop the bubbles
GAMES.vibrator = {
  dur: 20, timeLabel: 'OK!',
  init(G) { G.bub = []; G.holes = []; G.spawn = 0.5; G.pop = 0; G.miss = 0; },
  down(G, x, y) {
    let best = null, bd = 1e9;
    for (const b of G.bub) { const d = dist(x, y, b.x, b.y); if (d < b.r + 8 && d < bd) { bd = d; best = b; } }
    if (best) { best.dead = true; G.pop++; G.burst(best.x, best.y, 'c', 8, 40, 60); G.float('+1', best.x, best.y - 8, 'l'); SFX.pop(); }
  },
  update(G, dt) {
    G.spawn -= dt;
    if (G.spawn <= 0) {
      G.bub.push({ x: 24 + Math.random() * 96, y: 100 + Math.random() * 40, r: 0, max: 4 + Math.random() * 3, life: 0, ttl: lerp(2.4, 1.3, G.t / G.dur) });
      G.spawn = lerp(0.8, 0.38, G.t / G.dur);
    }
    for (const b of G.bub) {
      b.life += dt; b.r = Math.min(b.max, b.life * 8);
      if (b.life > b.ttl && !b.dead) { b.dead = true; G.miss++; G.holes.push([b.x, b.y]); SFX.tick(); }
    }
    G.bub = G.bub.filter(b => !b.dead);
    G.progress = G.pop + G.miss ? G.pop / (G.pop + G.miss) : 1;
  },
  timeup: G => (G.pop + G.miss ? (G.pop / (G.pop + G.miss)) * 100 : 0),
  draw(P, G) {
    labBg(P, 166);
    const sh = Math.round(G.t * 50) % 2;
    P.box(24, 160, 96, 20, 'T', 'k', 't'); P.rect(32, 168, 4, 4, G.t % 0.4 < 0.2 ? 'l' : 't');
    P.box(14, 152, 116, 9, 'd', 'k');
    P.box(14 + sh, 90, 116, 63, 'g', 'k', 'w'); P.rect(130 + sh, 112, 12, 6, 'g');
    P.rect(18 + sh, 94, 108, 55, 'w');
    for (let x = 18; x < 126; x += 18) P.rect(x + sh + 2, 147, 12, 2, 'i');
    for (const [x, y] of G.holes) { P.rect(x - 1 + sh, y - 1, 3, 3, 'G'); P.px(x + sh, y, 'd'); }
    for (const b of G.bub) { P.circle(b.x + sh, b.y, b.r, 'c'); P.ring(b.x + sh, b.y, b.r, 'G'); P.px(b.x - 1 + sh, b.y - 1, 'w'); if (b.life > b.ttl * 0.7 && Math.floor(G.t * 10) % 2) P.ring(b.x + sh, b.y, b.r + 1, 'r'); }
    // pouring bowl + stream
    P.ellipse(26, 40, 18, 9, 'k'); P.ellipse(26, 40, 17, 8, 's'); P.ellipse(26, 37, 15, 4, 'w');
    P.rect(40, 42, 3, 50, 'w'); P.rect(43, 42, 1, 50, 'i');
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) P.px(s < 0 ? 8 - k * 2 : 136 + k * 2, 156 + ((k + Math.floor(G.t * 20)) % 3), 'l');
  }
};

// 3. Model trimmer — hold to push, release at the red line
GAMES.trimmer = {
  dur: 30,
  init(G) { G.round = 0; G.scores = []; G.newRound = () => { G.s = 0; G.cutMax = 0; G.target = 8 + Math.floor(Math.random() * 9); G.phase = 'push'; G.wait = 0; G.speed = 18 + G.round * 6; }; G.newRound(); G.wheel = 0; },
  up(G) { if (G.phase === 'push' && G.cutMax > 0) GAMES.trimmer.judge(G); },
  judge(G) {
    const err = Math.abs(G.cutMax - G.target), sc = Math.max(0, 100 - err * 12);
    G.scores.push(sc); G.phase = 'back'; G.wait = 0;
    if (err <= 1) { SFX.good(); G.float('PERFECT', 98, 92, 'l'); }
    else if (G.cutMax > G.target + 3) { SFX.bad(); G.shake(); G.float('TOO FAR', 98, 92, 'R'); }
    else { SFX.click(); G.float('+' + Math.round(sc), 98, 92, 'y'); }
  },
  update(G, dt) {
    G.wheel += dt * 12;
    const gap = 12;
    if (G.phase === 'push' && G.ptr.down) {
      G.s += G.speed * dt;
      const cut = G.s - gap;
      if (cut > G.cutMax) { G.cutMax = cut; if (Math.random() < 0.6) G.burst(54, 110 + Math.random() * 14, 'i', 1, 30, 100); SFX.hum(true, 90 + Math.random() * 20); }
      if (G.cutMax > G.target + 12) GAMES.trimmer.judge(G);
    } else SFX.hum(false);
    if (G.phase === 'back') {
      SFX.hum(false);
      G.wait += dt; G.s = Math.max(-40, G.s - 60 * dt);
      if (G.wait > 1.1) { G.round++; if (G.round >= 3) G.finish(G.scores.reduce((a, b) => a + b, 0) / 3); else G.newRound(); }
    }
    G.progress = Math.min(1, (G.round + (G.phase === 'back' ? 1 : 0)) / 3);
  },
  timeup: G => G.scores.reduce((a, b) => a + b, 0) / 3,
  draw(P, G) {
    labBg(P, 150);
    const edge = 52;
    P.box(0, 96, 60, 54, 'g', 'k', 'w');
    P.circle(8, 100, 44, 'k'); P.circle(8, 100, 43, 'G');
    for (let i = 0; i < 26; i++) { const a = G.wheel + i * 0.9, r = 10 + rnd(i) * 30; P.px(8 + Math.cos(a) * r, 100 + Math.sin(a) * r, 'g'); }
    P.circle(8, 100, 7, 'd');
    P.box(-2, 46, 62, 12, 'g', 'k', 'w');
    for (let i = 0; i < 5; i++) P.px(50, 58 + ((i * 7 + Math.floor(G.wheel * 6)) % 36), 'B');
    P.box(edge, 126, GW - edge, 6, 'd', 'k', 'G');
    // model
    const left = edge + 12 - G.s, cutX = left + Math.max(0, G.cutMax), w = 76;
    const x0 = Math.max(cutX, edge + 1);
    const teethX = left + G.target + 3;
    for (let y = 106; y < 126; y++) {
      const rough = G.cutMax > 0 ? 0 : (y % 4 < 2 ? 2 : 0);
      const xs = Math.max(x0, left + rough), xe = left + w;
      if (xe > xs) P.rect(xs, y, xe - xs, 1, y === 106 ? 'w' : 'w');
    }
    P.rect(x0, 106, Math.max(0, left + w - x0), 1, 'G'); P.rect(x0, 125, Math.max(0, left + w - x0), 1, 'G'); P.rect(left + w - 1, 106, 1, 20, 'G');
    if (G.cutMax > 0) P.rect(x0, 107, 1, 18, 'g');
    for (let k = 0; k < 4; k++) {
      const tx = teethX + k * 15; if (tx + 12 < x0) continue;
      const xs = Math.max(tx, x0);
      P.rect(xs, 98, tx + 12 - xs, 9, 'G'); P.rect(xs + 1, 99, Math.max(0, tx + 11 - xs - 1), 7, 'i');
    }
    const lineX = left + G.target;
    if (G.phase === 'push') for (let y = 104; y < 128; y += 3) P.rect(lineX, y, 1, 2, 'r');
    if (G.phase === 'push' && !G.ptr.down) P.otext('HOLD', 98, 70, 'y', 2, 'center');
    for (let r = 0; r < 3; r++) P.rect(98 + r * 10, 160, 7, 7, r < G.round ? 'l' : r === G.round ? 'y' : 'G');
  }
};

// 4. Scanner — drag to turn, pause to capture each side
GAMES.scanner = {
  dur: 30,
  init(G) { G.ang = 0; G.vel = 0; G.d = 0; G.sec = new Array(8).fill(0); G.done = 0; G.flash = 0; },
  move(G, x) { if (G.ptr.down) { const d = (x - G.ptr.px) * 0.045; G.ang += d; G.d += Math.abs(d); G.ptr.px = x; } },
  update(G, dt) {
    G.vel = lerp(G.vel, G.d / dt, Math.min(1, dt * 10)); G.d = 0; G.flash = Math.max(0, G.flash - dt);
    const k = ((Math.round(-G.ang / (TAU / 8)) % 8) + 8) % 8;
    G.facing = k;
    if (G.vel < 2.2 && G.sec[k] < 1) {
      G.sec[k] += dt / 0.55;
      if (G.sec[k] >= 1) { G.sec[k] = 1; G.done++; G.flash = 0.25; SFX.good(); G.float('+1', 72, 40, 'l'); }
    }
    G.progress = G.done / 8;
    if (G.done >= 8) G.finish(100 - timeScore(G.t, 9, 4));
  },
  timeup: G => G.done / 8 * 60,
  draw(P, G) {
    labBg(P, 156);
    P.box(6, 14, 132, 140, 'g', 'k', 'w'); P.rect(12, 20, 120, 128, 'k');
    // camera
    P.box(62, 22, 20, 10, 'G', 'k', 'g'); P.rect(69, 30, 6, 4, 'c');
    const capturing = G.vel < 2.2 && G.sec[G.facing] < 1;
    if (capturing && Math.floor(G.t * 12) % 2) for (let y = 36; y < 64; y += 4) P.rect(72 - (y - 30) / 2, y, (y - 30), 1, 'n');
    // plate
    const cx = 72, cy = 96;
    P.circle(cx, cy, 38, 'd'); P.ring(cx, cy, 38, 'G');
    // sectors ring
    for (let k = 0; k < 8; k++) {
      const a0 = -Math.PI / 2 + k * TAU / 8 + G.ang - TAU / 16 + 0.08;
      for (let j = 0; j < 8; j++) { const a = a0 + j * (TAU / 8 - 0.16) / 7, f = j / 7; P.rect(cx + Math.cos(a) * 46 - 1, cy + Math.sin(a) * 46 - 1, 3, 3, G.sec[k] >= 1 ? 'l' : f < G.sec[k] ? 'y' : 'G'); }
    }
    // dental arch, top view
    for (let j = 0; j < 10; j++) {
      const u = (j / 9 - 0.5) * 3.3, ax = Math.sin(u) * 24, ay = -Math.cos(u) * 22 + 8;
      const a = G.ang, x = cx + ax * Math.cos(a) - ay * Math.sin(a), y = cy + ax * Math.sin(a) + ay * Math.cos(a);
      P.circle(x, y, j === 4 || j === 5 ? 3 : 4, 'G'); P.circle(x, y, j === 4 || j === 5 ? 2 : 3, 'i'); P.px(x - 1, y - 1, 'w');
    }
    if (G.flash > 0) { P.rect(12, 20, 120, 3, 'w'); P.rect(12, 145, 120, 3, 'w'); P.rect(12, 20, 3, 128, 'w'); P.rect(129, 20, 3, 128, 'w'); }
    // monitor
    P.box(36, 158, 72, 32, 'd', 'k'); P.rect(40, 162, 64, 24, 'k');
    for (let k = 0; k < 8; k++) P.rect(42 + k * 8, 166, 6, 16, G.sec[k] >= 1 ? 'B' : 'n');
    if (G.vel >= 2.2 && G.ptr.down) P.otext('SLOW', 72, 134, 'o', 2, 'center');
  }
};

// 5. Milling — trace the crown outline
GAMES.milling = {
  dur: 35,
  init(G) { G.path = smoothPoly(CROWN_KEYS, 72, 92, 32, 30, 90); G.cut = new Array(G.path.length).fill(false); G.n = 0; G.mis = 0; G.cd = 0; G.M = crownMask(72, 92, 32, 30); },
  update(G, dt) {
    G.cd -= dt;
    if (G.ptr.down) {
      SFX.hum(true, 320);
      const x = G.ptr.x, y = G.ptr.y; let md = 1e9;
      G.path.forEach(([px, py], i) => { const d = dist(x, y, px, py); md = Math.min(md, d); if (d < 6 && !G.cut[i]) { G.cut[i] = true; G.n++; if (Math.random() < 0.5) G.burst(px, py, 'w', 2, 30, 80); } });
      if (md > 10 && G.cd <= 0 && x > 30 && x < 114 && y > 54 && y < 132) { G.mis++; G.cd = 0.45; G.shake(0.15); SFX.bad(); G.float('-6', x, y - 10, 'R'); }
    } else SFX.hum(false);
    G.progress = G.n / G.path.length;
    if (G.progress >= 0.97) G.finish(100 - G.mis * 6 - timeScore(G.t, 12, 3));
  },
  timeup: G => G.progress * 70 - G.mis * 6,
  draw(P, G) {
    labBg(P, 156);
    P.box(4, 14, 136, 140, 'g', 'k', 'w'); P.rect(10, 20, 124, 124, 'd'); P.rect(100, 146, 32, 5, 't');
    P.box(18, 82, 12, 22, 'G', 'k'); P.box(114, 82, 12, 22, 'G', 'k');
    const finished = G.state !== 'play' && G.progress >= 0.97;
    if (finished) drawMask(P, G.M, (i, x, y) => G.M.edge[i] ? 'G' : (x < 10 && y > 6 && y < 30 ? 'w' : 'i'));
    else { P.box(30, 54, 84, 78, 'w', 'k'); P.rect(31, 126, 82, 5, 'g'); }
    if (!finished) G.path.forEach(([x, y], i) => { if (G.cut[i]) { P.rect(x - 1, y - 1, 3, 3, 'G'); } else if (i % 2 === 0) P.px(x, y, 'B'); });
    // spindle + bur
    const bx = G.ptr.down ? G.ptr.x : 72, by = G.ptr.down ? G.ptr.y : 46;
    P.box(bx - 6, by - 34, 13, 22, 'g', 'k', 'w'); P.rect(bx - 1, by - 12, 3, 12, 'y');
    if (G.ptr.down && Math.floor(G.t * 30) % 2) P.px(bx, by - 6, 'o');
    // design on screen
    P.box(6, 160, 40, 28, 'd', 'k'); crownSprite(P, 19, 168, 'n', 1, 'c', 'B');
  }
};

// 6. 3D printer — tap when the plate touches the resin
GAMES.printer = {
  dur: 30,
  init(G) { G.ph = 0; G.layers = 0; G.q = []; G.miss = 0; G.lock = false; G.uv = 0; },
  down(G) {
    if (G.lock) return;
    let d = Math.abs(((G.ph % TAU) + TAU) % TAU - Math.PI);
    G.lock = true;
    if (d < 0.16) { G.q.push(100); G.layers++; G.uv = 0.2; SFX.good(); G.float('PERFECT', 72, 60, 'l'); }
    else if (d < 0.42) { G.q.push(70); G.layers++; G.uv = 0.2; SFX.click(); G.float('GOOD', 72, 60, 'y'); }
    else { G.miss++; SFX.bad(); G.float('MISS', 72, 60, 'R'); G.shake(0.1); }
  },
  update(G, dt) {
    const before = G.ph;
    G.ph += dt * (2.3 + G.layers * 0.28);
    if (Math.floor(before / TAU) !== Math.floor(G.ph / TAU)) G.lock = false;
    G.uv = Math.max(0, G.uv - dt);
    G.progress = G.layers / 8;
    if (G.layers >= 8) G.finish(G.q.reduce((a, b) => a + b, 0) / 8 - G.miss * 5);
  },
  timeup: G => G.q.reduce((a, b) => a + b, 0) / 8 - G.miss * 5,
  draw(P, G) {
    labBg(P, 176);
    P.box(104, 14, 8, 140, 'G', 'k', 'g');
    P.box(26, 150, 92, 26, 'd', 'k', 'G');
    P.box(30, 128, 72, 23, 'g', 'k'); P.rect(32, 132, 68, 18, 'o'); P.rect(32, 132, 68, 2, 'y');
    if (G.uv > 0) { P.rect(44, 151, 44, 3, 'p'); for (let k = 0; k < 4; k++) P.rect(50 + k * 9, 140, 3, 10, 'c'); }
    const mh = G.layers * 3;
    const bottom = 132 - mh - 5, top = 26;
    const y = lerp(top, bottom, (1 - Math.cos(G.ph)) / 2);
    for (let k = 0; k < G.layers; k++) P.rect(46, y + 5 + k * 3, 40, 3, G.q[k] === 100 ? 'i' : 'I');
    if (G.layers) P.rect(46, y + 5, 1, mh, 'G'), P.rect(85, y + 5, 1, mh, 'G');
    P.box(40, y, 52, 6, 'g', 'k', 'w'); P.box(92, y + 1, 14, 4, 'G', 'k');
    // timing gauge
    P.rect(122, 24, 10, 120, 'k'); P.rect(123, 25, 8, 118, 'd');
    P.rect(123, 124, 8, 18, 'n'); P.rect(123, 130, 8, 8, 't');
    const gy = 25 + ((y - top) / (bottom - top)) * 112;
    P.rect(119, gy, 16, 3, 'w');
    for (let k = 0; k < 8; k++) P.rect(8, 150 - k * 8, 6, 6, k < G.layers ? 'l' : 'G');
  }
};

// Shared helper for "rub" games: cells within radius r of (x,y) inside mask M
function eachNear(M, x, y, r, fn) {
  const x0 = Math.max(0, Math.floor(x - r - M.x0)), x1 = Math.min(M.w - 1, Math.ceil(x + r - M.x0));
  const y0 = Math.max(0, Math.floor(y - r - M.y0)), y1 = Math.min(M.h - 1, Math.ceil(y + r - M.y0));
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const i = yy * M.w + xx; if (!M.m[i]) continue;
    const d = dist(M.x0 + xx, M.y0 + yy, x, y); if (d <= r) fn(i, d);
  }
}

// 7. Sandblaster — cover every shiny spot, keep moving
GAMES.sandblaster = {
  dur: 30,
  init(G) { G.M = crownMask(78, 86, 30, 28); G.e = new Float32Array(G.M.w * G.M.h); G.matte = 0; G.thin = 0; G.cd = 0; },
  update(G, dt) {
    G.cd -= dt;
    if (G.ptr.down) {
      SFX.hum(true, 200 + Math.random() * 60);
      const tx = G.ptr.x, ty = G.ptr.y - 16; let thinNow = 0;
      eachNear(G.M, tx, ty, 8, (i, d) => {
        const b = G.e[i]; G.e[i] += dt * (1.1 - d / 9);
        if (b < 0.3 && G.e[i] >= 0.3) G.matte++;
        if (b < 1.6 && G.e[i] >= 1.6) { G.thin++; thinNow++; }
      });
      if (thinNow && G.cd <= 0) { G.cd = 0.5; SFX.bad(); G.float('MOVE!', tx, ty - 12, 'R'); G.shake(0.1); }
      if (Math.random() < 0.8) G.burst(tx, ty, 'w', 1, 40, 0);
    } else SFX.hum(false);
    G.progress = G.matte / G.M.count;
    if (G.progress >= 0.96) G.finish(100 - Math.min(60, G.thin * 0.6) - timeScore(G.t, 12, 3));
  },
  timeup: G => G.progress * 70 - Math.min(60, G.thin * 0.6),
  draw(P, G) {
    labBg(P, 178);
    P.box(2, 14, 140, 162, 'g', 'k', 'w'); P.rect(8, 20, 128, 116, 'd');
    P.circle(42, 156, 12, 'k'); P.ring(42, 156, 12, 'G'); P.circle(102, 156, 12, 'k'); P.ring(102, 156, 12, 'G');
    P.box(66, 116, 24, 20, 'G', 'k');
    const f = Math.floor(G.t * 6);
    drawMask(P, G.M, (i, x, y) => {
      if (G.M.edge[i]) return 'k';
      const e = G.e[i];
      if (e >= 1.6) return (x + y) % 2 ? 'r' : 'R';
      if (e >= 0.3) return (x + y) % 2 ? 'G' : 'g';
      return (x + y * 2 + f) % 11 === 0 ? 'w' : (x >= 6 && x <= 7 && y >= 12 && y <= 26 ? 'w' : 'g');
    });
    if (G.ptr.down) {
      const x = G.ptr.x, y = G.ptr.y;
      P.box(x - 3, y - 8, 7, 14, 'g', 'k', 'w'); P.rect(x - 1, y - 11, 3, 3, 'G');
      for (let k = 0; k < 6; k++) P.px(x + (Math.random() - 0.5) * 10, y - 12 - Math.random() * 6, 'w');
      P.ring(x, y - 16, 8, 'y');
    }
  }
};

// 8. Ceramic brush — paint opaque, then dentine, then enamel
GAMES.brush = {
  dur: 50,
  COLS: ['w', 'y', 'c'],
  init(G) {
    G.M = crownMask(72, 82, 32, 30); G.cell = new Uint8Array(G.M.w * G.M.h); G.stage = 0; G.sel = 0; G.mis = 0; G.cd = 0; G.hint = 0;
    G.split = Math.round(G.M.h * 0.36);
    G.zone = s => { const ids = []; for (let i = 0; i < G.cell.length; i++) if (G.M.m[i]) { const y = Math.floor(i / G.M.w); if (s === 0 || (s === 1 && y >= G.split) || (s === 2 && y < G.split)) ids.push(i); } return ids; };
    G.zones = [G.zone(0), G.zone(1), G.zone(2)];
  },
  down(G, x, y) {
    if (y > 154) { const k = Math.floor((x - 14) / 40); if (k >= 0 && k < 3) { G.sel = k; SFX.click(); } }
  },
  update(G, dt) {
    G.cd -= dt; G.hint = Math.max(0, G.hint - dt);
    if (G.ptr.down && G.ptr.y < 150) {
      const tx = G.ptr.x, ty = G.ptr.y - 14; let wrong = false, any = false;
      eachNear(G.M, tx, ty, 6, i => { any = true; if (G.sel !== G.stage) wrong = true; G.cell[i] = G.sel + 1; });
      if (wrong && any && G.cd <= 0) { G.mis++; G.cd = 0.8; G.hint = 2; SFX.bad(); G.float('COLOR?', tx, ty - 10, 'R'); }
    }
    const z = G.zones[G.stage]; let ok = 0; for (const i of z) if (G.cell[i] === G.stage + 1) ok++;
    const cov = ok / z.length;
    G.progress = (G.stage + Math.min(1, cov / 0.92)) / 3;
    if (cov >= 0.92) {
      G.stage++; SFX.good(); G.float('OK!', 72, 40, 'l'); G.burst(72, 82, 'y', 14, 60, 40);
      if (G.stage >= 3) { G.stage = 2; G.finish(100 - G.mis * 8 - timeScore(G.t, 25, 2)); }
    }
  },
  timeup: G => G.stage * 25 - G.mis * 8,
  draw(P, G) {
    labBg(P, 150);
    P.box(62, 112, 20, 38, 'G', 'k', 'g');
    const C = ['G', 'w', 'y', 'c'];
    drawMask(P, G.M, (i, x, y) => G.M.edge[i] ? 'k' : (G.cell[i] === 0 && (x + y) % 9 === 0 ? 'g' : C[G.cell[i]]));
    if (G.stage > 0 && G.state === 'play') for (let x = G.M.x0; x < G.M.x0 + G.M.w; x += 3) P.px(x, G.M.y0 + G.split, 'r');
    // palette
    for (let k = 0; k < 3; k++) {
      const x = 14 + k * 40;
      P.box(x, 158, 36, 26, k === G.sel ? 'y' : 'k', 'k'); P.rect(x + 3, 161, 30, 20, this.COLS[k]);
      P.otext(String(k + 1), x + 18, 166, 'w', 2, 'center');
    }
    if (G.hint > 0 && Math.floor(G.t * 6) % 2) P.otext('V', 32 + G.stage * 40, 146, 'l', 2, 'center');
    if (G.ptr.down && G.ptr.y < 150) {
      const x = G.ptr.x, y = G.ptr.y - 14;
      P.line(x + 4, y - 4, x + 36, y - 40, 'k', 4); P.line(x + 4, y - 4, x + 36, y - 40, 'n', 2);
      P.rect(x + 1, y - 3, 4, 4, 'g'); P.rect(x - 2, y - 1, 4, 4, 'm'); P.rect(x - 2, y + 1, 3, 2, this.COLS[G.sel]);
    }
    for (let k = 0; k < 3; k++) P.rect(4 + k * 8, 16, 6, 6, k < G.stage ? 'l' : k === G.stage ? this.COLS[k] : 'G');
  }
};

// 9. Furnace — hold to heat, stay in the green zone
GAMES.furnace = {
  dur: 35,
  init(G) { G.T = 400; G.rate = 0; G.fire = 0; G.over = 0; G.cracks = 0; G.cd = 0; },
  update(G, dt) {
    G.cd -= dt;
    const target = G.ptr.down ? 280 : -180;
    G.rate += (target - G.rate) * dt * 2.2;
    G.T = clamp(G.T + G.rate * dt, 300, 1100);
    if (G.T >= 900 && G.T <= 960) { G.fire += dt / 4; if (Math.random() < dt * 6) SFX.tick(); }
    if (G.T > 1000) G.over += dt;
    if (G.T > 1040 && G.cd <= 0) { G.cracks++; G.cd = 1.5; G.rate = -350; G.shake(0.35); SFX.bad(); G.float('CRACK!', 72, 60, 'R'); }
    SFX.hum(G.ptr.down, 60 + G.T / 12);
    G.progress = clamp(G.fire);
    if (G.fire >= 1) G.finish(100 - G.cracks * 25 - G.over * 12 - timeScore(G.t, 10, 3));
  },
  timeup: G => G.fire * 70 - G.cracks * 25,
  draw(P, G) {
    labBg(P, 170);
    P.box(20, 116, 92, 54, 'g', 'k', 'w');
    P.box(44, 124, 64, 16, 'k', 'k'); P.text(Math.round(G.T) + '°C', 105, 127, G.T > 1000 ? 'R' : G.T >= 900 ? 'l' : 'o', 2, 'right');
    P.rect(26, 129, 6, 6, 't'); P.rect(35, 129, 6, 6, 'y'); P.rect(30, 152, 72, 4, 'G');
    P.box(26, 30, 80, 88, 'g', 'k', 'w'); P.rect(32, 38, 68, 6, 'd');
    P.box(42, 54, 48, 50, 'k', 'k');
    const heat = clamp((G.T - 400) / 600);
    const inner = G.T > 1000 ? 'r' : heat > 0.7 ? 'o' : heat > 0.35 ? 'p' : 'd';
    P.rect(43, 55, 46, 48, inner);
    if (heat > 0.5) for (let k = 0; k < 6; k++) P.px(48 + rnd(k + Math.floor(G.t * 8)) * 36, 60 + rnd(k * 3 + Math.floor(G.t * 8)) * 30, 'y');
    const cc = G.T > 1000 ? 'R' : G.fire > 0.5 ? 'w' : G.T >= 900 ? 'Y' : 'I';
    crownSprite(P, 52, 64, cc, 2, 'k', G.fire > 0.5 ? 'w' : cc);
    if (G.cracks) { P.line(58, 70, 64, 80, 'k', 2); P.line(64, 80, 60, 86, 'k', 2); }
    P.rect(48, 90, 36, 3, 'G');
    // thermometer
    P.box(118, 20, 14, 152, 'w', 'k'); const ty = T => 168 - ((T - 300) / 800) * 144;
    P.rect(121, ty(1000), 8, ty(300) - ty(1000), 'g'); P.rect(121, ty(1100), 8, ty(1000) - ty(1100), (Math.floor(G.t * 4) % 2) ? 'R' : 'r');
    P.rect(119, ty(960), 12, ty(900) - ty(960), 't');
    P.rect(122, ty(G.T), 6, ty(300) - ty(G.T), 'o'); P.rect(116, ty(G.T) - 1, 3, 3, 'w');
    if (!G.ptr.down && G.t < 3) P.otext('HOLD', 66, 20, 'y', 2, 'center');
  }
};

// 10. Micromotor — grind away the red excess, don't dig into the crown
GAMES.micromotor = {
  dur: 35,
  init(G) {
    G.bx = 26; G.by = 50; G.bw = 92; G.bh = 86;
    const M = crownMask(72, 92, 30, 28); G.M = M;
    G.typ = new Uint8Array(G.bw * G.bh); G.wear = new Float32Array(G.bw * G.bh);
    for (let y = 0; y < G.bh; y++) for (let x = 0; x < G.bw; x++) {
      const mx = G.bx + x - M.x0, my = G.by + y - M.y0;
      if (mx >= 0 && my >= 0 && mx < M.w && my < M.h && M.m[my * M.w + mx]) G.typ[y * G.bw + x] = 1;
    }
    G.total = 0;
    const picks = [6, 20, 34, 50, 66, 82];
    for (const k of picks) {
      const [px, py] = M.pts[k], r = 4 + Math.floor(Math.random() * 2);
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
        if (x * x + y * y > r * r) continue;
        const gx = Math.round(px + x - G.bx), gy = Math.round(py + y - G.by);
        if (gx < 0 || gy < 0 || gx >= G.bw || gy >= G.bh) continue;
        const i = gy * G.bw + gx; if (G.typ[i] === 0) { G.typ[i] = 2; G.total++; }
      }
    }
    G.removed = 0; G.gouge = 0; G.cd = 0;
  },
  update(G, dt) {
    G.cd -= dt;
    if (G.ptr.down) {
      SFX.hum(true, 420);
      const tx = G.ptr.x, ty = G.ptr.y - 14; let dug = false;
      for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
        if (x * x + y * y > 12) continue;
        const gx = Math.round(tx + x - G.bx), gy = Math.round(ty + y - G.by);
        if (gx < 0 || gy < 0 || gx >= G.bw || gy >= G.bh) continue;
        const i = gy * G.bw + gx;
        if (G.typ[i] === 2) { G.wear[i] += dt * 7; if (G.wear[i] >= 1) { G.typ[i] = 0; G.removed++; if (Math.random() < 0.3) G.burst(tx, ty, 'R', 1, 40); } }
        else if (G.typ[i] === 1) { G.wear[i] += dt * 1.4; if (G.wear[i] >= 1) { G.typ[i] = 3; G.gouge++; dug = true; } }
      }
      if (dug && G.cd <= 0) { G.cd = 0.6; SFX.bad(); G.float('OUPS', tx, ty - 10, 'R'); G.shake(0.12); }
      if (Math.random() < 0.6) G.burst(tx, ty, 'i', 1, 40, 60);
    } else SFX.hum(false);
    G.progress = G.removed / G.total;
    if (G.progress >= 0.98) G.finish(100 - G.gouge * 0.8 - timeScore(G.t, 15, 3));
  },
  timeup: G => G.progress * 70 - G.gouge * 0.8,
  draw(P, G) {
    labBg(P, 150);
    P.box(60, 124, 24, 26, 'G', 'k', 'g');
    for (let y = 0; y < G.bh; y++) for (let x = 0; x < G.bw; x++) {
      const t = G.typ[y * G.bw + x]; if (!t) continue;
      let c = t === 1 ? 'i' : t === 2 ? ((x + y) % 2 ? 'R' : 'r') : 'G';
      if (t === 1) { const nb = (dx, dy) => { const xx = x + dx, yy = y + dy; return xx < 0 || yy < 0 || xx >= G.bw || yy >= G.bh ? 0 : G.typ[yy * G.bw + xx]; }; if (!nb(1, 0) || !nb(-1, 0) || !nb(0, 1) || !nb(0, -1)) c = 'G'; }
      P.px(G.bx + x, G.by + y, c);
    }
    P.box(4, 156, 52, 30, 'd', 'k', 'G'); P.rect(7, 160, 46, 14, 'k'); P.text(G.ptr.down ? '35000' : '0', 51, 162, 'c', 2, 'right');
    if (G.ptr.down) {
      const x = G.ptr.x, y = G.ptr.y - 14;
      P.ring(x, y, 5, 'y');
      P.line(x + 3, y + 3, x + 12, y + 12, 'y', 2);
      P.line(x + 12, y + 12, x + 40, y + 40, 'k', 7); P.line(x + 12, y + 12, x + 40, y + 40, 'g', 5); P.line(x + 14, y + 12, x + 40, y + 38, 'w', 1);
    }
  }
};

// 11. Articulator — tap the high spots before the jaw closes
GAMES.articulator = {
  dur: 40,
  init(G) { G.round = 0; G.fixed = 0; G.total = 0; G.phase = 'opening'; G.pt = 0; G.open = 0; G.spots = []; },
  down(G, x, y) {
    if (G.phase !== 'wait') return;
    for (const s of G.spots) if (!s.done && dist(x, y, s.x, s.y) < 10) {
      s.hp--; G.burst(s.x, s.y, 'i', 4, 30); SFX.pop();
      if (s.hp <= 0) { s.done = true; G.fixed++; G.float('+1', s.x, s.y - 8, 'l'); }
      return;
    }
  },
  update(G, dt) {
    G.pt += dt;
    if (G.phase === 'opening') {
      G.open = clamp(G.pt / 0.4);
      if (G.pt >= 0.4) {
        G.phase = 'wait'; G.pt = 0;
        const n = Math.min(5, 2 + Math.floor(G.round / 1.5));
        const teeth = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - 0.5).slice(0, n);
        G.spots = teeth.map(k => ({ x: 34 + k * 14, y: 118, hp: 2, done: false }));
        G.total += n; G.win = 3.4 - G.round * 0.35;
      }
    } else if (G.phase === 'wait') {
      if (G.pt >= G.win || G.spots.every(s => s.done)) { G.phase = 'closing'; G.pt = 0; }
    } else if (G.phase === 'closing') {
      G.open = 1 - clamp(G.pt / 0.25);
      if (G.pt >= 0.25 && !G.judged) {
        G.judged = true;
        const left = G.spots.filter(s => !s.done).length;
        if (left) { G.shake(0.3); SFX.bad(); G.float('CLACK!', 72, 70, 'R'); } else { SFX.good(); G.float('PERFECT', 72, 70, 'l'); }
      }
      if (G.pt >= 0.8) { G.judged = false; G.round++; G.phase = 'opening'; G.pt = 0; if (G.round >= 5) G.finish((G.fixed / G.total) * 100); }
    }
    G.progress = G.round / 5;
  },
  timeup: G => (G.total ? (G.fixed / G.total) * 100 * (G.round / 5) : 0),
  draw(P, G) {
    labBg(P, 156);
    P.box(14, 138, 118, 8, 'g', 'k', 'w');
    P.box(118, 54, 8, 86, 'g', 'k', 'w');
    const lift = Math.round(G.open * 34);
    plasterPx(P, 28, 126, 84, 'w', 'i');
    for (const s of G.spots) if (!s.done) { P.rect(s.x - 4, s.y - 1, 9, 5, s.hp > 1 ? 'r' : 'R'); P.rect(s.x - 3, s.y - 1, 7, 1, 'R'); if (G.phase === 'wait' && Math.floor(G.t * 8) % 2) P.ring(s.x, s.y + 1, 8, 'R'); }
    const uy = 111 - lift;
    P.line(122, 58, 22, uy - 16, 'k', 6); P.line(122, 58, 22, uy - 16, 'g', 4);
    P.box(20, uy - 16, 6, 6, 'G', 'k');
    P.rect(22, uy - 12, 3, 4, 'G');
    plasterPx(P, 28, uy, 84, 'w', 'i', true);
    P.circle(122, 58, 5, 'k'); P.circle(122, 58, 4, 'G');
    if (G.phase === 'wait') { const f = clamp(1 - G.pt / G.win); P.rect(28, 148, 84, 4, 'k'); P.rect(28, 148, Math.round(84 * f), 4, f > 0.3 ? 'y' : 'r'); }
    for (let r = 0; r < 5; r++) P.rect(46 + r * 10, 172, 7, 7, r < G.round ? 'l' : r === G.round ? 'y' : 'G');
  }
};

// 12. Polishing lathe — keep the crown moving on the wheel
GAMES.polisher = {
  dur: 30,
  init(G) { G.shine = 0; G.heat = 0; G.over = 0; G.spd = 0; G.cx = 72; G.cy = 150; G.rot = 0; },
  update(G, dt) {
    G.rot += dt * 14;
    if (G.ptr.down) {
      const nx = G.ptr.x, ny = G.ptr.y - 14;
      const v = dist(nx, ny, G.cx, G.cy) / dt; G.spd = lerp(G.spd, v, Math.min(1, dt * 8)); G.cx = nx; G.cy = ny;
    } else G.spd = lerp(G.spd, 0, Math.min(1, dt * 8));
    const d = dist(G.cx, G.cy, 72, 62);
    G.touch = G.ptr.down && d > 18 && d < 48 && G.cy > 52;
    if (G.touch) {
      if (G.spd > 22) { G.shine += dt * 0.19; G.heat = Math.max(0, G.heat - dt * 0.25); if (Math.random() < 0.5) G.burst(G.cx, G.cy - 12, 'Y', 1, 40, 40); }
      else { G.heat += dt * 0.7; if (Math.random() < 0.3) G.burst(G.cx, G.cy - 12, 'g', 1, 20, -40); }
      SFX.hum(true, 180);
    } else { G.heat = Math.max(0, G.heat - dt * 0.4); SFX.hum(false); }
    if (G.heat >= 1) { G.over++; G.heat = 0.35; G.shake(0.3); SFX.bad(); G.float('HOT!', G.cx, G.cy - 20, 'R'); }
    G.progress = clamp(G.shine);
    if (G.shine >= 1) G.finish(100 - G.over * 20 - timeScore(G.t, 10, 3));
  },
  timeup: G => G.shine * 70 - G.over * 20,
  draw(P, G) {
    labBg(P, 176);
    P.box(104, 44, 38, 36, 'd', 'k', 'G'); P.rect(110, 70, 6, 4, 'l'); P.rect(94, 59, 12, 5, 'g');
    P.circle(72, 62, 28, 'k'); P.circle(72, 62, 27, 'w'); P.ring(72, 62, 20, 'Y');
    for (let k = 0; k < 10; k++) { const a = G.rot + k * TAU / 10; P.line(72 + Math.cos(a) * 6, 62 + Math.sin(a) * 6, 72 + Math.cos(a) * 26, 62 + Math.sin(a) * 26, 'g'); }
    P.circle(72, 62, 5, 'G');
    const sh = G.shine, cc = sh < 0.35 ? 'I' : sh < 0.75 ? 'i' : 'w';
    crownSprite(P, G.cx - 14, G.cy - 12, cc, 2, 'G', sh > 0.4 ? 'w' : cc);
    const ns = Math.floor(sh * 5);
    for (let k = 0; k < ns; k++) if ((Math.floor(G.t * 5) + k) % 3 === 0) { const x = G.cx - 10 + rnd(k) * 20, y = G.cy - 8 + rnd(k + 4) * 14; P.rect(x, y - 2, 1, 5, 'w'); P.rect(x - 2, y, 5, 1, 'w'); }
    P.rect(4, 94, 8, 76, 'k'); P.rect(5, 95 + Math.round(74 * (1 - G.heat)), 6, Math.round(74 * G.heat), G.heat > 0.7 ? 'R' : 'o');
    P.text('HOT', 2, 174, 'o', 2);
    if (!G.ptr.down && G.t < 3) P.otext('DRAG UP', 72, 118, 'y', 2, 'center');
  }
};

// 13. Steam cleaner — clean the wax, don't hit the hand
GAMES.steam = {
  dur: 30,
  init(G) {
    G.M = crownMask(70, 96, 28, 26); G.wax = new Float32Array(G.M.w * G.M.h); G.total = 0; G.ouch = 0; G.cd = 0;
    for (let b = 0; b < 8; b++) {
      const k = Math.floor(Math.random() * G.M.pts.length), [px, py] = G.M.pts[k];
      const cx = lerp(px, 70, 0.25 + Math.random() * 0.5), cy = lerp(py, 96, 0.25 + Math.random() * 0.5), r = 4 + Math.random() * 3;
      eachNear(G.M, cx, cy, r, i => { if (!G.wax[i]) { G.wax[i] = 1; G.total++; } });
    }
    G.clean = 0;
  },
  update(G, dt) {
    G.cd -= dt;
    if (G.ptr.down) {
      SFX.hum(true, 90 + Math.random() * 30);
      const tx = G.ptr.x, ty = G.ptr.y - 18;
      eachNear(G.M, tx, ty, 8, (i, d) => { if (G.wax[i] > 0) { G.wax[i] -= dt * (4.5 - d * 0.35); if (G.wax[i] <= 0) { G.wax[i] = 0; G.clean++; } } });
      if (tx > 104 && ty > 72 && ty < 124 && G.cd <= 0) { G.ouch++; G.cd = 0.8; G.shake(0.3); SFX.bad(); G.float('OUCH!', 120, 66, 'R'); }
      if (Math.random() < 0.9) G.parts.push({ x: G.ptr.x, y: G.ptr.y - 8, vx: (Math.random() - 0.5) * 20, vy: -60, life: 0.25, c: 'w', g: 0 });
    } else SFX.hum(false);
    G.progress = G.clean / G.total;
    if (G.progress >= 0.97) G.finish(100 - G.ouch * 15 - timeScore(G.t, 10, 3));
  },
  timeup: G => G.progress * 70 - G.ouch * 15,
  draw(P, G) {
    labBg(P, 166);
    drawMask(P, G.M, (i, x, y) => G.M.edge[i] ? 'G' : G.wax[i] > 0 ? ((x + y) % 3 ? 't' : 'T') : (x >= 6 && x <= 7 && y >= 12 && y <= 24 ? 'w' : 'i'));
    // tweezers + hand
    P.line(98, 92, 132, 82, 'k', 3); P.line(98, 100, 132, 96, 'k', 3); P.line(98, 92, 132, 82, 'g'); P.line(98, 100, 132, 96, 'g');
    P.box(112, 74, 34, 50, 's', 'k'); P.rect(112, 84, 10, 4, 'k'); P.rect(112, 96, 10, 4, 'k'); P.rect(113, 75, 32, 2, 'Y');
    // tank
    P.box(4, 140, 40, 30, 'g', 'k', 'w'); P.rect(10, 146, 12, 8, 'k'); P.text('3', 19, 148, 'c', 1, 'right'); P.rect(28, 147, 10, 4, 'o');
    if (G.ptr.down) {
      const x = G.ptr.x, y = G.ptr.y;
      P.box(x - 4, y - 8, 9, 16, 'g', 'k', 'w'); P.rect(x - 1, y - 12, 3, 4, 'G');
      P.line(x, y + 8, 24, 140, 'd', 2);
      for (let k = 0; k < 4; k++) { const r = 2 + k * 1.5; P.circle(x + (rnd(k + Math.floor(G.t * 20)) - 0.5) * 6, y - 14 - k * 2, r, k % 2 ? 'w' : 'g'); }
    }
  }
};

// 14. Wax knife — heat in the flame, then drag over the shape
GAMES.waxknife = {
  dur: 45,
  init(G) {
    const M = crownMask(88, 82, 24, 22); G.M = M; G.heat = 0; G.over = 0; G.burn = 0; G.cd = 0;
    G.blocks = [];
    for (let y = 0; y < M.h; y += 6) for (let x = 0; x < M.w; x += 6) {
      let n = 0; for (let yy = y; yy < y + 6 && yy < M.h; yy++) for (let xx = x; xx < x + 6 && xx < M.w; xx++) n += M.m[yy * M.w + xx];
      if (n >= 14) G.blocks.push({ x: M.x0 + x, y: M.y0 + y, f: false });
    }
    G.filled = 0;
  },
  update(G, dt) {
    G.cd -= dt;
    const tx = G.ptr.x, ty = G.ptr.y - 12;
    G.inFlame = G.ptr.down && tx < 40 && ty > 120 && ty < 172;
    if (G.inFlame) {
      G.heat = Math.min(1, G.heat + dt * 1.1);
      if (G.heat >= 1) { G.burn += dt; if (G.burn > 0.7 && G.cd <= 0) { G.over++; G.cd = 1; G.burn = 0; SFX.bad(); G.float('BURN!', 30, 110, 'R'); G.burst(20, 120, 'g', 8, 30, -60); } }
    } else { G.burn = 0; G.heat = Math.max(0, G.heat - dt * 0.06); }
    if (G.ptr.down && !G.inFlame) {
      for (const b of G.blocks) if (!b.f && tx >= b.x - 1 && tx < b.x + 7 && ty >= b.y - 1 && ty < b.y + 7) {
        if (G.heat > 0.15) { b.f = true; G.filled++; G.heat -= 0.075; SFX.pop(); G.burst(b.x + 3, b.y + 3, 'l', 3, 20); }
        else if (G.cd <= 0) { G.cd = 0.7; SFX.tick(); G.float('COLD', tx, ty - 10, 'c'); }
      }
    }
    G.progress = G.filled / G.blocks.length;
    if (G.filled >= G.blocks.length) G.finish(100 - G.over * 15 - timeScore(G.t, 18, 2));
  },
  timeup: G => G.progress * 70 - G.over * 15,
  draw(P, G) {
    labBg(P, 172);
    // burner
    P.box(8, 150, 28, 22, 'B', 'k', 'c'); P.rect(19, 144, 6, 7, 'G');
    const fl = Math.floor(G.t * 12) % 3;
    P.rect(17, 128 - fl, 10, 16 + fl, 'o'); P.rect(19, 124 - fl, 6, 6, 'y'); P.rect(20, 134, 4, 9, 'Y'); P.rect(21, 120 - fl, 2, 4, 'y');
    // die on stand
    P.box(72, 150, 34, 22, 'G', 'k', 'g');
    for (let y = 104; y < 150; y++) { const w = 10 + Math.floor((y - 104) * 0.18); P.rect(88 - w, y, w * 2, 1, y === 104 ? 'Y' : 'y'); }
    P.rect(78, 104, 1, 46, 'm'); P.rect(97, 104, 1, 46, 'm');
    for (const b of G.blocks) {
      if (b.f) { P.rect(b.x, b.y, 6, 6, 't'); P.rect(b.x, b.y, 6, 1, 'l'); P.rect(b.x + 5, b.y, 1, 6, 'T'); }
      else { P.px(b.x, b.y, 'g'); P.px(b.x + 5, b.y + 5, 'g'); if ((Math.floor(G.t * 3) + b.x) % 4 === 0) P.px(b.x + 2, b.y + 2, 'G'); }
    }
    // heat bar
    P.rect(4, 16, 60, 6, 'k'); P.rect(5, 17, Math.round(58 * G.heat), 4, G.heat > 0.95 ? 'R' : G.heat > 0.15 ? 'o' : 'c');
    if (G.ptr.down) {
      const x = G.ptr.x, y = G.ptr.y - 12;
      const tip = G.heat > 0.6 ? 'R' : G.heat > 0.15 ? 'o' : 'g';
      P.line(x, y, x + 10, y - 10, tip, 2); P.line(x + 10, y - 10, x + 36, y - 36, 'k', 5); P.line(x + 10, y - 10, x + 36, y - 36, 'G', 3);
      if (G.heat > 0.15 && !G.inFlame) P.rect(x - 1, y - 1, 3, 3, 'l');
    }
    if (G.t < 3 && !G.ptr.down) { P.otext('1', 22, 104, 'y', 2, 'center'); P.otext('2', 88, 50, 'y', 2, 'center'); }
  }
};

// 15. Vacuum mixer — fill water, fill powder, then hold the vacuum steady
GAMES.vacuum = {
  dur: 45,
  BANDS: [[0.36, 0.44], [0.70, 0.78]],
  init(G) { G.phase = 0; G.level = 0; G.water = 0; G.sc = []; G.vac = 0; G.hold = 0; G.over = 0; G.pt = 0; G.rot = 0; G.spill = false; },
  up(G) {
    if (G.phase < 2 && G.level > (G.phase ? G.water : 0) + 0.02) GAMES.vacuum.judge(G);
  },
  judge(G) {
    const [a, b] = this.BANDS[G.phase], mid = (a + b) / 2;
    const inside = G.level >= a && G.level <= b;
    const s = G.spill ? 0 : inside ? 100 - Math.abs(G.level - mid) * 300 : Math.max(0, 70 - Math.abs(G.level - mid) * 500);
    G.sc.push(s); inside ? SFX.good() : SFX.bad(); G.float(inside ? 'OK!' : 'OFF', 56, 70, inside ? 'l' : 'R');
    if (G.phase === 0) G.water = G.level;
    G.phase++; G.pt = 0; G.spill = false;
  },
  update(G, dt) {
    G.pt += dt; G.rot += dt * (G.phase === 2 ? 14 : 0);
    if (G.phase < 2) {
      if (G.ptr.down) { G.level += dt * 0.22; if (G.level > this.BANDS[G.phase][1] + 0.12) { G.spill = true; G.shake(); G.level = this.BANDS[G.phase][1] + 0.12; this.judge(G); } }
    } else {
      G.vac = clamp(G.vac + (G.ptr.down ? 0.55 : -0.4) * dt, 0, 1.1);
      const ok = G.vac >= 0.65 && G.vac <= 0.9;
      if (ok) G.hold += dt; if (G.vac > 1) G.over += dt;
      SFX.hum(G.ptr.down, 80 + G.vac * 60);
      if (G.hold >= 3) { G.sc.push(Math.max(0, 100 - G.over * 30 - Math.max(0, G.pt - 6) * 5)); G.finish(G.sc.reduce((a, b) => a + b, 0) / 3); }
    }
    G.progress = G.phase < 2 ? G.phase / 3 : (2 + clamp(G.hold / 3)) / 3;
  },
  timeup: G => G.sc.reduce((a, b) => a + b, 0) / 3,
  draw(P, G) {
    labBg(P, 170);
    P.box(96, 18, 44, 152, 'g', 'k', 'w');
    P.circle(118, 52, 13, 'k'); P.circle(118, 52, 12, 'w');
    for (let k = 0; k <= 6; k++) { const a = Math.PI * 0.75 + k / 6 * Math.PI * 1.5; P.px(118 + Math.cos(a) * 10, 52 + Math.sin(a) * 10, k >= 4 && k <= 5 ? 't' : 'G'); }
    const na = Math.PI * 0.75 + clamp(G.vac / 1.1) * Math.PI * 1.5; P.line(118, 52, 118 + Math.cos(na) * 9, 52 + Math.sin(na) * 9, 'r');
    P.rect(112, 74, 12, 6, G.phase === 2 && G.ptr.down ? 'l' : 'G');
    for (let k = 0; k < 3; k++) P.rect(104 + k * 10, 150, 7, 7, k < G.phase ? 'l' : k === G.phase ? 'y' : 'G');
    // bowl
    const bx = 22, by = 92, bw = 64, bh = 74;
    P.rect(bx - 1, by, bw + 2, bh + 1, 'k'); P.rect(bx, by, bw, bh, 'n');
    const lvl = y => by + bh - Math.round(y * bh);
    if (G.phase >= 1 || G.level > 0) {
      const wTop = lvl(G.phase === 0 ? G.level : G.water);
      if (G.phase === 0) P.rect(bx, wTop, bw, by + bh - wTop, 'B');
      else {
        const top = lvl(G.phase === 1 ? G.level : Math.max(G.level, G.water));
        P.rect(bx, top, bw, by + bh - top, G.phase === 2 ? (G.hold > 1.5 ? 'w' : 'i') : 'I');
        if (G.phase === 1) P.rect(bx, wTop, bw, by + bh - wTop, 'b');
        if (G.phase === 2) { const nb = Math.round(10 * (1 - clamp(G.hold / 3))); for (let k = 0; k < nb; k++) P.ring(bx + 6 + rnd(k) * (bw - 12), top + 6 + rnd(k + 5) * (by + bh - top - 10), 1, 'G'); }
      }
    }
    if (G.phase < 2) { const [a, b] = this.BANDS[G.phase]; P.rect(bx - 6, lvl(b), 5, lvl(a) - lvl(b), 't'); P.rect(bx + bw + 1, lvl(b), 5, lvl(a) - lvl(b), 't'); }
    P.rect(bx, by, 2, bh, 'c');
    if (G.phase === 0 && G.ptr.down) { P.box(46, 16, 16, 10, 'g', 'k'); P.rect(52, 26, 4, by - 26 + (bh - Math.round(G.level * bh)), 'B'); }
    if (G.phase === 1 && G.ptr.down) { P.box(42, 20, 24, 10, 'I', 'k'); for (let k = 0; k < 8; k++) P.px(48 + rnd(k) * 12, 30 + ((G.t * 90 + k * 13) % 50), 'I'); }
    if (G.phase === 2) {
      P.box(bx - 2, by - 8, bw + 4, 8, 'G', 'k'); P.rect(53, 26, 3, 58, 'G'); P.rect(bx + bw + 2, by - 6, 12, 4, 'G');
      const w = Math.round(Math.cos(G.rot) * 22); P.rect(54 - Math.abs(w), by + 40, Math.abs(w) * 2 + 1, 3, 'G'); P.rect(53, by, 3, 44, 'G');
    }
    if (!G.ptr.down && G.pt < 2.5) P.otext('HOLD', 54, 60, 'y', 2, 'center');
  }
};
