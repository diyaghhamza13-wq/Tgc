#!/usr/bin/env bash
# Installs everything the pixel-art explainer pipeline needs (Ubuntu/Debian).
set -e
cd "$(dirname "$0")"
command -v blender  >/dev/null || sudo apt-get install -y blender      # 3D scenes + animation (headless)
command -v ffmpeg   >/dev/null || sudo apt-get install -y ffmpeg       # encoding / muxing
command -v xvfb-run >/dev/null || sudo apt-get install -y xvfb         # virtual display for EEVEE
command -v sox      >/dev/null || sudo apt-get install -y sox          # audio utilities
pip install -q numpy pillow opencv-python-headless scipy soundfile pydub moviepy fonttools
mkdir -p ~/.fonts && cp fonts/*.ttf ~/.fonts/ && fc-cache -f >/dev/null
echo "OK. Try: python3 pipeline/build.py shots/demo.json out/demo.mp4"
