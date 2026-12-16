import type { ClockUnit } from './clock';
import type { Weapon } from './formulas';
import type { Gender, Sign } from './zodiac';

export type Team = 'player' | 'enemy';
export type Dir = { fx: number; fy: number };

export interface Unit extends ClockUnit {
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
  weapon: Weapon & { range: number; name: string };
  x: number; y: number;
  fx: number; fy: number;
  /** null while alive; counts down 3..0 while KO'd, then the unit crystallizes. */
  deathCount: number | null;
  crystal: boolean;
  exp: number;
  jp: number;
}

export const isActive = (u: Unit) => u.deathCount === null && !u.crystal;

export function faceToward(u: Unit, tx: number, ty: number): void {
  const dx = tx - u.x, dy = ty - u.y;
  if (dx === 0 && dy === 0) return;
  if (Math.abs(dx) >= Math.abs(dy)) { u.fx = Math.sign(dx); u.fy = 0; }
  else { u.fx = 0; u.fy = Math.sign(dy); }
}
