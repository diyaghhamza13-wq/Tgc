// Pixel renderer, bitmap font, shapes and chiptune sound effects.
const PAL = {
  k: '#1a1c2c', p: '#5d275d', r: '#b13e53', o: '#ef7d57', y: '#ffcd75', l: '#a7f070', t: '#38b764', T: '#257179',
  n: '#29366f', b: '#3b5dc9', B: '#41a6f6', c: '#73eff7', w: '#f4f4f4', g: '#94b0c2', G: '#566c86', d: '#333c57',
  i: '#f2e6c9', I: '#d9c9a3', s: '#f5a097', m: '#8a5a3c', R: '#ff5d6c', Y: '#fff3b0'
};
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, x) => a + (b - a) * x;
const rnd = i => { const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

// 3×5 bitmap font
const FONT = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001',
  '5': '111100111001111', '6': '111100111101111', '7': '111001001001001', '8': '111101111101111', '9': '111101111001111',
  '%': '101001010100101', ':': '000010000010000', '/': '001001010100100', '+': '000010111010000', '-': '000000111000000',
  'x': '000101010101000', '°': '010101010000000', 'C': '011100100100011', '!': '010010010000010', '?': '111001011000010',
  ' ': '000000000000000', '.': '000000000000010', 'K': '101101110101101', 'O': '111101101101111', 'G': '011100101101011',
  'B': '110101110101110', 'A': '010101111101101', 'R': '110101110101101', 'P': '110101110100100', 'M': '101111111101101',
  'S': '011100010001110', 'T': '111010010010010', 'E': '111100110100111', 'N': '101111111111101', 'I': '111010010010111',
  'L': '100100100100111', 'H': '101101111101101', 'U': '101101101101111', 'W': '101101111111101', 'Y': '101101010010010',
  'F': '111100110100100', 'D': '110101101101110', 'V': '101101101101010', 'Z': '111001010100111'
};

class PX {
  constructor(canvas, w, h) {
    this.cv = canvas; canvas.width = w; canvas.height = h;
    this.c = canvas.getContext('2d'); this.w = w; this.h = h; this.ox = 0; this.oy = 0;
  }
  col(c) { return PAL[c] || c; }
  rect(x, y, w, h, c) { if (w <= 0 || h <= 0) return; this.c.fillStyle = this.col(c); this.c.fillRect(Math.round(x + this.ox), Math.round(y + this.oy), Math.round(w), Math.round(h)); }
  px(x, y, c) { this.rect(x, y, 1, 1, c); }
  clear(c) { this.c.fillStyle = this.col(c); this.c.fillRect(0, 0, this.w, this.h); }
  // filled pixel circle
  circle(cx, cy, r, c) {
    cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
    for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r + r - y * y)); this.rect(cx - w, cy + y, 2 * w + 1, 1, c); }
  }
  ring(cx, cy, r, c) {
    cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
    let x = r, y = 0, e = 1 - r;
    while (x >= y) {
      for (const [a, b] of [[x, y], [y, x], [-y, x], [-x, y], [-x, -y], [-y, -x], [y, -x], [x, -y]]) this.px(cx + a, cy + b, c);
      y++; if (e < 0) e += 2 * y + 1; else { x--; e += 2 * (y - x) + 1; }
    }
  }
  ellipse(cx, cy, rx, ry, c) {
    for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.5)))); this.rect(cx - w, cy + y, 2 * w + 1, 1, c); }
  }
  line(x0, y0, x1, y1, c, th = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy, h = Math.floor(th / 2);
    for (let n = 0; n < 500; n++) {
      this.rect(x0 - h, y0 - h, th, th, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  // box with 1-px dark outline and a lighter top edge
  box(x, y, w, h, fill, edge = 'k', light) {
    this.rect(x, y, w, h, edge); this.rect(x + 1, y + 1, w - 2, h - 2, fill);
    if (light) this.rect(x + 1, y + 1, w - 2, 1, light);
  }
  text(s, x, y, c, sc = 1, align = 'left') {
    s = String(s).toUpperCase();
    const w = s.length * 4 * sc - sc;
    if (align === 'center') x -= Math.floor(w / 2); else if (align === 'right') x -= w;
    for (const ch of s) {
      const g = FONT[ch];
      if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') this.rect(x + (i % 3) * sc, y + Math.floor(i / 3) * sc, sc, sc, c);
      x += 4 * sc;
    }
  }
  // text with 1px dark outline, for HUD readability
  otext(s, x, y, c, sc = 1, align = 'left', o = 'k') {
    for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) this.text(s, x + a, y + b, o, sc, align);
    this.text(s, x, y, c, sc, align);
  }
  sprite(rows, x, y, map, sc = 1) {
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const ch = row[i]; if (ch !== '.') this.rect(x + i * sc, y + j * sc, sc, sc, map && map[ch] ? map[ch] : ch); } });
  }
}

