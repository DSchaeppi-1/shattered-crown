/**
 * Builds art/manifest.json (every image the game wants) and art/CHECKLIST.md from game data.
 * Existing status is kept, so rerunning after adding items or monsters only adds new todo entries.
 *   npx tsx scripts/art/build-manifest.ts
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { ITEMS } from '../../src/data/items';
import { MONSTERS, FAMILY } from '../../src/data/monsters';
import { JOBS } from '../../src/data/jobs';
import { LOCATIONS } from '../../src/data/story';
import { BIOMES, CAST, FAMILY_LOOKS, JOB_LOOKS, STYLE_PREFIX, TIER_LOOKS } from './designs';

export type Kind = 'ui' | 'portrait' | 'bust' | 'sprite' | 'monster' | 'class' | 'map' | 'tiles' | 'backdrop' | 'iconSheet' | 'itemArt';
export interface Entry {
  id: string; group: string; kind: Kind; priority: number;
  prompt: string; refs: string[]; out: string;
  aspect: string; bg: 'grey' | 'magenta' | 'none';
  /** icon sheets: item ids by cell, row-major (5x5). Only used by the paid Gemini route. */
  cells?: string[];
  /**
   * How the free pipeline makes it: `gen` = Stable Diffusion (scripts/art/diffusers_generate.py), `derive` = built from
   * its first ref by process.mjs (sprite sheets, icons), `bust` = detail pass over a crop of its ref, `svg` = drawn by
   * scripts/art/make-ui.mjs, `paid` = only the Gemini route (icon sheets).
   */
  mode: 'gen' | 'derive' | 'bust' | 'svg' | 'paid';
  /** Items: power tier (0 = basic) and element; process.mjs scales the aura with them. */
  tier?: number; elem?: string;
  /** Stable Diffusion settings for `gen`/`bust` entries. */
  sd?: { p: string; w: number; h: number; steps?: number };
  status: 'todo' | 'done' | 'failed'; attempts: number;
}

const entries: Entry[] = [];
const add = (e: Omit<Entry, 'status' | 'attempts' | 'refs' | 'mode'> & { refs?: string[]; mode?: Entry['mode'] }) => entries.push({ refs: [], status: 'todo', attempts: 0, mode: 'gen', ...e });
// CLIP reads only the first 77 tokens, so the background and framing tags go first and the design text last.
const SD_BASE = 'masterpiece, high score, great score, absurdres, white background, simple background';
const boygirl = (g: string) => (g === 'male' ? '1boy, handsome, detailed face' : '1girl, beautiful, detailed face');
const BG = { grey: 'Plain flat light grey background (#e6e6e6), full figure visible, nothing else in frame.', magenta: 'Plain flat pure magenta (#ff00ff) background.', none: '' };

// 1. Menu kit
const UI: [string, string, string][] = [
  ['panel', '1:1', 'Ornate rectangular menu panel frame, dark teal interior, thin gold double border with elegant corner flourishes and small gem studs, empty center, flat front view'],
  ['panel-wide', '16:5', 'Ornate wide title plate banner frame, dark teal with gold filigree borders and scrolled end caps, empty center'],
  ['button', '16:5', 'Menu button, dark teal pill with thin gold border, subtle inner glow, empty, flat front view'],
  ['button-hover', '16:5', 'Menu button highlighted, brighter teal with warm gold glow border, empty, flat front view'],
  ['portrait-card', '2:1', 'Character status card frame: dark teal plaque with gold border, a square portrait window on the left, empty text area on the right'],
  ['cursor', '1:1', 'Small ornate gold diamond gem cursor with a faceted purple-blue jewel in the center, front view'],
  ['tab', '16:5', 'Tab header shape, dark teal with gold outline, empty'],
  ['divider', '16:1', 'Thin ornate gold divider line with a small central gem and scroll ends'],
  ['dialogue-box', '16:5', 'Visual-novel dialogue box frame, translucent dark teal glass with thin gold filigree border and a small name-plate notch at top left, empty'],
  ['gauge', '16:1', 'Slim ornate gold-bordered gauge bar frame with empty dark inside'],
  ['title-logo', '16:5', 'Fantasy game logo lettering reading SHATTERED CROWN with a cracked golden crown above, gold and teal, ornate'],
  ['bg-title', '16:9', 'Painted fantasy valley at dusk, a broken golden crown monument on a hill, rivers, distant castle, moody teal and amber sky'],
];
for (const [id, aspect, p] of UI) add({ id: `ui-${id}`, group: '1 Menu kit', kind: 'ui', priority: 10, prompt: `Game UI asset, ${p}. Flat vector-like painted style, dark teal (#0f3b3f) and antique gold (#d8b765), ${id === 'title-logo' ? 'the lettering is the only text' : 'no text'}. Plain flat grey background.`, out: `ui/${id}.png`, aspect, bg: 'grey', mode: 'svg' });

