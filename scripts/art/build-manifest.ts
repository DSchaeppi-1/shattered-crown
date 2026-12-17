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
  /** Items: the object the art must show, used by the CLIP judge. */
  noun?: string;
  /** Items: identity group for the judge (gear category, or the noun itself for supplies and trophies). */
  cat?: string;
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
  // consumables: each its own object (the category word alone made every one a potion)
  tonic: 'potion bottle with red liquid', strongTonic: 'potion bottle with red liquid', grandTonic: 'potion flask with red liquid', manaDraught: 'potion bottle with blue liquid', strongDraught: 'potion flask with blue liquid',
  panacea: 'elixir flask with golden liquid', antivenom: 'small vial of green antidote', clearsight: 'small eye-drop vial', voiceLeaf: 'green herb leaf', trueformBalm: 'small jar of balm', thawSalve: 'small round tin of salve',
  cureAll: 'round flask of medicine', emberFeather: 'red phoenix feather', shuriken: 'four-pointed metal throwing star, shuriken', fangstar: 'serrated metal throwing star, shuriken', moonstar: 'crescent-bladed throwing star, shuriken',
  firebomb: 'round black bomb with a lit fuse', frostbomb: 'round frosted bomb with a fuse', stormbomb: 'round bomb crackling with lightning, fuse',
  // gear whose category word is too vague
  ironFan: 'iron war fan', lyre: 'small lyre', silkScarf: 'long silk scarf', cashmereScarf: 'long wool scarf', dragonSilk: 'long shimmering silk scarf',
  warLexicon: 'thick spell book', beastLexicon: 'leather-bound bestiary book', papyrusCodex: 'papyrus codex book', forbiddenTome: 'forbidden spell tome book',
  leatherCap: 'leather cap', featherCap: 'cap with a feather plume', redHood: 'red cloth hood', headband: 'cloth headband', triCorn: 'tricorn hat', greenCap: 'green ranger cap', twistBand: 'twisted metal circlet',
  miter: 'tall bishop miter hat', blackHood: 'black cloth hood', goldPin: 'golden hairpin', flashCap: 'cap with a lightning feather', thiefCap: 'rogue cap',
  barbute: 'barbute helmet', crossHelm: 'great helm with a cross visor',
  leatherMail: 'leather armor cuirass', linenCuirass: 'quilted linen armor cuirass', chainMail: 'chain mail shirt', bronzeMail: 'bronze armor cuirass', mirrorMail: 'mirror-polished armor cuirass',
  tunic: 'cloth tunic', leatherJerkin: 'leather jerkin', leatherVest: 'leather vest', chainVest: 'chain mail vest', silverVest: 'metal scale vest', adamantVest: 'dark metal scale vest', wizardGarb: 'wizard coat',
  brigandine: 'brigandine armor vest', wrestlerGi: 'martial arts gi jacket', strongSleeve: 'sleeveless fighter vest', nightGarb: 'black ninja garb', rubberSuit: 'black fitted bodysuit',
  powerBand: 'leather wristband', magicBand: 'arcane gauntlet glove', jewelChain: 'jeweled necklace', diamondBangle: 'diamond bangle bracelet',
  hatchet: 'small hatchet axe', greatAxe: 'great two-handed axe', reaver: 'large battle axe', pistol: 'wheel-lock pistol', handBow: 'small hand crossbow', obelisk: 'heavy lance', monkeyPole: 'long fighting staff pole', bambooPole: 'bamboo fighting pole', muskPole: 'long fighting pole',
  wyrmScale: 'large iridescent dragon scale', frayedRope: 'coil of frayed rope', dentedBuckle: 'dented brass belt buckle', tarnishedLocket: 'tarnished silver locket on a chain', crackedSignet: 'gold signet ring with a cracked red stone',
};
// 6. Items: large art, then a derived 64px icon
/** How impressive an item looks scales with its power: tier 0 is the plain base version, high tiers are ornate and radiant. */
const TIER_LOOK = [
  'plain simple basic crude cheap, dull colors, no decoration, mundane',
  'simple sturdy plain, little decoration, dull steel, mundane',
  'well made, polished, fine trim',
  'fine craftsmanship, silver and gold trim, engraved, small gem',
  'ornate, gold filigree, glowing gems, faint magical aura',
  'ornate masterwork, intricate gold filigree, bright glowing gems, magical aura',
  'legendary, radiant magical aura, glowing runes, floating sparkles',
  'legendary, brilliant radiant aura, glowing runes, light rays',
  'divine god-forged relic, celestial radiance, holy light halo, ethereal glow, floating light motes, awe-inspiring',
  'divine god-forged relic, celestial radiance, holy light halo, ethereal glow, floating light motes, awe-inspiring',
];
/** One concrete noun per item so the model draws the right thing (names like "Short Cape" or "Spiked Boots" confuse it). */
function wordFor(it: { id: string; name: string; cat: string }): string {
  if (ID_WORDS[it.id]) return ID_WORDS[it.id];
  const n = it.name.toLowerCase();
  if (/boots|slippers/.test(n)) return 'pair of leather boots';
  if (/cape/.test(n)) return 'cloth cape with a clasp';
  if (/ring/.test(n)) return 'one ring, jewelry';
  if (/bangle|band|bracer|gauntlet/.test(n)) return 'one metal arm bracer';
  if (/chain|amulet|locket|pendant/.test(n)) return 'necklace with a pendant';
  return ITEM_WORDS[it.cat] ?? it.cat;
}
/** Colour and material hints taken from the name. The raw name is not used: "Twin Ward" draws two, "Star" draws a star. */
const ADJ: [RegExp, string][] = [
  [/frost|rime|ice/i, 'icy blue'], [/ember|flame|fire|pyre|blaze/i, 'fiery red'], [/gloom|shadow|night|dusk|black|raven|ghost/i, 'dark'],
  [/crimson|blood|red/i, 'crimson'], [/silver/i, 'silver'], [/gold|gilt/i, 'golden'], [/diamond|crystal|prism/i, 'crystal'], [/bronze/i, 'bronze'],
  [/iron/i, 'iron'], [/platin/i, 'platinum'], [/coral/i, 'coral'], [/venom|scorpion/i, 'venomous green'], [/storm|thunder|spark|flash/i, 'lightning'],
  [/gale|zephyr|wind|feather/i, 'wind'], [/rune|sage|oracle|arcane|wizard|sorcer/i, 'arcane'], [/dawn|light|angel|pale|white|queen|holy/i, 'radiant white and gold'],
  [/oak|ash|cypress|bamboo|wood/i, 'wooden'], [/leather/i, 'leather'], [/linen|silk|cashmere/i, 'cloth'], [/dragon|wyrm/i, 'dragon'], [/star|moon/i, 'steel'],
];
const adjFor = (name: string, noun = '') => ADJ.filter(([re]) => re.test(name)).slice(0, 2).map(([, w]) => w).filter((w) => !noun.includes(w)).join(' ');
const GEAR_SLOTS = ['weapon', 'shield', 'head', 'body', 'accessory'];
/** Booru-style subject tags the anime model was trained on: they pin down the object far better than plain English. */
const CAT_TAGS: Record<string, string> = {
  dagger: 'dagger, knife, weapon focus', ninjaBlade: 'knife, weapon focus', sword: 'sword, weapon focus', knightSword: 'sword, weapon focus', katana: 'katana, sheathed, weapon focus',
  axe: 'axe, weapon focus', rod: 'wand, weapon focus', staff: 'staff, weapon focus', flail: 'flail, weapon focus', gun: 'gun, handgun, weapon focus', crossbow: 'crossbow, weapon focus',
  bow: 'bow (weapon), weapon focus', polearm: 'spear, polearm, weapon focus', pole: 'staff, weapon focus', harp: 'harp, instrument', book: 'book, object focus', cloth: 'scarf, object focus',
  shield: 'shield, object focus', helmet: 'helmet, object focus', hat: 'hat, object focus', armor: 'armor, breastplate, object focus', clothes: 'clothes, object focus', robe: 'robe, clothes, object focus',
};
function tagFor(it: { id: string; name: string; cat: string }, word: string): string {
  const w = word.toLowerCase();
  if (/boots/.test(w)) return 'boots, shoe focus';
  if (/cape/.test(w)) return 'cape, object focus';
  if (/ring\b|bangle|bracelet/.test(w)) return 'ring, jewelry, object focus';
  if (/bracer|wristband|gauntlet/.test(w)) return 'bracer, object focus';
  if (/necklace|locket/.test(w)) return 'necklace, jewelry, object focus';
  if (/potion|elixir|flask|vial/.test(w)) return 'potion, bottle, object focus';
  if (/throwing star/.test(w)) return 'shuriken, object focus';
  if (/bomb/.test(w)) return 'bomb, object focus';
  if (/leaf/.test(w)) return 'leaf, object focus';
  if (/feather|plume/.test(w)) return 'feather, object focus';
  if (/jar|tin/.test(w)) return 'jar, object focus';
  if (/coins/.test(w)) return 'coin, object focus';
  if (/letter|dispatch|parchment|charter/.test(w)) return 'paper, scroll, object focus';
  return CAT_TAGS[it.cat] ?? 'object focus';
}
const order = [...ITEMS].sort((a, b) => a.slot.localeCompare(b.slot) || a.cat.localeCompare(b.cat) || a.tier - b.tier);
for (const it of order) {
  const word = wordFor(it);
  // consumables and keepsakes are not "powered up": potions get fancier with strength, scrap stays scrap
  const tier = it.slot === 'chaff' || it.slot === 'quest' ? 0 : it.tier;
  const look = TIER_LOOK[Math.min(9, tier)];
  const elem = it.element && tier >= 2 ? `, ${it.element} element` : '';
  add({ id: `item-${it.id}`, group: '7 Item art', kind: 'itemArt', priority: 70, tier, elem: it.element, noun: word, cat: GEAR_SLOTS.includes(it.slot) ? it.cat : word, prompt: `${STYLE_PREFIX} One single fantasy ${it.cat} item, ${look}: "${it.name}"${elem}. Centered on a plain background. No text.`, out: `items/${it.id}.webp`, aspect: '1:1', bg: 'grey',
    sd: { p: `${tagFor(it, word)}, a single ${adjFor(it.name, word) ? `${adjFor(it.name, word)} ` : ''}${word}, white background, simple background, isolated, no humans, 1object, full view, centered, ${look}${elem}, masterpiece, best quality, detailed illustration, still life`,
      // fallback for later attempts: the object first and little else, so the noun is not drowned by the look words
      ps: `${tagFor(it, word)}, a single ${word}, ${look.split(', ').slice(0, 2).join(', ')}, white background, simple background, isolated, no humans, 1object, centered, best quality`, w: 640, h: 640, steps: 14 } });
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
