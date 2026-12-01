'use strict';
/* Crimson Dusk — an original 2D pixel-art sword action game (HTML5 canvas, touch + keyboard). */
(() => {
// ================= setup =================
const $ = id => document.getElementById(id);
const cvs = $('game'), ctx = cvs.getContext('2d');
const H = 192, GY = 154, WORLD = 1000;
let W = 384;
const ents = document.createElement('canvas'), g = ents.getContext('2d');
let D = g; // current pixel-drawing context
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - (1 - t) * (1 - t) * (1 - t);
const TAU = Math.PI * 2;

// ================= pixel primitives =================
function line(x0, y0, x1, y1, w = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy; const o = (w - 1) >> 1;
  for (let n = 0; n < 400; n++) {
    D.fillRect(x0 - o, y0 - o, w, w);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}
function poly(p) { // p = [[x,y],...]
  let minY = 1e9, maxY = -1e9;
  for (const q of p) { if (q[1] < minY) minY = q[1]; if (q[1] > maxY) maxY = q[1]; }
  const xs = [];
  for (let y = Math.round(minY); y <= Math.round(maxY); y++) {
    const yc = y + 0.01; xs.length = 0;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
    }
    xs.sort((m, n) => m - n);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const x0 = Math.round(xs[i]), x1 = Math.round(xs[i + 1]);
      if (x1 >= x0) D.fillRect(x0, y, x1 - x0 + 1, 1);
    }
  }
}
function disc(cx, cy, r) {
  cx = Math.round(cx); cy = Math.round(cy); r = Math.max(0, Math.round(r));
  for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y) + 0.35); D.fillRect(cx - w, cy + y, 2 * w + 1, 1); }
}
// local-space transform for a character facing left/right
function mkT(x, y, face, s = 1) {
  const ox = Math.round(x - camX), oy = Math.round(y);
  const T = (p) => [ox + face * p[0] * s, oy + p[1] * s];
  T.L = (a, b, w = 1) => { const A = T(a), B = T(b); line(A[0], A[1], B[0], B[1], Math.max(1, Math.round(w * s))); };
  T.P = (pts) => poly(pts.map(T));
  T.C = (p, r) => { const A = T(p); disc(A[0], A[1], r * s); };
  T.R = (p, w, h) => { const A = T(p); D.fillRect(Math.round(face > 0 ? A[0] : A[0] - w * s + 1), Math.round(A[1]), Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))); };
  return T;
}
function ik(a, b, l1, l2, bend) {
  let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
  const max = l1 + l2 - 0.01;
  let fx = b[0], fy = b[1];
  if (d > max) { fx = a[0] + dx / d * max; fy = a[1] + dy / d * max; dx = fx - a[0]; dy = fy - a[1]; d = max; }
  if (d < 0.01) return [[a[0], a[1] + l1], [fx, fy]];
  const m = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - m * m));
  const mx = a[0] + dx * m / d, my = a[1] + dy * m / d;
  return [[mx - dy / d * h * bend, my + dx / d * h * bend], [fx, fy]];
}
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];

// tiny 3x5 digit font
const DIG = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];
function digits(str, x, y, col, sh) {
  const s = String(str); x = Math.round(x - s.length * 2); y = Math.round(y);
  for (const pass of [sh, col]) {
    if (!pass) continue;
    D.fillStyle = pass; const o = pass === sh ? 1 : 0;
    for (let i = 0; i < s.length; i++) {
      const gl = DIG[+s[i]]; if (!gl) continue;
      for (let k = 0; k < 15; k++) if (gl[k] === '1') D.fillRect(x + i * 4 + (k % 3) + o, y + ((k / 3) | 0) + o, 1, 1);
    }
  }
}

// ================= audio (synthesized) =================
let ac = null, master = null, noiseBuf = null, soundOn = true, musicNodes = null;
function initAudio() {
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = soundOn ? 0.55 : 0; master.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      startMusic();
    }
    if (ac.state === 'suspended') ac.resume();
  } catch (e) { ac = null; }
}
function nz(dur, f0, f1, q, vol, type = 'bandpass', delay = 0) {
  if (!ac) return; const t = ac.currentTime + delay;
  const s = ac.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = rnd(0.8, 1.2);
  const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const gn = ac.createGain(); gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(gn).connect(master); s.start(t); s.stop(t + dur + 0.02);
}
function tone(f0, f1, dur, vol, type = 'sine', delay = 0) {
  if (!ac) return; const t = ac.currentTime + delay;
  const o = ac.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const gn = ac.createGain(); gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(gn).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
const SFX = {
  swing: (h) => nz(0.16, 600 + h * 300, 4200, 1.4, 0.32),
  heavy: () => { nz(0.28, 300, 3000, 1.2, 0.45); tone(220, 90, 0.2, 0.12, 'triangle'); },
  hit: (big) => { nz(0.09, 2600, 500, 0.9, 0.5); tone(big ? 150 : 210, 45, big ? 0.22 : 0.12, big ? 0.55 : 0.38, 'square'); },
  kill: () => { nz(0.4, 1800, 120, 0.7, 0.45, 'lowpass'); tone(120, 30, 0.35, 0.4, 'sawtooth'); },
  jump: () => tone(300, 620, 0.09, 0.12, 'square'),
  dash: () => nz(0.2, 2500, 400, 0.8, 0.35),
  hurt: () => { tone(400, 80, 0.25, 0.35, 'sawtooth'); nz(0.15, 900, 300, 0.7, 0.4); },
  land: () => nz(0.07, 500, 150, 0.8, 0.2, 'lowpass'),
  zing: () => { tone(1800, 3200, 0.12, 0.12, 'sine'); nz(0.12, 6000, 2000, 2, 0.2); },
  boom: () => { nz(0.9, 1500, 60, 0.6, 0.7, 'lowpass'); tone(90, 25, 0.8, 0.6, 'sine'); },
  slam: () => { nz(0.4, 800, 60, 0.6, 0.6, 'lowpass'); tone(70, 30, 0.35, 0.5, 'sine'); },
  wind: () => tone(500, 900, 0.18, 0.06, 'triangle'),
  orb: () => { tone(880, 1320, 0.1, 0.12, 'sine'); tone(1320, 1760, 0.12, 0.08, 'sine', 0.06); },
  wave: () => { tone(220, 220, 0.6, 0.12, 'sawtooth'); tone(330, 330, 0.6, 0.08, 'sawtooth', 0.15); },
};
function startMusic() {
  if (!ac || musicNodes) return;
  const out = ac.createGain(); out.gain.value = 0.12; out.connect(master);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.connect(out);
  const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 180; lfo.connect(lg).connect(lp.frequency); lfo.start();
  [55, 55.4, 82.4].forEach(f => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); });
  const scale = [220, 261.6, 293.7, 329.6, 392, 440, 523.3];
  let step = 0;
  const bell = () => {
    if (!ac) return;
    if (mode === 'play' && Math.random() < 0.7) {
      const f = scale[(step * 3 + (Math.random() * 3 | 0)) % scale.length] * (Math.random() < 0.3 ? 0.5 : 1);
      const t = ac.currentTime, o = ac.createOscillator(), gn = ac.createGain();
      o.type = 'triangle'; o.frequency.value = f; gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.06, t + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      o.connect(gn).connect(out); o.start(t); o.stop(t + 1.7);
    }
    step++;
  };
  musicNodes = setInterval(bell, 600);
}
function setSound(on) {
  soundOn = on; if (master) master.gain.value = on ? 0.55 : 0;
  $('soundBtn').textContent = on ? 'الصوت: مفعّل' : 'الصوت: مطفي';
  try { localStorage.setItem('cd_sound', on ? '1' : '0'); } catch (e) {}
}
function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

// ================= input =================
const keys = { left: false, right: false };
const buf = { attack: 0, jump: 0, dash: 0, skill: 0 };
const press = k => { buf[k] = 8; initAudio(); };
const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
const KEYACT = { KeyZ: 'attack', KeyJ: 'attack', KeyX: 'jump', KeyK: 'jump', Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', KeyC: 'dash', KeyL: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash', KeyV: 'skill', KeyU: 'skill' };
addEventListener('keydown', e => {
  if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = true;
  else if (KEYACT[e.code] && !e.repeat) press(KEYACT[e.code]);
  else if ((e.code === 'Escape' || e.code === 'KeyP') && (mode === 'play' || mode === 'pause')) togglePause();
  else if (e.code === 'Enter' && (mode === 'title' || mode === 'over')) startGame();
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', e => { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false; });

// touch d-pad (slide between left/right)
const dpad = $('dpad'), padL = dpad.querySelector('.l'), padR = dpad.querySelector('.r');
const padPtrs = new Map();
function padUpdate() {
  let l = false, r = false; const rc = dpad.getBoundingClientRect(), mid = rc.left + rc.width / 2;
  for (const x of padPtrs.values()) { if (x < mid) l = true; else r = true; }
  keys.left = l; keys.right = r; padL.classList.toggle('on', l); padR.classList.toggle('on', r);
}
dpad.addEventListener('pointerdown', e => { e.preventDefault(); dpad.setPointerCapture(e.pointerId); padPtrs.set(e.pointerId, e.clientX); padUpdate(); initAudio(); });
dpad.addEventListener('pointermove', e => { if (padPtrs.has(e.pointerId)) { padPtrs.set(e.pointerId, e.clientX); padUpdate(); } });
const padEnd = e => { padPtrs.delete(e.pointerId); padUpdate(); };
dpad.addEventListener('pointerup', padEnd); dpad.addEventListener('pointercancel', padEnd); dpad.addEventListener('lostpointercapture', padEnd);
document.querySelectorAll('#btns button').forEach(b => {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('on'); press(k); buzz(8); });
  const up = () => b.classList.remove('on');
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
});
addEventListener('contextmenu', e => e.preventDefault());

// ================= world state =================
let mode = 'title', camX = 0, time = 0, stop = 0, shake = 0, timeScale = 1, slowT = 0, redFlash = 0;
let player, enemies, fx, parts, nums, orbs, shots, afterimgs, embers;
let wave = 0, queue = [], spawnT = 0, waveDelay = 0, score = 0, combo = 0, comboT = 0, best = 0, ult = null, deadT = 0, boss = null;
try { best = +localStorage.getItem('cd_best') || 0; } catch (e) {}