// 2. Cast: portrait, bust, sprite
for (const [id, c] of Object.entries(CAST)) {
  add({ id: `portrait-${id}`, group: '2 Cast', kind: 'portrait', priority: 20, prompt: `${STYLE_PREFIX} Full-body character key art, three-quarter standing pose: ${c.name}, ${c.design}. ${BG.grey}`, out: `portraits/${id}.webp`, aspect: '3:4', bg: 'grey', sd: { p: `${SD_BASE}, ${boygirl(c.gender)}, full body, standing, ${c.design}`, w: 768, h: 1152, steps: 8 } });
  add({ id: `bust-${id}`, group: '2 Cast', kind: 'bust', priority: 21, prompt: `${STYLE_PREFIX} Dialogue close-up bust, head and shoulders, same character as the reference: ${c.name}, ${c.design}. Neutral expression. ${BG.grey}`, refs: [`portrait-${id}`], out: `busts/${id}.webp`, aspect: '1:1', bg: 'grey', mode: 'bust', sd: { p: `${SD_BASE}, ${boygirl(c.gender)}, portrait, upper body, face focus, ${c.design}`, w: 768, h: 768 } });
  add({ id: `sprite-${id}`, group: '2 Cast', kind: 'sprite', priority: 22, prompt: `Chibi game sprite sheet of the character in the reference: 2.5 heads tall, same outfit and colors. 3 columns by 4 rows of equal cells. Columns: idle, walk step A, walk step B. Rows: walking toward the camera facing right, toward the camera facing left, away from the camera facing right, away from the camera facing left (isometric). Consistent size, feet on the bottom of each cell, figure centered. ${BG.magenta}`, refs: [`portrait-${id}`], out: `sprites/${id}.webp`, aspect: '3:4', bg: 'magenta', mode: 'derive' });
}

// 3. Monsters
for (const m of MONSTERS) {
  const f = FAMILY[m.family];
  add({ id: `monster-${m.id}`, group: '3 Monsters', kind: 'monster', priority: 30 + m.tier, prompt: `${STYLE_PREFIX} Large fantasy monster illustration, three-quarter view, "${m.name}": ${FAMILY_LOOKS[m.family]}; ${TIER_LOOKS[m.tier - 1]}. ${f.blurb} ${BG.grey}`, out: `monsters/${m.id}.webp`, aspect: '4:3', bg: 'grey', sd: { p: `${SD_BASE}, no humans, monster, fantasy creature, full body, ${FAMILY_LOOKS[m.family]}, ${TIER_LOOKS[m.tier - 1]}`, w: 1024, h: 768, steps: 8 } });
  add({ id: `sprite-${m.id}`, group: '3 Monsters', kind: 'sprite', priority: 35 + m.tier, prompt: `Chibi game sprite sheet of the monster in the reference, simplified and cute but same colors and features. 3 columns by 4 rows of equal cells. Columns: idle, move A, move B. Rows: toward the camera facing right, toward the camera facing left, away facing right, away facing left (isometric). Feet on the bottom of each cell, centered. ${BG.magenta}`, refs: [`monster-${m.id}`], out: `sprites/${m.id}.webp`, aspect: '3:4', bg: 'magenta', mode: 'derive' });
}

// 4. Classes (job x gender)
for (const j of JOBS) {
  const look = JOB_LOOKS[j.id];
  if (!look) continue;
  for (const g of ['male', 'female'] as const) {
    if ((j.gender && j.gender !== g) || (!look.both && !look[g])) continue;
    const id = `${j.id}-${g}`;
    add({ id: `class-${id}`, group: '4 Classes', kind: 'class', priority: 40, prompt: `${STYLE_PREFIX} Full-body ${g} ${j.name} job outfit: ${look.both ?? look[g]}. Original design, three-quarter standing pose. ${BG.grey}`, out: `classes/${id}.webp`, aspect: '3:4', bg: 'grey', sd: { p: `${SD_BASE}, ${boygirl(g)}, full body, standing, ${look.both ?? look[g]}`, w: 768, h: 1152, steps: 8 } });
    add({ id: `sprite-${id}`, group: '4 Classes', kind: 'sprite', priority: 41, prompt: `Chibi game sprite sheet of the character in the reference: 2.5 heads tall, same outfit. 3 columns by 4 rows of equal cells. Columns: idle, walk A, walk B. Rows: toward the camera facing right, toward the camera facing left, away facing right, away facing left (isometric). Feet on the bottom of each cell, centered. ${BG.magenta}`, refs: [`class-${id}`], out: `sprites/${id}.webp`, aspect: '3:4', bg: 'magenta', mode: 'derive' });
  }
}

