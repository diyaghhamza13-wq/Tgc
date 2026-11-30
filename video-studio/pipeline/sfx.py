"""Procedural audio: plucked melody (Karplus-Strong), snip clicks at a given
rate, whooshes, pitch-rising 'speed up'. No samples needed."""
import numpy as np
SR = 48000

def pluck(freq, dur, decay=0.996):
    n = int(SR * dur); p = max(2, int(SR / freq))
    buf = np.random.uniform(-1, 1, p); out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = decay * 0.5 * (buf[i % p] + buf[(i + 1) % p])
    return out * np.linspace(1, 0, n) ** 2

def snip(dur=0.03, tone=3200):
    n = int(SR * dur); t = np.arange(n) / SR
    env = np.exp(-t * 180)
    return (np.random.uniform(-1, 1, n) * 0.6 + np.sin(2 * np.pi * tone * t)) * env

def snips(rate, dur, tone=3200, gain=0.35):
    out = np.zeros(int(SR * dur)); s = snip(tone=tone)
    if rate <= 0: return out
    for k in np.arange(0, dur, 1 / rate):
        i = int(k * SR); out[i:i + len(s)] += s[:len(out) - i]
    return out * gain

def whoosh(dur=0.35, gain=0.25):
    n = int(SR * dur); x = np.random.uniform(-1, 1, n)
    x = np.convolve(x, np.ones(30) / 30, "same")
    return x * np.sin(np.linspace(0, np.pi, n)) * gain * 3

def hum(freq, dur, gain=0.12):
    t = np.arange(int(SR * dur)) / SR
    return gain * np.sign(np.sin(2 * np.pi * freq * t)) * 0.5 + gain * np.sin(2 * np.pi * freq * 2 * t) * 0.5

def melody(notes, step, gain=0.25):
    """notes: list of MIDI numbers or None (rest); step: seconds per note."""
    out = np.zeros(int(SR * step * len(notes) + SR))
    for i, m in enumerate(notes):
        if m is None: continue
        p = pluck(440 * 2 ** ((m - 69) / 12), step * 3)
        j = int(i * step * SR); out[j:j + len(p)] += p[:len(out) - j]
    return out * gain

def mix(length, layers):
    """layers: list of (start_seconds, mono_array)."""
    out = np.zeros(int(SR * length))
    for st, a in layers:
        i = int(st * SR); a = a[:max(0, len(out) - i)]; out[i:i + len(a)] += a
    out /= max(1.0, np.abs(out).max() / 0.9)
    return np.stack([out, out], 1).astype(np.float32)

# ---- printer sounds -------------------------------------------------------
def zap(dur=0.5, gain=0.18):
    """UV exposure: soft electric buzz with a bright attack."""
    t = np.arange(int(SR * dur)) / SR
    env = np.minimum(1, t / 0.01) * np.exp(-t * 2.5)
    buzz = np.sign(np.sin(2 * np.pi * 120 * t)) * 0.3 + np.sin(2 * np.pi * 1760 * t) * np.exp(-t * 12)
    return buzz * env * gain

def stepper(dur=0.8, f0=420, f1=820, gain=0.12):
    """Z-axis stepper motor: square whine sweeping in pitch, up then down."""
    n = int(SR * dur); u = np.linspace(0, 1, n)
    f = f0 + (f1 - f0) * np.sin(np.pi * u)
    ph = 2 * np.pi * np.cumsum(f) / SR
    env = np.minimum(1, np.minimum(u, 1 - u) * 12)
    return np.sign(np.sin(ph)) * 0.35 * env * gain + np.sin(ph * 2) * 0.3 * env * gain

def ticks(rate, dur, gain=0.3):
    return snips(rate, dur, tone=2400, gain=gain)

def plop(gain=0.35):
    t = np.arange(int(SR * 0.18)) / SR
    f = 900 * np.exp(-t * 18) + 250
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 22) * gain

def bass(notes, step, gain=0.18):
    """Soft triangle bass, one note per `step`."""
    out = np.zeros(int(SR * step * len(notes) + SR))
    for i, m in enumerate(notes):
        if m is None: continue
        f = 440 * 2 ** ((m - 69) / 12); n = int(SR * step * 0.95); t = np.arange(n) / SR
        tri = 2 * np.abs(2 * ((t * f) % 1) - 1) - 1
        j = int(i * step * SR); out[j:j + n] += tri * np.exp(-t * 3) * gain
    return out


def pop(gain=0.22):
    """Bond forming: tiny bright pop."""
    t = np.arange(int(SR * 0.06)) / SR
    f = 1800 + np.random.uniform(-300, 300)
    return np.sin(2 * np.pi * f * t) * np.exp(-t * 70) * gain

def scan_sweep(dur, gain=0.1):
    """Scanner: soft rising/falling sine sweeps + light beeps."""
    n = int(SR * dur); t = np.arange(n) / SR
    f = 900 + 500 * np.sin(2 * np.pi * 0.8 * t)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.4
    beeps = (np.sin(2 * np.pi * 2400 * t) * ((t * 4) % 1 < 0.05)) * 0.6
    env = np.minimum(1, np.minimum(t, dur - t) * 8)
    return (x + beeps) * env * gain

def swish(dur, gain=0.18):
    """Liquid swirl: band-limited noise with slow amplitude waves."""
    n = int(SR * dur); t = np.arange(n) / SR
    x = np.random.uniform(-1, 1, n)
    x = np.convolve(x, np.ones(12) / 12, "same") - np.convolve(x, np.ones(200) / 200, "same")
    env = (0.6 + 0.4 * np.sin(2 * np.pi * 1.3 * t)) * np.minimum(1, np.minimum(t, dur - t) * 6)
    return x * env * gain * 3

def chime(gain=0.25):
    """Done/ready chime: two bell notes."""
    out = np.zeros(int(SR * 1.4))
    for k, (f, st) in enumerate([(1318.5, 0.0), (1975.5, 0.14)]):
        t = np.arange(int(SR * 1.2)) / SR
        b = (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2.76 * t)) * np.exp(-t * 4)
        i = int(st * SR); out[i:i + len(b)] += b
    return out * gain
