import { Rng } from '../engine/rng';
import { addJp, newCharacter, type Character, type Equip } from '../engine/character';
import { unitFromCharacter, type Unit } from '../engine/unit';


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

interface EnemySpec { name: string; gender: 'male' | 'female'; job: string; level: number; equip: Equip; learned?: string[]; x: number; y: number; brave?: number; faith?: number }

/** Build an enemy squad as characters so they use the same stat model as the party. */
export function enemyUnits(specs: EnemySpec[], firstId: number, seed: number): Unit[] {
  const rng = new Rng(seed);
  return specs.map((s, i) => {
    const c = newCharacter(rng, { name: s.name, gender: s.gender, level: s.level, equip: s.equip, job: s.job, brave: s.brave, faith: s.faith });
    c.learned.push(...(s.learned ?? []));
    const u = unitFromCharacter(c, firstId + i, 'enemy', s.x, s.y, -1, 0);
    return u;
  });
}

/** The prologue skirmish at the Ashfall proving grounds. */
export const PROLOGUE_ENEMIES: EnemySpec[] = [
  { name: 'Brigand', gender: 'male', job: 'recruit', level: 2, equip: { rh: 'hatchet', body: 'tunic' }, learned: ['shoulderRush'], x: 8, y: 9, brave: 55 },
  { name: 'Brigand', gender: 'female', job: 'recruit', level: 1, equip: { rh: 'levySword', head: 'leatherCap' }, learned: ['stoneToss'], x: 9, y: 8, brave: 50 },
  { name: 'Hedge Evoker', gender: 'male', job: 'evoker', level: 1, equip: { rh: 'emberRod', body: 'tunic' }, learned: ['fire1'], x: 9, y: 9, faith: 45 },
  { name: 'Cutpurse', gender: 'female', job: 'recruit', level: 1, equip: { rh: 'dirk', acc: 'shortCape' }, learned: ['stoneToss'], x: 7, y: 8, brave: 50 },
];
const PLAYER_START = [[1, 1], [2, 0], [0, 2], [2, 2], [1, 3], [3, 1]];

export function battleUnits(company: Character[], seed: number): Unit[] {
  const party = company.slice(0, 5).map((c, i) => unitFromCharacter(c, i, 'player', PLAYER_START[i][0], PLAYER_START[i][1], 0, 1));
  return [...party, ...enemyUnits(PROLOGUE_ENEMIES, party.length, seed)];
}
