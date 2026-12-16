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

## Image generation (optional)

`.mcp.json` registers the `mcp-image` MCP server (pinned to 0.20.1) so Claude Code can generate art into
`assets/generated/`. It needs a Gemini API key, which is never committed. Provide it in one of two ways:

- **Network secret** in the cloud environment's settings: host `generativelanguage.googleapis.com`, header
  `x-goog-api-key`. The config's placeholder key is then replaced by the proxy.
- **Environment variable** `GEMINI_API_KEY` (cloud environment settings, or your shell when running locally).

Claude Code asks once to approve a project MCP server; it loads when a session starts.

## Development

`npm test` runs the suite. `BALANCE=1 npx vitest run tests/balance.test.ts` prints AI-vs-AI win rates for every story battle.
Pushes to `main` deploy to GitHub Pages.