const HC = { coat: '#1d1f33', coatHi: '#33375a', coatDk: '#121322', trim: '#c4213b', skin: '#ecc9aa', hair: '#e4e8f2', hairSh: '#9aa1b8', pants: '#15161f', boot: '#0a0a12', blade: '#eef1f8', edge: '#ff3b5c', hilt: '#5a1424', guard: '#d6aa4f', scarf: '#c4213b', scarf2: '#8e1430', eye: '#7af0ff' };

// Combo moves (angles are local, facing right, y-down)
const MOVES = [
  { dur: 22, wind: 4, act: 5, a0: -2.1, a1: 0.95, reach: 6, dmg: 8, knock: 2.2, launch: 0, stop: 4, lunge: 1.8, hb: [-2, -40, 32, 2], next: 1, cancel: 9, lean: 0.4, c: '#ff2a50', c2: '#ffe0e6', r: 25, w: 6, sh: 1.5, snd: 0 },
  { dur: 22, wind: 4, act: 5, a0: 1.25, a1: -1.85, reach: 6, dmg: 9, knock: 2.4, launch: 0, stop: 4, lunge: 1.8, hb: [-2, -42, 32, 2], next: 2, cancel: 9, lean: 0.2, c: '#a34dff', c2: '#f0dcff', r: 25, w: 6, sh: 1.5, snd: 1 },
  { dur: 28, wind: 6, act: 6, a0: 3.5, a1: 6.15, reach: 6, dmg: 11, knock: 2.8, launch: -1.5, stop: 5, lunge: 2.2, hb: [-26, -46, 34, 2], next: 3, cancel: 12, lean: 0.35, c: '#ff2a50', c2: '#ffe0e6', r: 27, w: 7, sh: 2, snd: 2 },
  { dur: 36, wind: 7, act: 9, a0: -0.08, a1: 0.06, reach: 9, dmg: 18, knock: 6, launch: -3.6, stop: 10, lunge: 6.5, hb: [-6, -32, 46, 0], next: null, cancel: 99, lean: 0.65, thrust: true, c: '#a34dff', c2: '#ffffff', r: 0, w: 0, sh: 4, snd: 3 },
  { dur: 20, wind: 3, act: 5, a0: -2.0, a1: 1.5, reach: 6, dmg: 8, knock: 1.6, launch: -2.6, stop: 4, lunge: 1.2, hb: [-6, -42, 30, 10], next: 5, cancel: 9, lean: 0.25, air: true, c: '#ff2a50', c2: '#ffe0e6', r: 25, w: 6, sh: 1.5, snd: 0 },
  { dur: 26, wind: 3, act: 9, a0: -1.6, a1: 4.6, reach: 6, dmg: 10, knock: 3, launch: -2, stop: 6, lunge: 0.8, hb: [-30, -44, 30, 12], next: null, cancel: 99, lean: 0.1, air: true, c: '#a34dff', c2: '#f0dcff', r: 26, w: 6, sh: 2, snd: 2 },
];

const ETYPES = {
  husk: { hp: 34, w: 12, h: 20, score: 100, speed: 0.6 },
  wraith: { hp: 22, w: 14, h: 16, score: 150, speed: 1.1, fly: true },
  brute: { hp: 150, w: 18, h: 42, score: 400, speed: 0.4, heavy: true, poise: 32 },
  boss: { hp: 560, w: 24, h: 56, score: 3000, speed: 0.55, heavy: true, poise: 70, boss: true },
};

function newPlayer() {
  const p = { x: WORLD / 2, y: GY, vx: 0, vy: 0, face: 1, hp: 100, maxHp: 100, meter: 0, state: 'move', st: 0, move: -1, swing: 0, grounded: true, jumps: 0, airAtk: 0, inv: 0, dashCd: 0, anim: 0, hitSet: new Set(), scarf: [] };
  for (let i = 0; i < 8; i++) p.scarf.push({ x: p.x - i * 3, y: GY - 21, px: p.x - i * 3, py: GY - 21 });
  return p;
}
function resetWorld() {
  player = newPlayer(); enemies = []; fx = []; parts = []; nums = []; orbs = []; shots = []; afterimgs = [];
  wave = 0; queue = []; spawnT = 0; waveDelay = 60; score = 0; combo = 0; comboT = 0; ult = null; deadT = 0; boss = null;
  stop = 0; shake = 0; timeScale = 1; slowT = 0; redFlash = 0;
  camX = clamp(player.x - W / 2, 0, WORLD - W);
}

// ================= particles / fx =================
function spark(x, y, n, cols, sp = 3, grav = 0.12, life = 22) {
  for (let i = 0; i < n; i++) { const a = rnd(TAU), v = rnd(0.5, sp); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.5, life: life * rnd(0.6, 1.2), max: life, c: cols[i % cols.length], s: Math.random() < 0.3 ? 2 : 1, grav, streak: true }); }
}
function dust(x, y, n, dir = 0) {
  for (let i = 0; i < n; i++) parts.push({ x: x + rnd(-4, 4), y: y - rnd(2), vx: rnd(-1, 1) + dir * rnd(0.5, 1.5), vy: -rnd(0.2, 0.9), life: rnd(14, 26), max: 26, c: Math.random() < 0.5 ? '#4b4d66' : '#3a3c52', s: 2, grav: -0.01 });
}
function slash(owner, m) {
  fx.push({ type: 'arc', owner, face: owner.face, a0: m.a0, a1: m.a1, r: m.r, w: m.w, life: 0, max: 11, c: m.c, c2: m.c2 });
}
function lineFx(x0, y0, x1, y1, c, max = 14, w = 1) { fx.push({ type: 'line', x0, y0, x1, y1, c, life: 0, max, w }); }
function dmgNum(x, y, v, big) { nums.push({ x, y, v, life: 40, big }); }
function banner(text, sub, dur = 1600) {
  const b = $('banner'); b.innerHTML = text + (sub ? `<small>${sub}</small>` : ''); b.classList.add('on');
  clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.remove('on'), dur);
}

// ================= player =================
function startMove(i) {
  const p = player, m = MOVES[i];
  p.state = 'attack'; p.st = 0; p.move = i; p.hitSet.clear(); p.swing++;
  if (keys.left !== keys.right) p.face = keys.right ? 1 : -1;
  if (m.air) { p.airAtk++; p.vy = Math.min(p.vy, -0.8); }
}
function startUlt() {
  const p = player;
  p.meter = 0; p.state = 'ult'; p.st = 0; p.vx = 0; p.inv = 999;
  ult = { t: 0, lines: [] }; SFX.wind(); buzz(30);
}
function playerHitbox(m) {
  const p = player, h = m.hb;
  return p.face > 0 ? [p.x + h[0], p.y + h[1], p.x + h[2], p.y + h[3]] : [p.x - h[2], p.y + h[1], p.x - h[0], p.y + h[3]];
}
function hurtRect(e) {
  const t = ETYPES[e.type];
  return t.fly ? [e.x - t.w / 2, e.y - t.h / 2 - 2, e.x + t.w / 2, e.y + t.h / 2 + 2] : [e.x - t.w / 2, e.y - t.h, e.x + t.w / 2, e.y];
}
const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

