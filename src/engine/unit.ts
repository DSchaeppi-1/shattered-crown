import type { ClockUnit } from './clock';
import type { Element, StatusId } from '../data/abilities';
import { derived, type Character, type WeaponItem } from './character';
import type { Gender, Sign } from './zodiac';

export type Team = 'player' | 'enemy';

export interface Charge { ability: string; tx: number; ty: number; ticks: number }

export interface Unit extends ClockUnit {
  char: Character;
  name: string;
  team: Team;
  job: string;
  level: number;
  gender: Gender;
  sign: Sign;
  maxHp: number; hp: number;
  maxMp: number; mp: number;
  pa: number; ma: number;
  brave: number; faith: number;
  move: number; jump: number;
  classEv: number; shieldEv: number; accessoryEv: number;
  shieldMev: number; accessoryMev: number;
  weapon: WeaponItem;
  offhand: WeaponItem | null;
  elements: { absorb: Element[]; nullify: Element[]; half: Element[]; weak: Element[]; strengthen: Element[] };
  immune: StatusId[];
  x: number; y: number;
  fx: number; fy: number;
  /** null while alive; counts down 3..0 while KO'd, then the unit crystallizes. */
  deathCount: number | null;
  crystal: boolean;
  /** Status -> clock ticks remaining (Infinity = until cured; doom counts turns). */
  statuses: Partial<Record<StatusId, number>>;
  charge: Charge | null;
  /** Story ally the AI controls (a protect-target or a visiting fighter). */
  guest?: boolean;
  /** Defeating this unit wins a "defeat the leader" battle. */
  leader?: boolean;
  /** Taken by a poacher: gone from the field, leaving no crystal. */
  poached?: boolean;
}

export const has = (u: Unit, s: StatusId) => (u.statuses[s] ?? 0) > 0;
/** Alive, on the field and not petrified. */
export const isActive = (u: Unit) => u.deathCount === null && !u.crystal && !has(u, 'petrify');
/** The side a unit currently fights for (Charm flips it). */
export const side = (u: Unit): Team => (has(u, 'charm') ? (u.team === 'player' ? 'enemy' : 'player') : u.team);
/** Units the player can't command this turn. */
export const uncontrollable = (u: Unit) => has(u, 'berserk') || has(u, 'confuse') || has(u, 'charm') || u.brave < 10;
export const faithOf = (u: Unit) => (has(u, 'devout') ? 100 : has(u, 'atheist') ? 0 : u.faith);

export function unitFromCharacter(c: Character, id: number, team: Team, x: number, y: number, fx = 0, fy = 1): Unit {
  const d = derived(c);
  const statuses: Unit['statuses'] = {};
  if (c.movement === 'floatMove') statuses.float = Infinity;
  for (const s of d.always) statuses[s] = Infinity;
  return {
    id, char: c, name: c.name, team, job: c.job, level: c.level, gender: c.gender, sign: c.sign,
    maxHp: d.maxHp, hp: d.maxHp, maxMp: d.maxMp, mp: d.maxMp, pa: d.pa, ma: d.ma, speed: d.speed,
    brave: c.brave, faith: c.faith, move: d.move, jump: d.jump, classEv: d.classEv,
    shieldEv: d.shieldEv, accessoryEv: d.accEv, shieldMev: d.shieldMev, accessoryMev: d.accMev,
    weapon: d.weapon, offhand: d.offhand,
    elements: { absorb: d.absorb, nullify: d.nullify, half: d.half, weak: d.weak, strengthen: d.strengthen }, immune: d.immune,
    x, y, fx, fy, ct: 0, deathCount: null, crystal: false, statuses, charge: null,
  };
}

/** Re-derive gear stats mid-battle after something was stolen or broken, keeping buffs and damage taken. */
export function refreshGear(u: Unit, before: ReturnType<typeof derived>) {
  const d = derived(u.char);
  u.maxHp += d.maxHp - before.maxHp; u.hp = Math.min(u.hp, u.maxHp);
  u.maxMp += d.maxMp - before.maxMp; u.mp = Math.min(u.mp, u.maxMp);
  u.pa += d.pa - before.pa; u.ma += d.ma - before.ma; u.speed += d.speed - before.speed;
  u.move += d.move - before.move; u.jump += d.jump - before.jump;
  u.shieldEv = d.shieldEv; u.accessoryEv = d.accEv; u.shieldMev = d.shieldMev; u.accessoryMev = d.accMev;
  u.weapon = d.weapon; u.offhand = d.offhand; u.immune = d.immune;
  u.elements = { absorb: d.absorb, nullify: d.nullify, half: d.half, weak: d.weak, strengthen: d.strengthen };
  for (const s of before.always) if (!d.always.includes(s)) delete u.statuses[s];
}

export function faceToward(u: Unit, tx: number, ty: number): void {
  const dx = tx - u.x, dy = ty - u.y;
  if (dx === 0 && dy === 0) return;
  if (Math.abs(dx) >= Math.abs(dy)) { u.fx = Math.sign(dx); u.fy = 0; }
  else { u.fx = 0; u.fy = Math.sign(dy); }
}
