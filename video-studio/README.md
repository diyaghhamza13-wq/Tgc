# Video Studio: pixel-art "How it works" explainers

A fully scripted pipeline for vertical (720×1280, 30 fps) engineering-explainer
videos in the pixel-art style: 3D models rendered in Blender, a pixel-art pass,
retro UI (speed badge, gauge, RPM counter, striped title cards, callouts) and
procedurally synthesised sound.

## الأدوات (Tools)
| الأداة | الدور |
|---|---|
| **Blender 4** (headless, EEVEE via `xvfb-run`) | modelling, animation and rendering of the 3D scenes (Python `bpy`) |
| **Python: numpy / Pillow / OpenCV** | pixel-art pass: palette, Bayer dithering, outlines, ×2 nearest-neighbour upscale |
| **Pixel fonts** (`fonts/`, OFL) | Alfa Slab One (titles), Silkscreen (labels), Press Start 2P, Pixelify Sans, VT323, Jersey 10, Tiny5, plus Arabic: Lalezar, Cairo |
| **numpy + soundfile** (`pipeline/sfx.py`) | music (Karplus-Strong pluck), snips, whooshes, motor hum, all synthesised |
| **ffmpeg** | H.264 + AAC encoding (TikTok/Reels/Shorts ready) |

## Usage
```bash
./setup.sh                                          # one-time install
python3 pipeline/build.py shots/demo.json out/demo.mp4
```

## Layout
- `scenes/*.py`: one Blender script per 3D scene. It takes `OUT_DIR FRAMES ENGINE [args...]` and renders at 360×640.
- `shots/*.json`: the storyboard: for each shot, the scene, frame count, HUD text (speed, RPM, title, callouts) and audio (snip rate, hum).
- `pipeline/pixelate.py`, `pipeline/hud.py`, `pipeline/sfx.py`, `pipeline/build.py`: the pipeline itself.

To make a new video, model the object in a new `scenes/<name>.py`, then write a storyboard in `shots/<name>.json`.
