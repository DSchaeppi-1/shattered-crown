# Plan: Web tactics RPG with FFT-equivalent mechanics, original world ("Shattered Crown" working title)

## Context
The user wants a browser game hosted on GitHub whose **combat, jobs, abilities/spells and leveling** match Final Fantasy Tactics (FFT, PS1 1997 / War of the Lions) as closely as possible, while **story, characters, world, names, art and music are original**. Game mechanics and formulas are reproducible; FFT's names, characters, sprites, maps and music are not, so every job/ability is a 1:1 mechanical mirror with a new name. Decisions made: Three.js 3D terrain + billboard sprites, full systems with a short (~8–10 battle) original campaign, original names, new GitHub repo deployed to GitHub Pages.

The working directory `/home/user` is empty — this is a greenfield project.

## Research summary (mechanics to replicate)
Primary references: Aerostar's *FFT Battle Mechanics Guide* (fftactics.net/fftmech, mirrored as GameFAQs text), Caves of Narshe (cavesofnarshe.com/fft), FF Wiki job pages, FFHacktics data tables. During implementation, the data tables (job base stats/growths, ability lists, JP costs, equipment) will be transcribed from these into `src/data/*.json` and renamed.

- **Time/CT**: global clock ticks; each tick every unit gets CT += Speed (Haste ×1.5, Slow ×0.5, Stop/dead/petrify 0). Unit with CT ≥ 100 acts (ties: lower unit index). After turn: moved+acted → CT −100; only one → −80; neither → −60; then CT capped at 60. Charged abilities get a separate CT that counts up by the ability's speed and resolves at 100 (target can move out of tile-targeted spells). Status timers (Poison, Regen, etc.) tick on the clock.
- **Turn**: Move + Act once each, any order; Wait sets facing. Move range = Move stat, vertical limit = Jump stat (height in half-tiles); depth/water penalties; Teleport/Float/Fly movement abilities.
- **Stats**: HP, MP, Speed, PA, MA (raw values ÷16384 internally), Move, Jump, C-Ev; Brave 0–100 (reaction trigger %, Knuckles/Knight-sword damage, chicken < 10), Faith 0–100 (magic damage/hit for caster *and* target, ≥ 95 leaves party). Level-up stat growth = `raw += raw / (C + Lv)` with per-job growth constants; current job's growths apply at level-up (job-hopping matters).
- **Physical damage by weapon type**: Swords/Rods/Spears/Hammers `PA×WP`; Knight Swords/Katana `PA×Br/100×WP`; Daggers/Ninja blades/Bows `(PA+SP)/2×WP`; Crossbows/Bows variant; Knuckles/bare `PA×Br/100×PA`; Staves `MA×WP`; Guns `WP×WP`; Axes/Bags/Flails `rand(1..PA)×WP`; Polearms/Instruments/Cloth as per BMG. Critical (5%) adds random 1..PA; knockback chance.
- **Modifiers order**: Attack Up/Martial Arts/Berserk/charge, Defense Up/Protect/Shell, ×1.5 critical/Oil/weakness elemental, ×0.5 absorb/half, zodiac, then evasion check. Height: higher ground matters for range/projectiles.
- **Hit/evasion**: physical hit = 100 − evasion where front-facing uses class+shield+accessory evade, side drops class evade, back uses accessory only. Magic hit for status spells `(MA + Y) × FaithC/100 × FaithT/100 %` (zodiac applied); damage spells `MA × Q × FaithC/100 × FaithT/100`.
- **Zodiac compatibility**: 12 signs + Serpentarius; Good ×1.25, Best ×1.5 (opposite gender at "worst" opposite sign), Bad ×0.75, Worst ×0.5; monsters invert "best".
- **Experience/JP**: EXP per action = 10 + (target Lv − actor Lv) (+ kill bonus), level at 100, cap 99. JP per action = 8 + 2×JobLv + Lv/4 (cap 200 per action? per BMG), 25% spill-over JP to all allies in the same job ("Spillover"). Job levels 1–8 by cumulative JP thresholds (200, 400, 700, 1100, 1600, 2200, 3000). JP Up ×1.5.
- **Job tree** (mirror exactly, renamed): Squire→Knight/Archer→Monk/Thief/Geomancer/Lancer…; Chemist→White/Black Mage→Time/Summoner/Mystic/Orator→Mediator/Calculator…; Samurai, Ninja, Bard/Dancer (gender locked), Mime (needs Squire8/Chemist8/Geomancer4/Lancer4/Mediator4/Summoner4 equivalents). War of the Lions requirements used where they differ.
- **Ability slots**: Action (job command), Secondary command, Reaction, Support, Movement — learned with JP, carried across jobs. Equipment slots: R hand, L hand, Head, Body, Accessory; job-gated equip types; Equip X supports.
- **Battle rules**: units become Dead at 0 HP with a 3-turn count, then crystal/chest; Treasure Hunter on tiles; Steal; poaching/monsters; win/lose conditions (defeat all, defeat leader, protect guest). AI: pick best scored action (damage/heal/status value) over reachable tiles, with charge-time prediction.
- **Out of battle**: world map with nodes, random battles at certain nodes, shops gated by chapter, formation screen, Soldier Office recruits with random Brave/Faith/zodiac, Propositions (optional, v2).

