"""
Free image generation with the open anime SDXL model Animagine XL 4.0 plus an LCM speed-up LoRA. On a CPU with AMX/bf16
(like this sandbox) a 768x1152 character takes about a minute; a GPU or a free Google Colab T4 is faster still.

Generates every `gen` and `bust` entry in art/manifest.json that is still `todo`, saving raw PNGs to art/raw/<id>.png.
Resume-safe: finished entries are skipped and the manifest and art/CHECKLIST.md are updated after every image.

  pip install torch diffusers transformers accelerate peft safetensors pillow "rembg[cpu]"
  python scripts/art/diffusers_generate.py [--group "2 Cast"] [--only portrait-rowan] [--limit 20]
  python scripts/art/diffusers_generate.py --redo portrait-mara,class-rogue-male   # new seed for flawed images

Then: node scripts/art/process.mjs   (keys out backgrounds, derives sprites and icons, writes public/art/)

Open weights, downloaded from Hugging Face on first use: cagliostrolab/animagine-xl-4.0,
latent-consistency/lcm-lora-sdxl, madebyollin/sdxl-vae-fp16-fix.
"""
import argparse, glob, json, os, re, sys, time
from pathlib import Path

import torch
from PIL import Image
from diffusers import AutoencoderKL, EulerAncestralDiscreteScheduler, LCMScheduler, StableDiffusionXLImg2ImgPipeline, StableDiffusionXLPipeline

ROOT = Path(__file__).resolve().parents[2]
MANIFEST = ROOT / "art" / "manifest.json"
RAW = ROOT / "art" / "raw"
NEG = ("lowres, bad anatomy, bad hands, text, error, missing finger, extra digits, fewer digits, cropped, worst quality, low quality, "
       "low score, bad score, average score, signature, watermark, username, blurry, frame, border, multiple views, split screen, "
       "deformed, extra limbs, ugly, drop shadow, shadow, gradient background, jpeg artifacts")
NEG_CHAR = NEG + ", close-up, out of frame, cut off, floor, ground, 3d, realistic, scenery, background elements, ornate background, decorations, pillars, tower, forest, trees, building, nature, landscape, multiple characters, splash, paint splatter, ribbon, swirl, abstract, particles, magic effects, aura, flowers, bubbles, objects, border"
# Quality tiers: "hq" = full Euler-ancestral sampling (about 2 minutes per character on this CPU), "fast" = LCM LoRA (about 30 s).
HQ_KINDS = {"portrait", "class", "monster", "bust", "map", "backdrop", "itemArt"}
HQ_STEPS = 18


def save(manifest, changed):
    """Merge this run's results into the manifest on disk (other scripts, e.g. process.mjs, may have updated it)."""
    disk = json.loads(MANIFEST.read_text())
    mine = {e["id"]: e for e in manifest if e["id"] in changed}
    for e in disk:
        if e["id"] in mine:
            e["status"] = mine[e["id"]]["status"]; e["attempts"] = mine[e["id"]]["attempts"]; e["variant"] = mine[e["id"]].get("variant", 0)
            if "qa" in mine[e["id"]]: e["qa"] = mine[e["id"]]["qa"]
    MANIFEST.write_text(json.dumps(disk, indent=1) + "\n")
    done = sum(e["status"] == "done" for e in disk)
    check = ROOT / "art" / "CHECKLIST.md"
    md = check.read_text()
    md = re.sub(r"\*\*\d+ / \d+ done\.\*\*", f"**{done} / {len(disk)} done.**", md)
    for e in disk:
        md = re.sub(rf"- \[[ x]\] {re.escape(e['id'])}(?: \(failed\))?$", f"- [{'x' if e['status'] == 'done' else ' '}] {e['id']}", md, flags=re.M)
    check.write_text(md)


