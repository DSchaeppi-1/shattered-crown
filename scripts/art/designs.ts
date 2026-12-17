/** Original designs used to build image prompts. Colors tie to in-game teams and families. */
export const STYLE_PREFIX = 'Original fantasy anime illustration, clean line art, soft cel shading, large expressive eyes, detailed hair, layered capes and sashes with gold filigree trim, refined costume design, slim heroic proportions. No text, no logos, no watermark.';

export const CAST: Record<string, { name: string; gender: 'male' | 'female'; design: string }> = {
  rowan: { name: 'Rowan', gender: 'male', design: 'young mercenary captain, adult man in his mid twenties, messy chestnut hair, determined brown eyes, short blue company cloak over worn leather jerkin, plain steel sword at hip, travel-scuffed boots, confident half smile' },
  ilse: { name: 'Ilse', gender: 'female', design: 'quick dry-witted scout, early twenties, short green-brown ponytail, sharp hazel eyes, forest-green hooded half cape, leather vest, long bow on back, fingerless gloves, tall laced boots' },
  teodor: { name: 'Teodor', gender: 'male', design: 'big gentle soldier, late twenties, broad shoulders, short dark hair, kind eyes, dented iron breastplate over wool tunic, hand axe, steady friendly expression' },
  mara: { name: 'Mara', gender: 'female', design: 'apothecary and company bookkeeper, mid twenties, long rose-pink braid, violet eyes, white and rose apron-coat with herb pouches and vials on belts, satchel of tonics, caring smile' },
  oriel: { name: 'Oriel Fane', gender: 'female', design: 'last archivist, scholarly, silver-grey hair in a loose bun with a gold pin, teal eyes, flowing teal and gold robe with scroll cases and numerals embroidered at the hem, spectacles chain, holds a glowing ledger' },
  sera: { name: 'Sera Voss', gender: 'female', design: 'captain of the Oathguard, tall, long white-blonde hair, steel-blue eyes, polished white and gold knight armor with a short tabard and cape, long oath-blade, noble stern expression' },
  hollis: { name: 'Hollis', gender: 'male', design: 'middle-aged town reeve, grey beard, tired kind eyes, long brown town-official coat with chain of office, ledger under arm' },
  gast: { name: 'Gast the Red', gender: 'male', design: 'brigand chief, scarred, crimson hair and beard, heavy rust-red plate pauldrons over fur-trimmed coat, great sword, menacing grin' },
  corvin: { name: 'Corvin Hale', gender: 'male', design: 'cold steward, thirties, slicked black hair, violet-grey eyes, long purple and black court coat with silver clockwork brooches, thin cane tipped with an hourglass charm, calm cruel smile' },
  isolde: { name: 'Isolde Mercer', gender: 'female', design: 'archive warden and conjurer, early twenties, dark curly hair with sky-blue ribbons, grey-blue eyes, indigo warden robe with floating pages and a small spirit drake familiar' },
};

type Look = { male?: string; female?: string; both?: string };
export const JOB_LOOKS: Record<string, Look> = {
  recruit: { both: 'levy soldier in a plain blue tunic, leather cap, short sword' },
  apothecary: { both: 'field healer with a satchel of tonic bottles, white coat with rose trim' },
  vanguard: { both: 'heavy armored front-liner with kite shield and long sword, steel and crimson plate' },
  ranger: { both: 'archer in green hood and cloak with a long bow and quiver' },
  brawler: { both: 'bare-fisted monk fighter with wrapped fists, sleeveless gi, headband' },
  cleric: { both: 'white and gold hooded robe, holy staff with a lantern charm' },
  evoker: { both: 'black and crimson sorcery robe, pointed hat, rod with a glowing ember' },
  rogue: { both: 'light-footed thief with a hooded short cape, daggers, many pouches' },
  chronomancer: { both: 'time mage in indigo robes with clock-face motifs and a star staff' },
  seer: { both: 'mystic in layered purple robes with a veil, dangling charms, pole of paper talismans' },
  envoy: { both: 'silver-tongued negotiator in a fine waistcoat and coat, flourishing hat, small pistol' },
  conjurer: { both: 'summoner in green and gold ritual robes, jeweled rod, small spirit companion' },
  wayshaper: { both: 'earth geomancer in a patched earth-tone tunic, hooded cape, sun-bleached axe' },
  skylancer: { both: 'dragoon with winged horned helm, light plate, long spear' },
  bladesworn: { both: 'samurai-like duelist in layered kimono-coat and half armor, long curved katana' },
  shadowblade: { both: 'masked ninja-like assassin in dark teal wraps, twin short blades, scarf' },
  numerist: { both: 'calculator-mage in tall hat and robe covered in glowing numerals, floating abacus' },
  troubadour: { male: 'bard in a plumed hat and elegant coat with a golden harp' },
  dervish: { female: 'dancer in a flowing layered sash outfit with veils, fans of silk, bangles' },
  mirror: { both: 'mime-like performer in a half-silver half-black harlequin outfit with a mirror shard mask' },
  oathknight: { female: 'sworn white and gold knight with a long oath-blade, cape and a vow ribbon' },
};

export const FAMILY_LOOKS: Record<string, string> = {
  strider: 'giant long-legged running bird like an ostrich with colorful feathers, two legs, beak, standing',
  gremlin: 'small green goblin, knee-high humanoid creature, big pointed ears, sharp teeth grin, ragged leather clothes, standing on two legs',
  cinder: 'round floating fireball creature, a bomb made of ember and smoke with a toothy mouth and glowing eyes, no limbs',
  prowler: 'black panther, four-legged big cat on all fours, long tail, glowing eyes, quadruped',
  ossuar: 'undead skeleton warrior, humanoid skeleton, skull face with glowing eye sockets, visible rib cage and bones, armor pieces, tattered cloak',
  gazer: 'floating giant eyeball monster with feathered wings, one big eye',
  bloatroot: 'carnivorous plant monster, a bulbous flower pod with a huge toothy mouth, thick vines, leaves, rooted in the ground, no animal features',
  wyrm: 'dragon with horns, wings, four legs and a thick tail, breath weapon glow',
};
export const TIER_LOOKS = ['young smaller form, simple colors', 'mature form, richer colors, more armor or markings', 'elder form, imposing, ornate markings and glow'];

export const BIOMES: Record<string, string> = {
  ashfall: 'winter camp ground, trampled snow and packed dirt, tents nearby',
  marrowford: 'river town of cobblestones, wooden planks and a stone bridge',
  thornwood: 'forest floor slope with moss, roots and fallen leaves',
  saltmere: 'salt marsh flats with pale mud, reeds and shallow pools',
  ironvale: 'stone mine terraces of grey and rust iron-stained rock',
  highmoor: 'snowy mountain pass of snow, ice and dark rock',
  vell: 'walled city market square of warm sandstone paving and awnings',
  archive: 'grand library hall floor of dark teal marble with gold inlay',
  greywater: 'black-water fortress courtyard of cold grey stone and moat edge',
};
