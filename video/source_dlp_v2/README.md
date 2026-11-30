# DLP dental 3D printer explainer, v2 (reference-matched style)

Low-res 360x640 render upscaled 2x (pixel art), rounded glossy shapes, dark blurred background in close-ups,
Alfa Slab One titles + Inter subtitles, cream panels with barber stripes.

Build:
1. `npm i three@0.170.0 playwright @fontsource/alfa-slab-one`
2. `PAGE=index3.html node render.cjs full ../frames3` (optional range: `... ../frames3 0 576`)
3. `python3 audio2.py audio2.wav`
4. `ffmpeg -framerate 30 -i ../frames3/f_%04d.png -i audio2.wav -c:v libx264 -crf 21 -pix_fmt yuv420p -c:a aac -shortest out.mp4`
