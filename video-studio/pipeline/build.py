"""Build a full video from a shot list (storyboard JSON).
  python3 pipeline/build.py shots/dental_printer.json out/dental_printer.mp4 [--jobs 2] [--only 3]
Each shot: Blender render at 360x640 (+ meta.json with 3D anchors and audio
events) -> pixel-art pass -> HUD -> x2 nearest upscale (720x1280) -> frames.
Audio is synthesised from the events; ffmpeg muxes the result."""
import json, os, subprocess, sys, shutil, glob, argparse, math
from concurrent.futures import ThreadPoolExecutor
import numpy as np, soundfile as sf
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
import pixelate, hud, sfx

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FPS = 30

def render(k, shot, tmp, force=False):
    d = os.path.join(tmp, f"shot{k:02d}")
    # only what affects the 3D render; HUD/audio edits just recompose
    key = json.dumps({k: shot.get(k) for k in ("scene", "frames", "engine", "scene_args")}, sort_keys=True)
    stamp = os.path.join(d, "shot.json")
    if not force and os.path.exists(stamp) and open(stamp).read() == key \
            and len(glob.glob(d + "/f_*.png")) == shot["frames"]:
        return d  # cached
    shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    args = json.dumps(shot.get("scene_args", {}))
    cmd = ["xvfb-run", "-a", "blender", "-b", "-P", os.path.join(ROOT, shot["scene"]), "--",
           d, str(shot["frames"]), shot.get("engine", "BLENDER_EEVEE"), args]
    with open(os.path.join(d, "blender.log"), "w") as log:
        subprocess.run(cmd, check=True, stdout=log, stderr=subprocess.STDOUT)
    open(stamp, "w").write(key)
    print(f"  rendered shot {k + 1}", flush=True)
    return d

def shot_audio(shot, meta, dur):
    a = shot.get("audio", {}); L = []
    for e in (meta or {}).get("events", []):
        if e["type"] == "expose" and a.get("zap", True): L.append((e["t"], sfx.zap(0.6)))
        if e["type"] == "lift" and a.get("stepper", True): L.append((e["t"], sfx.stepper(0.9)))
        if e["type"] == "ticks": L.append((0, sfx.ticks(min(e["rate"], 140), dur)))
    if a.get("snips"): L.append((0, sfx.snips(a["snips"], dur, a.get("tone", 3200))))
    if a.get("hum"): L.append((0, sfx.hum(a["hum"], dur, 0.05)))
    for e in (meta or {}).get("events", []):
        if e["type"] == "bond": L.append((e["t"], sfx.pop()))
    if a.get("scan"): L.append((0.1, sfx.scan_sweep(dur - 0.2)))
    if a.get("slice_ticks"): L.append((0.1, sfx.ticks(a["slice_ticks"], dur - 0.2, 0.18)))
    if a.get("swish"): L.append((0, sfx.swish(dur)))
    if a.get("cure"): L.append((0, sfx.hum(110, dur, 0.06))); L.append((0.05, sfx.zap(1.0, 0.15)))
    if a.get("chime"): L.append((a.get("chime_at", 0.3), sfx.chime()))
    if a.get("zap_at") is not None: L.append((a["zap_at"], sfx.zap(1.2, 0.16)))
    if a.get("whoosh_mid"): L.append((dur * 0.5, sfx.whoosh(0.4, 0.2)))
    if a.get("motor"): L.append((0.05, sfx.stepper(dur - 0.1, 300, 600, 0.1)))
    for k in range(int(a.get("plops", 0))): L.append((0.3 + k * dur / max(1, a["plops"]), sfx.plop()))
    return L

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("spec"); ap.add_argument("out")
    ap.add_argument("--jobs", type=int, default=2)
    ap.add_argument("--only", type=int, default=0, help="render only this shot (1-based) for preview")
    ap.add_argument("--force", action="store_true")
    o = ap.parse_args()
    spec = json.load(open(o.spec))
    name = os.path.splitext(os.path.basename(o.spec))[0]
    tmp = os.path.join(ROOT, "build", name); os.makedirs(tmp, exist_ok=True)
    shots = spec["shots"]
    idx = [o.only - 1] if o.only else list(range(len(shots)))
    # 1) render all shots (in parallel; each Blender uses several threads)
    with ThreadPoolExecutor(o.jobs) as ex:
        dirs = dict(zip(idx, ex.map(lambda k: render(k, shots[k], tmp, o.force), idx)))
    # 2) pixel pass + HUD
    frames_dir = os.path.join(tmp, "frames"); shutil.rmtree(frames_dir, ignore_errors=True); os.makedirs(frames_dir)
    n, t0, layers, prev_last = 0, 0.0, [], None
    DISSOLVE = spec.get("dissolve", 0)
    for k in idx:
        shot = shots[k]; d = dirs[k]
        files = sorted(glob.glob(d + "/f_*.png"))
        meta = json.load(open(os.path.join(d, "meta.json"))) if os.path.exists(os.path.join(d, "meta.json")) else None
        raws = [Image.open(f).convert("RGB") for f in files]
        pal = pixelate.build_palette(raws, spec.get("colors", 64))
        h = dict(spec.get("hud", {}), **shot.get("hud", {}))
        scale = h.get("counter_scale", 1)
        for i, r in enumerate(raws):
            fm = meta["anchors"][i] if meta else {}
            val = h["counter_fixed"] if "counter_fixed" in h else \
                round(fm.get("p", 0) * scale) if "counter_scale" in h else None
            im = hud.draw_hud(pixelate.pixelate(r, pal, spec.get("dither", 14), spec.get("outline", 0.45)),
                              h, i / FPS, fm.get("pts"), val)
            if prev_last is not None and i < DISSOLVE:   # pixel dissolve from the previous shot
                im = pixelate.dissolve(prev_last, im, (i + 1) / (DISSOLVE + 1))
            if i == len(raws) - 1: last = im
            im.resize((720, 1280), Image.NEAREST).save(f"{frames_dir}/{n:05d}.png", compress_level=1); n += 1
        prev_last = last
        dur = len(raws) / FPS
        layers += [(t0 + s, a) for s, a in shot_audio(shot, meta, dur)]
        layers.append((t0, sfx.whoosh(0.3, 0.18)))
        t0 += dur
        print(f"[shot {k + 1}/{len(shots)}] composed", flush=True)
    m = spec.get("music")
    if m:
        reps = int(math.ceil(t0 / (m["step"] * len(m["notes"])))) + 1
        layers.append((0, sfx.melody(m["notes"] * reps, m["step"], m.get("gain", 0.2))))
        if m.get("bass"): layers.append((0, sfx.bass(m["bass"] * reps, m["step"] * len(m["notes"]) / len(m["bass"]))))
    wav = os.path.join(tmp, "audio.wav"); sf.write(wav, sfx.mix(t0, layers), sfx.SR)
    os.makedirs(os.path.dirname(os.path.abspath(o.out)), exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", f"{frames_dir}/%05d.png",
                    "-i", wav, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "17", "-preset", "slow",
                    "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", o.out], check=True)
    print("wrote", o.out)

if __name__ == "__main__":
    main()
