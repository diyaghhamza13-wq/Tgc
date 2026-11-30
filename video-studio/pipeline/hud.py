"""On-screen UI drawn at low resolution (360x640) with pixel fonts and no
antialiasing, so it upscales to crisp pixel art: speed badge, gauge, counter
(RPM / LAYER ...), striped title card (multi-line), step chain, callouts whose
leader lines follow 3D anchors exported by the Blender scene."""
import math, os
from PIL import Image, ImageDraw, ImageFont

FONTS = os.path.join(os.path.dirname(__file__), "..", "fonts")
_cache = {}
def font(name, size):
    k = (name, size)
    if k not in _cache: _cache[k] = ImageFont.truetype(os.path.join(FONTS, name), size)
    return _cache[k]
TITLE = lambda s: font("alfa-slab-one-latin-400-normal.ttf", s)
SMALL = lambda s: font("silkscreen-latin-700-normal.ttf", s)
ARABIC = lambda s: font("lalezar-arabic-400-normal.ttf", s)

CREAM, INK, RED, BLUE, GOLD = (250, 238, 214), (34, 30, 52), (214, 40, 40), (40, 80, 200), (232, 170, 60)
ORANGE, SHADOW = (235, 110, 30), (12, 10, 24)
COLORS = {"ink": INK, "red": RED, "blue": BLUE, "cream": CREAM, "gold": GOLD, "orange": ORANGE}
W, H = 360, 640

def _txt(d, xy, s, f, fill, anchor="la", **kw):
    d.fontmode = "1"  # hard pixels, no antialiasing
    d.text(xy, s, font=f, fill=fill, anchor=anchor, **kw)

def _panel(d, box, fill, outline=INK, shadow=True):
    x0, y0, x1, y1 = box
    if shadow: d.rectangle([x0 + 2, y0 + 2, x1 + 2, y1 + 2], fill=SHADOW)
    d.rectangle(box, fill=fill, outline=outline)

def speed_badge(d, label):
    u = label.upper()
    col = RED if "REAL" in u else BLUE if "SLOW" in u else ORANGE
    w = int(d.textlength(label, font=SMALL(8))) + 10
    _panel(d, [6, 34, 6 + w, 47], col)
    d.line([7, 35, 5 + w, 35], fill=tuple(min(255, c + 60) for c in col))
    _txt(d, (11, 37), label, SMALL(8), CREAM)

def gauge(d, cx, cy, frac):
    d.pieslice([cx - 31, cy - 27, cx + 31, cy + 27], 180, 360, fill=SHADOW)
    d.pieslice([cx - 30, cy - 26, cx + 30, cy + 26], 180, 360, fill=CREAM, outline=INK, width=2)
    d.arc([cx - 25, cy - 21, cx + 25, cy + 21], 320, 360, fill=RED, width=3)
    for i in range(9):
        a = math.pi + math.pi * i / 8
        d.line([cx + 21 * math.cos(a), cy + 18 * math.sin(a), cx + 25 * math.cos(a), cy + 22 * math.sin(a)], fill=INK)
    a = math.pi + math.pi * max(0.02, min(0.98, frac))
    d.line([cx, cy, cx + 20 * math.cos(a), cy + 17 * math.sin(a)], fill=RED, width=2)
    d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=INK)
    _panel(d, [cx - 34, cy, cx + 34, cy + 5], GOLD)

def counter(d, label, value, digits=4):
    value = max(0, min(10 ** digits - 1, int(value)))
    lw = int(d.textlength(label, font=SMALL(8)))
    vw = digits * 9 + 4
    x1 = W - 8; x0 = x1 - (lw + vw + 12); y = 32
    _panel(d, [x0, y, x1, y + 16], GOLD)
    _txt(d, (x0 + 4, y + 4), label, SMALL(8), INK)
    d.rectangle([x1 - vw - 2, y + 2, x1 - 2, y + 14], fill=INK)
    s = f"{int(value):0{digits}d}"
    for i, ch in enumerate(s):
        _txt(d, (x1 - vw + 1 + i * 9, y + 4), ch, SMALL(8), CREAM if i >= len(s) - len(str(int(value))) else (90, 90, 130))

