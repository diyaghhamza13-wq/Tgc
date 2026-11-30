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
