import { JOB, WEAR, type StatKey } from '../data/jobs';
import { ITEM, type ItemDef } from '../data/items';
import type { Element, StatusId } from '../data/abilities';
import { ABILITY } from '../data/abilities';
import { JOB_LEVEL_JP } from './formulas';
import type { Rng } from './rng';
import type { Gender, Sign } from './zodiac';
import { SIGNS } from './zodiac';
import { FAMILY, MONSTER } from '../data/monsters';

export type Raw = Record<StatKey, number>;
export interface WeaponItem { name: string; type: import('./formulas').WeaponType; wp: number; range: number; wev?: number; element?: Element; onHit?: { status: StatusId; pct: number }; id?: string; twoHanded?: boolean }
export type GearSlot = 'rh' | 'lh' | 'head' | 'body' | 'acc';
export type Equip = Partial<Record<GearSlot, string>>;
export const SLOTS: GearSlot[] = ['rh', 'lh', 'head', 'body', 'acc'];
export const SLOT_LABEL: Record<GearSlot, string> = { rh: 'Right hand', lh: 'Left hand', head: 'Head', body: 'Body', acc: 'Accessory' };
export const FISTS: WeaponItem = { name: 'Bare fists', type: 'unarmed', wp: 0, range: 1 };
export const weaponFromItem = (i: ItemDef): WeaponItem => ({ id: i.id, name: i.name, type: i.cat as WeaponItem['type'], wp: i.wp ?? 0, range: i.range ?? 1, wev: i.wev, element: i.element, onHit: i.onHit, twoHanded: i.twoHanded });

/** Persistent company member. Battle units are derived from this. */
export interface Character {
  id: string;
  name: string;
  gender: Gender;
  sign: Sign;
  level: number;
  exp: number;
  brave: number;
  faith: number;
  raw: Raw;
  job: string;
  /** Per-job JP: `jp` is spendable, `total` drives the job level. */
  jobs: Record<string, { jp: number; total: number }>;
  learned: string[];
  secondary: string | null;   // job id whose command is the secondary
  reaction: string | null;
  support: string | null;
  movement: string | null;
  equip: Equip;
  /** Named story character: cannot be dismissed. */
  story?: boolean;
}

/** Displayed stat from raw value and the current job's multiplier. */
export const stat = (raw: number, mult: number) => Math.floor((raw * mult) / 1638400);

/** Stats from job, gear and movement abilities. */
export function derived(c: Character) {
  const job = JOB[c.job];
  const s = {
    maxHp: stat(c.raw.hp, job.mult.hp), maxMp: stat(c.raw.mp, job.mult.mp), speed: stat(c.raw.speed, job.mult.speed),
    pa: stat(c.raw.pa, job.mult.pa), ma: stat(c.raw.ma, job.mult.ma), move: job.move, jump: job.jump, classEv: job.cev,
    shieldEv: 0, shieldMev: 0, accEv: 0, accMev: 0,
    weapon: FISTS, offhand: null as WeaponItem | null,
    absorb: [] as Element[], nullify: [] as Element[], half: [] as Element[], weak: [] as Element[], strengthen: [] as Element[],
    immune: [] as StatusId[], always: [] as StatusId[],
  };
  for (const slot of SLOTS) {
    const it = c.equip[slot] ? ITEM[c.equip[slot]!] : undefined;
    if (!it) continue;
    s.maxHp += it.hp ?? 0; s.maxMp += it.mp ?? 0; s.pa += it.pa ?? 0; s.ma += it.ma ?? 0; s.speed += it.speed ?? 0; s.move += it.move ?? 0; s.jump += it.jump ?? 0;
    if (it.slot === 'shield') { s.shieldEv += it.pev ?? 0; s.shieldMev += it.mev ?? 0; }
    if (it.slot === 'accessory') { s.accEv += it.pev ?? 0; s.accMev += it.mev ?? 0; }
    if (it.slot === 'weapon') { if (slot === 'rh') s.weapon = weaponFromItem(it); else s.offhand = weaponFromItem(it); }
    for (const k of ['absorb', 'nullify', 'half', 'weak', 'strengthen'] as const) s[k].push(...(it[k] ?? []));
    s.immune.push(...(it.immune ?? [])); s.always.push(...(it.always ?? []));
  }
  const mon = MONSTER[c.job];
  if (mon) {
    const f = FAMILY[mon.family];
    for (const k of ['absorb', 'nullify', 'half', 'weak'] as const) s[k].push(...(f[k] ?? []), ...((mon as Partial<Record<typeof k, Element[]>>)[k] ?? []));
    s.immune.push(...(f.immune ?? [])); s.always.push(...(f.always ?? []));
  }
  if (s.weapon === FISTS && s.offhand) { s.weapon = s.offhand; s.offhand = null; }
  const mv: Record<string, [number, number]> = { movePlus1: [1, 0], movePlus2: [2, 0], movePlus3: [3, 0], jumpPlus1: [0, 1], jumpPlus2: [0, 2] };
  if (c.movement && mv[c.movement]) { s.move += mv[c.movement][0]; s.jump += mv[c.movement][1]; }
  return s;
}

/** One level of growth using the current job's constants: raw += raw / (C + level). */
export function levelUp(c: Character): void {
  const g = JOB[c.job].growth;
  for (const k of Object.keys(c.raw) as StatKey[]) c.raw[k] += Math.floor(c.raw[k] / (g[k] + c.level));
  c.level++;
}

export function jobLevelOf(c: Character, job: string): number {
  const t = c.jobs[job]?.total ?? 0;
  let lv = 1;
  for (let i = 1; i < JOB_LEVEL_JP.length; i++) if (t >= JOB_LEVEL_JP[i]) lv = i + 1;
  return lv;
}

