/**
 * Ability data. Action abilities are described by targeting fields plus a
 * list of effects the engine resolves (src/engine/effects.ts). JP costs,
 * MP, charge speed, range, area and formula constants mirror the reference
 * game (mapping in docs/JOBS.md); names are original.
 */
export type StatusId = 'poison' | 'regen' | 'protect' | 'shell' | 'haste' | 'slow' | 'stop' | 'blind' | 'silence' | 'frog' | 'doom' | 'sleep' | 'charging';
export type Element = 'fire' | 'ice' | 'lightning' | 'holy' | 'earth' | 'none';

export type Effect =
  | { kind: 'magicDamage'; q: number; element?: Element }
  | { kind: 'magicHeal'; q: number }
  | { kind: 'physical'; formula: 'weapon' | 'dash' | 'stone' | 'spin' | 'repeat' | 'wave' | 'earth'; bonusPa?: number }
  | { kind: 'addStatus'; status: StatusId[]; hit: HitSpec }
  | { kind: 'cure'; status: StatusId[] }
  | { kind: 'item'; hp?: number; mp?: number; full?: boolean }
  | { kind: 'revive'; pct: number; hit?: HitSpec; random?: boolean }
  | { kind: 'buff'; stat: 'pa' | 'ma' | 'speed' | 'brave' | 'faith'; amount: number; hit?: HitSpec }
  | { kind: 'mpDamage'; pct: number; hit: HitSpec }
  | { kind: 'kill'; hit: HitSpec }
  | { kind: 'chakra' };

/** Hit% = (base stat + y) [x faith/100 for caster and target when faith] [x zodiac]. */
export interface HitSpec { base: 'ma' | 'pa'; y: number; faith?: boolean }

export type TargetKind = 'enemy' | 'ally' | 'any' | 'self' | 'koAlly';

export interface ActionAbility {
  id: string; name: string; job: string; kind: 'action'; jp: number; desc: string;
  mp?: number;
  /** Charge speed; ticks to resolve = ceil(100 / speed). Omitted = instant. */
  speed?: number;
  /** Range in tiles; 'weapon' uses the equipped weapon's range; 0 = self. */
  range: number | 'weapon';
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
  P('reaction', 'parry', 'Parry', 'vanguard', 200, 'Adds weapon evasion (+20%) against front and side attacks.'),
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
];

export const ABILITY = Object.fromEntries(ABILITIES.map((a) => [a.id, a])) as Record<string, Ability>;
export const actionsOf = (job: string) => ABILITIES.filter((a): a is ActionAbility => a.job === job && a.kind === 'action');
export const ticksFor = (a: ActionAbility) => (a.speed ? Math.ceil(100 / a.speed) : 0);

/** Starting pack for a new company. */
export const ITEM_NAMES: Record<string, string> = {
  tonic: 'Tonic', strongTonic: 'Strong Tonic', grandTonic: 'Grand Tonic', manaDraught: 'Mana Draught', strongDraught: 'Strong Draught',
  panacea: 'Panacea', antivenom: 'Antivenom', clearsight: 'Clearsight Drops', voiceLeaf: 'Voice Leaf', trueformBalm: 'Trueform Balm',
  cureAll: 'Cure-All', emberFeather: 'Ember Feather',
};
export const STARTING_PACK: Record<string, number> = { tonic: 8, strongTonic: 2, manaDraught: 3, antivenom: 3, clearsight: 2, voiceLeaf: 2, emberFeather: 3, cureAll: 1 };
