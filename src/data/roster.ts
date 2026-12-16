import { Rng } from '../engine/rng';
import { addJp, newCharacter, type Character, type Equip } from '../engine/character';
import { unitFromCharacter, type Unit } from '../engine/unit';
import { outfit } from '../engine/outfit';
import { ITEM } from './items';


/** The starting company: four original characters with a little JP banked. */
export function newCompany(seed = Date.now()): Character[] {
  const rng = new Rng(seed);
  const rowan = newCharacter(rng, { name: 'Rowan', gender: 'male', level: 4, sign: 'Leo', brave: 72, faith: 58, equip: { rh: 'levySword', head: 'leatherCap', body: 'tunic' } });
  const ilse = newCharacter(rng, { name: 'Ilse', gender: 'female', level: 4, sign: 'Sagittarius', brave: 65, faith: 55, equip: { rh: 'ashBow', head: 'leatherCap', body: 'tunic' }, job: 'ranger' });
  const teodor = newCharacter(rng, { name: 'Teodor', gender: 'male', level: 4, sign: 'Taurus', brave: 78, faith: 45, equip: { rh: 'hatchet', head: 'leatherCap', body: 'tunic' } });
  const mara = newCharacter(rng, { name: 'Mara', gender: 'female', level: 4, sign: 'Pisces', brave: 60, faith: 68, equip: { rh: 'dirk', head: 'leatherCap', body: 'tunic' }, job: 'apothecary' });
  for (const c of [rowan, ilse, teodor, mara]) { addJp(c, 'recruit', 150); addJp(c, 'apothecary', 60); }
  addJp(ilse, 'recruit', 60); // Recruit 2: Ranger unlocked
  rowan.learned.push('shoulderRush'); teodor.learned.push('stoneToss');
  mara.learned.push('useTonic', 'useEmberFeather');
  return [rowan, ilse, teodor, mara];
}

/**
 * An enemy unit. `level` is a floor; with `rel`, the unit is the party's
 * average level plus `rel` (as generic enemies scale in the reference game).
 * Gear in `equip` is kept; every other slot is outfitted for the unit's level,
 * shifted by `gear` (positive for a well-funded squad).
 */
export interface EnemySpec { name: string; gender: 'male' | 'female'; job: string; level: number; rel?: number; gear?: number; equip?: Equip; learned?: string[]; x: number; y: number; brave?: number; faith?: number }

export const partyLevel = (company: Character[]) => company.length ? Math.round(company.slice(0, 5).reduce((n, c) => n + c.level, 0) / Math.min(5, company.length)) : 1;

export const enemyLevel = (s: EnemySpec, party: number) => Math.min(99, Math.max(s.level, s.rel === undefined ? s.level : party + s.rel));

/** Build an enemy squad as characters so they use the same stat model as the party. */
export function enemyUnits(specs: EnemySpec[], firstId: number, seed: number, party = 1): Unit[] {
  const rng = new Rng(seed);
  return specs.map((s, i) => {
    const level = enemyLevel(s, party);
    const c = newCharacter(rng, { name: s.name, gender: s.gender, level, job: s.job, brave: s.brave, faith: s.faith });
    // Hand-picked gear stands as written at the spec's own level; once the
    // squad scales above it (or lists no gear) it is outfitted for its level.
    if (s.equip && level <= s.level && s.gear === undefined) c.equip = { ...s.equip };
    else outfit(c, rng, { bonus: s.gear, fixed: level <= s.level ? s.equip : undefined, weaponCat: s.equip?.rh && ITEM[s.equip.rh]?.cat });
    c.learned.push(...(s.learned ?? []));
    const u = unitFromCharacter(c, firstId + i, 'enemy', s.x, s.y, -1, 0);
    return u;
  });
}

/** The prologue skirmish at the Ashfall proving grounds. */
export const PROLOGUE_ENEMIES: EnemySpec[] = [
  { name: 'Brigand', gender: 'male', job: 'recruit', level: 2, rel: -2, equip: { rh: 'hatchet', body: 'tunic' }, learned: ['shoulderRush'], x: 8, y: 9, brave: 55 },
  { name: 'Brigand', gender: 'female', job: 'recruit', level: 1, rel: -3, equip: { rh: 'levySword', head: 'leatherCap' }, learned: ['stoneToss'], x: 9, y: 8, brave: 50 },
  { name: 'Hedge Evoker', gender: 'male', job: 'evoker', level: 1, rel: -3, equip: { rh: 'emberRod', body: 'tunic' }, learned: ['fire1'], x: 9, y: 9, faith: 45 },
  { name: 'Cutpurse', gender: 'female', job: 'recruit', level: 1, rel: -3, equip: { rh: 'dirk', acc: 'shortCape' }, learned: ['stoneToss'], x: 7, y: 8, brave: 50 },
];
const PLAYER_START = [[1, 1], [2, 0], [0, 2], [2, 2], [1, 3], [3, 1]];

export function battleUnits(company: Character[], seed: number): Unit[] {
  const party = company.slice(0, 5).map((c, i) => unitFromCharacter(c, i, 'player', PLAYER_START[i][0], PLAYER_START[i][1], 0, 1));
  return [...party, ...enemyUnits(PROLOGUE_ENEMIES, party.length, seed, partyLevel(company))];
}
