/**
 * Monsters. Eight families of three species each, mirroring the reference
 * game's monster families tier for tier (bird mounts, goblins, bombs,
 * panthers, skeletons, floating eyes, carnivorous plants, dragons) with
 * original names. A monster's species is its job: it never changes jobs,
 * learns nothing and wears no gear; it fights bare-handed (PA x Br/100 x PA)
 * with innate skills. Each species has one "beast" skill that only works
 * while an adjacent ally has Beastmaster (the reference game's Monster
 * Skill). Poaching a species yields its common item (7 in 8) or its rare
 * item (1 in 8). Mapping in docs/MONSTERS.md.
 */
import type { ActionAbility, Element, HitSpec, StatusId } from './abilities';

export type FamilyId = 'strider' | 'gremlin' | 'cinder' | 'prowler' | 'ossuar' | 'gazer' | 'bloatroot' | 'wyrm';

export interface MonsterFamily {
  id: FamilyId; name: string; command: string;
  /** Growth constants (hp, mp, speed, pa, ma). */
  growth: number[];
  move: number; jump: number; cev: number;
  /** Heals hurt it, recovery revives fail, and it may rise again instead of crystallizing. */
  undead?: boolean;
  /** Flies over units and any height. */
  fly?: boolean;
  always?: StatusId[];
  immune?: StatusId[];
  absorb?: Element[]; half?: Element[]; weak?: Element[]; nullify?: Element[];
  blurb: string;
}

export interface MonsterSpecies {
  id: string; name: string; family: FamilyId; tier: 1 | 2 | 3;
  /** Job multipliers (hp, mp, speed, pa, ma). */
  mult: number[];
  skills: string[];
  beast: string;
  poach: { common: string; rare: string };
  absorb?: Element[]; half?: Element[]; weak?: Element[];
}

export const FAMILIES: MonsterFamily[] = [
  { id: 'strider', name: 'Strider', command: 'Strider Arts', growth: [9, 20, 90, 45, 55], move: 6, jump: 4, cev: 15, blurb: 'Tall running birds the valley rides and the wild ones trample.' },
  { id: 'gremlin', name: 'Gremlin', command: 'Gremlin Tricks', growth: [10, 20, 100, 40, 60], move: 3, jump: 3, cev: 10, blurb: 'Knee-high cave dwellers with long grudges and longer arms.' },
  { id: 'cinder', name: 'Cinderling', command: 'Cinder Arts', growth: [11, 15, 100, 50, 45], move: 3, jump: 3, cev: 5, always: ['float'], absorb: ['fire'], weak: ['water', 'ice'], blurb: 'Drifting embers given a mouth. They burst when cornered.' },
  { id: 'prowler', name: 'Prowler', command: 'Prowl', growth: [10, 20, 85, 40, 60], move: 4, jump: 4, cev: 20, blurb: 'Hill cats the size of ponies, quick to strike from cover.' },
  { id: 'ossuar', name: 'Ossuar', command: 'Bone Rites', growth: [10, 14, 100, 45, 45], move: 3, jump: 3, cev: 10, undead: true, immune: ['poison', 'sleep', 'doom'], absorb: ['dark'], weak: ['holy', 'fire'], blurb: 'Old soldiers the grave would not keep. Mending harms them.' },
  { id: 'gazer', name: 'Gazer', command: 'Gaze', growth: [11, 12, 100, 55, 40], move: 3, jump: 4, cev: 10, fly: true, always: ['float'], weak: ['wind'], blurb: 'A winged eye that stares the courage out of anything it meets.' },
  { id: 'bloatroot', name: 'Bloatroot', command: 'Rot', growth: [9, 14, 110, 45, 45], move: 3, jump: 3, cev: 5, weak: ['fire'], half: ['water'], blurb: 'A walking swamp plant whose breath carries every sickness of the mire.' },
  { id: 'wyrm', name: 'Wyrm', command: 'Wyrm Arts', growth: [7, 16, 100, 35, 45], move: 3, jump: 3, cev: 10, blurb: 'Mountain dragons; each breed breathes its own weather.' },
];
export const FAMILY = Object.fromEntries(FAMILIES.map((f) => [f.id, f])) as Record<FamilyId, MonsterFamily>;

