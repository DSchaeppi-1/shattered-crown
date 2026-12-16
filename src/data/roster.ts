import { Rng } from '../engine/rng';
import { addJp, newCharacter, type Character, type Equip } from '../engine/character';
import { ABILITIES } from './abilities';
import { STATUS_TICKS } from '../engine/effects';
import type { Objective } from '../engine/battle';
import { BATTLE, LOCATION, type StoryBattle } from './story';
import { unitFromCharacter, type Unit } from '../engine/unit';
import { outfit } from '../engine/outfit';
import { ITEM } from './items';
import { MONSTER, FAMILY, speciesOf, tierFor, skillsOf, type FamilyId } from './monsters';
import type { Gender } from '../engine/zodiac';


/** The starting company: four original characters with a little JP banked. */
export function newCompany(seed = Date.now()): Character[] {
  const rng = new Rng(seed);
  const rowan = newCharacter(rng, { name: 'Rowan', gender: 'male', level: 4, sign: 'Leo', brave: 72, faith: 58, equip: { rh: 'levySword', head: 'leatherCap', body: 'tunic' } });
  const ilse = newCharacter(rng, { name: 'Ilse', gender: 'female', level: 4, sign: 'Sagittarius', brave: 65, faith: 55, equip: { rh: 'ashBow', head: 'leatherCap', body: 'tunic' }, job: 'ranger' });
  const teodor = newCharacter(rng, { name: 'Teodor', gender: 'male', level: 4, sign: 'Taurus', brave: 78, faith: 45, equip: { rh: 'hatchet', head: 'leatherCap', body: 'tunic' } });
  const mara = newCharacter(rng, { name: 'Mara', gender: 'female', level: 4, sign: 'Pisces', brave: 60, faith: 68, equip: { rh: 'dirk', head: 'leatherCap', body: 'tunic' }, job: 'apothecary' });
  for (const c of [rowan, ilse, teodor, mara]) { addJp(c, 'recruit', 150); addJp(c, 'apothecary', 60); c.story = true; }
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
export interface EnemySpec { name: string; gender: Gender; job: string; level: number; rel?: number; gear?: number; equip?: Equip; learned?: string[]; x: number; y: number; brave?: number; faith?: number }

export const partyLevel = (company: Character[]) => company.length ? Math.round(company.slice(0, 5).reduce((n, c) => n + c.level, 0) / Math.min(5, company.length)) : 1;

export const enemyLevel = (s: EnemySpec, party: number) => Math.min(99, Math.max(s.level, s.rel === undefined ? s.level : party + s.rel));

/** Build an enemy squad as characters so they use the same stat model as the party. */
export function enemyUnits(specs: EnemySpec[], firstId: number, seed: number, party = 1): Unit[] {
  const rng = new Rng(seed);
  return specs.map((s, i) => {
    const level = enemyLevel(s, party);
    if (MONSTER[s.job]) return unitFromCharacter(newMonster(rng, s.job, level, s.name), firstId + i, 'enemy', s.x, s.y, -1, 0);
    const c = newCharacter(rng, { name: s.name, gender: s.gender, level, job: s.job, brave: s.brave, faith: s.faith });
    // Hand-picked gear stands as written at the spec's own level; once the
    // squad scales above it (or lists no gear) it is outfitted for its level.
    if (s.equip && level <= s.level && s.gear === undefined) c.equip = { ...s.equip };
    else outfit(c, rng, { bonus: s.gear, fixed: level <= s.level ? s.equip : undefined, weaponCat: s.equip?.rh && ITEM[s.equip.rh]?.cat });
    if (s.learned) c.learned.push(...s.learned); else autoKit(c, rng);
    const u = unitFromCharacter(c, firstId + i, 'enemy', s.x, s.y, -1, 0);
    if ((s as { leader?: boolean }).leader) u.leader = true;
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
export const PLAYER_START = [[1, 1], [2, 0], [0, 2], [2, 2], [1, 3], [3, 1]];

export function battleUnits(company: Character[], seed: number): Unit[] {
  const party = company.slice(0, 5).map((c, i) => unitFromCharacter(c, i, 'player', PLAYER_START[i][0], PLAYER_START[i][1], 0, 1));
  return [...party, ...enemyUnits(PROLOGUE_ENEMIES, party.length, seed, partyLevel(company))];
}

/**
 * Give a generic unit the abilities it would have earned by its level, as the
 * reference game does: its job's actions, cheapest first, within a JP budget,
 * and from level 5 a reaction. Item and inventory abilities are skipped (they
 * would draw on the player's pack).
 */
export function autoKit(c: Character, rng: Rng) {
  let budget = 100 + c.level * 60;
  const own = ABILITIES.filter((a) => a.job === c.job && !c.learned.includes(a.id));
  const actions = own.filter((a) => a.kind === 'action' && !a.hidden && !a.item && !a.needs && !a.throwCat).sort((a, b) => a.jp - b.jp);
  for (const a of actions) { if (a.jp > budget) break; c.learned.push(a.id); budget -= a.jp; }
  const reactions = own.filter((a) => a.kind === 'reaction' && a.jp <= 100 + c.level * 40);
  if (c.level >= 5 && reactions.length) { const r = reactions[rng.int(0, reactions.length - 1)]; c.learned.push(r.id); c.reaction = r.id; }
}

/** Story characters who join mid-campaign, built for the party's level. */
export function storyCharacter(who: 'oriel' | 'sera', level: number, seed = 1): Character {
  const rng = new Rng(seed);
  if (who === 'oriel') {
    const c = newCharacter(rng, { name: 'Oriel', gender: 'female', level: Math.max(6, level), sign: 'Virgo', brave: 52, faith: 74 });
    for (const [job, jp] of [['cleric', 1100], ['evoker', 1100], ['chronomancer', 700], ['seer', 700]] as const) addJp(c, job, jp);
    c.jobs.numerist = { jp: 0, total: 0 }; c.job = 'numerist'; c.secondary = 'cleric';
    c.learned.push('mend', 'aegis', 'ward', 'mendra', 'rekindle', 'fire1', 'lightning1', 'gaugeCt', 'gaugeLevel', 'factor3', 'factor4', 'factor5', 'factorPrime');
    outfit(c, rng);
    c.story = true;
    return c;
  }
  const c = newCharacter(rng, { name: 'Sera', gender: 'female', level: Math.max(9, level), sign: 'Capricorn', brave: 75, faith: 60 });
  addJp(c, 'recruit', 400); addJp(c, 'vanguard', 700);
  c.jobs.oathknight = { jp: 0, total: 0 }; c.job = 'oathknight';
  c.learned.push('stillwardEdge', 'verdictBlade', 'sunderVow', 'stormOath', 'dawnbreak', 'parry', 'rendHelm', 'rendArmor');
  c.secondary = 'vanguard'; c.reaction = 'parry';
  outfit(c, rng, { fixed: { rh: 'oathblade' } });
  c.story = true;
  return c;
}

export interface BattleSetup { units: Unit[]; objective: Objective }

/** Place the deployed company and any guests, then the enemy squad. */
function place(deployed: Character[], start: [number, number][]): Unit[] {
  return deployed.slice(0, start.length).map((c, i) => unitFromCharacter(c, i, 'player', start[i][0], start[i][1], 0, 1));
}

export function storyBattle(def: StoryBattle, deployed: Character[], seed: number, party = partyLevel(deployed)): BattleSetup {
  const units = place(deployed, def.start);
  let objective: Objective = { kind: 'rout' };
  for (const g of def.guests ?? []) {
    const c = storyCharacter(g.who, party, seed);
    const u = unitFromCharacter(c, units.length, 'player', g.x, g.y, 0, 1);
    u.guest = true;
    if (g.protect) {
      objective = { kind: 'protect', unitId: u.id };
      // The archivist's wards: she starts protected, as guests in the reference game hold out a while.
      u.statuses.protect = STATUS_TICKS.protect; u.statuses.shell = STATUS_TICKS.shell;
    }
    units.push(u);
  }
  const specs = def.id === 'prologue' ? PROLOGUE_ENEMIES : def.enemies;
  const foes = enemyUnits(specs, units.length, seed, party);
  units.push(...foes);
  const leader = foes.find((u) => u.leader);
  if (def.objective === 'leader' && leader) objective = { kind: 'leader', unitId: leader.id };
  return { units, objective };
}

/**
 * A monster of a species at a level: monster raw stats grown with the
 * species' constants, its innate skills known, flying families given flight.
 */
export function newMonster(rng: Rng, species: string, level: number, name = MONSTER[species].name): Character {
  const m = MONSTER[species];
  const c = newCharacter(rng, { name, gender: 'monster', level, job: species });
  c.learned.push(...skillsOf(species));
  if (FAMILY[m.family].fly) c.movement = 'fly';
  return c;
}

/**
 * After a victory, a monster in the company may leave an egg (the reference
 * game's breeding): one hatchling at most, usually the lowest tier of its family.
 */
export function layEgg(company: Character[], seed: number, party: number): Character | null {
  const rng = new Rng(seed);
  if (company.length >= 16) return null;
  for (const c of company) {
    const m = MONSTER[c.job];
    if (!m || !rng.chance(8)) continue;
    const roll = rng.int(1, 100);
    const tier = roll <= 3 ? 3 : roll <= 15 ? 2 : 1;
    return newMonster(rng, speciesOf(m.family, tier).id, Math.max(1, party - 3));
  }
  return null;
}

/** A pack of monsters for a patrol: families from the location, tier from the party's level. */
export function monsterSpecs(families: FamilyId[], spots: number[][], n: number, rng: Rng, party: number): EnemySpec[] {
  return Array.from({ length: n }, (_, i) => {
    const f = families[rng.int(0, families.length - 1)];
    // Now and then one of the pack is a step up from the rest.
    const tier = Math.min(3, tierFor(party) + (rng.chance(15) ? 1 : 0));
    const sp = speciesOf(f, tier);
    return { name: sp.name, gender: 'monster' as const, job: sp.id, level: 1, rel: rng.int(-2, 0), x: spots[i][0], y: spots[i][1] };
  });
}

const NAMES = { male: ['Bram', 'Osric', 'Tamsin', 'Wendel', 'Corin', 'Edric', 'Halvard', 'Piet', 'Lorcan', 'Anselm'], female: ['Bryn', 'Elsbeth', 'Ysolde', 'Maren', 'Ottilie', 'Wren', 'Sabine', 'Hedda', 'Liesl', 'Ines'] };

/** A random battle on a cleared location: its patrol squad, scaled to the party, on that location's story map. */
export function patrolBattle(locId: string, deployed: Character[], seed: number, party = partyLevel(deployed)): BattleSetup & { def: StoryBattle } {
  const def = Object.values(BATTLE).find((b) => b.location === locId)!;
  const rng = new Rng(seed);
  const pool = LOCATION[locId].patrol!;
  const spots = def.id === 'prologue' ? PROLOGUE_ENEMIES.map((e) => [e.x, e.y]) : def.enemies.map((e) => [e.x, e.y]);
  const n = Math.min(spots.length, rng.int(3, 5));
  // Where monsters roam, about half the patrols are a monster pack.
  const beasts = pool.monsters?.length && rng.chance(50);
  const specs: EnemySpec[] = beasts ? monsterSpecs(pool.monsters!, spots, n, rng, party) : Array.from({ length: n }, (_, i) => {
    const gender = rng.chance(50) ? 'male' : 'female' as const;
    const job = pool.jobs[rng.int(0, pool.jobs.length - 1)];
    return { name: pool.label, gender, job, level: 1, rel: rng.int(-2, 0), x: spots[i][0], y: spots[i][1] };
  });
  const units = place(deployed, def.start);
  units.push(...enemyUnits(specs, units.length, seed, party));
  return { def, units, objective: { kind: 'rout' } };
}

/** A recruit from the hiring hall: random sign, Brave and Faith, a little below the party's level. */
export function hireRecruit(seed: number, party: number): Character {
  const rng = new Rng(seed);
  const gender = rng.chance(50) ? 'male' : 'female';
  const name = NAMES[gender][rng.int(0, 9)];
  const c = newCharacter(rng, { name, gender, level: Math.max(1, party - 2), equip: { rh: 'levySword', body: 'tunic' } });
  return c;
}

export const hireCost = (party: number) => 600 + Math.max(1, party - 2) * 100;