function updatePlayer() {
  const p = player; p.anim++;
  if (p.inv > 0 && p.state !== 'ult') p.inv--;
  if (p.dashCd > 0) p.dashCd--;
  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let grav = 0.33;

  if (p.state === 'move') {
    const acc = p.grounded ? 0.55 : 0.32;
    if (dir) { p.vx += clamp(dir * 2.1 - p.vx, -acc, acc); p.face = dir; }
    else p.vx *= p.grounded ? 0.7 : 0.94;
    if (buf.jump && (p.grounded || p.jumps < 2)) {
      buf.jump = 0; p.vy = p.grounded ? -6.3 : -5.4; p.jumps = p.grounded ? 1 : 2; p.grounded = false; SFX.jump();
      if (p.jumps === 2) { spark(p.x, p.y, 8, ['#c86bff', '#f0dcff'], 1.6, 0, 14); }
      else dust(p.x, p.y, 5);
    } else if (buf.dash && p.dashCd <= 0) {
      buf.dash = 0; if (dir) p.face = dir;
      p.state = 'dash'; p.st = 0; p.inv = Math.max(p.inv, 14); p.dashCd = 26; p.vy = 0; SFX.dash(); dust(p.x, p.y, 6, -p.face);
    } else if (buf.skill && p.meter >= 100) {
      buf.skill = 0; startUlt();
    } else if (buf.attack) {
      if (p.grounded) { buf.attack = 0; startMove(0); }
      else if (p.airAtk < 1) { buf.attack = 0; startMove(4); }
    }
  } else if (p.state === 'attack') {
    const m = MOVES[p.move]; p.st++;
    const activeS = m.wind, activeE = m.wind + m.act;
    if (p.st === activeS) {
      if (m.thrust) { lineFx(p.x - p.face * 10, p.y - 18, p.x + p.face * 62, p.y - 18, '#ffffff', 16, 1); lineFx(p.x - p.face * 4, p.y - 30, p.x + p.face * 56, p.y - 6, m.c, 18, 1); lineFx(p.x - p.face * 4, p.y - 6, p.x + p.face * 56, p.y - 30, '#ff2a50', 18, 1); SFX.heavy(); }
      else { slash(p, m); SFX.swing(m.snd); }
    }
    if (p.st <= activeE) p.vx = p.face * m.lunge * (p.st < activeS ? 0.4 : 1);
    else p.vx *= p.grounded ? 0.72 : 0.9;
    if (m.thrust && p.st >= activeS && p.st < activeE && p.anim % 2 === 0) afterimgs.push({ x: p.x, y: p.y, face: p.face, pose: heroPose(p), life: 14, c: '#a34dff' });
    if (m.air) { grav = 0.12; if (p.vy > 1) p.vy = 1; }
    if (p.st >= activeS && p.st < activeE) checkPlayerHits(m);
    // cancels
    if (p.st >= m.cancel) {
      if (buf.attack && m.next !== null) { buf.attack = 0; startMove(m.next); }
      else if (buf.dash && p.dashCd <= 0) { buf.dash = 0; p.state = 'move'; buf.dash = 8; }
      else if (buf.jump && (p.grounded || p.jumps < 2)) { p.state = 'move'; }
    }
    if (p.state === 'attack' && p.st >= m.dur) p.state = 'move';
    if (m.air && p.grounded && p.st > activeE) p.state = 'move';
  } else if (p.state === 'dash') {
    p.st++; grav = 0; p.vy = 0;
    p.vx = p.face * (6.5 - p.st * 0.25);
    if (p.st % 2 === 0) afterimgs.push({ x: p.x, y: p.y, face: p.face, pose: heroPose(p), life: 12, c: '#7b2cd6' });
    if (buf.attack && p.st >= 3 && p.grounded) { buf.attack = 0; startMove(3); }
    else if (p.st >= 12) { p.state = 'move'; p.vx = p.face * 2; }
  } else if (p.state === 'hurt') {
    p.st++; p.vx *= 0.88; if (p.st >= 20) p.state = 'move';
  } else if (p.state === 'dead') {
    p.st++; p.vx *= 0.9;
  } else if (p.state === 'ult') {
    p.st++; grav = p.grounded ? 0.33 : 0.05; p.vx = 0; if (!p.grounded) p.vy *= 0.8;
  }

  p.vy += grav; if (p.vy > 7) p.vy = 7;
  p.x += p.vx; p.y += p.vy;
  if (p.y >= GY) {
    if (!p.grounded && p.vy > 3) { dust(p.x, GY, 5); SFX.land(); }
    p.y = GY; p.vy = 0; p.grounded = true; p.jumps = 0; p.airAtk = 0;
  } else p.grounded = false;
  if (p.x < 10) { p.x = 10; p.vx = 0; } if (p.x > WORLD - 10) { p.x = WORLD - 10; p.vx = 0; }
  if (p.state === 'move' && !p.grounded && p.airAtk >= 1 && buf.attack && p.airAtk < 2) { buf.attack = 0; startMove(5); }
  updateScarf(p);
}
function updateScarf(p) {
  const pose = heroPose(p), sl = Math.sin(pose.lean), cl = Math.cos(pose.lean);
  const nx = sl * 10, ny = -12 + pose.bob - cl * 10;
  const a = p.scarf[0]; a.x = p.x + p.face * (nx - 1); a.y = p.y + ny + 1; a.px = a.x; a.py = a.y;
  for (let i = 1; i < p.scarf.length; i++) {
    const q = p.scarf[i], vx = (q.x - q.px) * 0.86, vy = (q.y - q.py) * 0.86;
    q.px = q.x; q.py = q.y;
    q.x += vx - p.face * 0.22 + Math.sin(time * 0.12 + i * 0.9) * 0.12; q.y += vy + 0.1 + Math.cos(time * 0.1 + i) * 0.05;
  }
  for (let k = 0; k < 3; k++) for (let i = 1; i < p.scarf.length; i++) {
    const a1 = p.scarf[i - 1], b = p.scarf[i], dx = b.x - a1.x, dy = b.y - a1.y, d = Math.hypot(dx, dy) || 1, f = (d - 3) / d;
    if (i > 1) { a1.x += dx * f * 0.5; a1.y += dy * f * 0.5; b.x -= dx * f * 0.5; b.y -= dy * f * 0.5; }
    else { b.x -= dx * f; b.y -= dy * f; }
    if (b.y > GY - 1) b.y = GY - 1;
  }
}
function checkPlayerHits(m) {
  const box = playerHitbox(m);
  for (const e of enemies) {
    if (e.dead || player.hitSet.has(e)) continue;
    if (overlap(box, hurtRect(e))) { player.hitSet.add(e); hitEnemy(e, m.dmg, m.knock, m.launch, player.face, m.stop, m.sh, m.c); }
  }
}
function hitEnemy(e, dmg, knock, launch, dir, hstop, sh, col) {
  const t = ETYPES[e.type];
  const crit = Math.random() < 0.12; if (crit) dmg = Math.round(dmg * 1.6);
  e.hp -= dmg; e.flash = 7;
  const r = hurtRect(e), hx = clamp(player.x + dir * 14, r[0], r[2]), hy = (r[1] + r[3]) / 2 + rnd(-4, 4);
  spark(hx, hy, crit ? 16 : 10, ['#ffffff', col, '#ff2a50', '#ffd0da'], crit ? 4.5 : 3.2);
  lineFx(hx - dir * 10 + rnd(-3, 3), hy - rnd(8, 14), hx + dir * 10, hy + rnd(8, 14), '#ffffff', 6, 1);
  dmgNum(hx, r[1] - 4, dmg, crit);
  stop = Math.max(stop, hstop + (crit ? 2 : 0)); shake = Math.max(shake, sh + (crit ? 1 : 0));
  if (!ult) player.meter = Math.min(100, player.meter + dmg * 0.7);
  combo++; comboT = 140; comboPop();
  SFX.hit(dmg >= 15 || crit); buzz(crit ? 25 : 12);
  if (!t.heavy) {
    e.state = 'hurt'; e.stun = 20; e.vx = dir * knock; if (launch) { e.vy = launch; e.y -= 1; }
    if (t.fly) e.vy = launch * 0.5;
  } else {
    e.vx += dir * knock * 0.15; e.poise += dmg;
    if (e.poise >= t.poise) { e.poise = 0; e.state = 'stagger'; e.st = 0; e.stun = 50; e.vx = dir * 2.5; spark(e.x, e.y - t.h, 14, ['#ffd0da', '#ffffff'], 3); }
  }
  if (e.hp <= 0) killEnemy(e, dir);
}
function killEnemy(e, dir) {
  const t = ETYPES[e.type]; e.dead = true;
  const r = hurtRect(e), cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2;
  spark(cx, cy, t.boss ? 70 : t.heavy ? 34 : 20, ['#2a2338', '#ff2a50', '#a34dff', '#ffd0da', '#55506a'], t.boss ? 6 : 4, 0.08, 34);
  for (let i = 0; i < (t.heavy ? 16 : 8); i++) parts.push({ x: rnd(r[0], r[2]), y: rnd(r[1], r[3]), vx: dir * rnd(0.5, 2), vy: -rnd(0.3, 1.2), life: rnd(30, 50), max: 50, c: '#1a1424', s: 3, grav: -0.02 });
  const mult = 1 + Math.floor(combo / 10) * 0.5;
  score += Math.round(t.score * mult);
  SFX.kill(); shake = Math.max(shake, t.heavy ? 4 : 2); stop = Math.max(stop, t.heavy ? 12 : 6);
  if (Math.random() < (t.heavy ? 0.9 : 0.18)) orbs.push({ x: cx, y: cy, vx: rnd(-1, 1), vy: -2.5, life: 600 });
  if (t.boss) { boss = null; $('bossbar').classList.add('hidden'); slowT = 70; timeScale = 0.3; banner('WARDEN FALLS', 'تم القضاء على الحارس', 2200); }
}
function hurtPlayer(dmg, dir) {
  const p = player;
  if (p.inv > 0 || p.state === 'dead' || p.state === 'ult' || mode !== 'play') return;
  p.hp -= dmg; p.inv = 55; p.state = 'hurt'; p.st = 0; p.vx = dir * 3.2; p.vy = -2.6; p.grounded = false;
  shake = 4; redFlash = 1; stop = 5; combo = 0; comboT = 0; comboPop();
  spark(p.x, p.y - 14, 12, ['#ff2a50', '#ffffff'], 3); SFX.hurt(); buzz(60);
  if (p.hp <= 0) { p.hp = 0; p.state = 'dead'; p.st = 0; slowT = 90; timeScale = 0.25; deadT = 0; }
}

