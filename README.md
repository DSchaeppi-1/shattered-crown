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
GEMINI_API_KEY=... node scripts/art/generate.mjs [--group "2 Cast"] [--limit 20]   # resumes where it stopped
node scripts/art/process.mjs               # key out backgrounds, slice icon sheets, write public/art/ + index.json
```

Generation order is menu kit, cast, monsters, job classes, maps, item icons, item art. Sprites are generated from the
finished portrait or class art (`refs` in the manifest) so they match. In the cloud sandbox use `node scripts/art/generate.mjs --api openai` (the default when `GEMINI_API_KEY` is unset): it talks to
Gemini's OpenAI-compatible endpoint and the egress proxy injects the saved network secret, so the script never sees the key.
**Image models need billing enabled on the Google AI project that owns the key**; on the free tier they return 429 with
`limit: 0` and the run stops cleanly. The key is read from the environment only; never
commit it. `.mcp.json` also registers `mcp-image` (pinned to 0.20.1) so Claude Code can generate the same entries
interactively into `assets/generated/`; give it the key as a **network secret** on host `generativelanguage.googleapis.com`
under header `x-goog-api-key`, or as the `GEMINI_API_KEY` environment variable.

In the game: cut-scenes show the speaker's portrait on their side with typed text; battle units use the sprite sheet
(3 frames x 4 facings relative to the camera); company, formation and unit cards show portraits and class art; shops and
the pack show item icons, and clicking an item opens the large inspect art; the world map and location panel use the
painted map and backdrops.

## Development

`npm test` runs the suite. `BALANCE=1 npx vitest run tests/balance.test.ts` prints AI-vs-AI win rates for every story battle.
Pushes to `main` deploy to GitHub Pages.
