"""
Automatic checks for item art, using the open CLIP ViT-L/14 model (free, local, CPU).

For each item cut-out (art/raw/item-<id>.cut.png) it answers three questions:
  identity  is the picture the object the item should be (a throwing star, not a potion)?
  single    is it ONE object, not a row or set of copies?
  power     does it look as grand as its tier: plain and mundane at tier 0-1, divine at the top tiers?

Used by diffusers_generate.py to re-roll failures, and on its own to audit what is on disk:
  python scripts/art/judge.py                 # every item -> art/qa/items.json and art/qa/ITEMS.md
  python scripts/art/judge.py item-dirk,item-shuriken
"""
import json, sys
from pathlib import Path

import torch
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
MANIFEST = ROOT / "art" / "manifest.json"
RAW = ROOT / "art" / "raw"
QA = ROOT / "art" / "qa"

# Thresholds, calibrated on known-good and known-bad images (see art/qa/CALIBRATION.md).
SINGLE_MIN = 0.7      # probability the image shows one object rather than two, three or a set
PLAIN_MAX = 1.5       # tier 0-1: ornament (ornate/jeweled minus plain resemblance, x100 cosine) must stay at or below this
DIVINE_MIN = 2.0      # tier 7: grandeur (magical or divine minus plain) must reach this
GODLY_MIN = 2.5       # tier 8-9, the top: must look god-given
IDENTITY_TOP = 3      # the intended noun must rank in the top N of all item nouns (or its group must win)


def _plural(noun: str) -> str:
    if noun.startswith("pair of "):
        return "pairs of " + noun[8:]
    return noun if noun.endswith("s") else noun + "s"


def _short(noun: str) -> str:
    """The core noun phrase: 'four-pointed metal throwing star, shuriken' -> 'four-pointed metal throwing star'."""
    return noun.split(",")[0].strip()


def _feat(o):
    """transformers 5 returns an output object (projected features in pooler_output); older versions a tensor."""
    return o if isinstance(o, torch.Tensor) else o.pooler_output


class Judge:
    def __init__(self, nouns, groups=None, device="cpu"):
        from transformers import CLIPModel, CLIPProcessor
        self.device = device
        self.model = CLIPModel.from_pretrained("openai/clip-vit-large-patch14", use_safetensors=True).eval().to(device)
        self.proc = CLIPProcessor.from_pretrained("openai/clip-vit-large-patch14")
        self.nouns = sorted({_short(n) for n in nouns})
        self.group = {_short(n): g for n, g in zip(nouns, groups or nouns)}
        self._text = {}
        self.noun_emb = self.text([f"a picture of a {n}" for n in self.nouns])

    @torch.no_grad()
    def text(self, prompts):
        key = tuple(prompts)
        if key not in self._text:
            t = self.proc(text=list(prompts), return_tensors="pt", padding=True).to(self.device)
            e = _feat(self.model.get_text_features(**t))
            self._text[key] = e / e.norm(dim=-1, keepdim=True)
        return self._text[key]

    @torch.no_grad()
    def image(self, cut):
        bg = Image.new("RGB", cut.size, (255, 255, 255))
        bg.paste(cut, mask=cut.split()[-1] if cut.mode == "RGBA" else None)
        e = _feat(self.model.get_image_features(**self.proc(images=bg, return_tensors="pt").to(self.device)))
        return e / e.norm(dim=-1, keepdim=True)

    def _probs(self, img, prompts):
        sims = (img @ self.text(prompts).T)[0] * 100
        return sims.softmax(-1).tolist()

    def judge(self, cut, entry):
        noun = _short(entry.get("noun") or entry["id"])
        tier = entry.get("tier", 0)
        img = self.image(cut.convert("RGBA"))
        # identity: rank of the intended noun among every item noun
        sims = (img @ self.noun_emb.T)[0]
        order = sims.argsort(descending=True).tolist()
        rank = order.index(self.nouns.index(noun)) + 1 if noun in self.nouns else 99
        top = self.nouns[order[0]]
        # count: one object against two, three or a set
        pl = _plural(noun)
        p = self._probs(img, [f"a single {noun}, one object", f"two {pl} side by side", f"three {pl} in a row", f"a set of several {pl}"])
        single = p[0]
        # power, in x100 cosine units against a plain, cheap version of the same thing:
        #   ornament = looks jeweled and gold-decorated (low tiers must not); grandeur = looks magical or divine (top tiers must)
        pd = (img @ self.text([f"a plain, simple, cheap, undecorated {noun}", f"an ornate, jeweled, gold-decorated {noun}",
                               f"a magical glowing {noun} with a bright aura", f"a divine glowing legendary {noun} radiating holy light"]).T)[0] * 100
        ornate = float(pd[1] - pd[0])
        divine = float(max(pd[2] - pd[0], pd[3] - pd[0] - 1))
        ok_id = rank <= IDENTITY_TOP or self.group.get(top) == self.group.get(noun)
        ok_single = single >= SINGLE_MIN
        ok_power = (ornate <= PLAIN_MAX) if tier <= 1 else (divine >= GODLY_MIN) if tier >= 8 else (divine >= DIVINE_MIN) if tier >= 7 else True
        return {
            "id": entry["id"], "noun": noun, "tier": tier, "rank": rank, "top": top,
            "single": round(single, 3), "ornate": round(ornate, 2), "divine": round(divine, 2),
            "identity": ok_id, "one": ok_single, "power": ok_power, "pass": ok_id and ok_single and ok_power,
        }


