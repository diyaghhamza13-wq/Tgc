import sys, numpy as np, soundfile as sf
sys.path.insert(0, '.')
from lines import LINES
from kokoro_onnx import Kokoro
k = Kokoro('/opt/claude-tools/kokoro/kokoro-v1.0.onnx', '/opt/claude-tools/kokoro/voices-v1.0.bin')
voice = sys.argv[1] if len(sys.argv) > 1 else 'am_michael'
SR = 24000; DUR = 57.6
track = np.zeros(int(DUR * SR), np.float32)
for i, (t0, t1, txt) in enumerate(LINES):
    win = t1 - t0; speed = 1.05
    for _ in range(6):
        s, sr = k.create(txt, voice=voice, speed=speed, lang='en-us')
        # trim silence
        nz = np.where(np.abs(s) > 0.01)[0]; s = s[max(0, nz[0] - 200): nz[-1] + 1200]
        d = len(s) / sr
        if d <= win or speed >= 1.4: break
        speed = min(1.4, speed * d / win * 1.02)
    print(f'{i}: {d:.2f}s / {win:.2f}s speed {speed:.2f}  {txt}')
    a = int(t0 * SR); track[a:a + len(s)] += s[: len(track) - a]
sf.write('voice.wav', track, SR)
