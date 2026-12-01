import numpy as np, wave, sys
SR = 44100; DUR = 32.1
N = int(SR * DUR); t = np.arange(N) / SR
mix = np.zeros(N); rng = np.random.default_rng(7)

def sq(f, tt, duty=0.5): return np.where((tt * f) % 1 < duty, 1.0, -1.0)
def tri(f, tt): return 2 * np.abs(2 * ((tt * f) % 1) - 1) - 1
def note(m): return 440 * 2 ** ((m - 69) / 12)
def add(sig, start, gain=1.0):
    i = int(start * SR); j = min(N, i + len(sig))
    if i < N: mix[i:j] += sig[: j - i] * gain
def env(n, a=0.005, r=0.1):
    e = np.ones(n); na = max(1, int(a * SR)); e[:na] = np.linspace(0, 1, na)
    e *= np.exp(-np.arange(n) / SR / r); return e

# ---- music: 120 BPM chiptune ----
BPM = 120; beat = 60 / BPM; step = beat / 2
prog = [(57, [57, 60, 64]), (53, [53, 57, 60]), (48, [48, 52, 55]), (55, [55, 59, 62])]  # Am F C G
nsteps = int(DUR / step)
for s in range(nsteps):
    st = s * step; bar = (s // 8) % 4; root, chord = prog[bar]
    if st < 0.2: continue
    # bass (eighths, octave bounce)
    m = root - 12 + (12 if s % 2 else 0)
    n = int(step * SR * 0.9); tt = np.arange(n) / SR
    add(tri(note(m), tt) * env(n, 0.002, 0.18), st, 0.22)
    # arpeggio (16ths)
    for k in range(2):
        mm = chord[(s * 2 + k) % 3] + 12 + (12 if (s // 4) % 2 else 0)
        n2 = int(step / 2 * SR * 0.85); tt2 = np.arange(n2) / SR
        add(sq(note(mm), tt2, 0.25) * env(n2, 0.002, 0.05), st + k * step / 2, 0.055)
    # drums
    n3 = int(0.12 * SR); tt3 = np.arange(n3) / SR
    if s % 4 == 0:  # kick
        f = 120 * np.exp(-tt3 * 25) + 45
        add(np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n3, 0.001, 0.07), st, 0.45)
    if s % 4 == 2:  # snare
        add(rng.uniform(-1, 1, n3) * env(n3, 0.001, 0.05), st, 0.18)
    add(rng.uniform(-1, 1, n3 // 3) * env(n3 // 3, 0.0005, 0.012), st, 0.07)  # hat
# lead melody from fact 1 on (simple hook)
hook = [76, 74, 72, 74, 76, 79, 76, -1, 72, 74, 76, 74, 72, 69, 72, -1]
for s in range(nsteps):
    st = s * step
    if st < 4.1: continue
    m = hook[s % 16]
    if m < 0: continue
    n = int(step * SR * 0.8); tt = np.arange(n) / SR
    vib = 1 + 0.004 * np.sin(2 * np.pi * 6 * tt)
    add(sq(note(m) * vib, tt, 0.5) * env(n, 0.004, 0.2), st, 0.045)

# ---- SFX ----
def blip(start, f0=500, f1=1400, d=0.09, g=0.18):
    n = int(d * SR); tt = np.arange(n) / SR; f = np.linspace(f0, f1, n)
    add(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * env(n, 0.001, d / 2), start, g)
def stab(start, ms, g=0.16):
    n = int(0.5 * SR); tt = np.arange(n) / SR; s = sum(sq(note(m), tt, 0.5) for m in ms) / len(ms)
    add(s * env(n, 0.002, 0.18), start, g)
    add(rng.uniform(-1, 1, n) * env(n, 0.001, 0.05), start, 0.15)
    blip(start, 900, 2400, 0.12, 0.08)
def whoosh(start, d=0.8, g=0.25):
    n = int(d * SR); x = rng.uniform(-1, 1, n); y = np.zeros(n); a = np.linspace(0.02, 0.5, n)
    for i in range(1, n): y[i] = y[i - 1] + a[i] * (x[i] - y[i - 1])
    add(y * np.sin(np.linspace(0, np.pi, n)), start, g)

whoosh(3.15, 0.95, 0.5)
for pt in [4.3, 4.9, 5.5, 6.1, 6.7, 7.3, 7.9, 8.4]: blip(pt, 300, 1200, 0.1, 0.16); blip(pt + 0.42, 200, 120, 0.06, 0.12)
stab(8.5, [69, 73, 76]); stab(9.75, [72, 76, 79]); stab(10.9, [74, 77, 81], 0.2)
stab(15.0, [72, 76, 79]); stab(20.4, [76, 79, 83]); stab(23.7, [69, 72, 76, 81], 0.2)
for ft in [4.1, 9.0, 13.0, 18.0, 23.0, 27.2]:
    whoosh(ft - 0.15, 0.3, 0.18)
    for k in range(28): blip(ft + 0.12 + k * 0.05, 1800, 1700, 0.012, 0.05)
for i in range(8): blip(27.6 + i * 0.32, 900, 1500, 0.05, 0.08)
# plate homing (stepper whine)
n = int(0.8 * SR); tt = np.arange(n) / SR
add(sq(380 + 200 * tt, tt, 0.5) * 0.5 * np.sin(np.linspace(0, np.pi, n)), 9.0, 0.06)
# print cycles: UV hum + peel motor
P0, P1, CYC = 9.8, 22.4, 0.8
c = P0
while c < P1:
    n = int(CYC * 0.55 * SR); tt = np.arange(n) / SR
    hum = (np.sin(2 * np.pi * 110 * tt) + 0.4 * sq(220, tt, 0.3)) * np.minimum(1, tt * 40) * np.minimum(1, (n / SR - tt) * 40)
    add(hum, c, 0.07)
    n2 = int(CYC * 0.3 * SR); tt2 = np.arange(n2) / SR
    f = 500 + 400 * np.sin(np.pi * tt2 / (n2 / SR))
    add(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.sin(np.pi * tt2 / (n2 / SR)), c + CYC * 0.55, 0.035)
    c += CYC
# plate raise
n = int(1.4 * SR); tt = np.arange(n) / SR
add(sq(600 + 300 * tt, tt, 0.5) * np.sin(np.linspace(0, np.pi, n)), P1, 0.05)

# master
fade = np.ones(N); fn = int(1.2 * SR); fade[-fn:] = np.linspace(1, 0, fn); fade[: int(0.05 * SR)] = np.linspace(0, 1, int(0.05 * SR))
mix *= fade; mix = np.tanh(mix * 1.4); mix /= np.max(np.abs(mix)) * 1.06
pcm = (mix * 32767).astype(np.int16); st = np.stack([pcm, pcm], 1)
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(st.tobytes())
print('ok', DUR)