// ================= enemies =================
function spawnEnemy(type) {
  const t = ETYPES[type];
  let side = Math.random() < 0.5 ? -1 : 1;
  let x = side < 0 ? camX - 20 : camX + W + 20;
  if (x < 14 || x > WORLD - 14) { side = -side; x = side < 0 ? camX - 20 : camX + W + 20; }
  x = clamp(x, 14, WORLD - 14);
  const e = { type, x, y: t.fly ? GY - 52 : GY, vx: 0, vy: 0, face: x < player.x ? 1 : -1, hp: t.hp, state: 'walk', st: 0, flash: 0, stun: 0, cd: rnd(30, 90), anim: rnd(100) | 0, poise: 0, dead: false, speed: t.speed * rnd(0.85, 1.15), hitDone: false };
  enemies.push(e);
  for (let i = 0; i < 14; i++) parts.push({ x: x + rnd(-8, 8), y: (t.fly ? e.y : GY) - rnd(t.h), vx: rnd(-0.4, 0.4), vy: -rnd(0.3, 1.4), life: rnd(20, 40), max: 40, c: i % 2 ? '#a34dff' : '#2a2338', s: 2, grav: 0 });
  if (t.boss) { boss = e; $('bossbar').classList.remove('hidden'); banner('CRIMSON WARDEN', 'الحارس القرمزي', 2200); }
}
function eBox(e, h) { return e.face > 0 ? [e.x + h[0], e.y + h[1], e.x + h[2], e.y + h[3]] : [e.x - h[2], e.y + h[1], e.x - h[0], e.y + h[3]]; }
const PBOX = () => [player.x - 5, player.y - 26, player.x + 5, player.y];
function enemyStrike(e, hb, dmg) {
  if (e.hitDone) return;
  if (overlap(eBox(e, hb), PBOX()) && player.inv <= 0 && player.state !== 'dead') { e.hitDone = true; hurtPlayer(dmg, e.face); }
}
function updateEnemy(e) {
  const t = ETYPES[e.type], p = player;
  e.anim++; if (e.flash > 0) e.flash--; if (e.cd > 0) e.cd--;
  const dx = p.x - e.x, adx = Math.abs(dx);
  const alive = p.state !== 'dead';
  const enraged = t.boss && e.hp < t.hp * 0.5;
  let grav = t.fly ? 0 : 0.33;

  if (e.state === 'hurt') {
    e.stun--; if (t.fly) { grav = 0.12; e.vx *= 0.9; } else if (e.y >= GY) e.vx *= 0.82;
    if (e.stun <= 0 && (t.fly || e.y >= GY)) { e.state = 'walk'; e.cd = Math.max(e.cd, 25); }
  } else if (e.state === 'stagger') {
    e.stun--; e.vx *= 0.88; if (e.stun <= 0) { e.state = 'walk'; e.cd = 20; }
  } else if (e.type === 'husk') {
    if (e.state === 'walk') {
      e.face = dx > 0 ? 1 : -1;
      if (adx > 16) e.vx = e.face * e.speed; else e.vx *= 0.7;
      if (adx < 26 && e.cd <= 0 && alive && Math.abs(p.y - e.y) < 30) { e.state = 'wind'; e.st = 0; e.vx = 0; }
    } else if (e.state === 'wind') { e.st++; e.vx = 0; if (e.st >= 26) { e.state = 'atk'; e.st = 0; e.hitDone = false; } }
    else if (e.state === 'atk') { e.st++; e.vx = e.face * (e.st < 9 ? 3.2 : 0.5); if (e.st > 1 && e.st < 10) enemyStrike(e, [0, -18, 18, 0], 10); if (e.st >= 12) { e.state = 'rec'; e.st = 0; } }
    else if (e.state === 'rec') { e.st++; e.vx *= 0.8; if (e.st >= 30) { e.state = 'walk'; e.cd = rnd(40, 90); } }
  } else if (e.type === 'wraith') {
    const hoverY = GY - 52 + Math.sin(e.anim * 0.05) * 6;
    if (e.state === 'walk') {
      e.face = dx > 0 ? 1 : -1;
      const tx = p.x - e.face * 55; e.vx += clamp((tx - e.x) * 0.02, -0.12, 0.12); e.vx = clamp(e.vx, -e.speed, e.speed);
      e.vy += (hoverY - e.y) * 0.02; e.vy *= 0.9;
      if (adx < 75 && e.cd <= 0 && alive) { e.state = 'wind'; e.st = 0; }
    } else if (e.state === 'wind') { e.st++; e.vx = -e.face * 0.4; e.vy = -0.2; if (e.st >= 26) { const ty = p.y - 12, d = Math.hypot(p.x - e.x, ty - e.y) || 1; e.dvx = (p.x - e.x) / d * 3.6; e.dvy = (ty - e.y) / d * 3.6; e.state = 'atk'; e.st = 0; e.hitDone = false; } }
    else if (e.state === 'atk') { e.st++; e.vx = e.dvx; e.vy = e.dvy; if (e.y > GY - 8) { e.y = GY - 8; e.dvy = 0; } if (!e.hitDone && overlap(hurtRect(e), PBOX())) enemyStrike(e, [-8, -8, 8, 8], 8); if (e.anim % 2 === 0) afterimgs.push({ enemy: true, e: { ...e }, life: 10, c: '#7b2cd6' }); if (e.st >= 34) { e.state = 'rec'; e.st = 0; } }
    else if (e.state === 'rec') { e.st++; e.vx *= 0.9; e.vy += (hoverY - e.y) * 0.03; e.vy *= 0.9; if (e.st >= 45) { e.state = 'walk'; e.cd = rnd(80, 140); } }
  } else { // brute & boss
    const s = t.boss ? 1.35 : 1;
    const windT = t.boss ? (enraged ? 28 : 36) : 44;
    if (e.state === 'walk') {
      e.face = dx > 0 ? 1 : -1;
      if (adx > 30 * s) e.vx = e.face * e.speed * (enraged ? 1.5 : 1); else e.vx *= 0.7;
      if (e.cd <= 0 && alive) {
        if (adx < 42 * s) { e.state = 'wind'; e.st = 0; e.vx = 0; SFX.wind(); }
        else if (t.boss && adx > 80 && Math.random() < 0.02) { e.state = 'dwind'; e.st = 0; e.vx = 0; SFX.wind(); }
      }
    } else if (e.state === 'wind') { e.st++; e.vx = 0; if (e.st >= windT) { e.state = 'atk'; e.st = 0; e.hitDone = false; } }
    else if (e.state === 'atk') {
      e.st++;
      if (e.st === 3) { shake = Math.max(shake, t.boss ? 6 : 4); SFX.slam(); dust(e.x + e.face * 34 * s, GY, 10); spark(e.x + e.face * 36 * s, GY - 2, 10, ['#ff2a50', '#ffd0da'], 3);
        if (t.boss) { shots.push({ x: e.x + e.face * 40, vx: e.face * 3.2, life: 110, dmg: 12 }); if (enraged) shots.push({ x: e.x - e.face * 10, vx: -e.face * 3.2, life: 110, dmg: 12 }); } }
      if (e.st >= 2 && e.st <= 8) enemyStrike(e, [0, -52 * s, 50 * s, 2], t.boss ? 22 : 18);
      if (e.st >= 10) { e.state = 'rec'; e.st = 0; }
    } else if (e.state === 'dwind') { e.st++; e.face = dx > 0 ? 1 : -1; if (e.st % 3 === 0) spark(e.x, e.y - 30, 2, ['#ff2a50'], 1.5, 0, 12); if (e.st >= 30) { e.state = 'dash'; e.st = 0; e.hitDone = false; } }
    else if (e.state === 'dash') { e.st++; e.vx = e.face * 6.5; if (e.anim % 2 === 0) afterimgs.push({ enemy: true, e: { ...e }, life: 12, c: '#c4213b' }); enemyStrike(e, [-10, -60, 30, 0], 18); if (e.st >= 24) { e.state = 'rec'; e.st = 0; } }
    else if (e.state === 'rec') { e.st++; e.vx *= 0.8; if (e.st >= (t.boss ? 34 : 46)) { e.state = 'walk'; e.cd = t.boss ? rnd(20, 60) : rnd(50, 90); } }
  }

  if (!t.fly || e.state === 'hurt') e.vy += grav;
  e.x += e.vx; e.y += e.vy;
  if (!t.fly && e.y >= GY) { e.y = GY; e.vy = 0; }
  if (t.fly && e.y > GY - 8) { e.y = GY - 8; e.vy = Math.min(0, e.vy); }
  e.x = clamp(e.x, 8, WORLD - 8);
  // body push vs player (ground enemies)
  if (!t.fly && e.state !== 'dash' && Math.abs(dx) < (t.w / 2 + 4) && Math.abs(p.y - e.y) < 20 && p.state !== 'dash') e.x -= Math.sign(dx || 1) * 0.6;
}
function separate() {
  for (let i = 0; i < enemies.length; i++) for (let j = i + 1; j < enemies.length; j++) {
    const a = enemies[i], b = enemies[j]; if (ETYPES[a.type].fly !== ETYPES[b.type].fly) continue;
    const min = (ETYPES[a.type].w + ETYPES[b.type].w) / 2 - 2, d = b.x - a.x;
    if (Math.abs(d) < min) { const push = (min - Math.abs(d)) * 0.25 * (Math.sign(d) || 1); a.x -= push; b.x += push; }
  }
}

// ================= waves =================
function waveList(n) {
  const L = [];
  if (n % 5 === 0) { L.push('boss'); for (let i = 0; i < 1 + n / 5; i++) L.push('husk'); if (n >= 10) L.push('wraith', 'wraith'); return L; }
  const husks = 2 + n, wr = Math.max(0, Math.floor((n - 1) * 0.8)), br = Math.max(0, Math.floor((n - 1) / 2.5));
  for (let i = 0; i < husks; i++) L.push('husk');
  for (let i = 0; i < wr; i++) L.push('wraith');
  for (let i = 0; i < br; i++) L.push('brute');
  for (let i = L.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; }
  return L;
}
function updateWaves() {
  if (waveDelay > 0) { waveDelay--; if (waveDelay === 0) { wave++; queue = waveList(wave); spawnT = 30; banner('WAVE ' + wave, wave % 5 === 0 ? 'معركة الزعيم' : 'الموجة ' + wave); SFX.wave(); } return; }
  const alive = enemies.length;
  if (queue.length) {
    if (--spawnT <= 0 && alive < Math.min(3 + Math.floor(wave / 2), 7)) { spawnEnemy(queue.shift()); spawnT = rnd(50, 90); }
  } else if (alive === 0 && !ult) {
    waveDelay = 150; player.hp = Math.min(player.maxHp, player.hp + 15);
    banner('CLEAR', '+15 ❤', 1300);
  }
}

// ================= ultimate =================
function updateUlt() {
  const u = ult; u.t++;
  if (u.t >= 18 && u.t < 62 && (u.t - 18) % 5 === 0) {
    const cx = camX + rnd(W * 0.2, W * 0.8), cy = rnd(60, GY - 10), a = (Math.random() < 0.5 ? 1 : -1) * rnd(0.35, 1.25), L = 420;
    u.lines.push({ x0: cx - Math.cos(a) * L, y0: cy - Math.sin(a) * L, x1: cx + Math.cos(a) * L, y1: cy + Math.sin(a) * L, t: 0, c: Math.random() < 0.6 ? '#c86bff' : '#ff3b5c' });
    SFX.zing(); shake = Math.max(shake, 1);
  }
  for (const l of u.lines) l.t++;
  if (u.t === 76) {
    SFX.boom(); shake = 8; buzz(120);
    for (const e of enemies) {
      if (e.dead) continue; const r = hurtRect(e);
      if (r[2] > camX - 10 && r[0] < camX + W + 10) { e.flash = 0; hitEnemy(e, 55, 4, -3, e.x > player.x ? 1 : -1, 0, 0, '#c86bff'); }
    }
    for (const l of u.lines) for (let i = 0; i < 10; i++) { const k = Math.random(); spark(lerp(l.x0, l.x1, k), lerp(l.y0, l.y1, k), 1, [l.c, '#ffffff'], 2.5, 0.05, 26); }
    stop = 10;
  }
  if (u.t >= 104) { ult = null; player.state = 'move'; player.inv = 40; }
}