// 5. Maps
add({ id: 'map-world', group: '5 Maps', kind: 'map', priority: 50, prompt: `Painted fantasy world map, a river valley called Calder seen from above at a slight angle, saturated colors, tiny buildings and trees, bright blue winding river, regions: a snowy mountain pass in the upper right, a dark forest in the upper left, salt marsh in the south, iron-stained terraced hills in the center, a walled city in the east and two fortresses, with a winter camp in the lower left. Open sea edges with soft clouds. No text, no labels. ${BG.none}`, out: 'maps/world.webp', aspect: '16:10', bg: 'none', sd: { p: 'no humans, scenery, fantasy world map, painted map of a river valley seen from above, tiny villages and forests, winding blue river, snowy mountains in the north east, salt marsh in the south, walled city, castle, winter camp, ocean border, clouds, vibrant colors, masterpiece, best quality', w: 1152, h: 720, steps: 8 } });
for (const l of LOCATIONS) {
  add({ id: `tiles-${l.id}`, group: '5 Maps', kind: 'tiles', priority: 51, prompt: `Seamless tileable top-down ground texture, painted fantasy style: ${BIOMES[l.id] ?? l.name}. No objects, no text.`, out: `maps/tiles-${l.id}.webp`, aspect: '1:1', bg: 'none', sd: { p: `no humans, seamless texture, top-down ground, ${BIOMES[l.id] ?? l.name}, painted, masterpiece`, w: 768, h: 768, steps: 6 } });
  add({ id: `backdrop-${l.id}`, group: '5 Maps', kind: 'backdrop', priority: 52, prompt: `Painted fantasy backdrop scene, wide landscape, no characters, no text: ${l.name}, ${l.blurb}`, out: `backdrops/${l.id}.webp`, aspect: '16:9', bg: 'none', sd: { p: `no humans, scenery, fantasy landscape painting, wide shot, ${l.name}, ${l.blurb.split('.')[0]}, masterpiece, high score, vivid`, w: 1152, h: 640, steps: 6 } });
}