def load(device, lcm=True):
    # bf16 suits AMX CPUs like this sandbox; GPUs such as Colab's T4 want fp16
    dtype = torch.float16 if str(device).startswith("cuda") else torch.bfloat16
    from huggingface_hub import hf_hub_download
    f = hf_hub_download("cagliostrolab/animagine-xl-4.0", "animagine-xl-4.0-opt.safetensors")
    vae = AutoencoderKL.from_pretrained("madebyollin/sdxl-vae-fp16-fix", torch_dtype=dtype)
    pipe = StableDiffusionXLPipeline.from_single_file(f, torch_dtype=dtype, vae=vae, config="cagliostrolab/animagine-xl-4.0")
    if lcm:
        pipe.load_lora_weights("latent-consistency/lcm-lora-sdxl", weight_name="pytorch_lora_weights.safetensors", adapter_name="lcm")
    pipe.to(device)
    pipe.set_progress_bar_config(disable=True)
    return pipe, StableDiffusionXLImg2ImgPipeline(**pipe.components).to(device)


ORNATE = ", ornate, ornamental, decorated, gems, gold, golden, glowing, aura, jewels, intricate, filigree, fancy, magical, sparkles, runes, engraving"
def item_neg(e):
    """Pushes the look toward the item's power: low tiers are kept plain, high tiers kept from looking mundane."""
    base = NEG + ", mannequin, hands, person, human, face, blurry, cropped, melted, deformed, multiple objects, two, three, pair, set, row, group, collection, lineup, duplicate, repeated, 2items, 3items, many"
    t = e.get("tier", 0)
    if t <= 1:
        return base + ORNATE
    if t <= 3:
        return base + ", glowing, aura, sparkles, runes, magical, blazing"
    return base + ", plain, simple, mundane, dull, rusty, cheap"

