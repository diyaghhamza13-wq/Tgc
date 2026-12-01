import numpy as np, wave, sys
SR = 44100; DUR = 57.6
N = int(SR * DUR); mix = np.zeros(N); rng = np.random.default_rng(3)

def sq(f, tt, duty=0.5): return np.where((tt * f) % 1 < duty, 1.0, -1.0)
def tri(f, tt): return 2 * np.abs(2 * ((tt * f) % 1) - 1) - 1
def note(m): return 440 * 2 ** ((m - 69) / 12)
def add(sig, start, gain=1.0):
    i = int(start * SR)
    if i < 0: sig = sig[-i:]; i = 0
    j = min(N, i + len(sig))
    if i < N: mix[i:j] += sig[: j - i] * gain
def env(n, a=0.005, r=0.1):
    e = np.ones(n); na = max(1, int(a * SR)); e[:na] = np.linspace(0, 1, na)
    return e * np.exp(-np.arange(n) / SR / r)
def lp(x, a):
    y = np.zeros_like(x)
    for i in range(1, len(x)): y[i] = y[i - 1] + a * (x[i] - y[i - 1])
    return y

# ---------- music: mellow chiptune, 100 BPM ----------
beat = 0.6; step = beat / 2
prog = [(50, [62, 65, 69, 72]), (55, [62, 67, 71, 74]), (48, [60, 64, 67, 71]), (57, [61, 64, 69, 73])]  # Dm9 G C A
nsteps = int(DUR / step)
for s in range(nsteps):
    st = s * step; root, chord = prog[(s // 8) % 4]
    n = int(step * SR * 0.95); tt = np.arange(n) / SR
    if s % 2 == 0: add(tri(note(root - 12), tt) * env(n, 0.003, 0.25), st, 0.2)
    if s % 8 == 5: add(tri(note(root - 5), tt) * env(n, 0.003, 0.2), st, 0.14)
    m = chord[[0, 2, 1, 3, 2, 1, 3, 0][s % 8]] + 12
    add(sq(note(m), tt, 0.25) * env(n, 0.003, 0.09), st, 0.04)
    n3 = int(0.15 * SR); t3 = np.arange(n3) / SR
    if s % 4 == 0: add(np.sin(2 * np.pi * np.cumsum(110 * np.exp(-t3 * 30) + 42) / SR) * env(n3, 0.001, 0.08), st, 0.42)
    if s % 8 == 4: add(lp(rng.uniform(-1, 1, n3), 0.5) * env(n3, 0.001, 0.06), st, 0.25)
    add(rng.uniform(-1, 1, n3 // 4) * env(n3 // 4, 0.0005, 0.01), st + (0.02 if s % 2 else 0), 0.05)
# pad
for s in range(int(DUR / (beat * 4))):
    st = s * beat * 4; root, chord = prog[(s) % 4]
    n = int(beat * 4 * SR); tt = np.arange(n) / SR
    sig = sum(tri(note(c), tt) for c in chord) / 4 * np.minimum(1, tt * 3) * np.minimum(1, (n / SR - tt) * 3)
    add(sig, st, 0.05)

# ---------- SFX ----------
def blip(t0, f0, f1, d, g):
    n = int(d * SR); f = np.linspace(f0, f1, n)
    add(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * env(n, 0.001, d / 2.5), t0, g)
def ding(t0, ms, g=0.12):
    n = int(0.7 * SR); tt = np.arange(n) / SR
    add(sum(np.sin(2 * np.pi * note(m) * tt) + 0.3 * np.sin(4 * np.pi * note(m) * tt) for m in ms) / len(ms) * env(n, 0.002, 0.25), t0, g)
def whoosh(t0, d, g):
    n = int(d * SR); a = np.linspace(0.03, 0.4, n) ** 1.5
    x = rng.uniform(-1, 1, n); y = np.zeros(n)
    for i in range(1, n): y[i] = y[i - 1] + a[i] * (x[i] - y[i - 1])
    add(y * np.sin(np.linspace(0, np.pi, n)) ** 2, t0, g)
def click(t0, g=0.2, f=2500):
    n = int(0.025 * SR); tt = np.arange(n) / SR
    add((np.sin(2 * np.pi * f * tt) * 0.6 + rng.uniform(-1, 1, n) * 0.4) * env(n, 0.0003, 0.004), t0, g)
def motor(t0, d, f0, f1, g):
    n = int(d * SR); tt = np.arange(n) / SR; f = np.linspace(f0, f1, n)
    ph = np.cumsum(f) / SR
    sig = (sq(1, ph, 0.5) * 0.4 + np.sin(2 * np.pi * ph * 2) * 0.6) * np.sin(np.pi * tt / d) ** 0.5
    add(sig, t0, g)

for t0, ms in [(0.05, [74, 78, 81]), (4.2, [72, 76, 79]), (10.6, [74, 77, 81]), (16.6, [76, 79, 83]), (22.6, [77, 81, 84]),
               (30.2, [74, 77, 81]), (36.4, [76, 79, 83]), (42.4, [72, 76, 79]), (48.4, [74, 78, 81]), (52.4, [79, 83, 86]), (54.95, [74, 78, 81])]:
    ding(t0 + 0.12, ms, 0.14); blip(t0, 400, 1200, 0.08, 0.08)
for t0 in [5.4, 11.8, 18.0, 24.0, 31.6, 37.8, 43.8, 53.2]: blip(t0, 1300, 1300, 0.03, 0.05); blip(t0 + 0.05, 1700, 1700, 0.03, 0.05)
for t0 in [5.6, 6.2, 7.0, 11.4, 11.9, 12.6, 13.4, 17.6, 18.3, 18.9, 19.6, 23.6, 24.4, 25.6, 26.8, 30.8, 31.6, 32.4, 33.2,
           37.2, 38.0, 43.2, 43.9, 44.7, 45.4]:
    click(t0, 0.18, 3200); blip(t0 + 0.02, 900, 1400, 0.05, 0.05)
for i in range(6): blip(48.8 + i * 0.35, 500 + i * 120, 900 + i * 160, 0.09, 0.1)
for t0 in [4.2, 22.6, 30.2, 54.9]: whoosh(t0 - 0.35, 0.7, 0.5)
# lid
whoosh(3.7, 1.0, 0.25); click(4.65, 0.35, 900); whoosh(52.6, 1.3, 0.2); click(53.95, 0.4, 700)
# print cycles
CYC = 2.4
def cycle_events(base, t_from, t_to):
    k = int(np.floor((t_from - base) / CYC))
    while True:
        c0 = base + k * CYC
        if c0 > t_to: break
        yield c0; k += 1
for seg_start, seg_end, base in [(0, 53.0, 0.0), (54.9, DUR, 54.9)]:
    for c0 in cycle_events(base, seg_start, seg_end):
        if c0 < seg_start - 0.01: continue
        exp_end = c0 + 0.42 * CYC
        # UV on: thunk + soft hum
        click(c0, 0.12, 400)
        n = int(0.42 * CYC * SR); tt = np.arange(n) / SR
        hum = (np.sin(2 * np.pi * 98 * tt) + 0.3 * np.sin(2 * np.pi * 196 * tt) + 0.15 * sq(392, tt, 0.2)) * np.minimum(1, tt * 30) * np.minimum(1, (n / SR - tt) * 30)
        if exp_end <= seg_end: add(hum, c0, 0.06)
        # peel: stepper whirr up, FEP release pop, back down
        if exp_end + 0.42 * CYC <= seg_end + 0.1:
            motor(exp_end, 0.42 * CYC * 0.5, 300, 520, 0.035)
            motor(exp_end + 0.42 * CYC * 0.5, 0.42 * CYC * 0.5, 520, 300, 0.03)
            rel = c0 + (0.42 + 0.28 * 0.42) * CYC
            n2 = int(0.06 * SR); t2 = np.arange(n2) / SR
            add((np.sin(2 * np.pi * 180 * t2 * (1 - t2 * 6)) + rng.uniform(-1, 1, n2) * 0.5) * env(n2, 0.0005, 0.02), rel, 0.28)
        # DMD mirror click burst during step 4
        if 22.6 <= c0 <= 30.2:
            for i in range(14): click(c0 + i * 0.012, 0.06, 5000 + i * 80)
# fan whoosh during step 3
n = int(6.0 * SR); add(lp(rng.uniform(-1, 1, n), 0.08) * np.minimum(1, np.arange(n) / SR) * np.minimum(1, (6.0 - np.arange(n) / SR)), 16.6, 0.35)
# plate rising at the end
motor(53.0, 1.8, 350, 700, 0.05)

fade = np.ones(N); fn = int(0.8 * SR); fade[-fn:] = np.linspace(1, 0, fn); fade[: int(0.03 * SR)] = np.linspace(0, 1, int(0.03 * SR))
mix *= fade; mix = np.tanh(mix * 1.5); mix /= np.max(np.abs(mix)) * 1.06
pcm = (mix * 32767).astype(np.int16)
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.stack([pcm, pcm], 1).tobytes())
print('ok')