const ITEM_WORDS: Record<string, string> = { dagger: 'dagger', sword: 'sword', knightSword: 'great knight sword', katana: 'katana', ninjaBlade: 'ninja blade', axe: 'battle axe', rod: 'magic rod', staff: 'wooden staff', flail: 'flail', gun: 'flintlock pistol', crossbow: 'crossbow', bow: 'longbow', polearm: 'spear', pole: 'long pole', harp: 'golden harp', book: 'spell book', cloth: 'silk scarf', bag: 'bag', knuckle: 'gauntlet', shield: 'shield', helmet: 'metal helmet', hat: 'hat', armor: 'plate armor', clothes: 'cloth outfit on a mannequin', robe: 'long robe', accessory: 'jewelry accessory', consumable: 'potion bottle' };
const ID_WORDS: Record<string, string> = {
  ducalSilver: 'small pile of silver coins stamped with a boar', reeveLetter: 'sealed parchment letter with red wax', charterMarrow: 'torn piece of an old royal parchment charter with a half crown seal',
  charterIron: 'torn piece of an old royal parchment charter in a small lead box', sealedDispatch: 'rolled military dispatch with a ducal wax seal', charterArchive: 'torn piece of an old royal parchment charter with gold ink',
  stewardSeal: 'heavy brass signet seal stamp with a ducal crest', striderPlume: 'long colourful tail feather', gremlinEar: 'pointed green goblin ear trophy', cinderAsh: 'small glowing pile of warm grey ash in a clay dish',
  prowlerPelt: 'folded glossy black panther fur pelt', bleachedBone: 'bleached skeleton knuckle bone', gazerLens: 'clouded round crystal lens with an eye pupil', bloatrootPod: 'split green seed pod',
  wyrmScale: 'large iridescent dragon scale', frayedRope: 'coil of frayed rope', dentedBuckle: 'dented brass belt buckle', tarnishedLocket: 'tarnished silver locket on a chain', crackedSignet: 'gold signet ring with a cracked red stone',
};
// 6. Items: large art, then a derived 64px icon
/** How impressive an item looks scales with its power: tier 0 is the plain base version, high tiers are ornate and radiant. */
const TIER_LOOK = [
  'plain simple basic crude cheap, dull colors, no decoration',
  'simple sturdy plain, little decoration, dull steel',
  'well made, polished, fine trim',
  'fine craftsmanship, silver and gold trim, engraved, small gem',
  'ornate, gold filigree, glowing gems, faint magical aura',
  'ornate masterwork, intricate gold filigree, bright glowing gems, magical aura',
  'exquisite, radiant magical aura, glowing runes, floating sparkles',
  'legendary, brilliant glowing aura, glowing runes, light rays',
  'mythic artifact, blazing aura, swirling energy, dramatic light rays, epic',
  'mythic artifact, blazing aura, swirling energy, dramatic light rays, epic',
];
/** One concrete noun per item so the model draws the right thing (names like "Short Cape" or "Spiked Boots" confuse it). */
function wordFor(it: { id: string; name: string; cat: string }): string {
  if (ID_WORDS[it.id]) return ID_WORDS[it.id];
  const n = it.name.toLowerCase();
  if (/boots|slippers/.test(n)) return 'one leather boot';
  if (/cape/.test(n)) return 'cloth cape with a clasp';
  if (/ring/.test(n)) return 'one ring, jewelry';
  if (/bangle|band|bracer|gauntlet/.test(n)) return 'one metal arm bracer';
  if (/chain|amulet|locket|pendant/.test(n)) return 'necklace with a pendant';
  return ITEM_WORDS[it.cat] ?? it.cat;
}
/** Names that read as plurals make the model draw several: leave them out and keep the noun. */
const nameFor = (name: string) => (/boots|slippers|gloves|greaves|sandals/i.test(name) ? '' : `${name}, `);
const order = [...ITEMS].sort((a, b) => a.slot.localeCompare(b.slot) || a.cat.localeCompare(b.cat) || a.tier - b.tier);
for (const it of order) {
  const word = wordFor(it);
  // consumables and keepsakes are not "powered up": potions get fancier with strength, scrap stays scrap
  const tier = it.slot === 'chaff' || it.slot === 'quest' ? 0 : it.tier;
  const look = TIER_LOOK[Math.min(9, tier)];
  const elem = it.element && tier >= 2 ? `, ${it.element} element` : '';
  add({ id: `item-${it.id}`, group: '7 Item art', kind: 'itemArt', priority: 70, tier, elem: it.element, prompt: `${STYLE_PREFIX} One single fantasy ${it.cat} item, ${look}: "${it.name}"${elem}. Centered on a plain background. No text.`, out: `items/${it.id}.webp`, aspect: '1:1', bg: 'grey',
    sd: { p: `white background, simple background, isolated, no humans, 1object, full view, centered, masterpiece, best quality, detailed illustration, still life, a single ${word}, ${nameFor(it.name)}${look}${elem}`, w: 640, h: 640, steps: 14 } });
  add({ id: `icon-${it.id}`, group: '6 Item icons', kind: 'icon', priority: 71, prompt: `Derived from item-${it.id}`, refs: [`item-${it.id}`], out: `icons/${it.id}.webp`, aspect: '1:1', bg: 'grey', mode: 'derive' });
}

// merge previous status
const path = 'art/manifest.json';
if (existsSync(path)) {
  const prev = new Map((JSON.parse(readFileSync(path, 'utf8')) as Entry[]).map((e) => [e.id, e]));
  for (const e of entries) { const p = prev.get(e.id); if (p) { e.status = p.status; e.attempts = p.attempts; } }
}
writeFileSync(path, JSON.stringify(entries, null, 1) + '\n');
writeCheck(entries);

export function writeCheck(list: Entry[]) {
  const groups = [...new Set(list.map((e) => e.group))].sort();
  const done = list.filter((e) => e.status === 'done').length;
  let md = `# Art checklist\n\nGenerated from \`art/manifest.json\` by \`scripts/art/build-manifest.ts\` and updated by \`scripts/art/generate.mjs\`. **${done} / ${list.length} done.**\n\n`;
  md += 'Resume with `GEMINI_API_KEY=... node scripts/art/generate.mjs` (finished entries are skipped), or via the `mcp-image` tool using the prompts and `refs` in the manifest. Then `node scripts/art/process.mjs`.\n\n';
  for (const g of groups) {
    const es = list.filter((e) => e.group === g);
    md += `## ${g} (${es.filter((e) => e.status === 'done').length}/${es.length})\n\n`;
    if (es.length > 40) {
      const todo = es.filter((e) => e.status !== 'done');
      md += `${es.length - todo.length} done. Remaining: ${todo.length ? todo.map((e) => e.id).join(', ') : 'none'}\n\n`;
    } else md += es.map((e) => `- [${e.status === 'done' ? 'x' : ' '}] ${e.id}${e.status === 'failed' ? ' (failed)' : ''}`).join('\n') + '\n\n';
  }
  writeFileSync('art/CHECKLIST.md', md);
}
console.log(`${entries.length} entries`);