// ----- shapes -----
// Smooth closed outline (Catmull-Rom) through key points given in unit space.
function smoothPoly(keys, cx, cy, hw, hh, n = 80) {
  const pts = [], m = keys.length;
  for (let k = 0; k < n; k++) {
    const f = (k / n) * m, i = Math.floor(f), u = f - i;
    const P = j => keys[((i + j) % m + m) % m];
    const [p0, p1, p2, p3] = [P(-1), P(0), P(1), P(2)];
    const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
    pts.push([cx + cr(p0[0], p1[0], p2[0], p3[0]) * hw, cy + cr(p0[1], p1[1], p2[1], p3[1]) * hh]);
  }
  return pts;
}
const CROWN_KEYS = [[-0.8, 0.6], [-1.0, 0.0], [-0.88, -0.68], [-0.55, -1.0], [-0.28, -0.66], [0, -0.84], [0.28, -0.66], [0.55, -1.0], [0.88, -0.68], [1.0, 0.0], [0.8, 0.6], [0.42, 0.94], [0, 1.0], [-0.42, 0.94]];
function inPoly(x, y, pts) {
  let ins = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
// Pixel mask of a crown: { x0, y0, w, h, m: Uint8Array (1 = inside), edge: Uint8Array (1 = outline), pts }
function crownMask(cx, cy, hw, hh) {
  const pts = smoothPoly(CROWN_KEYS, cx, cy, hw, hh, 96);
  const x0 = Math.floor(cx - hw - 2), y0 = Math.floor(cy - hh - 2), w = Math.ceil(hw * 2 + 4), h = Math.ceil(hh * 2 + 4);
  const m = new Uint8Array(w * h), edge = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = inPoly(x0 + x + 0.5, y0 + y + 0.5, pts) ? 1 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!m[y * w + x]) continue;
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !m[y * w + x - 1] || !m[y * w + x + 1] || !m[(y - 1) * w + x] || !m[(y + 1) * w + x]) edge[y * w + x] = 1;
  }
  let count = 0; for (const v of m) count += v;
  return { x0, y0, w, h, m, edge, pts, count };
}
// Draw a mask: colour per cell from fn(i, x, y) (return null to skip)
function drawMask(P, M, fn) {
  for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) {
    const i = y * M.w + x; if (!M.m[i]) continue;
    const c = fn(i, x, y); if (c) P.px(M.x0 + x, M.y0 + y, c);
  }
}
// Small crown sprite (14×12)
const CROWN_SPR = [
  '..oo......oo..', '.o##o.oo.o##o.', 'o####o##o####o', 'o#h##########o', 'o#h##########o', 'o############o',
  'o############o', '.o##########o.', '.o##########o.', '..o########o..', '...o######o...', '....oooooo....'
];
function crownSprite(P, x, y, fill = 'i', sc = 1, outline = 'G', hi = 'w') { P.sprite(CROWN_SPR, x, y, { o: outline, '#': fill, h: hi }, sc); }
// Plaster model seen from the front: base + row of teeth
function plasterPx(P, x, y, w, base = 'w', teeth = 'i', flip = false, n = 6) {
  const bh = 12, tw = Math.floor(w / n);
  if (!flip) {
    P.box(x, y, w, bh, base, 'G');
    for (let k = 0; k < n; k++) { const tx = x + k * tw + 1; P.box(tx, y - 7, tw - 1, 9, teeth, 'G'); P.rect(tx + 1, y - 7, tw - 3, 1, 'G'); P.rect(tx + 1, y - 6, 1, 3, 'w'); }
  } else {
    P.box(x, y - bh, w, bh, base, 'G');
    for (let k = 0; k < n; k++) { const tx = x + k * tw + 1; P.box(tx, y - 2, tw - 1, 9, teeth, 'G'); }
  }
}
// Star sprite for ratings (9×9)
const STAR = ['....k....', '...kyk...', '...kyk...', 'kkkkyykkk', 'kyyyyyyyk', '.kyyyyyk.', '..kyyyk..', '.kyykyyk.', 'kkk...kkk'];
const STAR_OFF = STAR.map(r => r.replace(/y/g, 'G'));

// Render a pixel drawing to a data URL (for DOM images)
function pixelURL(w, h, draw) {
  const cv = document.createElement('canvas'); const P = new PX(cv, w, h); draw(P); return cv.toDataURL();
}

// ----- sound -----
const SFX = (() => {
  let ac = null, muted = false, hum = null;
  const ctx = () => { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (ac && ac.state === 'suspended') ac.resume(); return ac; };
  function tone(f, d, type = 'square', v = 0.05, slide = 0, delay = 0) {
    const a = ctx(); if (!a || muted) return;
    const t0 = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.linearRampToValueAtTime(Math.max(30, f + slide), t0 + d);
    g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + d + 0.02);
  }
  const S = {
    pop: () => tone(700 + Math.random() * 300, 0.08, 'square', 0.05, 400),
    tick: () => tone(1200, 0.03, 'square', 0.03),
    good: () => { tone(660, 0.08, 'square', 0.05); tone(990, 0.12, 'square', 0.05, 0, 0.07); },
    bad: () => tone(180, 0.25, 'sawtooth', 0.06, -80),
    count: () => tone(440, 0.1, 'square', 0.05),
    go: () => tone(880, 0.2, 'square', 0.06),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.15, 'square', 0.05, 0, i * 0.1)),
    star: i => tone(784 + i * 200, 0.15, 'triangle', 0.08),
    click: () => tone(520, 0.05, 'square', 0.04),
    hum(on, f = 140) {
      const a = ctx(); if (!a) return;
      if (on && !hum && !muted) { const o = a.createOscillator(), g = a.createGain(); o.type = 'sawtooth'; o.frequency.value = f; g.gain.value = 0.02; o.connect(g).connect(a.destination); o.start(); hum = { o, g }; }
      else if (on && hum) hum.o.frequency.value = f;
      else if (!on && hum) { hum.g.gain.setTargetAtTime(0, a.currentTime, 0.02); const h = hum; setTimeout(() => { try { h.o.stop(); } catch (e) {} }, 100); hum = null; }
    },
    setMuted(m) { muted = m; if (m) S.hum(false); },
    get muted() { return muted; }
  };
  return S;
})();