// ================= main update =================
function comboPop() {
  const c = $('combo'); $('comboN').textContent = combo;
  c.classList.toggle('on', combo > 1); c.classList.remove('pop'); void c.offsetWidth; if (combo > 1) c.classList.add('pop');
}
function update() {
  time++;
  if (redFlash > 0) redFlash = Math.max(0, redFlash - 0.05);
  if (slowT > 0) { slowT--; if (slowT === 0) timeScale = 1; }
  if (stop > 0) { stop--; return; }
  if (shake > 0) shake = Math.max(0, shake - 0.35);

  if (mode === 'play') {
    updatePlayer();
    if (ult) updateUlt();
    const frozen = ult && ult.t < 76;
    if (!frozen) for (const e of enemies) if (!e.dead) updateEnemy(e);
    separate();
    enemies = enemies.filter(e => !e.dead);
    if (comboT > 0 && --comboT === 0) { combo = 0; comboPop(); }
    updateWaves();
    // shots (boss ground waves)
    for (const s of shots) {
      if (!frozen) { s.x += s.vx; s.life--; }
      if (Math.abs(s.x - player.x) < 8 && player.y > GY - 12) hurtPlayer(s.dmg, Math.sign(s.vx));
      if (time % 2 === 0) parts.push({ x: s.x + rnd(-3, 3), y: GY - rnd(10), vx: 0, vy: -rnd(0.5, 1.2), life: 14, max: 14, c: Math.random() < 0.5 ? '#ff3b5c' : '#ffd0da', s: 2, grav: 0 });
    }
    shots = shots.filter(s => s.life > 0 && s.x > 0 && s.x < WORLD);
    // orbs
    for (const o of orbs) {
      o.life--; o.vy += 0.15; o.x += o.vx; o.y += o.vy; o.vx *= 0.95;
      if (o.y > GY - 4) { o.y = GY - 4; o.vy *= -0.4; }
      const dx = player.x - o.x, dy = player.y - 14 - o.y, d = Math.hypot(dx, dy);
      if (d < 50) { o.x += dx / d * 2.2; o.y += dy / d * 2.2; }
      if (d < 10) { o.life = 0; player.hp = Math.min(player.maxHp, player.hp + 12); SFX.orb(); spark(o.x, o.y, 8, ['#7af0ff', '#ffffff'], 1.5, 0, 16); }
    }
    orbs = orbs.filter(o => o.life > 0);
    if (player.state === 'dead') { deadT++; if (deadT === 80) gameOver(); }
  } else if (mode === 'title') {
    player.anim++; updateScarf(player);
  }
  // particles / fx always tick
  for (const q of parts) { q.life--; q.vy += q.grav; q.x += q.vx; q.y += q.vy; q.vx *= 0.96; if (q.y > GY && q.grav > 0) { q.y = GY; q.vy *= -0.3; } }
  parts = parts.filter(q => q.life > 0);
  if (parts.length > 600) parts.splice(0, parts.length - 600);
  for (const f of fx) f.life++;
  fx = fx.filter(f => f.life < f.max);
  for (const n of nums) { n.life--; n.y -= n.life > 25 ? 0.8 : 0.1; }
  nums = nums.filter(n => n.life > 0);
  for (const a of afterimgs) a.life--;
  afterimgs = afterimgs.filter(a => a.life > 0);
  for (const e of embers) { e.x += e.vx; e.y += e.vy; e.ph += 0.05; if (e.y < -5) { e.y = GY + 2; e.x = rnd(W); } if (e.x < -5) e.x = W + 4; if (e.x > W + 5) e.x = -4; }
  // camera
  if (player) {
    const look = player.face * 30 + player.vx * 6;
    camX += (clamp(player.x - W / 2 + look, 0, WORLD - W) - camX) * 0.08;
  }
  for (const k in buf) if (buf[k] > 0) buf[k]--;
}

// ================= drawing: hero =================
function heroPose(p) {
  const t = p.anim, P = { lean: 0.12, bob: 0, ff: [5, 0], fb: [-4, 0], sa: -0.4, reach: 5, hb: [-3, 7], flare: 2, sword: true };
  switch (p.state) {
    case 'move':
      if (!p.grounded) {
        if (p.vy < 0) { P.ff = [4, -5]; P.fb = [-3, -2]; P.sa = -0.9; P.lean = 0.15; P.flare = 1; }
        else { P.ff = [3, -1]; P.fb = [-4, -3]; P.sa = -0.5; P.lean = 0.05; P.flare = 5; }
        P.bob = -1;
      } else if (Math.abs(p.vx) > 0.4) {
        const ph = t * 0.42;
        P.ff = [Math.sin(ph) * 7, -Math.max(0, Math.cos(ph)) * 3]; P.fb = [Math.sin(ph + Math.PI) * 7, -Math.max(0, Math.cos(ph + Math.PI)) * 3];
        P.lean = 0.34; P.bob = -Math.abs(Math.sin(ph)) * 1.5 + 1; P.sa = 2.65; P.reach = 4; P.hb = [-2 - Math.sin(ph) * 3, 6]; P.flare = 5 + Math.sin(ph * 2);
      } else { P.bob = Math.sin(t * 0.06) * 0.6; P.sa = -0.35 + Math.sin(t * 0.06) * 0.05; P.ff = [6, 0]; P.fb = [-5, 0]; }
      break;
    case 'dash': P.lean = 0.8; P.bob = 3; P.ff = [9, 0]; P.fb = [-10, -1]; P.sa = 2.95; P.reach = 4; P.flare = 9; P.hb = [-6, 4]; break;
    case 'hurt': P.lean = -0.4; P.ff = [6, -1]; P.fb = [-3, 0]; P.sa = 1.9; P.flare = 3; break;
    case 'dead': { const k = Math.min(1, p.st / 20); P.lean = lerp(-0.4, -1.35, k); P.bob = lerp(0, 8, k); P.ff = [8, 0]; P.fb = [-2, 0]; P.sa = 2.0; P.hb = [-6, 0]; P.flare = 1; break; }
    case 'ult': {
      const u = ult ? ult.t : 0;
      if (u < 72) { P.sa = -1.5; P.reach = 7; P.lean = -0.1; P.ff = [7, 0]; P.fb = [-7, 0]; P.hb = [1, -6]; P.flare = 3 + Math.sin(time * 0.3) * 2; }
      else { P.sa = 0.6; P.reach = 7; P.lean = 0.55; P.bob = 3; P.ff = [11, 0]; P.fb = [-10, 0]; P.hb = [-7, 3]; P.flare = 8; }
      break;
    }
    case 'attack': {
      const m = MOVES[p.move], s = p.st;
      let a;
      if (s < m.wind) a = lerp(m.a0 - (m.a1 - m.a0) * 0.12, m.a0, s / m.wind);
      else if (s < m.wind + m.act) a = lerp(m.a0, m.a1, easeOut((s - m.wind) / m.act));
      else a = m.a1;
      P.sa = a; P.reach = s >= m.wind && s < m.wind + m.act + 4 ? m.reach : 5;
      P.lean = s >= m.wind ? m.lean : 0.05; P.flare = 4 + (s >= m.wind ? 3 : 0);
      if (m.air) { P.ff = [5, -4]; P.fb = [-4, -2]; P.bob = -1; }
      else if (m.thrust) { P.ff = [12, 0]; P.fb = [-11, 0]; P.bob = 3; P.hb = [-7, 3]; }
      else { P.ff = [9, 0]; P.fb = [-8, 0]; P.bob = 1.5; P.hb = [-6, 5]; }
      break;
    }
  }
  return P;
}
function drawHero(x, y, face, P, tint) {
  const T = mkT(x, y, face), c = k => tint || HC[k];
  const sl = Math.sin(P.lean), cl = Math.cos(P.lean);
  const hip = [0, -12 + P.bob];
  const neck = [hip[0] + sl * 10, hip[1] - cl * 10];
  const head = [neck[0] + sl * 4 + 1, neck[1] - cl * 4 - 1];
  const sh = [neck[0], neck[1] + 1];
  const dir = [Math.cos(P.sa), Math.sin(P.sa)];
  const hf = add(sh, dir, P.reach), hb = add(sh, P.hb);
  const flap = Math.sin(time * 0.25) * 1.2;
  // back arm
  D.fillStyle = c('coatDk'); { const [el, h] = ik(sh, hb, 4.5, 4.5, 1); T.L(sh, el, 2); T.L(el, h, 2); }
  // back leg
  { const hp = [hip[0] - 1, hip[1]], [kn, ft] = ik(hp, P.fb, 7, 7, -1); D.fillStyle = c('pants'); T.L(hp, kn, 3); T.L(kn, ft, 3); D.fillStyle = c('boot'); T.L(ft, add(ft, [3, 0]), 2); }
  // coat
  const hemB = [hip[0] - 4 - P.flare, hip[1] + 7 - P.flare * 0.35 + flap];
  D.fillStyle = c('coat'); T.P([[neck[0] - 3, neck[1] + 1], [neck[0] + 2.5, neck[1] + 1], [hip[0] + 3.5, hip[1]], [hip[0] + 3.5, hip[1] + 5], hemB, [hip[0] - 3.5, hip[1]]]);
  D.fillStyle = c('trim'); T.L([hip[0] + 3.5, hip[1] + 5], hemB, 1);
  D.fillStyle = c('coatHi'); T.L([neck[0] + 2, neck[1] + 1], [hip[0] + 3, hip[1]], 1);
  D.fillStyle = c('coatDk'); T.L([hip[0] - 3, hip[1]], [hip[0] + 3, hip[1]], 1);
  // front leg
  { const hp = [hip[0] + 1, hip[1]], [kn, ft] = ik(hp, P.ff, 7, 7, -1); D.fillStyle = c('pants'); T.L(hp, kn, 3); T.L(kn, ft, 3); D.fillStyle = c('boot'); T.L(ft, add(ft, [3, 0]), 2); }
  // head
  D.fillStyle = c('skin'); T.C(head, 4);
  D.fillStyle = c('hair'); T.C(add(head, [-2, -2]), 4);
  T.P([add(head, [-2, -5]), add(head, [-11, -3 + flap]), add(head, [-5, -1]), add(head, [-10, 2 + flap]), add(head, [-3, 2])]);
  T.P([add(head, [0, -6]), add(head, [5, -4]), add(head, [3, -2]), add(head, [1, -3])]);
  D.fillStyle = c('hairSh'); T.L(add(head, [-4, 1]), add(head, [-8, 1 + flap]), 1);
  D.fillStyle = c('eye'); T.R(add(head, [2, 0]), 1, 1);
  D.fillStyle = c('trim'); T.L(add(neck, [-2, 0]), add(neck, [2, 0]), 2);
  // sword
  if (P.sword) {
    const n = [-dir[1], dir[0]], tip = add(hf, dir, 18);
    D.fillStyle = c('hilt'); T.L(add(hf, dir, -3), hf, 2);
    D.fillStyle = c('guard'); T.L(add(hf, n, 2), add(hf, n, -2), 1);
    D.fillStyle = c('blade'); T.L(add(hf, dir, 1), tip, 1);
    D.fillStyle = c('edge'); T.L(add(add(hf, dir, 2), n, 1), add(tip, dir, -1), 1);
  }
  // front arm
  D.fillStyle = c('coatHi'); { const [el, h] = ik(sh, hf, 4.5, 4.5, 1); T.L(sh, el, 2); T.L(el, h, 2); }
  D.fillStyle = c('skin'); T.R(hf, 2, 2);
}
function drawScarf(p, tint) {
  for (let i = 1; i < p.scarf.length; i++) {
    const a = p.scarf[i - 1], b = p.scarf[i];
    D.fillStyle = tint || (i % 3 === 0 ? HC.scarf2 : HC.scarf);
    line(a.x - camX, a.y, b.x - camX, b.y, i < 3 ? 3 : i < 6 ? 2 : 1);
  }
}