def score(r):
    """For keeping the best of several failed attempts."""
    return (r["identity"] + r["one"] + r["power"]) * 10 + r["single"] - r["rank"] * 0.01


def write_report(results):
    QA.mkdir(parents=True, exist_ok=True)
    path = QA / "items.json"
    old = json.loads(path.read_text()) if path.exists() else {}
    old.update({r["id"]: r for r in results})
    path.write_text(json.dumps(old, indent=1, sort_keys=True) + "\n")
    rows = sorted(old.values(), key=lambda r: (r["noun"], r["tier"], r["id"]))
    passed = sum(r["pass"] for r in rows)
    md = ["# Item art QA", "",
          f"Automatic checks with CLIP ViT-L/14 (`scripts/art/judge.py`). **{passed} / {len(rows)} pass.**", "",
          "- identity: the intended object ranks in the top 3 of all item nouns",
          f"- one: probability of a single object >= {SINGLE_MIN} (against two, three or a set)",
          f"- power: tier 0-1 must look plain (ornament <= {PLAIN_MAX}); tier 7 must look magical (grandeur >= {DIVINE_MIN}); tier 8-9 god-given (grandeur >= {GODLY_MIN}). Tiers 2-6 sit in between and are only measured.", "",
          "| item | tier | object | rank (top guess) | single | ornament | grandeur | result |", "|---|---|---|---|---|---|---|---|"]
    for r in rows:
        flags = "pass" if r["pass"] else "REVIEW: " + ", ".join(k for k in ("identity", "one", "power") if not r[k])
        md.append(f"| {r['id'][5:]} | {r['tier']} | {r['noun']} | {r['rank']} ({r['top']}) | {r['single']:.2f} | {r.get('ornate', 0):+.1f} | {r['divine']:+.1f} | {flags} |")
    (QA / "ITEMS.md").write_text("\n".join(md) + "\n")
    return passed, len(rows)


def main():
    entries = [e for e in json.loads(MANIFEST.read_text()) if e["kind"] == "itemArt"]
    want = set(sys.argv[1].split(",")) if len(sys.argv) > 1 else None
    j = Judge([e.get("noun", e["id"]) for e in entries], [e.get("cat", e.get("noun", e["id"])) for e in entries])
    res = []
    for e in entries:
        if want and e["id"] not in want:
            continue
        f = RAW / f"{e['id']}.cut.png"
        if not f.exists():
            continue
        r = j.judge(Image.open(f), e)
        res.append(r)
        print(f"{e['id']:28} {'pass' if r['pass'] else 'FAIL'} rank={r['rank']} top={r['top']!r} single={r['single']:.2f} orn={r['ornate']:+.1f} grand={r['divine']:+.1f}", flush=True)
    print("%d / %d pass" % write_report(res))


if __name__ == "__main__":
    main()
