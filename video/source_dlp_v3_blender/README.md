# DLP dental 3D printer explainer, v3 (Blender + voiceover)

1. 3D frames with Blender (Eevee via xvfb, 360x640):
   `FAST=1 TAA=12 FREESTYLE=0 BW=360 BH=640 xvfb-run -a blender -b --factory-startup -P bscene.py -- bframes 0 1728`
   (split the range over several processes to go faster)
2. Voiceover (Kokoro TTS, needs /opt/claude-tools): `python3 gen.py am_michael` -> voice.wav (lines and timing in lines.py)
3. Music + effects: `python3 audio2.py audio2.wav`; mix with ducking: `python3 mix.py audio2.wav voice.wav final_audio.wav`
4. UI overlay on the Blender frames (headless Chromium): symlink `bframes` next to index4.html, then
   `PAGE=index4.html node render.cjs full ../frames4`
5. `ffmpeg -framerate 30 -i ../frames4/f_%04d.png -i final_audio.wav -c:v libx264 -crf 20 -pix_fmt yuv420p -c:a aac -shortest out.mp4`