// ================= drawing: enemies =================
function drawEnemy(e, tint) {
  const t = ETYPES[e.type];
  const blink = (e.state === 'wind' || e.state === 'dwind') && (e.st >> 2) % 2 === 0;
  if (!tint && e.flash > 0) tint = e.flash > 3 ? '#ffffff' : '#ffb3c0';
  if (e.type === 'husk') drawHusk(e, tint, blink);
  else if (e.type === 'wraith') drawWraith(e, tint, blink);
  else drawBrute(e, tint, blink, t.boss ? 1.35 : 1, t.boss);
}
function drawHusk(e, tint, blink) {
  const T = mkT(e.x, e.y, e.face), c = v => tint || v;
  const moving = Math.abs(e.vx) > 0.1 && e.state === 'walk';
  const st = moving ? Math.sin(e.anim * 0.25) * 3 : 0, bob = moving ? Math.abs(Math.cos(e.anim * 0.25)) : 0;
  let hand = [9, -7 + Math.sin(e.anim * 0.1)], lean = 0;
  if (e.state === 'wind') { hand = [-4, -25]; lean = -2; }
  else if (e.state === 'atk') { hand = [17, -9]; lean = 3; }
  else if (e.state === 'rec') hand = [13, -3];
  else if (e.state === 'hurt') { hand = [-5, -10]; lean = -2; }
  D.fillStyle = c('#2a2638'); T.L([-2, -9], [-3 + st, 0], 2); T.L([-4, -15 - bob], [-1 + lean, -6], 2);
  D.fillStyle = c('#2e2a3d'); T.L([2, -9], [3 - st, 0], 2);
  D.fillStyle = c('#575069'); T.P([[-6, -8], [-6 + lean, -15 - bob], [lean, -19 - bob], [5 + lean, -17 - bob], [6, -10], [3, -7]]);
  D.fillStyle = c('#6d6684'); T.L([-4 + lean, -16 - bob], [2 + lean, -18 - bob], 1);
  D.fillStyle = c('#3a3550'); T.L([-6, -9], [-5 + lean, -14 - bob], 1);
  D.fillStyle = c('#5d5672'); T.C([6 + lean, -16 - bob], 3);
  D.fillStyle = c('#1a1622'); T.R([7 + lean, -14 - bob], 3, 1);
  D.fillStyle = c(blink ? '#ffffff' : '#ff3344'); T.R([8 + lean, -17 - bob], 1, 1);
  D.fillStyle = c('#5d5672'); T.L([3 + lean, -15 - bob], hand, 2);
  D.fillStyle = c('#d6cfe6'); T.L(hand, add(hand, [3, 2])); T.L(hand, add(hand, [3, 0])); T.L(hand, add(hand, [2, -2]));
}
function drawWraith(e, tint, blink) {
  const T = mkT(e.x, e.y, e.face), c = v => tint || v, w = e.anim * 0.2;
  D.fillStyle = c('#241f38');
  T.P([[0, -11], [7, -3], [9, 5], [5, 9 + Math.sin(w) * 2], [1, 7], [-3, 11 + Math.sin(w + 1) * 2], [-6, 7], [-10, 10 + Math.sin(w + 2) * 2], [-9, 3], [-7, -4]]);
  D.fillStyle = c('#3d3560'); T.L([-6, -4], [-8, 6], 1); T.L([5, -3], [6, 5], 1);
  D.fillStyle = c('#0f0b18'); T.C([1, -4], 4);
  D.fillStyle = c('#d9d4e8'); T.P([[0, -7], [4, -7], [4, -2], [2, 0], [0, -2]]);
  D.fillStyle = c(blink ? '#ffffff' : '#c86bff'); T.R([1, -5], 1, 1); T.R([3, -5], 1, 1);
  const reach = e.state === 'atk' ? 6 : e.state === 'wind' ? -2 : 2;
  D.fillStyle = c('#d9d4e8'); T.L([6, 0], [10 + reach, 3], 1); T.L([10 + reach, 3], [12 + reach, 5]); T.L([10 + reach, 3], [13 + reach, 3]);
}
function drawBrute(e, tint, blink, s, isBoss) {
  const T = mkT(e.x, e.y, e.face, s), c = v => tint || v;
  const pal = isBoss ? { a: '#4a1e2a', hi: '#7a3040', dk: '#22101a', cape: '#1a0a12', eye: '#ffcc44', blade: '#c9b6c0', edge: '#ff3b5c' }
    : { a: '#383b50', hi: '#5a5e78', dk: '#1c1d2a', cape: '#5b1420', eye: '#ff5a2a', blade: '#8f93a8', edge: '#c9cde0' };
  const moving = Math.abs(e.vx) > 0.1 && e.state === 'walk';
  const st = moving ? Math.sin(e.anim * 0.15) * 4 : 0;
  let sa = 0.9, crouch = 0;
  if (e.state === 'wind') sa = lerp(0.9, -2.35, Math.min(1, e.st / 14));
  else if (e.state === 'atk') sa = lerp(-2.35, 0.75, Math.min(1, e.st / 3));
  else if (e.state === 'rec') sa = 0.75;
  else if (e.state === 'dwind') { sa = 2.8; crouch = 3; }
  else if (e.state === 'dash') { sa = 0.05; crouch = 2; }
  else if (e.state === 'stagger') { sa = 1.6; crouch = 2; }
  const by = crouch;
  // cape
  D.fillStyle = c(pal.cape); T.P([[-5, -33 + by], [-15 - Math.abs(e.vx) * 3 + Math.sin(time * 0.1) * 1.5, -4], [-4, -6 + by]]);
  // legs
  D.fillStyle = c(pal.dk); T.L([-4, -16 + by], [-6 + st, 0], 4); T.L([4, -16 + by], [6 - st, 0], 4);
  D.fillStyle = c(pal.a); T.R([-8 + st, -2], 5, 2); T.R([4 - st, -2], 5, 2);
  // torso
  D.fillStyle = c(pal.a); T.P([[-8, -34 + by], [8, -34 + by], [7, -16 + by], [-7, -16 + by]]);
  D.fillStyle = c(pal.hi); T.L([-5, -31 + by], [5, -31 + by], 1); T.L([0, -31 + by], [0, -20 + by], 1);
  D.fillStyle = c(pal.dk); T.L([-7, -17 + by], [7, -17 + by], 2);
  // helmet
  D.fillStyle = c(pal.a); T.P([[-5, -44 + by], [5, -44 + by], [6, -36 + by], [-5, -35 + by]]);
  D.fillStyle = c(pal.hi); T.L([-4, -43 + by], [4, -43 + by], 1);
  D.fillStyle = c(pal.cape); T.P([[-2, -44 + by], [-11, -50 + by + Math.sin(time * 0.15)], [-6, -42 + by]]);
  D.fillStyle = c(blink ? '#ffffff' : pal.eye); T.L([1, -40 + by], [5, -40 + by], 1);
  if (isBoss) { D.fillStyle = c(pal.hi); T.L([-3, -44 + by], [-6, -49 + by], 1); T.L([3, -44 + by], [6, -49 + by], 1); }
  // pauldrons
  D.fillStyle = c(pal.hi); T.C([-8, -33 + by], 4); T.C([8, -33 + by], 4);
  // greatsword
  const dir = [Math.cos(sa), Math.sin(sa)], hand = add([6, -29 + by], dir, 7), n = [-dir[1], dir[0]];
  D.fillStyle = c('#3a2020'); T.L(add(hand, dir, -4), hand, 2);
  D.fillStyle = c('#b08a3a'); T.L(add(hand, n, 3), add(hand, n, -3), 2);
  D.fillStyle = c(pal.blade); T.L(add(hand, dir, 2), add(hand, dir, 31), 3);
  D.fillStyle = c(pal.edge); T.L(add(add(hand, dir, 3), n, 1.5), add(hand, dir, 31), 1);
  D.fillStyle = c(pal.a); T.L([6, -32 + by], hand, 3);
}

