/**
 * Ability data. Action abilities are described by targeting fields plus a
 * list of effects the engine resolves (src/engine/effects.ts). JP costs,
 * MP, charge speed, range, area and formula constants mirror the reference
 * game (mapping in docs/JOBS.md); names are original.
 */
import { MONSTER_ABILITIES } from './monsters';

export type StatusId = 'poison' | 'regen' | 'protect' | 'shell' | 'haste' | 'slow' | 'stop' | 'blind' | 'silence' | 'frog' | 'doom' | 'sleep' | 'charging'
  | 'immobilize' | 'disable' | 'float' | 'reflect' | 'berserk' | 'confuse' | 'charm' | 'petrify' | 'reraise' | 'devout' | 'atheist' | 'airborne' | 'performing';
export type Element = 'fire' | 'ice' | 'lightning' | 'holy' | 'earth' | 'water' | 'wind' | 'dark' | 'none';

export type Effect =
  | { kind: 'magicDamage'; q: number; element?: Element; nofaith?: boolean }
  | { kind: 'magicHeal'; q: number; nofaith?: boolean }
  | { kind: 'physical'; formula: 'weapon' | 'dash' | 'stone' | 'spin' | 'repeat' | 'wave' | 'earth' | 'elemental' | 'throw' | 'leap'; bonusPa?: number; wp?: number; element?: Element }
  | { kind: 'pctDamage'; pct: number }
  | { kind: 'drain'; stat: 'hp' | 'mp'; pct: number; hit: HitSpec }
  | { kind: 'setCt'; value: number; hit?: HitSpec }
  | { kind: 'steal'; what: 'gil' | 'weapon' | 'shield' | 'head' | 'body' | 'acc' | 'exp'; hit: HitSpec }
  | { kind: 'rend'; slot: 'rh' | 'lh' | 'head' | 'body'; hit: HitSpec }
  | { kind: 'invite'; hit: HitSpec }
  | { kind: 'randomStatus'; pool: StatusId[]; hit: HitSpec }
  | { kind: 'addStatus'; status: StatusId[]; hit: HitSpec }
  | { kind: 'cure'; status: StatusId[] }
  | { kind: 'item'; hp?: number; mp?: number; full?: boolean }
  | { kind: 'revive'; pct: number; hit?: HitSpec; random?: boolean }
  | { kind: 'buff'; stat: 'pa' | 'ma' | 'speed' | 'brave' | 'faith'; amount: number; hit?: HitSpec }
  | { kind: 'mpDamage'; pct: number; hit: HitSpec }
  | { kind: 'kill'; hit: HitSpec }
  | { kind: 'chakra' }
  /** Damage equal to the caster's missing HP. */
  | { kind: 'hpGap' }
  /** Damage equal to the caster's current HP; the caster falls. */
  | { kind: 'selfDestruct' };

/** Hit% = (base stat + y) [x faith/100 for caster and target when faith] [x zodiac]. */
export interface HitSpec { base: 'ma' | 'pa' | 'speed' | 'flat'; y: number; faith?: boolean }

export type TargetKind = 'enemy' | 'ally' | 'any' | 'self' | 'koAlly';

export interface ActionAbility {
  id: string; name: string; job: string; kind: 'action'; jp: number; desc: string;
  mp?: number;
  /** Charge speed; ticks to resolve = ceil(100 / speed). Omitted = instant. */
  speed?: number;
  /** Range in tiles; 'weapon' uses the equipped weapon's range, 'move' the unit's Move; 0 = self. */
  range: number | 'weapon' | 'move';
  /** Area hits only foes or only allies of the caster (summons, blade arts). */
  smart?: 'foes' | 'allies';
  /** Affects every matching unit on the field (songs, dances). */
  mapWide?: boolean;
  /** Performance: re-resolves every charge period until the performer's next turn. */
  repeat?: boolean;
  /** Learned as an upgrade; not shown as its own menu entry. */
  hidden?: boolean;
  /** Only usable when the target tile's terrain is one of these. */
  terrain?: string[];
  /** Charge time is derived from Speed (Leap). */
  leap?: boolean;
  /** Hurl: throws the strongest item of this weapon category from the inventory. */
  throwCat?: string;
  /** Needs this item in the inventory; it may shatter on use (blade arts). */
  needs?: string;
  aoe: number;          // radius of the diamond around the target tile (0 = single)
  vert: number;         // vertical tolerance of the area
  target: TargetKind;
  magic?: boolean;      // blocked by Silence, uses Faith
  evadable?: boolean;   // physical: facing-based evasion applies
  item?: string;        // consumes this item from the party pack
  excludeSelf?: boolean;
  effects: Effect[];
}

export interface PassiveAbility {
  id: string; name: string; job: string; kind: 'reaction' | 'support' | 'movement'; jp: number; desc: string;
}
export type Ability = ActionAbility | PassiveAbility;

const A = (a: Omit<ActionAbility, 'kind'>): ActionAbility => ({ ...a, kind: 'action' });
const P = (kind: PassiveAbility['kind'], id: string, name: string, job: string, jp: number, desc: string): PassiveAbility => ({ kind, id, name, job, jp, desc });
const mag = (_ma: number, y: number): HitSpec => ({ base: 'ma', y, faith: true });