export function isUnlocked(c: Character, job: string): boolean {
  const def = JOB[job];
  if (def.gender && def.gender !== c.gender) return false;
  if (def.unique) return !!c.jobs[job];
  return Object.entries(def.requires).every(([j, lv]) => jobLevelOf(c, j) >= lv);
}

export function canLearn(c: Character, id: string): boolean {
  const a = ABILITY[id];
  return !!a && !c.learned.includes(id) && (c.jobs[a.job]?.jp ?? 0) >= a.jp;
}

export function learn(c: Character, id: string): boolean {
  if (!canLearn(c, id)) return false;
  c.jobs[ABILITY[id].job].jp -= ABILITY[id].jp;
  c.learned.push(id);
  return true;
}

export function addJp(c: Character, job: string, amount: number): void {
  const e = (c.jobs[job] ??= { jp: 0, total: 0 });
  e.jp += amount;
  e.total += amount;
}

/** Change job; passive slots stay, secondary is cleared if it equals the new job. */
export function changeJob(c: Character, job: string): boolean {
  if (MONSTER[c.job] || MONSTER[job] || !isUnlocked(c, job)) return false;
  c.job = job;
  c.jobs[job] ??= { jp: 0, total: 0 };
  if (c.secondary === job) c.secondary = null;
  return true;
}

const EQUIP_SUPPORT: Record<string, string[]> = { equipAxe: ['axe'], equipCrossbow: ['crossbow'], equipGun: ['gun'], equipSpear: ['polearm'], equipSword: ['sword'], equipShield: ['shield'], equipArmor: ['helmet', 'armor'] };

/** Whether this character's current job (plus Equip supports) allows the item in the slot. */
export function canEquip(c: Character, id: string, slot: GearSlot): boolean {
  const it = ITEM[id];
  if (!it || c.job === 'mirror' || MONSTER[c.job]) return false;
  if (it.female && c.gender !== 'female') return false;
  const extra = EQUIP_SUPPORT[c.support ?? ''] ?? [];
  const job = JOB[c.job];
  const weaponOk = it.slot === 'weapon' && ((job.weapons as string[]).includes(it.cat) || extra.includes(it.cat));
  switch (slot) {
    case 'rh': return weaponOk;
    case 'lh': {
      const rh = c.equip.rh ? ITEM[c.equip.rh] : undefined;
      if (rh?.twoHanded) return false;
      if (it.slot === 'shield') return job.shield || extra.includes('shield');
      return weaponOk && !it.twoHanded && c.support === 'twoSwords';
    }
    case 'head': case 'body': return (it.slot === slot) && ((WEAR[c.job] as string[]).includes(it.cat) || extra.includes(it.cat));
    case 'acc': return it.slot === 'accessory';
  }
}

/** Equip from (or return to) the shared inventory. Pass id null to unequip. */
export function equipItem(c: Character, slot: GearSlot, id: string | null, inv: Record<string, number>): boolean {
  if (id && (!(inv[id] > 0) || !canEquip(c, id, slot))) return false;
  const old = c.equip[slot];
  if (old) inv[old] = (inv[old] ?? 0) + 1;
  if (id) { inv[id]--; c.equip[slot] = id; } else delete c.equip[slot];
  if (slot === 'rh' && id && ITEM[id].twoHanded && c.equip.lh) equipItem(c, 'lh', null, inv);
  return true;
}

/** After a job or support change, return anything no longer allowed to the inventory. */
export function validateEquip(c: Character, inv: Record<string, number>) {
  for (const slot of SLOTS) { const id = c.equip[slot]; if (id && !canEquip(c, id, slot)) equipItem(c, slot, null, inv); }
}

let counter = 0;

/**
 * New recruit: randomized raw stats by gender (the classic ranges), Brave and
 * Faith 40-70, random sign, grown to `level` with Recruit growth (a
 * monster grows with its own species' constants).
 */
export function newCharacter(rng: Rng, opts: { name: string; gender: Gender; level?: number; job?: string; sign?: Sign; brave?: number; faith?: number; equip?: Equip }): Character {
  const male = opts.gender === 'male';
  const raw: Raw = opts.gender === 'monster'
    ? { hp: 573440 + rng.int(0, 49151), mp: 98304 + rng.int(0, 49151), speed: 81920, pa: 81920, ma: 81920 }
    : male
    ? { hp: 491520 + rng.int(0, 32767), mp: 229376 + rng.int(0, 16383), speed: 98304, pa: 81920, ma: 65536 }
    : { hp: 458752 + rng.int(0, 32767), mp: 245760 + rng.int(0, 16383), speed: 98304, pa: 65536, ma: 81920 };
  const c: Character = {
    id: `c${Date.now().toString(36)}${counter++}`, name: opts.name, gender: opts.gender,
    sign: opts.sign ?? SIGNS[rng.int(0, 11)], level: 1, exp: 0,
    brave: opts.brave ?? rng.int(40, 70), faith: opts.faith ?? rng.int(40, 70),
    raw, job: opts.gender === 'monster' && opts.job ? opts.job : 'recruit',
    jobs: opts.gender === 'monster' && opts.job ? { [opts.job]: { jp: 0, total: 0 } } : { recruit: { jp: 0, total: 0 }, apothecary: { jp: 0, total: 0 } }, learned: [],
    secondary: null, reaction: null, support: null, movement: null, equip: { ...(opts.equip ?? {}) },
  };
  while (c.level < (opts.level ?? 1)) levelUp(c);
  if (opts.job) { c.jobs[opts.job] ??= { jp: 0, total: 0 }; c.job = opts.job; }
  return c;
}
