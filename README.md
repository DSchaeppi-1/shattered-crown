# Shattered Crown

A browser tactics RPG: an original world and story, with a job system, CT turn order and Brave/Faith combat in the classic tactics style.

## Play

```bash
npm install
npm run dev
```

Start a new game from the title screen. The world map shows where the story goes next (⚔). Story battles open with a scene,
then a formation screen (up to five units; Rowan always fights). Towns have an Outfitter and a hiring hall; cleared
lands can be patrolled for random battles, and travelling onto them can start an ambush. Wild lands also hold monster
packs: invite them with an Envoy, or have a Rogue with Poach finish them off to stock the Poachers' Den in town shops.
Progress saves automatically.

In battle: click Move, Attack or a command, then a highlighted tile; Wait sets facing. Q/E or the arrows rotate the camera.

⚙ opens settings (master, music and effects volume, battle speed 1–3×, screen shake); M mutes. All music and sound
are synthesized live with Web Audio from original note data (`src/audio/`), and every spell and attack effect is
procedural Three.js (`src/render/fx.ts`), chosen from each ability's data (`src/render/fxkind.ts`).

## Docs

- `docs/STORY.md`: the campaign, cast and battles.
- `docs/JOBS.md`: jobs and abilities, and how each mirrors its reference counterpart.
- `docs/EQUIPMENT.md`: items, shop and enemy gear.
- `docs/MONSTERS.md`: monster families, Poach, Beastmaster and the Poachers' Den.
- `docs/DESIGN.md`: mechanics reference and roadmap.

## Art (anime portraits, sprites, items, maps, menus)

The game ships with procedural placeholder art and upgrades itself as generated art appears: every image is optional,
and anything missing falls back to the placeholder. The full list of ~400 images lives in `art/manifest.json`, the
progress is in **`art/CHECKLIST.md`**, and the look is described in `art/STYLE.md`.

```bash
npx tsx scripts/art/build-manifest.ts      # rebuild the manifest after adding items, monsters or locations
python scripts/art/diffusers_generate.py   # free local generation; resumes where it stopped (--group, --only, --limit, --redo id,id)
node scripts/art/make-ui.mjs               # draw the menu kit (SVG/PNG) into public/art/ui
node scripts/art/process.mjs               # sprite sheets, 64px icons, resizing, public/art/ + index.json
node scripts/art/contact.mjs out.png id... # labelled contact sheet for reviewing results
```

Generation is free and runs locally: Animagine XL 4.0 (SDXL anime model) through `diffusers` on CPU in bf16, with the
SDXL fp16-fix VAE and the LCM LoRA for the fast tier (items, tiles), and `rembg` for background cut-outs. Portraits,
class art and monsters use the high-quality sampler (~2 minutes each); items and tiles use the fast one (~1 minute).
Set up a venv with `torch diffusers transformers accelerate safetensors peft rembg onnxruntime`, point `HF_HOME` and
`U2NET_HOME` at writable caches, then run the generator. Map sprites, item icons and busts are derived from the parent
art so they always match. `scripts/art/generate.mjs` is an alternative paid route through the Gemini API (needs billing on
the key; the key is read from the environment only and never committed). Reference images used for art direction are not
part of the repo (`art/reference/` is git-ignored).

Item art is checked automatically: `scripts/art/judge.py` (open CLIP ViT-L/14, local) scores every item picture for the
right object, a single object, and a look that matches its power (tier 0-1 plain, top tiers god-given). The generator
re-rolls failures and records the verdicts in `art/qa/ITEMS.md`; `node scripts/art/item-sheets.mjs` draws one review sheet
per item kind, weakest to strongest, and Dev mode has an Item gallery with the same verdicts.

**Item art with a free GPU, picked by hand.** Open `scripts/art/colab_items.ipynb` in Google Colab (T4 GPU,
Run all): `scripts/art/candidates.py` draws 4 candidates per item, the checker sorts them best-first and flags
"several objects?" or "looks like: ...", and the notebook pushes them to the `art-candidates` branch. Once that branch
is merged, Dev mode → **Pick item art** shows every item's candidates with the checker's choice pre-selected; click to
change, then **Copy pick code** and run `node scripts/art/apply-picks.mjs <code>` and `node scripts/art/process.mjs`.

Playing: the title screen has Continue, Start new game (opens on a short cold open, then straight into the first fight) and
Dev mode (jump around the story and map, set character levels, spawn items and coin). In battle the Auto button (or `A`)
lets the AI play your turns. The Inventory (world map or company screen) is an icon grid in four tabs: Equipment, Usable,
Quest and Chaff. Chaff is trophies and scrap with a value and no other use; it drops from felled enemies and sells at any
outfitter for its full value.

In the game: cut-scenes show the speaker's portrait on their side with typed text; battle units use the sprite sheet
(3 frames x 4 facings relative to the camera); company, formation and unit cards show portraits and class art; shops and
the pack show item icons, and clicking an item opens the large inspect art; the world map and location panel use the
painted map and backdrops.

## Development

`npm test` runs the suite. `BALANCE=1 npx vitest run tests/balance.test.ts` prints AI-vs-AI win rates for every story battle.
Pushes to `main` deploy to GitHub Pages.
