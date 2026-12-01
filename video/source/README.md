# Dental 3D printer explainer video (pixel-art 3D)

Vertical 720x1280, 30 fps, 32 s. Made with three.js, rendered frame by frame in headless Chromium.

Build:
1. `npm i three@0.170.0 playwright` in this folder
2. `node render.cjs full ../frames` renders all PNG frames
3. `python3 audio.py audio.wav` generates the chiptune soundtrack and sound effects
4. `ffmpeg -framerate 30 -i ../frames/f_%04d.png -i audio.wav -c:v libx264 -crf 23 -pix_fmt yuv420p -c:a aac -shortest out.mp4`

Edit the facts, labels and timing in `scene.js` (the `hud()` function and the `CAM` keyframes).
