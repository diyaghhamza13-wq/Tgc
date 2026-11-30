"""Build a full video from a shot list.
  python3 pipeline/build.py shots/demo.json out/demo.mp4
Each shot: Blender render (low-res) -> pixel-art pass -> HUD -> x2 nearest
upscale (720x1280) -> frames; audio synthesised in parallel; ffmpeg muxes."""
import json, os, subprocess, sys, shutil, glob
import numpy as np, soundfile as sf
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
import pixelate, hud, sfx

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FPS = 30

def render(shot, tmp):
    d = os.path.join(tmp, "raw"); shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    cmd = ["xvfb-run", "-a", "blender", "-b", "-P", os.path.join(ROOT, shot["scene"]), "--",
           d, str(shot["frames"]), shot.get("engine", "BLENDER_EEVEE"), *map(str, shot.get("args", []))]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return sorted(glob.glob(d + "/*.png"))

def main(spec_path, out_path):
    spec = json.load(open(spec_path))
    tmp = os.path.join(ROOT, "build"); frames_dir = os.path.join(tmp, "frames")
    shutil.rmtree(frames_dir, ignore_errors=True); os.makedirs(frames_dir)
    n, t0, layers = 0, 0.0, []
    for k, shot in enumerate(spec["shots"]):
        print(f"[shot {k+1}/{len(spec['shots'])}] {shot.get('title', '')}", flush=True)
        files = render(shot, tmp)
        raws = [Image.open(f).convert("RGB") for f in files]
        pal = pixelate.build_palette(raws, spec.get("colors", 48))
        h = dict(spec.get("hud", {}), **shot.get("hud", {}))
        for i, r in enumerate(raws):
            im = hud.draw_hud(pixelate.pixelate(r, pal), h, i / FPS)
            im.resize((720, 1280), Image.NEAREST).save(f"{frames_dir}/{n:05d}.png"); n += 1
        dur = len(raws) / FPS
        a = shot.get("audio", {})
        if a.get("snips"): layers.append((t0, sfx.snips(a["snips"], dur, a.get("tone", 3200))))
        if a.get("hum"): layers.append((t0, sfx.hum(a["hum"], dur)))
        layers.append((t0, sfx.whoosh()))
        t0 += dur
    m = spec.get("music")
    if m: layers.append((0, sfx.melody(m["notes"] * 50, m["step"], m.get("gain", 0.2))))
    wav = os.path.join(tmp, "audio.wav"); sf.write(wav, sfx.mix(t0, layers), sfx.SR)
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", f"{frames_dir}/%05d.png",
                    "-i", wav, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "slow",
                    "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out_path], check=True)
    print("wrote", out_path)

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