def _lobes(profile):
    """Split a 1-D coverage profile into repeated lobes: returns (start, end) spans when it holds 2+ similar peaks."""
    import numpy as np
    n = len(profile)
    k = max(3, n // 40)
    sm = np.convolve(profile, np.ones(k) / k, mode="same")
    top = sm.max()
    if top <= 0:
        return None
    peaks = [i for i in range(1, n - 1) if sm[i] >= sm[i - 1] and sm[i] >= sm[i + 1] and sm[i] > 0.45 * top]
    # merge plateau peaks that sit close together
    merged = []
    for i in peaks:
        if merged and i - merged[-1] < n // 12:
            if sm[i] > sm[merged[-1]]:
                merged[-1] = i
        else:
            merged.append(i)
    if len(merged) < 2:
        return None
    spans, cuts = [], [0]
    for a, b in zip(merged, merged[1:]):
        v = a + int(np.argmin(sm[a:b + 1]))
        # a real gap between copies: the dip is clearly lower than both neighbours
        if sm[v] > (0.8 if len(merged) >= 3 else 0.5) * min(sm[a], sm[b]):
            return None
        cuts.append(v)
    cuts.append(n)
    heights = [sm[m] for m in merged]
    if len(merged) == 2 and min(heights) < 0.8 * max(heights):
        return None  # two unequal lobes: probably one object with two parts
    return list(zip(cuts, cuts[1:])), merged

def single_copy(cut):
    """SD likes to draw sets of the same item. When the cut-out is a row (or column) of near-identical copies, keep the middle one."""
    import numpy as np
    for axis in (1, 0):
        a = np.array(cut.convert("RGBA"))
        alpha = a[..., 3] > 40
        ys, xs = np.where(alpha)
        if len(xs) == 0:
            return cut
        # a diagonal arrangement can't be split along an axis without slicing the items: leave those to the re-roll
        cxx, cyy, cxy = np.var(xs), np.var(ys), np.cov(xs, ys)[0, 1]
        ang = abs(np.degrees(0.5 * np.arctan2(2 * cxy, cxx - cyy)))
        if 22 < ang < 68:
            return cut
        box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
        sub = alpha[box[1]:box[3], box[0]:box[2]]
        prof = sub.sum(axis=0 if axis == 1 else 1).astype(float)
        found = _lobes(prof / max(1, prof.max()))
        if not found:
            continue
        spans, peaks = found
        mid = len(prof) / 2
        i = min(range(len(spans)), key=lambda j: abs((spans[j][0] + spans[j][1]) / 2 - mid))
        lo, hi = spans[i]
        if axis == 1:
            cut = cut.crop((box[0] + lo, box[1], box[0] + hi, box[3]))
        else:
            cut = cut.crop((box[0], box[1] + lo, box[2], box[1] + hi))
    return cut


def is_multi(cut) -> bool:
    """True when an RGBA cut-out holds several comparable separate pieces (a set instead of one item)."""
    import numpy as np
    from scipy import ndimage
    a = np.array(cut.convert("RGBA").resize((256, 256)))[..., 3] > 40
    a = ndimage.binary_closing(a, iterations=1)
    lab, n = ndimage.label(a)
    if n < 2:
        return False
    sizes = sorted(ndimage.sum(a, lab, range(1, n + 1)), reverse=True)
    return bool(sizes[1] > 0.22 * sizes[0] and sizes[1] > 0.025 * a.size)


def use_tier(pipe, img2img, hq):
    """Switch both pipelines between full sampling (LoRA off) and LCM fast sampling (LoRA on)."""
    base = pipe.scheduler.config
    sched = (EulerAncestralDiscreteScheduler if hq else LCMScheduler).from_config(base)
    if hq: pipe.disable_lora()
    else: pipe.enable_lora()
    pipe.scheduler = img2img.scheduler = sched


_sessions = {}


def cutout(img, kind):
    """Transparent-background version (rembg). isnet-anime for characters, isnet-general-use for creatures and objects."""
    try:
        from rembg import new_session, remove
    except ImportError:
        return None
    model = "isnet-anime" if kind in ("portrait", "class", "bust") else "isnet-general-use"
    if model not in _sessions:
        _sessions[model] = new_session(model)
    return remove(img.convert("RGB"), session=_sessions[model])


MAX_TRIES = 4
_judge = None


def judged_item(e, prompt, neg, sd, steps, guide, pipe, base_seed, first):
    """Item art must be the right object, one object, as grand as its tier. Re-roll until the CLIP judge passes it, keep the best."""
    global _judge
    sys.path.insert(0, str(Path(__file__).parent))
    import judge as J
    if _judge is None:
        items = [x for x in json.loads(MANIFEST.read_text()) if x["kind"] == "itemArt"]
        _judge = J.Judge([x.get("noun", x["id"]) for x in items], [x.get("cat", x.get("noun", x["id"])) for x in items])
    best = None
    img = first
    for k in range(MAX_TRIES):
        if k:
            g = torch.Generator().manual_seed(seed_for(e, base_seed) + 7919 * k)
            # from the third attempt, a plainer prompt where the object noun dominates
            p = sd.get("ps", prompt) if k >= 2 else prompt
            img = pipe(p, negative_prompt=neg, width=sd["w"], height=sd["h"], num_inference_steps=steps, guidance_scale=guide, generator=g).images[0]
        cut = single_copy(cutout(img, "itemArt"))
        r = _judge.judge(cut, e)
        if is_multi(cut):
            r["one"] = False; r["pass"] = False
        r["attempts"] = k + 1
        if best is None or J.score(r) > J.score(best[2]):
            best = (img, cut, r)
        if r["pass"]:
            break
    img, cut, r = best
    r["attempts"] = k + 1
    e["qa"] = "pass" if r["pass"] else "review"
    J.write_report([r])
    return img, cut, r


def seed_for(entry, base):
    return (sum(ord(c) * (i + 1) for i, c in enumerate(entry['id'])) + base + 977 * entry.get('variant', 0)) % (2**31)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--group"); ap.add_argument("--only"); ap.add_argument("--limit", type=int, default=10**9)
    ap.add_argument("--seed", type=int, default=7); ap.add_argument("--device", default="cuda" if torch.cuda.is_available() else "cpu")
    ap.add_argument("--dry-run", action="store_true"); ap.add_argument("--redo", help="comma separated ids: reset, bump the seed and regenerate")
    a = ap.parse_args()
    RAW.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(MANIFEST.read_text())
    if a.redo:
        for e in manifest:
            if e["id"] in a.redo.split(","):
                e["status"] = "todo"; e["variant"] = e.get("variant", 0) + 1
        disk = json.loads(MANIFEST.read_text())
        for e in disk:
            m = next(x for x in manifest if x["id"] == e["id"])
            if "variant" in m: e["variant"] = m["variant"]; e["status"] = m["status"]
        MANIFEST.write_text(json.dumps(disk, indent=1) + "\n")
    todo = [e for e in manifest if e["status"] != "done" and e["mode"] in ("gen", "bust") and e.get("sd")
            and (not a.only or e["id"] in a.only.split(",")) and (not a.group or e["group"] == a.group)]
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
        g = torch.Generator().manual_seed(seed_for(e, a.seed))
        neg = NEG_CHAR if e["kind"] in ("portrait", "class", "monster", "bust") else item_neg(e) if e["kind"] == "itemArt" else NEG
        hq = e["kind"] in HQ_KINDS
        use_tier(pipe, img2img, hq)
        if e["kind"] in ("map", "backdrop"):
            prompt = sd["p"].replace("masterpiece, high score, great score, absurdres", "masterpiece, best quality, absurdres, very aesthetic")
        elif e["kind"] == "itemArt":
            prompt = sd["p"]
        elif hq:
            # background tags first: CLIP only reads 77 tokens and scenery creeps in otherwise
            prompt = sd["p"].replace("masterpiece, high score, great score, absurdres, white background, simple background",
                                     "solo, white background, simple background, isolated, masterpiece, best quality, absurdres, detailed anime illustration, soft cel shading, beautiful")
        else:
            prompt = sd["p"]
        guide = 5.0 if hq else 1.5
        t = time.time()
        try:
            if e["mode"] == "bust":
                parent = RAW / f"{e['refs'][0]}.png"
                if not parent.exists():
                    print(f"skip {e['id']}: {parent.name} not generated yet"); continue
                src = Image.open(parent).convert("RGB")
                w, h = src.size
                crop = src.crop((int(w * 0.12), 0, int(w * 0.88), int(w * 0.76))).resize((sd["w"], sd["h"]), Image.LANCZOS)
                img = img2img(prompt, image=crop, negative_prompt=NEG_CHAR, strength=0.55, num_inference_steps=26,
                              guidance_scale=guide, generator=g).images[0]
            else:
                steps = 14 if e["kind"] == "itemArt" else HQ_STEPS if hq else sd.get("steps", 8)
                img = pipe(prompt, negative_prompt=neg, width=sd["w"], height=sd["h"], num_inference_steps=steps,
                           guidance_scale=guide, generator=g).images[0]
            cut = None
            if e["kind"] == "itemArt":
                img, cut, verdict = judged_item(e, prompt, neg, sd, steps, guide, pipe, a.seed, img)
                print(f"  {e['id']}: {verdict['attempts']} attempt(s), {'pass' if verdict['pass'] else 'REVIEW'} "
                      f"(rank {verdict['rank']}, single {verdict['single']:.2f}, ornament {verdict['ornate']:+.1f}, grandeur {verdict['divine']:+.1f})", flush=True)
            elif e.get("bg", "none") != "none":
                cut = cutout(img, e["kind"])
            img.save(out)
            if cut is not None:
                cut.save(RAW / f"{e['id']}.cut.png")
            e["status"] = "done"; n += 1
            print(f"{e['id']} ok {time.time() - t:.0f}s", flush=True)
        except Exception as err:  # keep going; a failed entry is retried next run
            e["attempts"] = e.get("attempts", 0) + 1
            print(f"{e['id']} error: {err}", file=sys.stderr, flush=True)
        changed.add(e["id"]); save(manifest, changed)
    print(f"generated {n}; remaining {sum(x['status'] != 'done' for x in manifest)}")


if __name__ == "__main__":
    main()