// ================= drawing: fx =================
function drawArc(f) {
  const o = f.owner;
  const cx = o.x - camX + f.face * Math.sin(heroPose(o).lean) * 9, cy = o.y - 21;
  const prog = Math.min(1, (f.life + 1) / 3), fade = f.life < 3 ? 0 : (f.life - 3) / (f.max - 3);
  const aS = f.a0 + (f.a1 - f.a0) * fade * 0.9, aE = f.a0 + (f.a1 - f.a0) * prog;
  const span = aE - aS, steps = Math.max(2, Math.ceil(Math.abs(span) * f.r / 0.7));
  const wMax = f.w * (1 - fade * 0.6);
  for (let i = 0; i <= steps; i++) {
    const u = i / steps, a = aS + span * u, th = wMax * Math.pow(Math.sin(Math.min(1, u * 1.15) * Math.PI), 0.6) * (0.35 + 0.65 * u);
    const ca = Math.cos(a) * f.face, sa = Math.sin(a);
    for (let k = 0; k < th; k++) {
      D.fillStyle = k < 1.2 ? (fade > 0.6 ? f.c : f.c2) : (k > th - 1.5 && fade > 0.3 ? '#5b1a40' : f.c);
      D.fillRect(Math.round(cx + ca * (f.r - k)), Math.round(cy + sa * (f.r - k)), 1, 1);
    }
  }
}
function drawLine(f, ox) {
  const k = Math.min(1, (f.life + 1) / 3), fade = f.life / f.max;
  const x1 = lerp(f.x0, f.x1, k), y1 = lerp(f.y0, f.y1, k);
  D.globalAlpha = 1 - fade * 0.8;
  D.fillStyle = f.c; line(f.x0 - ox, f.y0, x1 - ox, y1, fade < 0.4 ? 2 : 1);
  if (fade < 0.5) { D.fillStyle = '#ffffff'; line(f.x0 - ox, f.y0, x1 - ox, y1, 1); }
  D.globalAlpha = 1;
}

