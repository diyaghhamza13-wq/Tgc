"""On-screen UI drawn at low resolution (360x640) with pixel fonts, no
antialiasing, so it upscales to crisp pixel art: speed badge, gauge, RPM
counter, striped title card, callout labels with leader lines."""
import math, os
from PIL import Image, ImageDraw, ImageFont

FONTS = os.path.join(os.path.dirname(__file__), "..", "fonts")
def font(name, size): return ImageFont.truetype(os.path.join(FONTS, name), size)
TITLE = lambda s: font("alfa-slab-one-latin-400-normal.ttf", s)
SMALL = lambda s: font("silkscreen-latin-700-normal.ttf", s)
ARABIC = lambda s: font("lalezar-arabic-400-normal.ttf", s)

CREAM, INK, RED, BLUE, GOLD = (250, 238, 214), (34, 30, 52), (214, 40, 40), (40, 80, 200), (232, 170, 60)

def _txt(d, xy, s, f, fill, anchor="la", **kw):
    d.fontmode = "1"  # hard pixels, no antialiasing
    d.text(xy, s, font=f, fill=fill, anchor=anchor, **kw)

def speed_badge(d, label, real):
    col = RED if real else BLUE
    w = int(d.textlength(label, font=SMALL(8))) + 10
    d.rectangle([6, 34, 6 + w, 46], fill=col, outline=INK)
    _txt(d, (11, 36), label, SMALL(8), CREAM)

def gauge(d, cx, cy, frac):
    d.pieslice([cx - 30, cy - 26, cx + 30, cy + 26], 180, 360, fill=CREAM, outline=INK, width=2)
    for i in range(9):
        a = math.pi + math.pi * i / 8
        d.line([cx + 22 * math.cos(a), cy + 20 * math.sin(a), cx + 26 * math.cos(a), cy + 24 * math.sin(a)], fill=INK)
    a = math.pi + math.pi * max(0, min(1, frac))
    d.line([cx, cy, cx + 20 * math.cos(a), cy + 18 * math.sin(a)], fill=RED, width=2)
    d.rectangle([cx - 34, cy, cx + 34, cy + 4], fill=GOLD, outline=INK)

def rpm_box(d, rpm):
    x, y = 262, 32
    d.rectangle([x, y, x + 90, y + 16], fill=GOLD, outline=INK)
    _txt(d, (x + 4, y + 4), "RPM", SMALL(8), INK)
    d.rectangle([x + 30, y + 2, x + 88, y + 14], fill=INK)
    _txt(d, (x + 33, y + 4), f"{int(rpm):04d}", SMALL(8), CREAM, spacing=2)

def title_card(d, title, sub=None, y=62, step=None):
    tf, sf = TITLE(15), SMALL(8)
    tw = max(d.textlength(title, font=tf), d.textlength(sub or "", font=sf))
    w, h = int(tw) + 40, 30 if sub else 22
    x = (360 - w) // 2
    d.rectangle([x - 2, y - 2, x + w + 2, y + h + 2], fill=GOLD, outline=INK)
    d.rectangle([x, y, x + w, y + h], fill=CREAM, outline=INK)
    for sx in (x + 2, x + w - 8):  # barber-pole stripes on both ends
        for k in range(0, h - 2, 4):
            d.line([sx, y + 2 + k, sx + 5, y + 2 + k + 3], fill=RED if (k // 4) % 2 else BLUE, width=2)
    _txt(d, (180, y + 3), title, tf, INK, "ma")
    if sub: _txt(d, (180, y + 20), sub, sf, RED, "ma")
    if step:
        d.ellipse([x - 8, y - 10, x + 8, y + 6], fill=RED, outline=INK)
        _txt(d, (x, y - 2), str(step), SMALL(8), CREAM, "mm")

def callout(d, text, anchor_xy, label_xy):
    d.line([anchor_xy, label_xy], fill=CREAM, width=1)
    d.rectangle([anchor_xy[0] - 1, anchor_xy[1] - 1, anchor_xy[0] + 1, anchor_xy[1] + 1], fill=RED)
    w = int(d.textlength(text, font=SMALL(8))) + 6
    d.rectangle([label_xy[0], label_xy[1] - 6, label_xy[0] + w, label_xy[1] + 6], fill=CREAM, outline=INK)
    _txt(d, (label_xy[0] + 3, label_xy[1] - 4), text, SMALL(8), INK)

def watermark(d, handle):
    _txt(d, (6, 480), handle, SMALL(8), CREAM)

def draw_hud(base, spec, t):
    """spec: dict from the shot list; t: seconds into shot."""
    im = base.copy(); d = ImageDraw.Draw(im)
    speed_badge(d, spec.get("speed", "REAL SPEED"), spec.get("real", False))
    gauge(d, 180, 56, spec.get("gauge", 0.5) + 0.03 * math.sin(t * 20))
    rpm_box(d, spec.get("rpm", 7200))
    if "title" in spec:
        pop = min(1.0, t / 0.15)  # quick pop-in
        if pop >= 1: title_card(d, spec["title"], spec.get("sub"), step=spec.get("step"))
    for c in spec.get("callouts", []):
        if t >= c.get("at", 0): callout(d, c["text"], tuple(c["anchor"]), tuple(c["label"]))
    if spec.get("handle"): watermark(d, spec["handle"])
    return im