export const ABILITIES: Ability[] = [
  // ---- Recruit: Fundaments ----
  A({ id: 'focus', name: 'Focus', job: 'recruit', jp: 300, desc: 'Raise own PA by 1.', range: 0, aoe: 0, vert: 0, target: 'self', effects: [{ kind: 'buff', stat: 'pa', amount: 1 }] }),
  A({ id: 'shoulderRush', name: 'Shoulder Rush', job: 'recruit', jp: 75, desc: 'Ram an adjacent foe for rand(1..PA) x 2 damage.', range: 1, aoe: 0, vert: 1, target: 'enemy', evadable: true, effects: [{ kind: 'physical', formula: 'dash' }] }),
  A({ id: 'stoneToss', name: 'Stone Toss', job: 'recruit', jp: 90, desc: 'Hurl a stone up to 4 tiles away.', range: 4, aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'physical', formula: 'stone' }] }),
  A({ id: 'firstAid', name: 'First Aid', job: 'recruit', jp: 150, desc: 'Remove Blind and Poison from an adjacent ally.', range: 1, aoe: 0, vert: 3, target: 'ally', effects: [{ kind: 'cure', status: ['blind', 'poison'] }] }),
  A({ id: 'rally', name: 'Rally', job: 'recruit', jp: 150, desc: 'Raise an ally\'s Speed by 1.', range: 3, aoe: 0, vert: 3, target: 'ally', effects: [{ kind: 'buff', stat: 'speed', amount: 1 }] }),
  A({ id: 'hearten', name: 'Hearten', job: 'recruit', jp: 100, desc: 'Raise an ally\'s Brave by 5.', range: 3, aoe: 0, vert: 3, target: 'ally', effects: [{ kind: 'buff', stat: 'brave', amount: 5 }] }),
  P('reaction', 'counterRush', 'Counter Rush', 'recruit', 180, 'Brave% chance to Shoulder Rush an adjacent attacker.'),
  P('support', 'jpBoost', 'JP Boost', 'recruit', 200, 'JP earned x1.5.'),
  P('support', 'equipAxe', 'Axe Training', 'recruit', 170, 'Equip axes in any job.'),
  P('movement', 'movePlus1', 'Stride +1', 'recruit', 200, 'Move +1.'),

  // ---- Apothecary: Remedies (items) ----
  A({ id: 'useTonic', name: 'Tonic', job: 'apothecary', jp: 30, desc: 'Restore 30 HP.', item: 'tonic', range: 1, aoe: 0, vert: 3, target: 'ally', effects: [{ kind: 'item', hp: 30 }] }),
  A({ id: 'useStrongTonic', name: 'Strong Tonic', job: 'apothecary', jp: 200, desc: 'Restore 70 HP.', item: 'strongTonic', range: 1, aoe: 0, vert: 3, target: 'ally', effects: [{ kind: 'item', hp: 70 }] }),
  A({ id: 'useGrandTonic', name: 'Grand Tonic', job: 'apothecary', jp: 300, desc: 'Restore 150 HP.', item: 'grandTonic', range: 1, aoe: 0, vert: 3, target: 'ally', effects: [{ kind: 'item', hp: 150 }] }),
  A({ id: 'useManaDraught', name: 'Mana Draught', job: 'apothecary', jp: 300, desc: 'Restore 20 MP.', item: 'manaDraught', range: 1, aoe: 0, vert: 3, target: 'ally', effects: [{ kind: 'item', mp: 20 }] }),
  A({ id: 'useStrongDraught', name: 'Strong Draught', job: 'apothecary', jp: 400, desc: 'Restore 50 MP.', item: 'strongDraught', range: 1, aoe: 0, vert: 3, target: 'ally', effects: [{ kind: 'item', mp: 50 }] }),
  A({ id: 'usePanacea', name: 'Panacea', job: 'apothecary', jp: 900, desc: 'Fully restore HP and MP.', item: 'panacea', range: 1, aoe: 0, vert: 3, target: 'ally', effects: [{ kind: 'item', full: true }] }),
  A({ id: 'useAntivenom', name: 'Antivenom', job: 'apothecary', jp: 70, desc: 'Cure Poison.', item: 'antivenom', range: 1, aoe: 0, vert: 3, target: 'ally', effects: [{ kind: 'cure', status: ['poison'] }] }),
  A({ id: 'useClearsight', name: 'Clearsight Drops', job: 'apothecary', jp: 80, desc: 'Cure Blind.', item: 'clearsight', range: 1, aoe: 0, vert: 3, target: 'ally', effects: [{ kind: 'cure', status: ['blind'] }] }),
  A({ id: 'useVoiceLeaf', name: 'Voice Leaf', job: 'apothecary', jp: 120, desc: 'Cure Silence.', item: 'voiceLeaf', range: 1, aoe: 0, vert: 3, target: 'ally', effects: [{ kind: 'cure', status: ['silence'] }] }),
  A({ id: 'useTrueForm', name: 'Trueform Balm', job: 'apothecary', jp: 200, desc: 'Cure Frog.', item: 'trueformBalm', range: 1, aoe: 0, vert: 3, target: 'ally', effects: [{ kind: 'cure', status: ['frog'] }] }),
  A({ id: 'useCureAll', name: 'Cure-All', job: 'apothecary', jp: 700, desc: 'Cure most ailments.', item: 'cureAll', range: 1, aoe: 0, vert: 3, target: 'ally', effects: [{ kind: 'cure', status: ['poison', 'blind', 'silence', 'frog', 'sleep', 'doom'] }] }),
  A({ id: 'useEmberFeather', name: 'Ember Feather', job: 'apothecary', jp: 90, desc: 'Revive a fallen ally with a little HP.', item: 'emberFeather', range: 1, aoe: 0, vert: 3, target: 'koAlly', effects: [{ kind: 'revive', pct: 0, random: true }] }),
  P('reaction', 'autoTonic', 'Auto-Tonic', 'apothecary', 400, 'Brave% chance to drink the weakest tonic in the pack when hurt.'),
  P('support', 'longThrow', 'Long Throw', 'apothecary', 350, 'Remedies reach as far as your Move.'),
  P('support', 'maintenance', 'Maintenance', 'apothecary', 250, 'Gear cannot be broken or stolen.'),
  P('movement', 'moveFindItem', 'Scavenger', 'apothecary', 100, 'Find hidden items by stepping on them.'),

  // ---- Vanguard: Sundering ----
  A({ id: 'sunderSpeed', name: 'Hamstring', job: 'vanguard', jp: 250, desc: 'Lower Speed by 2.', range: 'weapon', aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'buff', stat: 'speed', amount: -2, hit: { base: 'pa', y: 40 } }] }),
  A({ id: 'sunderPower', name: 'Crush Arm', job: 'vanguard', jp: 250, desc: 'Lower PA by 3.', range: 'weapon', aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'buff', stat: 'pa', amount: -3, hit: { base: 'pa', y: 50 } }] }),
  A({ id: 'sunderMind', name: 'Crush Mind', job: 'vanguard', jp: 250, desc: 'Lower MA by 3.', range: 'weapon', aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'buff', stat: 'ma', amount: -3, hit: { base: 'pa', y: 50 } }] }),
  A({ id: 'sunderMagic', name: 'Sap Mana', job: 'vanguard', jp: 250, desc: 'Destroy half of the target\'s MP.', range: 'weapon', aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'mpDamage', pct: 50, hit: { base: 'pa', y: 50 } }] }),
  A({ id: 'rendHelm', name: 'Rend Helm', job: 'vanguard', jp: 300, desc: 'Destroy the target\'s headgear.', range: 'weapon', aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'rend', slot: 'head', hit: { base: 'pa', y: 45 } }] }),
  A({ id: 'rendArmor', name: 'Rend Armor', job: 'vanguard', jp: 400, desc: 'Destroy the target\'s body armor.', range: 'weapon', aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'rend', slot: 'body', hit: { base: 'pa', y: 40 } }] }),
  A({ id: 'rendShield', name: 'Rend Shield', job: 'vanguard', jp: 300, desc: 'Destroy the target\'s shield.', range: 'weapon', aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'rend', slot: 'lh', hit: { base: 'pa', y: 55 } }] }),
  A({ id: 'rendWeapon', name: 'Rend Weapon', job: 'vanguard', jp: 400, desc: 'Destroy the target\'s weapon.', range: 'weapon', aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'rend', slot: 'rh', hit: { base: 'pa', y: 30 } }] }),
  P('support', 'equipSword', 'Sword Training', 'vanguard', 400, 'Equip swords in any job.'),
  P('reaction', 'parry', 'Parry', 'vanguard', 200, 'Adds your weapon\'s evasion against front and side attacks.'),
  P('support', 'equipShield', 'Shield Training', 'vanguard', 250, 'Equip shields in any job.'),
  P('support', 'equipArmor', 'Armor Training', 'vanguard', 500, 'Equip heavy armor in any job.'),

  // ---- Ranger: Draw (charged shots) ----
  ...([[1, 100, 4], [2, 150, 5], [3, 200, 6], [4, 250, 8], [5, 300, 10], [7, 400, 14], [10, 700, 20], [20, 1000, 35]] as const).map(([x, jp, ticks]) =>
    A({ id: `draw${x}`, name: `Draw +${x}`, job: 'ranger', jp, desc: `Aim for ${ticks} ticks, then fire with PA +${x}.`, speed: Math.ceil(100 / ticks), range: 'weapon', aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'physical', formula: 'weapon', bonusPa: x }] })),
  P('reaction', 'speedSave', 'Quickening', 'ranger', 800, 'Brave% chance to gain +1 Speed when hit.'),
  P('reaction', 'arrowGuard', 'Arrow Catch', 'ranger', 450, 'Brave% chance to catch arrows and bolts.'),
  P('support', 'concentrate', 'Concentration', 'ranger', 400, 'Your attacks ignore evasion.'),
  P('support', 'equipCrossbow', 'Crossbow Training', 'ranger', 350, 'Equip crossbows in any job.'),
  P('movement', 'jumpPlus1', 'Leap +1', 'ranger', 200, 'Jump +1.'),

  // ---- Brawler: Fistcraft ----
  A({ id: 'cyclone', name: 'Cyclone', job: 'brawler', jp: 150, desc: 'Strike all adjacent units.', range: 0, aoe: 1, vert: 1, target: 'any', excludeSelf: true, effects: [{ kind: 'physical', formula: 'spin' }] }),
  A({ id: 'flurry', name: 'Flurry', job: 'brawler', jp: 300, desc: 'Strike an adjacent foe 1-9 times.', range: 1, aoe: 0, vert: 1, target: 'enemy', effects: [{ kind: 'physical', formula: 'repeat' }] }),
  A({ id: 'qiWave', name: 'Qi Wave', job: 'brawler', jp: 300, desc: 'Project a blow up to 3 tiles away.', range: 3, aoe: 0, vert: 3, target: 'enemy', effects: [{ kind: 'physical', formula: 'wave' }] }),
  A({ id: 'groundSplit', name: 'Ground Split', job: 'brawler', jp: 600, desc: 'Split the earth to strike from afar.', range: 8, aoe: 0, vert: 2, target: 'enemy', effects: [{ kind: 'physical', formula: 'earth' }] }),
  A({ id: 'deathTouch', name: 'Death Touch', job: 'brawler', jp: 300, desc: 'Mark a foe with Doom.', range: 1, aoe: 0, vert: 3, target: 'enemy', effects: [{ kind: 'addStatus', status: ['doom'], hit: { base: 'pa', y: 50 } }] }),
  A({ id: 'cleanse', name: 'Cleansing Palm', job: 'brawler', jp: 200, desc: 'Cure ailments on self and adjacent allies.', range: 0, aoe: 1, vert: 1, target: 'ally', effects: [{ kind: 'cure', status: ['poison', 'blind', 'silence', 'frog', 'sleep', 'doom'] }] }),
  A({ id: 'breath', name: 'Breath of Life', job: 'brawler', jp: 350, desc: 'Restore HP (PA x5) and MP (PA x5/2) to self and adjacent.', range: 0, aoe: 1, vert: 1, target: 'ally', effects: [{ kind: 'chakra' }] }),
  A({ id: 'rouse', name: 'Rouse', job: 'brawler', jp: 500, desc: 'Revive an adjacent ally at 20% HP.', range: 1, aoe: 0, vert: 3, target: 'koAlly', effects: [{ kind: 'revive', pct: 20, hit: { base: 'pa', y: 70 } }] }),
  P('reaction', 'counter', 'Riposte', 'brawler', 300, 'Brave% chance to strike back at melee attackers.'),
  P('reaction', 'hpRestore', 'Last Breath', 'brawler', 500, 'Brave% chance to fully heal when HP falls critical.'),
  P('support', 'martialArts', 'Iron Fists', 'brawler', 200, 'Bare-handed damage and Fistcraft x1.5.'),
  P('movement', 'moveHpUp', 'Stride Mending', 'brawler', 300, 'Recover 10% HP each time you move.'),

  // ---- Cleric: Benedictions ----
  A({ id: 'mend', name: 'Mend', job: 'cleric', jp: 50, desc: 'Restore HP in a small area.', mp: 6, speed: 25, range: 4, aoe: 1, vert: 1, target: 'ally', magic: true, effects: [{ kind: 'magicHeal', q: 14 }] }),
  A({ id: 'mendra', name: 'Greater Mend', job: 'cleric', jp: 180, desc: 'Restore more HP.', mp: 10, speed: 20, range: 4, aoe: 1, vert: 2, target: 'ally', magic: true, effects: [{ kind: 'magicHeal', q: 20 }] }),
  A({ id: 'mendga', name: 'Grand Mend', job: 'cleric', jp: 400, desc: 'Restore a lot of HP.', mp: 16, speed: 15, range: 4, aoe: 1, vert: 3, target: 'ally', magic: true, effects: [{ kind: 'magicHeal', q: 30 }] }),
  A({ id: 'mendja', name: 'Sanctified Mend', job: 'cleric', jp: 800, desc: 'Restore massive HP in a wide area.', mp: 20, speed: 10, range: 4, aoe: 2, vert: 3, target: 'ally', magic: true, effects: [{ kind: 'magicHeal', q: 40 }] }),
  A({ id: 'rekindle', name: 'Rekindle', job: 'cleric', jp: 180, desc: 'Revive with 50% HP.', mp: 10, speed: 25, range: 4, aoe: 0, vert: 1, target: 'koAlly', magic: true, effects: [{ kind: 'revive', pct: 50, hit: mag(0, 180) }] }),
  A({ id: 'rekindleFull', name: 'Full Rekindle', job: 'cleric', jp: 500, desc: 'Revive with full HP.', mp: 20, speed: 10, range: 4, aoe: 0, vert: 1, target: 'koAlly', magic: true, effects: [{ kind: 'revive', pct: 100, hit: mag(0, 160) }] }),
  A({ id: 'vigor', name: 'Vigor', job: 'cleric', jp: 300, desc: 'Grant Regen.', mp: 8, speed: 34, range: 3, aoe: 0, vert: 3, target: 'ally', magic: true, effects: [{ kind: 'addStatus', status: ['regen'], hit: mag(0, 170) }] }),
  A({ id: 'ward', name: 'Ward', job: 'cleric', jp: 70, desc: 'Grant Protect (physical damage -1/3).', mp: 6, speed: 34, range: 3, aoe: 0, vert: 3, target: 'ally', magic: true, effects: [{ kind: 'addStatus', status: ['protect'], hit: mag(0, 200) }] }),
  A({ id: 'aegis', name: 'Aegis', job: 'cleric', jp: 70, desc: 'Grant Shell (magic damage -1/3).', mp: 6, speed: 34, range: 3, aoe: 0, vert: 3, target: 'ally', magic: true, effects: [{ kind: 'addStatus', status: ['shell'], hit: mag(0, 200) }] }),
  A({ id: 'purify', name: 'Purify', job: 'cleric', jp: 280, desc: 'Cure ailments in an area.', mp: 18, speed: 34, range: 3, aoe: 1, vert: 2, target: 'ally', magic: true, effects: [{ kind: 'cure', status: ['poison', 'blind', 'silence', 'frog', 'sleep'] }] }),
  A({ id: 'radiance', name: 'Radiance', job: 'cleric', jp: 600, desc: 'Strike with holy light.', mp: 56, speed: 17, range: 5, aoe: 0, vert: 0, target: 'enemy', magic: true, effects: [{ kind: 'magicDamage', q: 47, element: 'holy' }] }),
  P('reaction', 'regenerator', 'Second Wind', 'cleric', 400, 'Brave% chance to gain Regen when hit.'),
  P('support', 'magicDefUp', 'Spellguard', 'cleric', 400, 'Magic damage taken x2/3.'),
  P('movement', 'moveMpUp', 'Stride Focus', 'cleric', 350, 'Recover 10% MP each time you move.'),

  // ---- Evoker: Evocation ----
  ...([['fire', 'Cinder', 'Blaze', 'Inferno', 'Conflagration'], ['lightning', 'Spark', 'Thunder', 'Stormcall', 'Skyfury'], ['ice', 'Frost', 'Rime', 'Glacier', 'Hailstorm']] as const).flatMap(([el, n1, n2, n3, n4]) => [
    A({ id: `${el}1`, name: n1, job: 'evoker', jp: 50, desc: `Small ${el} damage in an area.`, mp: 6, speed: 25, range: 4, aoe: 1, vert: 1, target: 'enemy', magic: true, effects: [{ kind: 'magicDamage', q: 14, element: el }] }),
    A({ id: `${el}2`, name: n2, job: 'evoker', jp: 200, desc: `Moderate ${el} damage.`, mp: 12, speed: 20, range: 4, aoe: 1, vert: 2, target: 'enemy', magic: true, effects: [{ kind: 'magicDamage', q: 18, element: el }] }),
    A({ id: `${el}3`, name: n3, job: 'evoker', jp: 480, desc: `Heavy ${el} damage.`, mp: 24, speed: 15, range: 4, aoe: 2, vert: 3, target: 'enemy', magic: true, effects: [{ kind: 'magicDamage', q: 24, element: el }] }),
    A({ id: `${el}4`, name: n4, job: 'evoker', jp: 850, desc: `Massive ${el} damage.`, mp: 48, speed: 10, range: 4, aoe: 2, vert: 3, target: 'enemy', magic: true, effects: [{ kind: 'magicDamage', q: 32, element: el }] }),
  ]),
  A({ id: 'venom', name: 'Venom', job: 'evoker', jp: 150, desc: 'Inflict Poison in an area.', mp: 6, speed: 34, range: 4, aoe: 1, vert: 1, target: 'enemy', magic: true, effects: [{ kind: 'addStatus', status: ['poison'], hit: mag(0, 180) }] }),
  A({ id: 'croak', name: 'Croak', job: 'evoker', jp: 500, desc: 'Turn the target into a frog.', mp: 12, speed: 20, range: 3, aoe: 0, vert: 0, target: 'enemy', magic: true, effects: [{ kind: 'addStatus', status: ['frog'], hit: mag(0, 120) }] }),
  A({ id: 'doomword', name: 'Doom Word', job: 'evoker', jp: 600, desc: 'Speak death into the target.', mp: 24, speed: 10, range: 4, aoe: 0, vert: 0, target: 'enemy', magic: true, effects: [{ kind: 'kill', hit: mag(0, 100) }] }),
  A({ id: 'nova', name: 'Nova', job: 'evoker', jp: 900, desc: 'Overwhelming non-elemental blast.', mp: 60, speed: 15, range: 5, aoe: 0, vert: 0, target: 'enemy', magic: true, effects: [{ kind: 'magicDamage', q: 46 }] }),
  P('reaction', 'spellEcho', 'Spell Echo', 'evoker', 800, 'Brave% chance to restore MP equal to damage taken.'),
  P('support', 'magicAtkUp', 'Spellpower', 'evoker', 400, 'Magic damage and healing x4/3.'),

  // ---- Rogue: Pilfer (hit = Speed + Y) ----
  A({ id: 'pilferCoin', name: 'Pilfer Coin', job: 'rogue', jp: 10, desc: 'Lift coin from an adjacent foe (Level x Speed).', range: 1, aoe: 0, vert: 3, target: 'enemy', effects: [{ kind: 'steal', what: 'gil', hit: { base: 'speed', y: 200 } }] }),
  A({ id: 'stealHeart', name: 'Steal Heart', job: 'rogue', jp: 150, desc: 'Charm a foe so it fights for you for a while.', range: 3, aoe: 0, vert: 3, target: 'enemy', effects: [{ kind: 'addStatus', status: ['charm'], hit: { base: 'ma', y: 50 } }] }),
  A({ id: 'liftShield', name: 'Lift Shield', job: 'rogue', jp: 350, desc: 'Steal the target\'s shield.', range: 1, aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'steal', what: 'shield', hit: { base: 'speed', y: 35 } }] }),
  A({ id: 'liftWeapon', name: 'Lift Weapon', job: 'rogue', jp: 600, desc: 'Steal the target\'s weapon.', range: 1, aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'steal', what: 'weapon', hit: { base: 'speed', y: 30 } }] }),
  A({ id: 'liftHelm', name: 'Lift Helm', job: 'rogue', jp: 350, desc: 'Steal the target\'s headgear.', range: 1, aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'steal', what: 'head', hit: { base: 'speed', y: 40 } }] }),
  A({ id: 'liftArmor', name: 'Lift Armor', job: 'rogue', jp: 450, desc: 'Steal the target\'s body armor.', range: 1, aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'steal', what: 'body', hit: { base: 'speed', y: 35 } }] }),
  A({ id: 'liftTrinket', name: 'Lift Trinket', job: 'rogue', jp: 500, desc: 'Steal the target\'s accessory.', range: 1, aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'steal', what: 'acc', hit: { base: 'speed', y: 40 } }] }),
  A({ id: 'stealExp', name: 'Steal Experience', job: 'rogue', jp: 250, desc: 'Take experience from the target.', range: 1, aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'steal', what: 'exp', hit: { base: 'speed', y: 70 } }] }),
  P('reaction', 'coinSnatch', 'Coin Snatch', 'rogue', 200, 'Brave% chance to lift coin from whoever hits you.'),
  P('reaction', 'quickHands', 'Quick Hands', 'rogue', 200, 'Brave% chance to catch thrown objects.'),
  P('support', 'treasureSense', 'Treasure Sense', 'rogue', 200, 'Defeated foes drop extra coin.'),
  P('support', 'poach', 'Poach', 'rogue', 200, 'Monsters you finish off become goods for the Poachers\' Den.'),
  P('movement', 'movePlus2', 'Stride +2', 'rogue', 560, 'Move +2.'),
  P('movement', 'jumpPlus2', 'Leap +2', 'rogue', 500, 'Jump +2.'),

  // ---- Chronomancer: Chronomancy ----
  A({ id: 'accelerate', name: 'Accelerate', job: 'chronomancer', jp: 100, desc: 'Haste: Speed x1.5.', mp: 8, speed: 50, range: 3, aoe: 0, vert: 3, target: 'ally', magic: true, effects: [{ kind: 'addStatus', status: ['haste'], hit: mag(0, 180) }] }),
  A({ id: 'massAccelerate', name: 'Mass Accelerate', job: 'chronomancer', jp: 550, desc: 'Haste in an area.', mp: 30, speed: 15, range: 3, aoe: 1, vert: 3, target: 'ally', magic: true, effects: [{ kind: 'addStatus', status: ['haste'], hit: mag(0, 240) }] }),
  A({ id: 'decelerate', name: 'Decelerate', job: 'chronomancer', jp: 80, desc: 'Slow: Speed x0.5.', mp: 8, speed: 50, range: 3, aoe: 0, vert: 3, target: 'enemy', magic: true, effects: [{ kind: 'addStatus', status: ['slow'], hit: mag(0, 180) }] }),
  A({ id: 'massDecelerate', name: 'Mass Decelerate', job: 'chronomancer', jp: 520, desc: 'Slow in an area.', mp: 30, speed: 15, range: 3, aoe: 1, vert: 3, target: 'enemy', magic: true, effects: [{ kind: 'addStatus', status: ['slow'], hit: mag(0, 240) }] }),
  A({ id: 'stasis', name: 'Stasis', job: 'chronomancer', jp: 330, desc: 'Stop the target\'s time.', mp: 14, speed: 15, range: 3, aoe: 0, vert: 3, target: 'enemy', magic: true, effects: [{ kind: 'addStatus', status: ['stop'], hit: mag(0, 110) }] }),
  A({ id: 'anchor', name: 'Anchor', job: 'chronomancer', jp: 100, desc: 'Immobilize foes in an area.', mp: 10, speed: 34, range: 3, aoe: 1, vert: 3, target: 'enemy', magic: true, effects: [{ kind: 'addStatus', status: ['immobilize'], hit: mag(0, 190) }] }),
  A({ id: 'levitate', name: 'Levitate', job: 'chronomancer', jp: 200, desc: 'Float: immune to earth.', mp: 8, speed: 50, range: 4, aoe: 1, vert: 3, target: 'ally', magic: true, effects: [{ kind: 'addStatus', status: ['float'], hit: mag(0, 140) }] }),
  A({ id: 'mirrorward', name: 'Mirrorward', job: 'chronomancer', jp: 300, desc: 'Reflect: bounce single-target spells.', mp: 12, speed: 50, range: 4, aoe: 0, vert: 3, target: 'ally', magic: true, effects: [{ kind: 'addStatus', status: ['reflect'], hit: mag(0, 180) }] }),
  A({ id: 'hastenTurn', name: 'Hasten Turn', job: 'chronomancer', jp: 900, desc: 'The target takes the next turn.', mp: 24, speed: 25, range: 4, aoe: 0, vert: 3, target: 'ally', magic: true, excludeSelf: true, effects: [{ kind: 'setCt', value: 100, hit: mag(0, 140) }] }),
  A({ id: 'gravityWell', name: 'Gravity Well', job: 'chronomancer', jp: 250, desc: 'Damage equal to 1/4 of max HP.', mp: 24, speed: 17, range: 4, aoe: 1, vert: 3, target: 'enemy', magic: true, effects: [{ kind: 'drain', stat: 'hp', pct: -25, hit: mag(0, 190) }] }),
  A({ id: 'crushingGravity', name: 'Crushing Gravity', job: 'chronomancer', jp: 550, desc: 'Damage equal to 1/2 of max HP in a wide area.', mp: 50, speed: 9, range: 4, aoe: 2, vert: 3, target: 'enemy', magic: true, effects: [{ kind: 'drain', stat: 'hp', pct: -50, hit: mag(0, 120) }] }),
  A({ id: 'starfall', name: 'Starfall', job: 'chronomancer', jp: 1500, desc: 'Call down stars in a huge area.', mp: 70, speed: 10, range: 4, aoe: 3, vert: 3, target: 'enemy', magic: true, effects: [{ kind: 'magicDamage', q: 60 }] }),
  P('reaction', 'criticalQuick', 'Last Instant', 'chronomancer', 800, 'Brave% chance to act immediately when HP falls critical.'),
  P('reaction', 'mpSwitch', 'Mana Shield', 'chronomancer', 400, 'Brave% chance to take damage to MP instead of HP.'),
  P('support', 'shortCharge', 'Quick Cast', 'chronomancer', 800, 'Charge times halved.'),
  P('movement', 'teleport', 'Blink', 'chronomancer', 600, 'Ignore terrain, height and units when moving.'),
  P('movement', 'floatMove', 'Hover', 'chronomancer', 540, 'Permanent Float.'),

  // ---- Seer: Omens (Faith-based status magic) ----
  A({ id: 'veilSight', name: 'Veil Sight', job: 'seer', jp: 100, desc: 'Blind in an area.', mp: 4, speed: 50, range: 4, aoe: 1, vert: 1, target: 'enemy', magic: true, effects: [{ kind: 'addStatus', status: ['blind'], hit: mag(0, 200) }] }),
  A({ id: 'siphonMind', name: 'Siphon Mind', job: 'seer', jp: 200, desc: 'Drain 1/3 of max MP.', mp: 2, speed: 50, range: 4, aoe: 0, vert: 3, target: 'enemy', magic: true, effects: [{ kind: 'drain', stat: 'mp', pct: 33, hit: mag(0, 160) }] }),
  A({ id: 'siphonLife', name: 'Siphon Life', job: 'seer', jp: 350, desc: 'Drain 1/4 of max HP.', mp: 16, speed: 50, range: 4, aoe: 0, vert: 3, target: 'enemy', magic: true, effects: [{ kind: 'drain', stat: 'hp', pct: 25, hit: mag(0, 160) }] }),
  A({ id: 'kindleFaith', name: 'Kindle Faith', job: 'seer', jp: 400, desc: 'Devout: treat Faith as 100.', mp: 6, speed: 25, range: 4, aoe: 0, vert: 3, target: 'any', magic: true, effects: [{ kind: 'addStatus', status: ['devout'], hit: mag(0, 150) }] }),
  A({ id: 'seedDoubt', name: 'Seed Doubt', job: 'seer', jp: 400, desc: 'Atheist: treat Faith as 0.', mp: 6, speed: 25, range: 4, aoe: 0, vert: 3, target: 'any', magic: true, effects: [{ kind: 'addStatus', status: ['atheist'], hit: mag(0, 150) }] }),
  A({ id: 'hush', name: 'Hush', job: 'seer', jp: 170, desc: 'Silence in an area.', mp: 16, speed: 34, range: 4, aoe: 1, vert: 1, target: 'enemy', magic: true, effects: [{ kind: 'addStatus', status: ['silence'], hit: mag(0, 180) }] }),
  A({ id: 'frenzy', name: 'Frenzy', job: 'seer', jp: 400, desc: 'Berserk: attacks wildly with more power.', mp: 16, speed: 20, range: 4, aoe: 0, vert: 3, target: 'enemy', magic: true, effects: [{ kind: 'addStatus', status: ['berserk'], hit: mag(0, 130) }] }),
  A({ id: 'foxWhisper', name: 'Fox Whisper', job: 'seer', jp: 200, desc: 'Lower Brave by 30.', mp: 20, speed: 20, range: 4, aoe: 0, vert: 3, target: 'enemy', magic: true, effects: [{ kind: 'buff', stat: 'brave', amount: -30, hit: mag(0, 140) }] }),
  A({ id: 'bewilder', name: 'Bewilder', job: 'seer', jp: 400, desc: 'Confuse the target.', mp: 20, speed: 20, range: 4, aoe: 0, vert: 3, target: 'enemy', magic: true, effects: [{ kind: 'addStatus', status: ['confuse'], hit: mag(0, 130) }] }),
  A({ id: 'unravel', name: 'Unravel', job: 'seer', jp: 700, desc: 'Strip helpful statuses.', mp: 34, speed: 34, range: 4, aoe: 0, vert: 3, target: 'enemy', magic: true, effects: [{ kind: 'cure', status: ['regen', 'protect', 'shell', 'haste', 'float', 'reflect', 'reraise', 'devout'] }] }),
  A({ id: 'bind', name: 'Bind', job: 'seer', jp: 100, desc: 'Disable: cannot act.', mp: 10, speed: 20, range: 4, aoe: 1, vert: 1, target: 'enemy', magic: true, effects: [{ kind: 'addStatus', status: ['disable'], hit: mag(0, 185) }] }),
  A({ id: 'slumber', name: 'Slumber', job: 'seer', jp: 350, desc: 'Sleep in an area.', mp: 24, speed: 17, range: 4, aoe: 1, vert: 1, target: 'enemy', magic: true, effects: [{ kind: 'addStatus', status: ['sleep'], hit: mag(0, 175) }] }),
  A({ id: 'stoneGaze', name: 'Stone Gaze', job: 'seer', jp: 580, desc: 'Turn the target to stone.', mp: 16, speed: 10, range: 4, aoe: 0, vert: 3, target: 'enemy', magic: true, effects: [{ kind: 'addStatus', status: ['petrify'], hit: mag(0, 120) }] }),
  P('reaction', 'absorbMp', 'Mana Siphon', 'seer', 250, 'Gain the MP of spells that hit you.'),
  P('support', 'defenseUp', 'Bulwark', 'seer', 400, 'Physical damage taken x2/3.'),

  // ---- Envoy: Parley (hit = MA + Y, no Faith) ----
  A({ id: 'invite', name: 'Invite', job: 'envoy', jp: 100, desc: 'Persuade a foe to join the company.', range: 3, aoe: 0, vert: 3, target: 'enemy', effects: [{ kind: 'invite', hit: { base: 'ma', y: 20 } }] }),
  A({ id: 'cajole', name: 'Cajole', job: 'envoy', jp: 100, desc: 'Reset the target\'s CT to 0.', range: 3, aoe: 0, vert: 3, target: 'enemy', effects: [{ kind: 'setCt', value: 0, hit: { base: 'ma', y: 30 } }] }),
  A({ id: 'flatter', name: 'Flatter', job: 'envoy', jp: 200, desc: 'Brave +4.', range: 3, aoe: 0, vert: 3, target: 'any', effects: [{ kind: 'buff', stat: 'brave', amount: 4, hit: { base: 'ma', y: 50 } }] }),
  A({ id: 'intimidate', name: 'Intimidate', job: 'envoy', jp: 200, desc: 'Brave -20.', range: 3, aoe: 0, vert: 3, target: 'any', effects: [{ kind: 'buff', stat: 'brave', amount: -20, hit: { base: 'ma', y: 90 } }] }),
  A({ id: 'exhort', name: 'Exhort', job: 'envoy', jp: 200, desc: 'Faith +4.', range: 3, aoe: 0, vert: 3, target: 'any', effects: [{ kind: 'buff', stat: 'faith', amount: 4, hit: { base: 'ma', y: 50 } }] }),
  A({ id: 'disenchant', name: 'Disenchant', job: 'envoy', jp: 200, desc: 'Faith -20.', range: 3, aoe: 0, vert: 3, target: 'any', effects: [{ kind: 'buff', stat: 'faith', amount: -20, hit: { base: 'ma', y: 90 } }] }),
  A({ id: 'condemn', name: 'Condemn', job: 'envoy', jp: 500, desc: 'Doom: falls in 3 turns.', range: 3, aoe: 0, vert: 3, target: 'enemy', effects: [{ kind: 'addStatus', status: ['doom'], hit: { base: 'ma', y: 30 } }] }),
  A({ id: 'bargain', name: 'Bargain', job: 'envoy', jp: 100, desc: 'Talk the target out of some coin.', range: 3, aoe: 0, vert: 3, target: 'enemy', effects: [{ kind: 'steal', what: 'gil', hit: { base: 'ma', y: 90 } }] }),
  A({ id: 'provoke', name: 'Provoke', job: 'envoy', jp: 300, desc: 'Berserk the target.', range: 3, aoe: 0, vert: 3, target: 'enemy', effects: [{ kind: 'addStatus', status: ['berserk'], hit: { base: 'ma', y: 40 } }] }),
  A({ id: 'lullaby', name: 'Lullaby', job: 'envoy', jp: 300, desc: 'Sleep in an area.', range: 3, aoe: 1, vert: 2, target: 'enemy', effects: [{ kind: 'addStatus', status: ['sleep'], hit: { base: 'ma', y: 40 } }] }),
  P('reaction', 'fingerGuard', 'Firm Grip', 'envoy', 300, 'Brave% chance to foil theft and persuasion.'),
  P('support', 'equipGun', 'Firearm Training', 'envoy', 750, 'Equip guns in any job.'),
  P('support', 'beastTongue', 'Beast Tongue', 'envoy', 100, 'Speak with monsters: Parley works on beasts.'),
  P('support', 'tame', 'Tame', 'envoy', 450, 'Invite works on monsters.'),
  P('support', 'beastmaster', 'Beastmaster', 'envoy', 200, 'Adjacent allied monsters may use their beast skill.'),

  // ---- Conjurer: Conjure (summons only touch foes, or only allies) ----
  ...([
    ['lanternSprite', 'Lantern Sprite', 110, 8, 34, 'heal', 12, 2, 'none', 'Heal allies in a wide area.'],
    ['frostmaiden', 'Frostmaiden', 200, 24, 25, 'dmg', 24, 2, 'ice', 'Ice damage to foes in a wide area.'],
    ['thunderhorn', 'Thunderhorn', 200, 24, 25, 'dmg', 24, 2, 'lightning', 'Lightning damage to foes in a wide area.'],
    ['cinderDjinn', 'Cinder Djinn', 200, 24, 25, 'dmg', 24, 2, 'fire', 'Fire damage to foes in a wide area.'],
    ['earthshaker', 'Earthshaker', 220, 30, 20, 'dmg', 28, 2, 'earth', 'Earth damage to foes in a wide area.'],
    ['tidecoil', 'Tidecoil', 850, 48, 10, 'dmg', 38, 3, 'water', 'Water damage to foes in a huge area.'],
    ['magmaNewt', 'Magma Newt', 820, 48, 9, 'dmg', 44, 2, 'fire', 'Searing fire damage to foes.'],
    ['paleHuntsman', 'Pale Huntsman', 900, 50, 9, 'dmg', 40, 3, 'none', 'Spectral rider strikes all foes in a huge area.'],
    ['titanEye', 'Titan Eye', 1000, 62, 9, 'dmg', 50, 3, 'none', 'Crushing gaze over a huge area.'],
    ['dreadWyrm', 'Dread Wyrm', 1200, 60, 10, 'dmg', 46, 3, 'none', 'The old wyrm\'s breath scorches all foes.'],
    ['dawnFae', 'Dawn Fae', 400, 28, 25, 'heal', 24, 2, 'none', 'Strong healing for allies.'],
  ] as const).map(([id, name, jp, mp, sp, kind, q, aoe, el, desc]) => A({
    id, name, job: 'conjurer', jp, desc, mp, speed: sp, range: 4, aoe, vert: 3, target: kind === 'heal' ? 'ally' : 'enemy', magic: true,
    smart: kind === 'heal' ? 'allies' : 'foes', effects: [kind === 'heal' ? { kind: 'magicHeal', q } : { kind: 'magicDamage', q, element: el }],
  })),
  A({ id: 'stoneWarden', name: 'Stone Warden', job: 'conjurer', jp: 500, desc: 'Protect all allies in a wide area.', mp: 40, speed: 34, range: 4, aoe: 2, vert: 3, target: 'ally', magic: true, smart: 'allies', effects: [{ kind: 'addStatus', status: ['protect'], hit: { base: 'flat', y: 100 } }] }),
  A({ id: 'gemFox', name: 'Gem Fox', job: 'conjurer', jp: 350, desc: 'Reflect on allies in an area.', mp: 30, speed: 25, range: 4, aoe: 2, vert: 3, target: 'ally', magic: true, smart: 'allies', effects: [{ kind: 'addStatus', status: ['reflect'], hit: mag(0, 150) }] }),
  A({ id: 'hushSylph', name: 'Hush Sylph', job: 'conjurer', jp: 400, desc: 'Silence foes in an area.', mp: 26, speed: 20, range: 4, aoe: 2, vert: 3, target: 'enemy', magic: true, smart: 'foes', effects: [{ kind: 'addStatus', status: ['silence'], hit: mag(0, 150) }] }),
  A({ id: 'graveLord', name: 'Grave Lord', job: 'conjurer', jp: 600, desc: 'Drain half the max HP of foes in an area.', mp: 40, speed: 10, range: 4, aoe: 2, vert: 3, target: 'enemy', magic: true, smart: 'foes', effects: [{ kind: 'drain', stat: 'hp', pct: -50, hit: mag(0, 160) }] }),
  P('support', 'halfMp', 'Thrift', 'conjurer', 1000, 'MP costs halved.'),

  // ---- Wayshaper: Terrain (works off the target tile's ground) ----
  ...([
    ['thornwhip', 'Thornwhip', ['grass'], 'stop', 'earth', 'Vines from grass: may Stop.'],
    ['shearwind', 'Shearwind', ['grass'], 'disable', 'wind', 'Cutting wind over grass: may Disable.'],
    ['gale', 'Gale', ['grass', 'soil'], 'slow', 'wind', 'A gust off open ground: may Slow.'],
    ['sinkhole', 'Sinkhole', ['soil', 'sand'], 'immobilize', 'earth', 'Ground gives way: may Immobilize.'],
    ['tremor', 'Tremor', ['stone', 'soil'], 'confuse', 'earth', 'Local quake: may Confuse.'],
    ['stoneShape', 'Stone Shape', ['stone'], 'petrify', 'earth', 'Rock grips the target: may Petrify.'],
    ['gritStorm', 'Grit Storm', ['sand'], 'blind', 'wind', 'Whipped sand: may Blind.'],
    ['mire', 'Mire', ['sand', 'swamp'], 'doom', 'water', 'Sucking sand: may Doom.'],
    ['torrent', 'Torrent', ['water'], 'frog', 'water', 'A water surge: may Frog.'],
    ['whiteout', 'Whiteout', ['snow'], 'silence', 'ice', 'Blinding snow: may Silence.'],
  ] as const).map(([id, name, terrain, status, el, desc]) => A({
    id, name, job: 'wayshaper', jp: 150, desc: `${desc} Damage (PA+2)/2 x MA.`, range: 5, aoe: 1, vert: 1, target: 'enemy', terrain: [...terrain],
    effects: [{ kind: 'physical', formula: 'elemental', element: el }, { kind: 'addStatus', status: [status], hit: { base: 'flat', y: 25 } }],
  })),
  P('reaction', 'counterFlood', 'Earthen Reply', 'wayshaper', 300, 'Brave% chance to answer an attack with a Terrain strike.'),
  P('support', 'attackUp', 'Might', 'wayshaper', 400, 'Physical damage dealt x4/3.'),
  P('movement', 'anyGround', 'Surefoot', 'wayshaper', 220, 'Ignore terrain penalties.'),

  // ---- Skylancer: Leap (range upgrades are learned separately) ----
  A({ id: 'leap', name: 'Leap', job: 'skylancer', jp: 0, hidden: true, desc: 'Leap off the field and crash down later. Range and height from learned Reach/Height.', range: 1, aoe: 0, vert: 1, target: 'enemy', leap: true, effects: [{ kind: 'physical', formula: 'leap' }] }),
  ...([[2, 150], [3, 350], [4, 550], [5, 800], [8, 1100]] as const).map(([r, jp]) => A({ id: `leapReach${r}`, name: `Reach ${r}`, job: 'skylancer', jp, hidden: true, desc: `Leap horizontal range ${r}.`, range: r, aoe: 0, vert: 0, target: 'enemy', effects: [] })),
  ...([[2, 100], [3, 250], [4, 400], [5, 550], [6, 800], [7, 1000], [8, 1200]] as const).map(([v, jp]) => A({ id: `leapHeight${v}`, name: `Height ${v}`, job: 'skylancer', jp, hidden: true, desc: `Leap vertical reach ${v}.`, range: 0, aoe: 0, vert: v, target: 'enemy', effects: [] })),
  P('reaction', 'dragonSpirit', 'Wyrm Spirit', 'skylancer', 560, 'Brave% chance to gain Reraise when hit.'),
  P('support', 'equipSpear', 'Polearm Training', 'skylancer', 400, 'Equip polearms in any job.'),
  P('movement', 'ignoreHeight', 'Skystep', 'skylancer', 700, 'Ignore height when moving.'),

  // ---- Bladesworn: Unsheathe (MA x Q, no Faith, centered on self) ----
  ...([
    ['crimsonOath', 'Crimson Oath', 100, 'dmg', 8, 'Spirit strike on nearby foes.'],
    ['ironVow', 'Iron Vow', 180, 'dmg', 12, 'Heavier strike on nearby foes.'],
    ['gravetide', 'Gravetide', 260, 'mp', 16, 'Cut the MP of nearby foes.'],
    ['mercyEdge', 'Mercy Edge', 340, 'heal', 20, 'Heal nearby allies.'],
    ['cloudcleaver', 'Cloudcleaver', 420, 'slow', 20, 'Damage and may Slow nearby foes.'],
    ['twinWard', 'Twin Ward', 500, 'ward', 0, 'Protect and Shell on nearby allies.'],
    ['wailingBlade', 'Wailing Blade', 580, 'confuse', 24, 'Damage and may Confuse nearby foes.'],
    ['longReach', 'Long Reach', 660, 'dmg', 28, 'A cut that travels far (range 4).'],
    ['dawnbringer', 'Dawnbringer', 740, 'haste', 0, 'Regen and Haste on nearby allies.'],
    ['finalVerdict', 'Final Verdict', 820, 'dmg', 40, 'The great blade\'s judgement.'],
  ] as const).map(([id, name, jp, kind, q, desc]) => {
    const allies = kind === 'heal' || kind === 'ward' || kind === 'haste';
    const effects: Effect[] =
      kind === 'dmg' ? [{ kind: 'magicDamage', q, nofaith: true }] :
      kind === 'mp' ? [{ kind: 'drain', stat: 'mp', pct: -q, hit: { base: 'flat', y: 100 } }] :
      kind === 'heal' ? [{ kind: 'magicHeal', q, nofaith: true }] :
      kind === 'slow' ? [{ kind: 'magicDamage', q, nofaith: true }, { kind: 'addStatus', status: ['slow'], hit: { base: 'flat', y: 50 } }] :
      kind === 'confuse' ? [{ kind: 'magicDamage', q, nofaith: true }, { kind: 'addStatus', status: ['confuse'], hit: { base: 'flat', y: 50 } }] :
      kind === 'ward' ? [{ kind: 'addStatus', status: ['protect', 'shell'], hit: { base: 'flat', y: 100 } }] :
      [{ kind: 'addStatus', status: ['regen', 'haste'], hit: { base: 'flat', y: 100 } }];
    const needs = { crimsonOath: 'katCrimson', ironVow: 'katIron', gravetide: 'katGrave', mercyEdge: 'katMercy', cloudcleaver: 'katCloud', twinWard: 'katTwin', wailingBlade: 'katWail', longReach: 'katLong', dawnbringer: 'katDawn', finalVerdict: 'katVerdict' }[id];
    return A({ id, name, job: 'bladesworn', jp, needs, desc: `${desc} Needs the blade in the pack; it may shatter.`, range: id === 'longReach' ? 4 : 0, aoe: id === 'longReach' ? 1 : 2, vert: 3, target: allies ? 'ally' : 'enemy', smart: allies ? 'allies' : 'foes', effects });
  }),
  P('reaction', 'catchBlade', 'Catch Blade', 'bladesworn', 700, 'Brave% chance to catch melee attacks barehanded.'),
  P('support', 'twoHands', 'Two-Handed Grip', 'bladesworn', 900, 'Without a shield, weapon power doubles.'),
  P('movement', 'waterStride', 'Water Stride', 'bladesworn', 300, 'Walk on water.'),

  // ---- Shadowblade: Hurl (Speed x WP of the thrown item, range = Move) ----
  ...([
    ['hurlStar', 'Hurl Star', 'shuriken', 4, 50, 'none'], ['hurlFangstar', 'Hurl Fangstar', 'fangstar', 7, 100, 'none'], ['hurlMoonstar', 'Hurl Moonstar', 'moonstar', 10, 200, 'none'],
    ['hurlFirebomb', 'Hurl Firebomb', 'firebomb', 8, 70, 'fire'], ['hurlFrostbomb', 'Hurl Frostbomb', 'frostbomb', 8, 70, 'ice'], ['hurlStormbomb', 'Hurl Stormbomb', 'stormbomb', 8, 70, 'lightning'],
  ] as const).map(([id, name, item, wp, jp, el]) => A({ id, name, job: 'shadowblade', jp, desc: `Throw a ${name.slice(5)} (WP ${wp}) up to Move tiles away.`, item, range: 'move', aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'physical', formula: 'throw', wp, element: el }] })),
  ...([['hurlDagger', 'Hurl Knife', 'dagger', 100], ['hurlSword', 'Hurl Sword', 'sword', 100], ['hurlNinja', 'Hurl Shadow Blade', 'ninjaBlade', 100], ['hurlKatana', 'Hurl Katana', 'katana', 100],
       ['hurlAxe', 'Hurl Axe', 'axe', 120], ['hurlFlail', 'Hurl Flail', 'flail', 100], ['hurlSpear', 'Hurl Polearm', 'polearm', 100], ['hurlPole', 'Hurl Pole', 'pole', 100],
       ['hurlKnightSword', 'Hurl Greatsword', 'knightSword', 100], ['hurlBook', 'Hurl Tome', 'book', 100]] as const)
    .map(([id, name, cat, jp]) => A({ id, name, job: 'shadowblade', jp, desc: `Throw the strongest ${cat} in the pack (Speed x WP) up to Move tiles away.`, throwCat: cat, range: 'move', aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'physical', formula: 'throw' }] })),
  P('reaction', 'abandon', 'Vanish Step', 'shadowblade', 200, 'Evasion doubled.'),
  P('support', 'twoSwords', 'Twin Fangs', 'shadowblade', 900, 'Attack strikes twice.'),

  // ---- Numerist: Reckoning (pick a gauge and a factor, then any learned spell) ----
  ...([['gaugeCt', 'Gauge: Charge', 250], ['gaugeLevel', 'Gauge: Level', 350], ['gaugeExp', 'Gauge: Experience', 200], ['gaugeHeight', 'Gauge: Height', 250],
       ['factorPrime', 'Factor: Prime', 300], ['factor5', 'Factor: 5', 200], ['factor4', 'Factor: 4', 400], ['factor3', 'Factor: 3', 600]] as const)
    .map(([id, name, jp]) => A({ id, name, job: 'numerist', jp, hidden: true, desc: id.startsWith('gauge') ? 'A stat Reckoning can test.' : 'A divisor Reckoning can test.', range: 0, aoe: 0, vert: 0, target: 'any', effects: [] })),
  P('reaction', 'damageSplit', 'Even Split', 'numerist', 300, 'Brave% chance to halve damage and return the rest.'),
  P('support', 'expBoost', 'EXP Boost', 'numerist', 350, 'EXP earned x1.5.'),
  P('movement', 'movePlus3', 'Stride +3', 'numerist', 1000, 'Move +3.'),

  // ---- Troubadour: Ballad (map-wide, repeats until the singer's next turn) ----
  A({ id: 'lifeBallad', name: 'Ballad of Life', job: 'troubadour', jp: 100, desc: 'Allies recover HP (MA x3) each verse.', speed: 17, range: 0, aoe: 0, vert: 0, target: 'ally', smart: 'allies', mapWide: true, repeat: true, effects: [{ kind: 'magicHeal', q: 3, nofaith: true }] }),
  A({ id: 'manaBallad', name: 'Ballad of Mana', job: 'troubadour', jp: 100, desc: 'Allies recover MP each verse.', speed: 17, range: 0, aoe: 0, vert: 0, target: 'ally', smart: 'allies', mapWide: true, repeat: true, effects: [{ kind: 'item', mp: 10 }] }),
  A({ id: 'swiftBallad', name: 'Swift Refrain', job: 'troubadour', jp: 100, desc: '50%: allies Speed +1 each verse.', speed: 17, range: 0, aoe: 0, vert: 0, target: 'ally', smart: 'allies', mapWide: true, repeat: true, effects: [{ kind: 'buff', stat: 'speed', amount: 1, hit: { base: 'flat', y: 50 } }] }),
  A({ id: 'warBallad', name: 'War Chant', job: 'troubadour', jp: 100, desc: '50%: allies PA +1 each verse.', speed: 17, range: 0, aoe: 0, vert: 0, target: 'ally', smart: 'allies', mapWide: true, repeat: true, effects: [{ kind: 'buff', stat: 'pa', amount: 1, hit: { base: 'flat', y: 50 } }] }),
  A({ id: 'arcaneBallad', name: 'Arcane Air', job: 'troubadour', jp: 100, desc: '50%: allies MA +1 each verse.', speed: 17, range: 0, aoe: 0, vert: 0, target: 'ally', smart: 'allies', mapWide: true, repeat: true, effects: [{ kind: 'buff', stat: 'ma', amount: 1, hit: { base: 'flat', y: 50 } }] }),
  A({ id: 'namelessBallad', name: 'Wordless Hymn', job: 'troubadour', jp: 100, desc: 'Allies may gain a random blessing.', speed: 10, range: 0, aoe: 0, vert: 0, target: 'ally', smart: 'allies', mapWide: true, repeat: true, effects: [{ kind: 'randomStatus', pool: ['reraise', 'regen', 'protect', 'shell', 'haste'], hit: { base: 'flat', y: 50 } }] }),
  P('reaction', 'maSave', 'Muse\'s Spark', 'troubadour', 450, 'Brave% chance to gain MA +1 when hit.'),
  P('movement', 'fly', 'Wingstep', 'troubadour', 1200, 'Fly over units and any height.'),

  // ---- Dervish: Dance (map-wide on foes, repeats) ----
  A({ id: 'hexDance', name: 'Hex Dance', job: 'dervish', jp: 100, desc: 'Foes lose MP each measure.', speed: 17, range: 0, aoe: 0, vert: 0, target: 'enemy', smart: 'foes', mapWide: true, repeat: true, effects: [{ kind: 'drain', stat: 'mp', pct: -10, hit: { base: 'flat', y: 100 } }] }),
  A({ id: 'bladeDance', name: 'Blade Dance', job: 'dervish', jp: 100, desc: 'Foes take damage each measure.', speed: 17, range: 0, aoe: 0, vert: 0, target: 'enemy', smart: 'foes', mapWide: true, repeat: true, effects: [{ kind: 'drain', stat: 'hp', pct: -8, hit: { base: 'flat', y: 100 } }] }),
  A({ id: 'leadenDance', name: 'Leaden Steps', job: 'dervish', jp: 100, desc: '50%: foes Speed -1.', speed: 17, range: 0, aoe: 0, vert: 0, target: 'enemy', smart: 'foes', mapWide: true, repeat: true, effects: [{ kind: 'buff', stat: 'speed', amount: -1, hit: { base: 'flat', y: 50 } }] }),
  A({ id: 'wiltDance', name: 'Wilting Reel', job: 'dervish', jp: 100, desc: '50%: foes PA -1.', speed: 17, range: 0, aoe: 0, vert: 0, target: 'enemy', smart: 'foes', mapWide: true, repeat: true, effects: [{ kind: 'buff', stat: 'pa', amount: -1, hit: { base: 'flat', y: 50 } }] }),
  A({ id: 'dullDance', name: 'Dulling Waltz', job: 'dervish', jp: 100, desc: '50%: foes MA -1.', speed: 17, range: 0, aoe: 0, vert: 0, target: 'enemy', smart: 'foes', mapWide: true, repeat: true, effects: [{ kind: 'buff', stat: 'ma', amount: -1, hit: { base: 'flat', y: 50 } }] }),
  A({ id: 'namelessDance', name: 'Wordless Dance', job: 'dervish', jp: 100, desc: 'Foes may suffer a random ailment.', speed: 10, range: 0, aoe: 0, vert: 0, target: 'enemy', smart: 'foes', mapWide: true, repeat: true, effects: [{ kind: 'randomStatus', pool: ['blind', 'silence', 'confuse', 'frog', 'slow', 'stop', 'sleep', 'berserk'], hit: { base: 'flat', y: 50 } }] }),
  A({ id: 'lastDance', name: 'Final Step', job: 'dervish', jp: 900, desc: 'Foes\' CT drops to 0.', speed: 6, range: 0, aoe: 0, vert: 0, target: 'enemy', smart: 'foes', mapWide: true, effects: [{ kind: 'setCt', value: 0, hit: { base: 'flat', y: 34 } }] }),
  P('reaction', 'paSave', 'Adrenaline', 'dervish', 450, 'Brave% chance to gain PA +1 when hit.'),
  P('movement', 'flyDancer', 'Wingstep', 'dervish', 1200, 'Fly over units and any height.'),

  // Oathknight (story-only): weapon damage at range, each art with a binding effect.
  A({ id: 'stillwardEdge', name: 'Stillward Edge', job: 'oathknight', jp: 0, desc: 'Weapon damage in a small area; may Stop.', range: 2, aoe: 1, vert: 2, target: 'enemy', effects: [{ kind: 'physical', formula: 'weapon' }, { kind: 'addStatus', status: ['stop'], hit: { base: 'flat', y: 40 } }] }),
  A({ id: 'verdictBlade', name: 'Verdict Blade', job: 'oathknight', jp: 0, desc: 'Weapon damage; may lay a Doom count.', range: 3, aoe: 0, vert: 3, target: 'enemy', effects: [{ kind: 'physical', formula: 'weapon' }, { kind: 'addStatus', status: ['doom'], hit: { base: 'flat', y: 40 } }] }),
  A({ id: 'sunderVow', name: 'Sundered Vow', job: 'oathknight', jp: 0, desc: 'Weapon damage; may fell the target outright.', range: 3, aoe: 0, vert: 3, target: 'enemy', effects: [{ kind: 'physical', formula: 'weapon' }, { kind: 'kill', hit: { base: 'flat', y: 20 } }] }),
  A({ id: 'stormOath', name: 'Storm Oath', job: 'oathknight', jp: 0, desc: 'Lightning weapon damage in a small area; may Silence.', range: 2, aoe: 1, vert: 2, target: 'enemy', effects: [{ kind: 'physical', formula: 'weapon', element: 'lightning' }, { kind: 'addStatus', status: ['silence'], hit: { base: 'flat', y: 40 } }] }),
  A({ id: 'dawnbreak', name: 'Dawnbreak', job: 'oathknight', jp: 0, desc: 'Holy weapon damage in a wide reach; may Confuse.', range: 4, aoe: 1, vert: 3, target: 'enemy', effects: [{ kind: 'physical', formula: 'weapon', element: 'holy' }, { kind: 'addStatus', status: ['confuse'], hit: { base: 'flat', y: 40 } }] }),
];

ABILITIES.push(...MONSTER_ABILITIES);

export const ABILITY = Object.fromEntries(ABILITIES.map((a) => [a.id, a])) as Record<string, Ability>;
export const actionsOf = (job: string) => ABILITIES.filter((a): a is ActionAbility => a.job === job && a.kind === 'action');
export const ticksFor = (a: ActionAbility) => (a.speed ? Math.ceil(100 / a.speed) : 0);

/** Starting inventory for a new company (consumables and spare gear). */
export const STARTING_PACK: Record<string, number> = { tonic: 8, strongTonic: 2, manaDraught: 3, antivenom: 3, clearsight: 2, voiceLeaf: 2, emberFeather: 3, cureAll: 1, shuriken: 6, firebomb: 2, longSword: 1, bucklerS: 1, oakStaff: 1, plainRod: 1 };
export { ITEM_NAME } from './items';