## Architecture
Static site, no backend. Vite + TypeScript + Three.js; saved games in `localStorage`. Deterministic seeded RNG so battles replay and tests are reproducible.

```
/ (new repo, e.g. tactics-crown)
  index.html, vite.config.ts, package.json, tsconfig.json
  .github/workflows/deploy.yml        # build + deploy to GitHub Pages
  src/
    main.ts                           # boot, scene manager
    engine/                           # pure logic, no Three.js (unit-testable)
      rng.ts, clock.ts (CT/turn order), stats.ts (raw stats, growth),
      formulas.ts (all damage/hit formulas), zodiac.ts, status.ts,
      pathfinding.ts (move/jump/height, Teleport/Fly), targeting.ts (range, AoE, vertical tolerance, LoS for projectiles),
      abilities.ts (effect resolution), reactions.ts, jobs.ts (unlocks, JP, job levels), experience.ts, battle.ts (state machine), ai.ts
    data/                             # JSON transcribed from research, renamed
      jobs.json, abilities.json, statuses.json, items.json, monsters.json, maps/*.json, story/*.json
    render/                           # Three.js: terrain mesh from heightmap, camera rotate 90° + tilt, tile highlights, billboard sprites, damage popups, spell FX
    ui/                               # DOM overlays: action menu, unit panel, turn list (CT order), formation/job/equip screens, shop, world map, dialogue
    story/                            # original campaign script
  tests/                              # vitest for engine/
  assets/                             # original placeholder art (generated pixel sprites, CC0 audio)
```

Engine is pure data + functions so formulas can be unit-tested against BMG worked examples; render/ui subscribe to battle events.

## Implementation phases
1. **Scaffold & deploy**: offer new repo (offer_new_repository), Vite+TS+Three.js, vitest, Pages workflow; blank map renders live.
2. **Map & movement**: heightmap JSON → 3D tile mesh, 4-way camera rotation, unit sprites (original procedurally drawn placeholders), BFS movement with Move/Jump/depth, facing.
3. **Core battle loop**: CT clock, turn order UI, Move/Act/Wait, basic Attack with weapon formulas, evasion by facing, death count, victory/defeat.
4. **Stats & progression**: raw-stat model, per-job growth, EXP/levels, JP/job levels/spillover, job unlock tree, ability learning, 5 ability slots.
5. **Abilities**: data-driven effect system covering damage, heal, status, charge time, AoE/vertical tolerance, MP, Faith/zodiac; then implement all ~20 jobs' kits (~350 abilities), reactions, supports, movement abilities.
6. **Equipment & items**: weapon types/formulas, armor, accessories, elemental/status properties, shops, Items command.
7. **AI**: scored action selection, healing priority, charge prediction, target the weak.
8. **Campaign**: original world (new continent, factions, cast of ~6 named characters with unique jobs mirroring FFT's special-character roles), world map, ~8–10 battles with dialogue, recruitable generics, save/load.
9. **Polish**: spell FX, sound (CC0), settings, balance pass against FFT numbers.

## Verification
- `npm test` (vitest): formula tests per weapon type, magic damage/hit, zodiac table, CT ordering (incl. Haste/Slow, CT reset −100/−80/−60), growth curves, JP thresholds, job unlock tree, pathfinding with Jump/height.
- `npm run build` and run the built site with Playwright (pre-installed Chromium): load a scripted skirmish, play turns, screenshot, assert no console errors.
- After push, confirm the GitHub Pages workflow succeeds and the live URL loads.
