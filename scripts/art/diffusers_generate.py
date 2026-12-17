#!/usr/bin/env python3
"""
Free image generation with open anime Stable Diffusion models. Works on a plain CPU (about 40 s per 512x768 image
with an LCM speed-up LoRA) and much faster on a GPU (free Google Colab T4 or your own card).

Generates every `gen` and `bust` entry in art/manifest.json that is still `todo`, saving raw PNGs to art/raw/<id>.png.
Resume-safe: finished entries are skipped and the manifest and art/CHECKLIST.md are updated after every image.

  pip install torch diffusers transformers accelerate peft safetensors pillow
  python scripts/art/diffusers_generate.py [--group "2 Cast"] [--only portrait-rowan] [--limit 20] [--seed 7]

Then: node scripts/art/process.mjs   (keys out backgrounds, derives sprites and icons, writes public/art/)

Models (open weights, downloaded from Hugging Face on first use):
  stablediffusionapi/anything-v5  anime SD 1.5 checkpoint
  latent-consistency/lcm-lora-sdv1-5  LoRA that makes 4-6 steps enough
"""
import argparse, json, re, sys, time
from pathlib import Path

import torch
from PIL import Image
from diffusers import LCMScheduler, StableDiffusionImg2ImgPipeline, StableDiffusionPipeline

ROOT = Path(__file__).resolve().parents[2]
MANIFEST = ROOT / "art" / "manifest.json"
RAW = ROOT / "art" / "raw"
NEG = ("lowres, bad anatomy, bad hands, text, error, missing fingers, extra digit, fewer digits, cropped, worst quality, "
       "low quality, jpeg artifacts, signature, watermark, username, blurry, frame, border, ornate background, "
       "multiple views, split screen, deformed, extra limbs, ugly, drop shadow, gradient background")
NEG_CHAR = NEG + ", close-up, portrait, out of frame, cut off, lower body out of frame, shadow, floor, ground, gradient background, vignette"


def save(manifest, changed):
    """Merge this run's results into the manifest on disk (other scripts, e.g. process.mjs, may have updated it)."""
    disk = json.loads(MANIFEST.read_text())
    mine = {e["id"]: e for e in manifest if e["id"] in changed}
    for e in disk:
        if e["id"] in mine:
            e["status"] = mine[e["id"]]["status"]; e["attempts"] = mine[e["id"]]["attempts"]
    MANIFEST.write_text(json.dumps(disk, indent=1) + "\n")
    done = sum(e["status"] == "done" for e in disk)
    check = ROOT / "art" / "CHECKLIST.md"
    md = check.read_text()
    md = re.sub(r"\*\*\d+ / \d+ done\.\*\*", f"**{done} / {len(disk)} done.**", md)
    for e in disk:
        md = re.sub(rf"- \[[ x]\] {re.escape(e['id'])}(?: \(failed\))?$", f"- [{'x' if e['status'] == 'done' else ' '}] {e['id']}", md, flags=re.M)
    check.write_text(md)


def load(device):
    dtype = torch.float32 if device == "cpu" else torch.float16
    pipe = StableDiffusionPipeline.from_pretrained("stablediffusionapi/anything-v5", torch_dtype=dtype, safety_checker=None, requires_safety_checker=False)
    pipe.scheduler = LCMScheduler.from_config(pipe.scheduler.config)
    pipe.load_lora_weights("latent-consistency/lcm-lora-sdv1-5", weight_name="pytorch_lora_weights.safetensors")
    pipe.fuse_lora()
    pipe.to(device)
    pipe.set_progress_bar_config(disable=True)
    return pipe, StableDiffusionImg2ImgPipeline(**pipe.components).to(device)


def seed_for(entry_id, base):
    return (sum(ord(c) * (i + 1) for i, c in enumerate(entry_id)) + base) % (2**31)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--group"); ap.add_argument("--only"); ap.add_argument("--limit", type=int, default=10**9)
    ap.add_argument("--seed", type=int, default=7); ap.add_argument("--device", default="cuda" if torch.cuda.is_available() else "cpu")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    RAW.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(MANIFEST.read_text())
    todo = [e for e in manifest if e["status"] != "done" and e["mode"] in ("gen", "bust") and e.get("sd")
            and (not a.only or e["id"] == a.only) and (not a.group or e["group"] == a.group)]
    todo.sort(key=lambda e: e["priority"])
    print(f"{len(todo)} to generate on {a.device}")
    if a.dry_run:
        for e in todo[:5]:
            print(e["id"], e["sd"]);
        return
    pipe, img2img = load(a.device)
    n = 0
    changed = set()
    for e in todo:
        if n >= a.limit:
            break
        sd = e["sd"]; out = RAW / f"{e['id']}.png"
        g = torch.Generator().manual_seed(seed_for(e["id"], a.seed))
        neg = NEG_CHAR if e["kind"] in ("portrait", "class") else NEG
        t = time.time()
        try:
            if e["mode"] == "bust":
                parent = RAW / f"{e['refs'][0]}.png"
                if not parent.exists():
                    print(f"skip {e['id']}: {parent.name} not generated yet"); continue
                src = Image.open(parent).convert("RGB")
                w, h = src.size
                crop = src.crop((int(w * 0.05), 0, int(w * 0.95), int(w * 0.9))).resize((sd["w"], sd["h"]), Image.LANCZOS)
                img = img2img(sd["p"], image=crop, negative_prompt=NEG, strength=0.5, num_inference_steps=max(6, sd.get("steps", 5) * 2),
                              guidance_scale=1.5, generator=g).images[0]
            else:
                img = pipe(sd["p"], negative_prompt=neg, width=sd["w"], height=sd["h"], num_inference_steps=sd.get("steps", 5),
                           guidance_scale=1.5, generator=g).images[0]
            img.save(out)
            e["status"] = "done"; n += 1
            print(f"{e['id']} ok {time.time() - t:.0f}s", flush=True)
        except Exception as err:  # keep going; a failed entry is retried next run
            e["attempts"] = e.get("attempts", 0) + 1
            print(f"{e['id']} error: {err}", file=sys.stderr, flush=True)
        changed.add(e["id"]); save(manifest, changed)
    print(f"generated {n}; remaining {sum(x['status'] != 'done' for x in manifest)}")


if __name__ == "__main__":
    main()
