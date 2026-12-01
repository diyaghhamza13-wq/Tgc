# DLP dental 3D printer explainer (pixel-art 3D, step-by-step)

Vertical 720x1280, 30 fps, 57.6 s. Built with three.js and rendered frame by frame in headless Chromium.

Build:
1. `npm i three@0.170.0 playwright` in this folder
2. `node render.cjs full ../frames2` (optional frame range: `node render.cjs full ../frames2 0 576`)
3. `python3 audio2.py audio2.wav`
4. `ffmpeg -framerate 30 -i ../frames2/f_%04d.png -i audio2.wav -c:v libx264 -crf 23 -pix_fmt yuv420p -c:a aac -shortest out.mp4`

Steps, texts and labels are in the `overlay()` function of `scene2.js`, the timing is in `S`, and the camera is in `CAM`.