def _stripes(d, x, y, h):
    for k in range(0, h, 4):
        d.line([x, y + k, x + 5, y + k + 3], fill=RED if (k // 4) % 2 else BLUE, width=2)

def title_card(d, lines, sub=None, chain=None, y=62, step=None, colors=None, size=15):
    lines = lines if isinstance(lines, list) else [lines]
    colors = colors or ["ink"] * len(lines)
    tf, sf = TITLE(size), SMALL(8)
    lh = size + 3
    widths = [d.textlength(s, font=tf) for s in lines]
    if sub: widths.append(d.textlength(sub, font=sf))
    chain_w = sum(d.textlength(c, font=sf) + 10 for c in chain or []) + 8 * max(0, len(chain or []) - 1)
    widths.append(chain_w)
    w = int(max(widths)) + 34
    h = lh * len(lines) + (12 if sub else 0) + (14 if chain else 0) + 6
    x = (W - w) // 2
    _panel(d, [x - 3, y - 3, x + w + 3, y + h + 3], GOLD)
    d.rectangle([x, y, x + w, y + h], fill=CREAM, outline=INK)
    _stripes(d, x + 3, y + 3, h - 5); _stripes(d, x + w - 9, y + 3, h - 5)
    cy = y + 3
    for s, c in zip(lines, colors):
        _txt(d, (W // 2, cy), s, tf, COLORS.get(c, INK), "ma"); cy += lh
    if sub:
        _txt(d, (W // 2, cy), sub, sf, RED, "ma"); cy += 12
    if chain:
        cx = (W - chain_w) // 2
        for i, c in enumerate(chain):
            cw = int(d.textlength(c, font=sf)) + 8
            d.rectangle([cx, cy, cx + cw, cy + 11], fill=RED if i % 2 == 0 else BLUE, outline=INK)
            _txt(d, (cx + 4, cy + 2), c, sf, CREAM)
            cx += cw + 2
            if i < len(chain) - 1:
                _txt(d, (cx, cy + 2), ">", sf, INK); cx += 8
    if step:
        d.ellipse([x - 9, y - 11, x + 9, y + 7], fill=SHADOW)
        d.ellipse([x - 10, y - 12, x + 8, y + 6], fill=RED, outline=INK)
        _txt(d, (x - 1, y - 3), str(step), SMALL(8), CREAM, "mm")
    return y + h + 3

def subtitle_box(d, text, y):
    w = int(d.textlength(text, font=SMALL(8))) + 12
    x = (W - w) // 2
    _panel(d, [x, y, x + w, y + 13], CREAM, BLUE)
    _txt(d, (x + 6, y + 3), text, SMALL(8), BLUE)

def callout(d, text, anchor_xy, label_xy, t_in):
    ax, ay = anchor_xy; lx, ly = label_xy
    w = int(d.textlength(text, font=SMALL(8))) + 6
    lx = max(4, min(W - w - 4, lx)); ly = max(130, min(H - 20, ly))
    k = min(1.0, t_in / 0.2)  # line draws out from the anchor
    ex, ey = ax + (lx + (0 if lx > ax else w) - ax) * k, ay + (ly - ay) * k
    d.line([ax, ay, ex, ey], fill=CREAM, width=1)
    d.rectangle([ax - 1, ay - 1, ax + 1, ay + 1], fill=RED, outline=CREAM)
    if k >= 1:
        _panel(d, [lx, ly - 6, lx + w, ly + 6], CREAM)
        _txt(d, (lx + 3, ly - 4), text, SMALL(8), INK)

def tracker(d, stages, cur, t):
    """Bottom progress strip: SCAN > SLICE > PRINT > WASH > CURE (current one blinks in)."""
    f = SMALL(8)
    ws = [int(d.textlength(x, font=f)) + 8 for x in stages]
    total = sum(ws) + 9 * (len(stages) - 1)
    x = (W - total) // 2; y = 612
    _panel(d, [x - 5, y - 4, x + total + 5, y + 15], INK, GOLD)
    for i, (st, w) in enumerate(zip(stages, ws)):
        if i < cur: bg, fg = BLUE, CREAM
        elif i == cur: bg, fg = (RED if (t > 0.25 or int(t * 16) % 2) else ORANGE), CREAM
        else: bg, fg = (60, 56, 86), (150, 145, 170)
        d.rectangle([x, y, x + w, y + 11], fill=bg, outline=SHADOW)
        _txt(d, (x + 4, y + 2), st, f, fg)
        x += w
        if i < len(stages) - 1:
            _txt(d, (x + 2, y + 2), ">", f, GOLD if i < cur else (120, 115, 140)); x += 9

def watermark(d, handle):
    _txt(d, (7, 481), handle, SMALL(8), SHADOW)
    _txt(d, (6, 480), handle, SMALL(8), CREAM)

def draw_hud(base, spec, t, anchors=None, value=None):
    """spec: HUD dict from the shot list; t: seconds into the shot;
    anchors: {name: [x, y]} for this frame; value: counter value."""
    im = base.copy(); d = ImageDraw.Draw(im)
    speed_badge(d, spec.get("speed", "REAL SPEED"))
    gauge(d, W // 2, 56, spec.get("gauge", 0.5) + 0.025 * math.sin(t * 25))
    counter(d, spec.get("counter_label", "RPM"), value if value is not None else spec.get("rpm", 0),
            spec.get("counter_digits", 4))
    bottom = 62
    if "title" in spec:
        y = 62 - max(0, int((0.12 - t) * 200))  # quick drop-in
        bottom = title_card(d, spec["title"], spec.get("sub"), spec.get("chain"), y=y,
                            step=spec.get("step"), colors=spec.get("title_colors"), size=spec.get("title_size", 15))
    if spec.get("note") and t > 0.4:
        subtitle_box(d, spec["note"], bottom + 6)
    for c in spec.get("callouts", []):
        at = c.get("at", 0.3)
        if t < at: continue
        a = c["anchor"]
        if isinstance(a, str):
            if not anchors or a not in anchors: continue
            a = anchors[a]
        off = c.get("off", [30, 40])
        lab = c.get("label") or [a[0] + off[0], a[1] + off[1]]
        callout(d, c["text"], (round(a[0]), round(a[1])), (round(lab[0]), round(lab[1])), t - at)
    if spec.get("stages") and spec.get("stage") is not None:
        tracker(d, spec["stages"], spec["stage"], t)
    if spec.get("handle"): watermark(d, spec["handle"])
    return im
