import { JOB, type StatKey } from '../data/jobs';
import { ABILITY } from '../data/abilities';
import { JOB_LEVEL_JP } from './formulas';
import type { Rng } from './rng';
import type { Gender, Sign } from './zodiac';
import { SIGNS } from './zodiac';

export type Raw = Record<StatKey, number>;
export interface WeaponItem { name: string; type: import('./formulas').WeaponType; wp: number; range: number }

/** Persistent company member. Battle units are derived from this. */
export interface Character {
  id: string;
  name: string;
  gender: Exclude<Gender, 'monster'>;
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
  weapon: WeaponItem;
  shieldEv: number;
}

/** Displayed stat from raw value and the current job's multiplier. */
export const stat = (raw: number, mult: number) => Math.floor((raw * mult) / 1638400);

export function derived(c: Character) {
  const job = JOB[c.job];
  const s = {
    maxHp: stat(c.raw.hp, job.mult.hp), maxMp: stat(c.raw.mp, job.mult.mp), speed: stat(c.raw.speed, job.mult.speed),
    pa: stat(c.raw.pa, job.mult.pa), ma: stat(c.raw.ma, job.mult.ma), move: job.move, jump: job.jump, classEv: job.cev,
  };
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
  if (!isUnlocked(c, job)) return false;
  c.job = job;
  c.jobs[job] ??= { jp: 0, total: 0 };
  if (c.secondary === job) c.secondary = null;
  return true;
}

let counter = 0;
const FISTS: WeaponItem = { name: 'Bare fists', type: 'unarmed', wp: 0, range: 1 };

/**
 * New recruit: randomized raw stats by gender (the classic ranges), Brave and
 * Faith 40-70, random sign, grown to `level` with Recruit growth.
 */
export function newCharacter(rng: Rng, opts: { name: string; gender: 'male' | 'female'; level?: number; job?: string; sign?: Sign; brave?: number; faith?: number; weapon?: WeaponItem }): Character {
  const male = opts.gender === 'male';
  const raw: Raw = male
    ? { hp: 491520 + rng.int(0, 32767), mp: 229376 + rng.int(0, 16383), speed: 98304, pa: 81920, ma: 65536 }
    : { hp: 458752 + rng.int(0, 32767), mp: 245760 + rng.int(0, 16383), speed: 98304, pa: 65536, ma: 81920 };
  const c: Character = {
    id: `c${Date.now().toString(36)}${counter++}`, name: opts.name, gender: opts.gender,
    sign: opts.sign ?? SIGNS[rng.int(0, 11)], level: 1, exp: 0,
    brave: opts.brave ?? rng.int(40, 70), faith: opts.faith ?? rng.int(40, 70),
    raw, job: 'recruit', jobs: { recruit: { jp: 0, total: 0 }, apothecary: { jp: 0, total: 0 } }, learned: [],
    secondary: null, reaction: null, support: null, movement: null, weapon: opts.weapon ?? FISTS, shieldEv: 0,
  };
  while (c.level < (opts.level ?? 1)) levelUp(c);
  if (opts.job) { c.jobs[opts.job] ??= { jp: 0, total: 0 }; c.job = opts.job; }
  return c;
}
