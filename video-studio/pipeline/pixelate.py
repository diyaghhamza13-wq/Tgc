"""Pixel-art look: limited palette + ordered (Bayer) dithering + dark outlines.
Works on the low-res render (360x640); upscaling x2 happens in compose.py."""
import numpy as np
from PIL import Image

BAYER4 = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0 - 0.5

def build_palette(frames, colors=48):
    """Shared palette for a whole shot so colours don't flicker frame to frame."""
    sample = np.concatenate([np.asarray(f.convert("RGB")).reshape(-1, 3)[::7] for f in frames])
    img = Image.fromarray(sample.reshape(-1, 1, 3).astype(np.uint8))
    return img.quantize(colors=colors, method=Image.Quantize.MEDIANCUT)

def pixelate(frame, palette_img, dither=18.0, outline=0.55):
    a = np.asarray(frame.convert("RGB")).astype(np.float32)
    h, w, _ = a.shape
    a += np.tile(BAYER4, (h // 4 + 1, w // 4 + 1))[:h, :w, None] * dither
    q = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).quantize(
        palette=palette_img, dither=Image.Dither.NONE).convert("RGB")
    out = np.asarray(q).astype(np.float32)
    if outline:  # darken pixels on strong luminance edges -> hand-drawn outline feel
        lum = out.mean(2)
        e = np.zeros_like(lum)
        e[:, 1:] = np.maximum(e[:, 1:], np.abs(lum[:, 1:] - lum[:, :-1]))
        e[1:, :] = np.maximum(e[1:, :], np.abs(lum[1:, :] - lum[:-1, :]))
        mask = (e > 60)[..., None]
        out = np.where(mask, out * (1 - outline) + np.array([20, 18, 40]) * outline, out)
    return Image.fromarray(out.astype(np.uint8))


BAYER8 = None
def dissolve(a, b, k):
    """Ordered-dither crossfade between two same-size images (retro pixel dissolve)."""
    global BAYER8
    if BAYER8 is None:
        m = np.array([[0]])
        for _ in range(3):
            m = np.block([[4 * m, 4 * m + 2], [4 * m + 3, 4 * m + 1]])
        BAYER8 = (m + 0.5) / 64.0
    A = np.asarray(a.convert("RGB")); B = np.asarray(b.convert("RGB"))
    h, w, _ = A.shape
    mask = np.tile(BAYER8, (h // 8 + 1, w // 8 + 1))[:h, :w] < k
    return Image.fromarray(np.where(mask[..., None], B, A))