// ================= background prerender =================
let BG = null;
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; }
function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function ditherFill(x, w, h, cols, y0 = 0) {
  const img = x.createImageData(w, h), pal = cols.map(hex), n = pal.length - 1;
  for (let y = 0; y < h; y++) {
    const t = clamp((y + y0) / (h + y0), 0, 0.9999) * n, i = Math.floor(t), f = t - i;
    for (let xx = 0; xx < w; xx++) {
      const c = f > (BAYER[(y & 3) * 4 + (xx & 3)] + 0.5) / 16 ? pal[i + 1] : pal[i], o = (y * w + xx) * 4;
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
}
function buildBG() {
  const prev = D, seed = { v: 7 }; const R = (a, b) => { seed.v = (seed.v * 16807) % 2147483647; const r = seed.v / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
  BG = {};
  // sky
  { const [c, x] = mkCanvas(W, GY); ditherFill(x, W, GY, ['#1c1e30', '#23263b', '#2c3047', '#363b54', '#424862', '#4f5570', '#5a5f78']); BG.sky = c; }
  // moon
  { const [c, x] = mkCanvas(96, 96); D = x;
    for (let r = 46; r > 34; r -= 3) { x.globalAlpha = 0.05; x.fillStyle = '#d94a35'; disc(48, 48, r); }
    x.globalAlpha = 1; x.fillStyle = '#a3322a'; disc(48, 48, 33); x.fillStyle = '#c4402f'; disc(46, 46, 31); x.fillStyle = '#d04a33'; disc(42, 41, 20);
    x.fillStyle = '#b23a2c'; disc(56, 58, 5); disc(36, 60, 3); disc(60, 36, 3); disc(40, 30, 2);
    // wisps across the moon
    x.fillStyle = '#9c4a3a'; for (let i = 0; i < 9; i++) { const yy = 30 + i * 6 + R(-2, 2), x0 = R(0, 30), len = R(20, 60); D.fillRect(x0 | 0, yy | 0, len | 0, 1 + (R(1) < 0.4 ? 1 : 0)); }
    x.fillStyle = '#b8603f'; for (let i = 0; i < 6; i++) D.fillRect(R(10, 50) | 0, R(40, 80) | 0, R(10, 34) | 0, 1);
    BG.moon = c; }
  // clouds (tileable)
  const cloud = (cw, ch, n, base, hi, sh, yMin, yMax) => {
    const [c, x] = mkCanvas(cw, ch); D = x;
    for (let i = 0; i < n; i++) {
      const cx = R(cw), cy = R(yMin, yMax) | 0, L = R(40, 120), Rm = R(5, 11), puffs = [];
      for (let px = -L / 2; px <= L / 2; px += R(4, 8)) { const u = (px + L / 2) / L; puffs.push([px, Math.max(2, Math.sin(Math.PI * u) * Rm + R(-2, 3))]); }
      for (const ox of [-cw, 0, cw]) {
        x.save(); x.beginPath(); x.rect(0, 0, cw, cy + 1); x.clip();
        x.fillStyle = base; for (const [px, r] of puffs) disc(cx + ox + px, cy, r);
        x.fillStyle = hi; for (const [px, r] of puffs) if (r > 4) disc(cx + ox + px - 1, cy - 2, r - 3);
        x.restore();
        x.fillStyle = sh; D.fillRect(Math.round(cx + ox - L / 2 - 2), cy - 1, Math.round(L + 4), 2);
      }
    }
    return c;
  };
  BG.cloudsFar = cloud(512, 120, 16, '#363b53', '#40465f', '#2e3247', 14, 90);
  BG.cloudsNear = cloud(640, GY, 9, '#2a2d43', '#33374f', '#222437', 90, 140);
  // castle silhouette
  { const cw = Math.ceil(W + WORLD * 0.15 + 40), [c, x] = mkCanvas(cw, GY); D = x;
    const base = '#1d1e31', lit = '#2a2b44', win = '#7a2532', win2 = '#c8343f';
    const tower = (tx, tw, th, spire) => {
      x.fillStyle = base; D.fillRect(tx, GY - th, tw, th);
      x.fillStyle = lit; D.fillRect(tx, GY - th, 1, th);
      if (spire) { x.fillStyle = base; poly([[tx - 1, GY - th], [tx + tw / 2, GY - th - spire], [tx + tw, GY - th]]); x.fillStyle = '#5a1420'; D.fillRect(Math.round(tx + tw / 2), Math.round(GY - th - spire - 3), 1, 3); }
      for (let wy = GY - th + 6; wy < GY - 12; wy += R(8, 14) | 0) for (let wx = tx + 2; wx < tx + tw - 2; wx += 4) if (R(1) < 0.5) { x.fillStyle = R(1) < 0.25 ? win2 : win; D.fillRect(wx, wy | 0, 1, 3); }
    };
    const cx0 = Math.round(cw * 0.62);
    x.fillStyle = base; D.fillRect(cx0 - 80, GY - 34, 190, 34);
    for (let i = 0; i < 18; i++) tower(Math.round(cx0 - 90 + R(200)), 3, (R(36, 70)) | 0, 6);
    tower(cx0 - 60, 14, 82, 26); tower(cx0 + 46, 14, 88, 28); tower(cx0 - 34, 12, 64, 18); tower(cx0 + 26, 12, 70, 20);
    tower(cx0 - 12, 34, 106, 44);
    x.fillStyle = '#a32a35'; disc(cx0 + 5, GY - 80, 5); x.fillStyle = base; disc(cx0 + 5, GY - 80, 3); x.fillStyle = win2; D.fillRect(cx0 + 4, GY - 81, 3, 3);
    // far towers
    for (let i = 0; i < 6; i++) tower(Math.round(R(cw * 0.05, cw * 0.4)), (R(6, 12)) | 0, (R(30, 60)) | 0, (R(8, 18)) | 0);
    // bridge
    x.fillStyle = base; D.fillRect(cx0 + 110, GY - 36, 70, 3); for (let i = 0; i < 4; i++) D.fillRect(cx0 + 118 + i * 18, GY - 36, 2, 36);
    BG.castle = c; }
  // midground graveyard
  { const cw = Math.ceil(W + WORLD * 0.45 + 40), [c, x] = mkCanvas(cw, GY); D = x; const col = '#161726', hi = '#22233a';
    for (let gx = 10; gx < cw; gx += R(26, 70) | 0) {
      const k = R(1);
      if (k < 0.35) { x.fillStyle = col; D.fillRect(gx, GY - 10, 7, 10); disc(gx + 3, GY - 10, 3); x.fillStyle = hi; D.fillRect(gx, GY - 10, 1, 9); }
      else if (k < 0.55) { x.fillStyle = col; D.fillRect(gx + 2, GY - 16, 2, 16); D.fillRect(gx, GY - 13, 6, 2); }
      else if (k < 0.75) { x.fillStyle = col; const h = R(22, 40) | 0; D.fillRect(gx, GY - h, 7, h); D.fillRect(gx - 1, GY - h, 9, 2); x.fillStyle = hi; D.fillRect(gx, GY - h + 2, 1, h - 2); if (R(1) < 0.5) { x.fillStyle = col; poly([[gx, GY - h], [gx + 7, GY - h], [gx + 4, GY - h - 4]]); } }
      else { x.fillStyle = col; let px = gx, py = GY; const h = R(30, 55); line(px, py, px + 1, py - h, 2); const tops = [[px + 1, py - h]];
        for (let b = 0; b < 5; b++) { const t0 = tops[R(tops.length) | 0], a = R(-2.6, -0.5), l = R(6, 14), e2 = [t0[0] + Math.cos(a) * l, t0[1] + Math.sin(a) * l]; line(t0[0], t0[1], e2[0], e2[1], 1); tops.push(e2); } }
    }
    BG.mid = c; }
  // floor
  { const [c, x] = mkCanvas(W, H - GY); ditherFill(x, W, H - GY, ['#2e3046', '#25263a', '#1c1d2c', '#15161f']); x.fillStyle = '#4a4d6a'; x.fillRect(0, 0, W, 1); x.fillStyle = '#363852'; x.fillRect(0, 1, W, 1); BG.floor = c; }
  // vignette
  { const [c, x] = mkCanvas(W, H); const gr = x.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.75); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(5,3,10,0.55)'); x.fillStyle = gr; x.fillRect(0, 0, W, H); BG.vig = c; }
  embers = []; for (let i = 0; i < 26; i++) embers.push({ x: R(W), y: R(GY), vx: R(-0.25, -0.05), vy: -R(0.1, 0.35), ph: R(6), c: R(1) < 0.6 ? '#ff5a3a' : '#c86bff' });
  D = prev;
}
function tiled(img, off, y = 0) {
  const w = img.width; let x = -(((off % w) + w) % w);
  for (; x < W; x += w) ctx.drawImage(img, Math.round(x), y);
}

// ================= render =================
function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#14151f'; ctx.fillRect(0, 0, W, H);
  const sx = shake > 0 ? Math.round(rnd(-shake, shake)) : 0, sy = shake > 0 ? Math.round(rnd(-shake, shake) * 0.6) : 0;
  ctx.translate(sx, sy);
  const cam = Math.round(camX);
  // background
  ctx.drawImage(BG.sky, 0, 0);
  const moonX = Math.round(W * 0.5 - cam * 0.03), moonY = 18;
  ctx.drawImage(BG.moon, moonX, moonY);
  tiled(BG.cloudsFar, cam * 0.06 + time * 0.04, 0);
  ctx.drawImage(BG.castle, -Math.round(cam * 0.15), 0);
  ctx.globalAlpha = 0.85; tiled(BG.cloudsNear, cam * 0.25 + time * 0.08, 18); ctx.globalAlpha = 1;
  ctx.drawImage(BG.mid, -Math.round(cam * 0.45), 0);
  ctx.drawImage(BG.floor, 0, GY);
  // moon reflection
  ctx.fillStyle = '#5a2830'; for (let i = 0; i < 7; i++) { const w = 26 - i * 3 + ((time >> 4) + i) % 3 * 2; ctx.fillRect(moonX + 48 - w / 2, GY + 3 + i * 5, w, 1); }

  // entities layer
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); D = g;
  for (const a of afterimgs) {
    g.globalAlpha = a.life / 26;
    if (a.enemy) drawEnemy(a.e, a.c); else drawHero(a.x, a.y, a.face, a.pose, a.c);
  }
  g.globalAlpha = 1;
  for (const s of shots) { D.fillStyle = '#ff3b5c'; const sx2 = Math.round(s.x - cam); for (let i = -3; i <= 3; i++) { const h = 4 + Math.round(Math.abs(Math.sin(time * 0.5 + i)) * 7) - Math.abs(i); D.fillRect(sx2 + i, GY - h, 1, h); } D.fillStyle = '#ffd0da'; D.fillRect(sx2 - 1, GY - 5, 2, 5); }
  for (const e of enemies) drawEnemy(e);
  if (player) {
    const p = player, blinkInv = p.inv > 0 && p.state !== 'dash' && p.state !== 'ult' && (time >> 2) % 2 === 0;
    if (!blinkInv) { drawScarf(p); drawHero(p.x, p.y, p.face, heroPose(p)); }
  }
  for (const o of orbs) { D.fillStyle = '#2a8fa0'; disc(o.x - cam, o.y, 3); D.fillStyle = '#7af0ff'; disc(o.x - cam, o.y, 2); D.fillStyle = '#ffffff'; D.fillRect(Math.round(o.x - cam - 1), Math.round(o.y - 1), 1, 1); }
  for (const f of fx) { if (f.type === 'arc') drawArc(f); else drawLine(f, cam); }
  for (const q of parts) {
    g.globalAlpha = Math.min(1, q.life / (q.max * 0.5)); D.fillStyle = q.c;
    const x = Math.round(q.x - cam), y = Math.round(q.y);
    if (q.streak && Math.abs(q.vx) + Math.abs(q.vy) > 1.5) line(x, y, x - q.vx, y - q.vy, 1); else D.fillRect(x, y, q.s, q.s);
  }
  g.globalAlpha = 1;

  // reflection on the floor
  ctx.save(); ctx.globalAlpha = 0.2; ctx.translate(0, GY * 2); ctx.scale(1, -1);
  ctx.drawImage(ents, 0, GY - (H - GY), W, H - GY, 0, GY - (H - GY), W, H - GY); ctx.restore();

  // ultimate darkness
  if (ult) { const a = ult.t < 18 ? ult.t / 18 : ult.t > 84 ? Math.max(0, 1 - (ult.t - 84) / 20) : 1; ctx.fillStyle = `rgba(6,3,14,${0.62 * a})`; ctx.fillRect(-10, -10, W + 20, H + 20); }
  ctx.drawImage(ents, 0, 0);
  if (ult) {
    D = ctx;
    for (const l of ult.lines) {
      const k = Math.min(1, l.t / 3), alive = ult.t < 78;
      if (!alive) continue;
      ctx.globalAlpha = 0.35; ctx.fillStyle = l.c; line(l.x0 - cam, l.y0 + 1, lerp(l.x0, l.x1, k) - cam, lerp(l.y0, l.y1, k) + 1, 3);
      ctx.globalAlpha = 1; ctx.fillStyle = l.t < 4 ? '#ffffff' : l.c; line(l.x0 - cam, l.y0, lerp(l.x0, l.x1, k) - cam, lerp(l.y0, l.y1, k), 1);
    }
    if (ult.t >= 76 && ult.t < 80) { ctx.fillStyle = 'rgba(255,230,255,0.7)'; ctx.fillRect(-10, -10, W + 20, H + 20); }
    D = g;
  }
  // embers
  for (const e of embers) { ctx.globalAlpha = 0.5 + Math.sin(e.ph) * 0.4; ctx.fillStyle = e.c; ctx.fillRect(Math.round(e.x), Math.round(e.y), 1, 1); }
  ctx.globalAlpha = 1;
  // damage numbers
  D = ctx; for (const n of nums) { ctx.globalAlpha = Math.min(1, n.life / 12); digits(n.v, n.x - cam, n.y, n.big ? '#ffd84a' : '#ffffff', '#5b0f1e'); } ctx.globalAlpha = 1; D = g;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(BG.vig, 0, 0);
  if (redFlash > 0) { ctx.fillStyle = `rgba(200,20,40,${redFlash * 0.35})`; ctx.fillRect(0, 0, W, H); }
}

// ================= HUD =================
let hudCache = {};
function setHud(k, v, fn) { if (hudCache[k] !== v) { hudCache[k] = v; fn(v); } }
function updateHud() {
  if (mode !== 'play') return;
  const p = player;
  setHud('hp', Math.round(p.hp), v => $('hpFill').style.width = (v / p.maxHp * 100) + '%');
  setHud('mp', Math.floor(p.meter), v => { $('mpFill').style.width = v + '%'; const full = v >= 100; $('mpFill').parentNode.classList.toggle('full', full); $('bSkill').classList.toggle('ready', full); });
  setHud('score', score, v => $('score').textContent = v.toLocaleString('en'));
  setHud('wave', wave, v => $('wave').textContent = 'WAVE ' + Math.max(1, v));
  if (boss) setHud('boss', boss.hp, v => $('bossFill').style.width = Math.max(0, v / ETYPES.boss.hp * 100) + '%');
}

// ================= flow =================
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) $('keysHint').classList.add('hidden');
function show(id, on) { $(id).classList.toggle('hidden', !on); }
function startGame() {
  initAudio(); resetWorld(); mode = 'play'; hudCache = {};
  show('title', false); show('over', false); show('pause', false); show('hud', true); show('controls', isTouch);
  $('bossbar').classList.add('hidden'); comboPop();
  try { if (isTouch && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {}
}
function gameOver() {
  mode = 'over'; timeScale = 1; slowT = 0;
  if (score > best) { best = score; try { localStorage.setItem('cd_best', best); } catch (e) {} }
  $('finalScore').innerHTML = `النقاط: <b>${score.toLocaleString('en')}</b> · الموجة ${wave}<br>أحسن نتيجة: ${best.toLocaleString('en')}`;
  show('over', true); show('controls', false);
}
function togglePause() {
  if (mode === 'play') { mode = 'pause'; show('pause', true); }
  else if (mode === 'pause') { mode = 'play'; show('pause', false); if (ac) ac.resume(); }
}
function toTitle() {
  mode = 'title'; resetWorld(); show('pause', false); show('over', false); show('hud', false); show('controls', false); show('title', true);
  $('best').textContent = best ? 'أحسن نتيجة: ' + best.toLocaleString('en') : '';
}
$('startBtn').onclick = startGame; $('retryBtn').onclick = startGame;
$('menuBtn').onclick = toTitle; $('quitBtn').onclick = toTitle;
$('resumeBtn').onclick = togglePause; $('pauseBtn').onclick = togglePause;
$('soundBtn').onclick = () => setSound(!soundOn);
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') togglePause(); if (ac) { document.hidden ? ac.suspend() : ac.resume(); } });

function resize() {
  const a = innerWidth / innerHeight;
  W = clamp(Math.round(H * a), 300, 480);
  cvs.width = W; cvs.height = H; ents.width = W; ents.height = H;
  ctx.imageSmoothingEnabled = false; g.imageSmoothingEnabled = false;
  buildBG();
  $('rotate').style.display = innerHeight > innerWidth * 1.1 ? 'flex' : 'none';
  if (player) camX = clamp(camX, 0, WORLD - W);
}
addEventListener('resize', resize);

// ================= loop =================
let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(100, now - last); last = now;
  if (mode === 'play' || mode === 'title' || mode === 'over') acc += dt * timeScale;
  let n = 0;
  while (acc >= 1000 / 60 && n < 5) { update(); acc -= 1000 / 60; n++; }
  if (n === 5) acc = 0;
  render(); updateHud();
  requestAnimationFrame(frame);
}
try { if (localStorage.getItem('cd_sound') === '0') setSound(false); } catch (e) {}
resize(); resetWorld(); toTitle();
window.__cdPause = () => { if (mode === 'play') togglePause(); if (ac) ac.suspend(); };
window.__cdBack = () => {
  if (mode === 'play' || mode === 'pause') { togglePause(); return 'ok'; }
  if (mode === 'over') { toTitle(); return 'ok'; }
  return 'exit';
};
window.__cd = { get player() { return player; }, get enemies() { return enemies; }, get mode() { return mode; }, buf, keys, spawnEnemy, setWave: n => { wave = n - 1; waveDelay = 1; queue = []; } };
requestAnimationFrame(frame);
})();