export const MONSTERS: MonsterSpecies[] = [
  { id: 'plumedStrider', name: 'Plumed Strider', family: 'strider', tier: 1, mult: [140, 50, 120, 90, 100], skills: ['strPeck', 'strMend'], beast: 'strCleanse', poach: { common: 'featherCap', rare: 'featherBoots' } },
  { id: 'duskStrider', name: 'Dusk Strider', family: 'strider', tier: 2, mult: [160, 60, 125, 100, 110], skills: ['strPeck', 'strMend', 'strPellet'], beast: 'strCleanse', poach: { common: 'featherBoots', rare: 'featherCape' } },
  { id: 'emberStrider', name: 'Ember Strider', family: 'strider', tier: 3, mult: [190, 70, 130, 115, 130], skills: ['strPeck', 'strMend', 'strPellet'], beast: 'strMeteor', poach: { common: 'redSlippers', rare: 'jewelChain' } },
  { id: 'gremlin', name: 'Gremlin', family: 'gremlin', tier: 1, mult: [130, 40, 110, 95, 60], skills: ['grmTackle', 'grmSpin'], beast: 'grmGouge', poach: { common: 'redHood', rare: 'powerBand' } },
  { id: 'graveGremlin', name: 'Grave Gremlin', family: 'gremlin', tier: 2, mult: [150, 45, 115, 105, 60], skills: ['grmTackle', 'grmSpin', 'grmGouge'], beast: 'grmGrudge', poach: { common: 'headband', rare: 'ironBracer' } },
  { id: 'gremlinChief', name: 'Gremlin Chief', family: 'gremlin', tier: 3, mult: [180, 50, 120, 120, 65], skills: ['grmTackle', 'grmSpin', 'grmGrudge'], beast: 'grmGnaw', poach: { common: 'ironBracer', rare: 'scorpionFlail' } },
  { id: 'cinderling', name: 'Cinderling', family: 'cinder', tier: 1, mult: [120, 80, 105, 80, 110], skills: ['cinBite', 'cinFlame'], beast: 'cinBurst', poach: { common: 'firebomb', rare: 'flameLash' } },
  { id: 'cindermaw', name: 'Cindermaw', family: 'cinder', tier: 2, mult: [140, 90, 110, 90, 125], skills: ['cinBite', 'cinFlame', 'cinRing'], beast: 'cinBurst', poach: { common: 'emberShield', rare: 'emberRod' } },
  { id: 'pyreCinder', name: 'Pyre Cinder', family: 'cinder', tier: 3, mult: [165, 100, 115, 100, 145], skills: ['cinBite', 'cinFlame', 'cinRing'], beast: 'cinBurst', poach: { common: 'magicBand', rare: 'wyrmRod' } },
  { id: 'prowler', name: 'Prowler', family: 'prowler', tier: 1, mult: [125, 40, 125, 100, 60], skills: ['prwClaw', 'prwPounce'], beast: 'prwVenom', poach: { common: 'leatherVest', rare: 'swiftBoots' } },
  { id: 'duskpaw', name: 'Duskpaw', family: 'prowler', tier: 2, mult: [145, 45, 130, 110, 60], skills: ['prwClaw', 'prwPounce', 'prwVenom'], beast: 'prwBleed', poach: { common: 'nightGarb', rare: 'shadowKnife' } },
  { id: 'bloodcat', name: 'Bloodcat', family: 'prowler', tier: 3, mult: [170, 50, 135, 125, 65], skills: ['prwClaw', 'prwVenom', 'prwBleed'], beast: 'prwPounce', poach: { common: 'ghostEdge', rare: 'katDawn' } },
  { id: 'rattlebones', name: 'Rattlebones', family: 'ossuar', tier: 1, mult: [125, 80, 100, 95, 100], skills: ['ossCleave', 'ossStorm'], beast: 'ossTide', poach: { common: 'bronzeHelm', rare: 'katGrave' } },
  { id: 'boneReaver', name: 'Bone Reaver', family: 'ossuar', tier: 2, mult: [150, 90, 105, 110, 110], skills: ['ossCleave', 'ossStorm', 'ossTide'], beast: 'ossRime', poach: { common: 'barbute', rare: 'katWail' } },
  { id: 'bonelord', name: 'Bonelord', family: 'ossuar', tier: 3, mult: [175, 100, 110, 120, 125], skills: ['ossCleave', 'ossStorm', 'ossTide', 'ossRime'], beast: 'ossGale', poach: { common: 'crystalHelm', rare: 'katVerdict' } },
  { id: 'gazer', name: 'Gazer', family: 'gazer', tier: 1, mult: [115, 70, 105, 90, 100], skills: ['gazWing', 'gazDread'], beast: 'gazBind', poach: { common: 'hushRing', rare: 'mirrorRing' } },
  { id: 'dreadGazer', name: 'Dread Gazer', family: 'gazer', tier: 2, mult: [135, 80, 110, 100, 115], skills: ['gazWing', 'gazDread', 'gazBind'], beast: 'gazOmen', poach: { common: 'blackHood', rare: 'stoneGun' } },
  { id: 'plaguewatch', name: 'Plaguewatch', family: 'gazer', tier: 3, mult: [160, 90, 115, 110, 135], skills: ['gazWing', 'gazBind', 'gazOmen'], beast: 'gazRuin', poach: { common: 'blackRobe', rare: 'mirrorMail' } },
  { id: 'bloatroot', name: 'Bloatroot', family: 'bloatroot', tier: 1, mult: [140, 60, 95, 85, 90], skills: ['blrLash', 'blrSap'], beast: 'blrBreath', poach: { common: 'antivenom', rare: 'venomBow' } },
  { id: 'gorgeroot', name: 'Gorgeroot', family: 'bloatroot', tier: 2, mult: [165, 70, 100, 95, 105], skills: ['blrLash', 'blrSap', 'blrBreath'], beast: 'blrSpore', poach: { common: 'cureAll', rare: 'chameleonRobe' } },
  { id: 'elderBloatroot', name: 'Elder Bloatroot', family: 'bloatroot', tier: 3, mult: [195, 80, 105, 105, 120], skills: ['blrLash', 'blrBreath', 'blrSpore'], beast: 'blrSap', poach: { common: 'rubberSuit', rare: 'panacea' } },
  { id: 'ashwyrm', name: 'Ashwyrm', family: 'wyrm', tier: 1, mult: [150, 60, 100, 100, 95], skills: ['wyrCharge', 'wyrTail'], beast: 'wyrEmber', poach: { common: 'silverMail', rare: 'dragonSilk' }, absorb: ['fire'], weak: ['ice'] },
  { id: 'frostwyrm', name: 'Frostwyrm', family: 'wyrm', tier: 2, mult: [170, 70, 105, 110, 105], skills: ['wyrCharge', 'wyrTail', 'wyrHoar'], beast: 'wyrEmber', poach: { common: 'rimeShield', rare: 'frostBrand' }, absorb: ['ice'], weak: ['fire'] },
  { id: 'stormwyrm', name: 'Stormwyrm', family: 'wyrm', tier: 3, mult: [195, 80, 110, 120, 115], skills: ['wyrCharge', 'wyrTail', 'wyrStorm', 'wyrEmber'], beast: 'wyrHoar', poach: { common: 'crystalMail', rare: 'dawnBlade' }, absorb: ['lightning'], weak: ['earth'] },
];
export const MONSTER = Object.fromEntries(MONSTERS.map((m) => [m.id, m])) as Record<string, MonsterSpecies>;
export const isMonsterJob = (job: string) => job in MONSTER;
export const familyOf = (job: string): MonsterFamily | undefined => (MONSTER[job] ? FAMILY[MONSTER[job].family] : undefined);
export const isUndead = (job: string) => !!familyOf(job)?.undead;

