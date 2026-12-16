import type { ClockUnit } from './clock';
import type { StatusId } from '../data/abilities';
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
  weapon: WeaponItem;
  x: number; y: number;
  fx: number; fy: number;
  /** null while alive; counts down 3..0 while KO'd, then the unit crystallizes. */
  deathCount: number | null;
  crystal: boolean;
  /** Status -> clock ticks remaining (Infinity = until cured; doom counts turns). */
  statuses: Partial<Record<StatusId, number>>;
  charge: Charge | null;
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
  return {
    id, char: c, name: c.name, team, job: c.job, level: c.level, gender: c.gender, sign: c.sign,
    maxHp: d.maxHp, hp: d.maxHp, maxMp: d.maxMp, mp: d.maxMp, pa: d.pa, ma: d.ma, speed: d.speed,
    brave: c.brave, faith: c.faith, move: d.move, jump: d.jump, classEv: d.classEv,
    shieldEv: c.shieldEv, accessoryEv: 0, weapon: c.weapon,
    x, y, fx, fy, ct: 0, deathCount: null, crystal: false, statuses: c.movement === 'floatMove' ? { float: Infinity } : {}, charge: null,
  };
}

export function faceToward(u: Unit, tx: number, ty: number): void {
  const dx = tx - u.x, dy = ty - u.y;
  if (dx === 0 && dy === 0) return;
  if (Math.abs(dx) >= Math.abs(dy)) { u.fx = Math.sign(dx); u.fy = 0; }
  else { u.fx = 0; u.fy = Math.sign(dy); }
}
