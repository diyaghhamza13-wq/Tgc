import numpy as np, soundfile as sf, sys
from scipy.signal import resample_poly
bg, sr = sf.read(sys.argv[1]); bg = bg.mean(axis=1) if bg.ndim > 1 else bg
v, vsr = sf.read(sys.argv[2]); v = resample_poly(v, 147, 80)   # 24k -> 44.1k
n = len(bg); v = np.pad(v, (0, max(0, n - len(v))))[:n]
env = np.abs(v); k = int(0.25 * sr); c = np.cumsum(np.concatenate([[0], env])); env = np.convolve(c, [1], 'same'); idx = np.arange(n); lo = np.clip(idx - k // 2, 0, n); hi = np.clip(idx + k // 2, 0, n); env = (c[hi] - c[lo]) / k
duck = 1 - 0.62 * np.clip(env / 0.02, 0, 1)
out = bg * duck * 0.85 + v * 1.25
out = np.tanh(out * 1.2); out /= np.max(np.abs(out)) * 1.05
sf.write(sys.argv[3], np.stack([out, out], 1).astype(np.float32), sr, subtype='PCM_16'); print('ok')
