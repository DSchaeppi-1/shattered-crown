"""
Item art candidates for hand picking. Run on a GPU (the free Google Colab T4 works: see scripts/art/colab_items.ipynb).

For every item it draws N candidates (default 4) with the item's prompt, cuts each out, trims a row of copies down to
one, and has the CLIP checker (judge.py) score it. Candidates are saved small (512 px WebP) under
public/art/candidates/<item id>/<k>.webp with public/art/candidates/index.json listing them best-first and flagging
"several objects" and "wrong object". Dev mode's "Pick item art" page shows them so a person chooses the final one.

  python scripts/art/candidates.py [--n 4] [--only item-dirk,item-shuriken] [--device cuda]
Resume-safe: items already in index.json are skipped (use --force to redo).
"""
import argparse, json, sys, time
from pathlib import Path

import torch

sys.path.insert(0, str(Path(__file__).parent))
import diffusers_generate as G  # noqa: E402
import judge as J  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "art" / "candidates"


def flags(r):
    f = []
    if not r["one"]:
        f.append("several objects?")
    if not r["identity"]:
        f.append(f"looks like: {r['top']}")
    if not r["power"]:
        f.append("too plain" if r["tier"] >= 7 else "too fancy")
    return f


def push(note):
    """Save progress to GitHub so a disconnect (or running out of free GPU time) loses nothing."""
    import os, subprocess
    url = os.environ.get("PUSH_URL")
    if not url:
        return
    run = lambda *c: subprocess.run(c, cwd=ROOT, capture_output=True, text=True)
    run("git", "checkout", "-B", "art-candidates")
    run("git", "add", "public/art/candidates")
    run("git", "commit", "-q", "-m", f"Item art candidates ({note})" + os.environ.get("COMMIT_TRAILER", ""))
    r = run("git", "push", "-q", "-f", url, "art-candidates")
    print(f"  saved to the art-candidates branch ({note})" if r.returncode == 0 else "  push failed: " + r.stderr.replace(url, "***"), flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=4)
    ap.add_argument("--only")
    ap.add_argument("--device", default="cuda" if torch.cuda.is_available() else "cpu")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--seed", type=int, default=101)
    ap.add_argument("--push-every", type=int, default=0, help="commit and push the candidates every N items (needs PUSH_URL in the environment)")
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    index_path = OUT / "index.json"
    index = json.loads(index_path.read_text()) if index_path.exists() else {}
    items = [e for e in json.loads(G.MANIFEST.read_text()) if e["kind"] == "itemArt"]
    todo = [e for e in items if (not a.only or e["id"] in a.only.split(",")) and (a.force or e["id"] not in index)]
    print(f"{len(todo)} items x {a.n} candidates on {a.device}", flush=True)
    pipe, _ = G.load(a.device, lcm=False)
    from diffusers import EulerAncestralDiscreteScheduler
    pipe.scheduler = EulerAncestralDiscreteScheduler.from_config(pipe.scheduler.config)
    judge = J.Judge([e.get("noun", e["id"]) for e in items], [e.get("cat", e.get("noun", e["id"])) for e in items], device=a.device)
    t0 = time.time()
    for n, e in enumerate(todo, 1):
        sd = e["sd"]
        neg = G.item_neg(e)
        d = OUT / e["id"][5:]
        d.mkdir(exist_ok=True)
        cands = []
        for k in range(a.n):
            # every other candidate uses the plainer prompt where the object noun dominates
            prompt = sd.get("ps", sd["p"]) if k % 2 else sd["p"]
            g = torch.Generator(device=a.device).manual_seed(G.seed_for(e, a.seed) + 7919 * k)
            img = pipe(prompt, negative_prompt=neg, width=sd["w"], height=sd["h"], num_inference_steps=18, guidance_scale=5.0, generator=g).images[0]
            cut = G.single_copy(G.cutout(img, "itemArt"))
            r = judge.judge(cut, e)
            if G.is_multi(cut):
                r["one"] = False; r["pass"] = False
            box = cut.getbbox()
            if box:
                cut = cut.crop(box)
            cut.thumbnail((512, 512))
            cut.save(d / f"{k}.webp", quality=88)
            cands.append({"k": k, "pass": r["pass"], "score": round(J.score(r), 3), "single": r["single"], "rank": r["rank"],
                          "top": r["top"], "ornate": r["ornate"], "divine": r["divine"], "flags": flags(r)})
        cands.sort(key=lambda c: -c["score"])
        index[e["id"]] = {"name": e["id"][5:], "tier": e.get("tier", 0), "noun": e.get("noun"), "cands": cands}
        index_path.write_text(json.dumps(index, indent=1, sort_keys=True) + "\n")
        eta = (time.time() - t0) / n * (len(todo) - n)
        if a.push_every and n % a.push_every == 0:
            push(f"{n}/{len(todo)}")
        print(f"{n}/{len(todo)} {e['id']}: best {'pass' if cands[0]['pass'] else 'review'} | about {eta / 60:.0f} min left", flush=True)
    if a.push_every:
        push("all")
    print("done", flush=True)


if __name__ == "__main__":
    main()