/** Species of a family at a tier. */
export const speciesOf = (family: FamilyId, tier: number) => MONSTERS.find((m) => m.family === family && m.tier === tier)!;
/** Monster tier met at a party level, as the reference game's random battles step up. */
export const tierFor = (level: number): 1 | 2 | 3 => (level < 10 ? 1 : level < 25 ? 2 : 3);

const M = (job: FamilyId, a: Omit<ActionAbility, 'kind' | 'job' | 'jp'>): ActionAbility => ({ ...a, job, jp: 0, kind: 'action' });
const pa = (y: number): HitSpec => ({ base: 'pa', y });
const ma = (y: number): HitSpec => ({ base: 'ma', y });

/** Innate monster skills: jp 0, never learned through JP. */
export const MONSTER_ABILITIES: ActionAbility[] = [
  // Strider (bird mounts)
  M('strider', { id: 'strPeck', name: 'Beak Strike', desc: 'Bare-handed peck.', range: 1, aoe: 0, vert: 2, target: 'enemy', evadable: true, effects: [{ kind: 'physical', formula: 'weapon' }] }),
  M('strider', { id: 'strMend', name: 'Down Balm', desc: 'Restore HP (MA x 8) to self and adjacent allies.', range: 0, aoe: 1, vert: 2, target: 'ally', smart: 'allies', effects: [{ kind: 'magicHeal', q: 8, nofaith: true }] }),
  M('strider', { id: 'strCleanse', name: 'Clearing Call', desc: 'Cure Poison, Blind, Silence and Sleep on self and adjacent allies.', range: 0, aoe: 1, vert: 2, target: 'ally', smart: 'allies', effects: [{ kind: 'cure', status: ['poison', 'blind', 'silence', 'sleep'] }] }),
  M('strider', { id: 'strPellet', name: 'Quill Volley', desc: 'Water damage (MA x 8) up to 4 tiles away.', range: 4, aoe: 0, vert: 3, target: 'enemy', effects: [{ kind: 'magicDamage', q: 8, element: 'water', nofaith: true }] }),
  M('strider', { id: 'strMeteor', name: 'Skyfall', desc: 'Damage (MA x 14) up to 5 tiles away.', range: 5, aoe: 0, vert: 4, target: 'enemy', effects: [{ kind: 'magicDamage', q: 14, nofaith: true }] }),
  // Gremlin (goblins)
  M('gremlin', { id: 'grmTackle', name: 'Barrel In', desc: 'Ram for rand(1..PA) x 2.', range: 1, aoe: 0, vert: 1, target: 'enemy', evadable: true, effects: [{ kind: 'physical', formula: 'dash' }] }),
  M('gremlin', { id: 'grmSpin', name: 'Whirl Fist', desc: 'Bare-handed blow on every adjacent foe.', range: 0, aoe: 1, vert: 1, target: 'enemy', smart: 'foes', effects: [{ kind: 'physical', formula: 'weapon' }] }),
  M('gremlin', { id: 'grmGouge', name: 'Eye Rake', desc: 'Bare-handed blow that may Blind.', range: 1, aoe: 0, vert: 1, target: 'enemy', evadable: true, effects: [{ kind: 'physical', formula: 'weapon' }, { kind: 'addStatus', status: ['blind'], hit: pa(60) }] }),
  M('gremlin', { id: 'grmGrudge', name: 'Spite Punch', desc: 'Damage equal to the HP the gremlin has lost.', range: 1, aoe: 0, vert: 1, target: 'enemy', effects: [{ kind: 'hpGap' }] }),
  M('gremlin', { id: 'grmGnaw', name: 'Gnaw', desc: 'Drain 25% of the target\'s max HP.', range: 1, aoe: 0, vert: 1, target: 'enemy', effects: [{ kind: 'drain', stat: 'hp', pct: 25, hit: pa(50) }] }),
  // Cinderling (bombs)
  M('cinder', { id: 'cinBite', name: 'Scorch Bite', desc: 'Fire bite.', range: 1, aoe: 0, vert: 2, target: 'enemy', evadable: true, effects: [{ kind: 'physical', formula: 'weapon', element: 'fire' }] }),
  M('cinder', { id: 'cinFlame', name: 'Flame Spit', desc: 'Fire damage (MA x 10) up to 3 tiles away.', range: 3, aoe: 0, vert: 3, target: 'enemy', effects: [{ kind: 'magicDamage', q: 10, element: 'fire', nofaith: true }] }),
  M('cinder', { id: 'cinRing', name: 'Cinder Ring', desc: 'Fire damage (MA x 8) to foes within 2 tiles.', range: 0, aoe: 2, vert: 2, target: 'enemy', smart: 'foes', effects: [{ kind: 'magicDamage', q: 8, element: 'fire', nofaith: true }] }),
  M('cinder', { id: 'cinBurst', name: 'Burst', desc: 'Explode: everyone adjacent takes damage equal to the cinderling\'s HP; it falls.', range: 0, aoe: 1, vert: 2, target: 'enemy', excludeSelf: true, effects: [{ kind: 'selfDestruct' }] }),
  // Prowler (panthers)
  M('prowler', { id: 'prwClaw', name: 'Rake', desc: 'Bare-handed claw.', range: 1, aoe: 0, vert: 2, target: 'enemy', evadable: true, effects: [{ kind: 'physical', formula: 'weapon' }] }),
  M('prowler', { id: 'prwPounce', name: 'Pounce', desc: 'Leaping strike with PA +2.', range: 2, aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'physical', formula: 'weapon', bonusPa: 2 }] }),
  M('prowler', { id: 'prwVenom', name: 'Venom Nail', desc: 'Claw that may Poison.', range: 1, aoe: 0, vert: 2, target: 'enemy', evadable: true, effects: [{ kind: 'physical', formula: 'weapon' }, { kind: 'addStatus', status: ['poison'], hit: pa(70) }] }),
  M('prowler', { id: 'prwBleed', name: 'Bloodlet', desc: 'Drain 30% of the target\'s max HP.', range: 1, aoe: 0, vert: 2, target: 'enemy', effects: [{ kind: 'drain', stat: 'hp', pct: 30, hit: pa(50) }] }),
  // Ossuar (skeletons)
  M('ossuar', { id: 'ossCleave', name: 'Bone Cleave', desc: 'Bare-handed blow.', range: 1, aoe: 0, vert: 2, target: 'enemy', evadable: true, effects: [{ kind: 'physical', formula: 'weapon' }] }),
  M('ossuar', { id: 'ossStorm', name: 'Storm Soul', desc: 'Lightning damage (MA x 9) in a small area.', range: 3, aoe: 1, vert: 2, target: 'enemy', effects: [{ kind: 'magicDamage', q: 9, element: 'lightning', nofaith: true }] }),
  M('ossuar', { id: 'ossTide', name: 'Tide Soul', desc: 'Water damage (MA x 9) in a small area.', range: 3, aoe: 1, vert: 2, target: 'enemy', effects: [{ kind: 'magicDamage', q: 9, element: 'water', nofaith: true }] }),
  M('ossuar', { id: 'ossRime', name: 'Rime Soul', desc: 'Ice damage (MA x 9) in a small area.', range: 3, aoe: 1, vert: 2, target: 'enemy', effects: [{ kind: 'magicDamage', q: 9, element: 'ice', nofaith: true }] }),
  M('ossuar', { id: 'ossGale', name: 'Gale Soul', desc: 'Wind damage (MA x 11) in a small area.', range: 3, aoe: 1, vert: 2, target: 'enemy', effects: [{ kind: 'magicDamage', q: 11, element: 'wind', nofaith: true }] }),
  // Gazer (floating eyes)
  M('gazer', { id: 'gazWing', name: 'Wingbeat', desc: 'Bare-handed buffet.', range: 1, aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'physical', formula: 'weapon' }] }),
  M('gazer', { id: 'gazDread', name: 'Dread Look', desc: 'Brave -20.', range: 3, aoe: 0, vert: 3, target: 'enemy', effects: [{ kind: 'buff', stat: 'brave', amount: -20, hit: ma(70) }] }),
  M('gazer', { id: 'gazBind', name: 'Binding Look', desc: 'Immobilize and Disable.', range: 3, aoe: 0, vert: 3, target: 'enemy', effects: [{ kind: 'addStatus', status: ['immobilize', 'disable'], hit: ma(30) }] }),
  M('gazer', { id: 'gazOmen', name: 'Death Omen', desc: 'Doom: falls in 3 turns.', range: 3, aoe: 0, vert: 3, target: 'enemy', effects: [{ kind: 'addStatus', status: ['doom'], hit: ma(25) }] }),
  M('gazer', { id: 'gazRuin', name: 'Ruin Ring', desc: 'Dark damage (MA x 9) to foes within 2 tiles.', range: 0, aoe: 2, vert: 3, target: 'enemy', smart: 'foes', effects: [{ kind: 'magicDamage', q: 9, element: 'dark', nofaith: true }] }),
  // Bloatroot (carnivorous plants)
  M('bloatroot', { id: 'blrLash', name: 'Tendril Lash', desc: 'Bare-handed lash.', range: 1, aoe: 0, vert: 2, target: 'enemy', evadable: true, effects: [{ kind: 'physical', formula: 'weapon' }] }),
  M('bloatroot', { id: 'blrSap', name: 'Sap Coat', desc: 'Immobilize.', range: 1, aoe: 0, vert: 2, target: 'enemy', effects: [{ kind: 'addStatus', status: ['immobilize'], hit: pa(60) }] }),
  M('bloatroot', { id: 'blrBreath', name: 'Rot Breath', desc: 'A random ailment on everyone in a small area.', range: 2, aoe: 1, vert: 2, target: 'enemy', effects: [{ kind: 'randomStatus', pool: ['petrify', 'blind', 'confuse', 'silence', 'frog', 'poison', 'sleep', 'slow'], hit: ma(45) }] }),
  M('bloatroot', { id: 'blrSpore', name: 'Spore Cloud', desc: 'Poison and Slow.', range: 1, aoe: 0, vert: 2, target: 'enemy', effects: [{ kind: 'addStatus', status: ['poison', 'slow'], hit: ma(40) }] }),
  // Wyrm (dragons)
  M('wyrm', { id: 'wyrCharge', name: 'Wyrm Charge', desc: 'Ram for rand(1..PA) x 2.', range: 1, aoe: 0, vert: 2, target: 'enemy', evadable: true, effects: [{ kind: 'physical', formula: 'dash' }] }),
  M('wyrm', { id: 'wyrTail', name: 'Tail Sweep', desc: 'Bare-handed blow on every adjacent foe.', range: 0, aoe: 1, vert: 2, target: 'enemy', smart: 'foes', effects: [{ kind: 'physical', formula: 'weapon' }] }),
  M('wyrm', { id: 'wyrEmber', name: 'Ember Breath', desc: 'Fire damage (MA x 11) in a small area.', range: 2, aoe: 1, vert: 2, target: 'enemy', effects: [{ kind: 'magicDamage', q: 11, element: 'fire', nofaith: true }] }),
  M('wyrm', { id: 'wyrHoar', name: 'Hoar Breath', desc: 'Ice damage (MA x 11) in a small area.', range: 2, aoe: 1, vert: 2, target: 'enemy', effects: [{ kind: 'magicDamage', q: 11, element: 'ice', nofaith: true }] }),
  M('wyrm', { id: 'wyrStorm', name: 'Storm Breath', desc: 'Lightning damage (MA x 11) in a small area.', range: 2, aoe: 1, vert: 2, target: 'enemy', effects: [{ kind: 'magicDamage', q: 11, element: 'lightning', nofaith: true }] }),
];

/** Skills a species knows (the beast skill included). */
export const skillsOf = (job: string) => (MONSTER[job] ? [...MONSTER[job].skills, MONSTER[job].beast] : []);

/** Chaff a felled monster of each family may leave behind (sold to vendors for coin). */
export const FAMILY_CHAFF: Record<FamilyId, string> = {
  strider: 'striderPlume', gremlin: 'gremlinEar', cinder: 'cinderAsh', prowler: 'prowlerPelt',
  ossuar: 'bleachedBone', gazer: 'gazerLens', bloatroot: 'bloatrootPod', wyrm: 'wyrmScale',
};
/** Scrap carried by human enemies. */
export const HUMAN_CHAFF = ['frayedRope', 'dentedBuckle', 'tarnishedLocket', 'crackedSignet'];
