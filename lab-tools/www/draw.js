// Shared drawing helpers. Every animation draws into a 400 × 260 "stage".
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const ease = x => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const lerp = (a, b, x) => a + (b - a) * x;
const rnd = i => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
const pingpong = x => 1 - Math.abs(1 - 2 * (x % 1));

function rr(c, x, y, w, h, r, fill, stroke, lw) {
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2; c.stroke(); }
}
function circ(c, x, y, r, fill, stroke, lw) {
  c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2; c.stroke(); }
}
function line(c, x1, y1, x2, y2, col, lw, cap = 'round') {
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
  c.strokeStyle = col; c.lineWidth = lw || 2; c.lineCap = cap; c.stroke();
}
function txt(c, s, x, y, size, col, align = 'center', font = 'ui-monospace, monospace') {
  c.font = `700 ${size}px ${font}`; c.fillStyle = col; c.textAlign = align; c.textBaseline = 'middle';
  c.direction = 'ltr'; c.fillText(s, x, y);
}

// Molar crown, centred on (cx, cy); s = scale (≈ 48 × 46 at s = 1).
function crownPath(c, cx, cy, s) {
  c.beginPath();
  c.moveTo(cx - 18 * s, cy + 16 * s);
  c.quadraticCurveTo(cx - 25 * s, cy - 4 * s, cx - 18 * s, cy - 16 * s);
  c.quadraticCurveTo(cx - 12 * s, cy - 25 * s, cx - 6 * s, cy - 16 * s);
  c.quadraticCurveTo(cx, cy - 22 * s, cx + 6 * s, cy - 16 * s);
  c.quadraticCurveTo(cx + 12 * s, cy - 25 * s, cx + 18 * s, cy - 16 * s);
  c.quadraticCurveTo(cx + 25 * s, cy - 4 * s, cx + 18 * s, cy + 16 * s);
  c.quadraticCurveTo(cx, cy + 22 * s, cx - 18 * s, cy + 16 * s);
  c.closePath();
}
function crown(c, cx, cy, s, fill, stroke = 'rgba(0,0,0,0.25)', gloss = 0) {
  crownPath(c, cx, cy, s);
  c.fillStyle = fill; c.fill();
  c.strokeStyle = stroke; c.lineWidth = 1.5; c.stroke();
  if (gloss > 0) {
    c.save(); c.globalAlpha = gloss;
    c.beginPath(); c.ellipse(cx - 8 * s, cy - 4 * s, 4 * s, 9 * s, 0.3, 0, TAU);
    c.fillStyle = '#fff'; c.fill(); c.restore();
  }
}
// Sparkle (four-point star)
function sparkle(c, x, y, r, a = 1) {
  if (a <= 0) return;
  c.save(); c.globalAlpha = a; c.fillStyle = '#fff';
  c.beginPath();
  c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r);
  c.fill(); c.restore();
}
// Plaster model seen from the front: a base with a row of teeth on top.
function plasterModel(c, cx, cy, s, base = '#f1efe6', teeth = '#fbfaf5', flip = false) {
  c.save(); c.translate(cx, cy); c.scale(s, flip ? -s : s);
  rr(c, -50, 0, 100, 28, 6, base, 'rgba(0,0,0,0.18)', 1.5);
  for (let i = 0; i < 6; i++) {
    const x = -40 + i * 16;
    c.beginPath(); c.moveTo(x - 7, 1); c.lineTo(x - 7, -8);
    c.quadraticCurveTo(x - 7, -15, x, -15); c.quadraticCurveTo(x + 7, -15, x + 7, -8); c.lineTo(x + 7, 1);
    c.fillStyle = teeth; c.fill(); c.strokeStyle = 'rgba(0,0,0,0.18)'; c.lineWidth = 1.2; c.stroke();
  }
  c.restore();
}
function table(c, y = 232) {
  rr(c, 0, y, 400, 260 - y, 0, '#c9b79c');
  rr(c, 0, y, 400, 4, 0, '#b39f80');
}
// Generic round gauge; v in [0,1].
function gauge(c, x, y, r, v, label) {
  circ(c, x, y, r, '#fff', '#5c6b7a', 3);
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI * 0.75 + (i / 6) * Math.PI * 1.5;
    line(c, x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72, x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9, '#5c6b7a', 1.5);
  }
  const a = Math.PI * 0.75 + clamp(v) * Math.PI * 1.5;
  line(c, x, y, x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, '#e63946', 2.5);
  circ(c, x, y, 3, '#2b3a55');
  if (label) txt(c, label, x, y + r * 0.45, Math.max(8, r * 0.38), '#2b3a55');
}
// Flame, flickering with time t.
function flame(c, x, y, h, t) {
  const f = 1 + 0.08 * Math.sin(t * 23) + 0.05 * Math.sin(t * 37);
  c.save(); c.translate(x, y); c.scale(1, f);
  c.beginPath(); c.moveTo(0, -h); c.quadraticCurveTo(h * 0.45, -h * 0.35, 0, 0); c.quadraticCurveTo(-h * 0.45, -h * 0.35, 0, -h);
  c.fillStyle = '#ffb703'; c.fill();
  c.beginPath(); c.moveTo(0, -h * 0.6); c.quadraticCurveTo(h * 0.25, -h * 0.2, 0, 0); c.quadraticCurveTo(-h * 0.25, -h * 0.2, 0, -h * 0.6);
  c.fillStyle = '#4cc9f0'; c.fill();
  c.restore();
}
