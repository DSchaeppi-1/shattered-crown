import type { Rng } from './rng';

export type WeaponType =
  | 'unarmed' | 'knuckle' | 'dagger' | 'sword' | 'knightSword' | 'katana' | 'ninjaBlade'
  | 'axe' | 'rod' | 'staff' | 'flail' | 'gun' | 'crossbow' | 'bow' | 'polearm'
  | 'pole' | 'harp' | 'book' | 'cloth' | 'bag';

export interface Attacker { pa: number; ma: number; speed: number; brave: number; faith: number }
export interface Weapon { type: WeaponType; wp: number }

/**
 * Base physical damage (XA x WP style) per weapon type, before modifiers.
 * Random-factor weapons take an Rng; others are deterministic.
 */
export function weaponDamage(a: Attacker, w: Weapon, rng: Rng): number {
  const br = a.brave / 100;
  switch (w.type) {
    case 'unarmed': return Math.floor(a.pa * br * a.pa);
    case 'knuckle': return Math.floor(a.pa * br * w.wp);
    case 'dagger': case 'ninjaBlade': case 'bow':
      return Math.floor((a.pa + a.speed) / 2) * w.wp;
    case 'sword': case 'rod': case 'crossbow': case 'polearm':
      return a.pa * w.wp;
    case 'knightSword': case 'katana': return Math.floor(a.pa * br) * w.wp;
    case 'staff': case 'pole': return a.ma * w.wp;
    case 'harp': case 'book': return Math.floor((a.pa + a.ma) / 2) * w.wp;
    case 'cloth': return Math.floor((a.pa + a.ma) / 2) * w.wp;
    case 'gun': return w.wp * w.wp;
    case 'axe': case 'flail': case 'bag': return rng.int(1, a.pa) * w.wp;
  }
}

/** Magic damage: MA x Q scaled by caster and target Faith. */
export function magicDamage(ma: number, q: number, casterFaith: number, targetFaith: number): number {
  return Math.floor((ma * q * casterFaith * targetFaith) / 10000);
}

/** Hit chance (%) for Faith-based status magic: (MA + Y) x Faith x Faith. */
export function magicHit(ma: number, y: number, casterFaith: number, targetFaith: number): number {
  return Math.min(100, Math.floor(((ma + y) * casterFaith * targetFaith) / 10000));
}

export type Facing = 'front' | 'side' | 'back';
export interface Evasion { classEv: number; shieldEv: number; accessoryEv: number }

/** Physical hit chance (%) given the direction the attack comes from. */
export function physicalHit(facing: Facing, ev: Evasion): number {
  const miss = (pct: number) => pct / 100;
  let hit = 1;
  if (facing === 'front') hit *= 1 - miss(ev.classEv);
  if (facing !== 'back') hit *= 1 - miss(ev.shieldEv);
  hit *= 1 - miss(ev.accessoryEv);
  return Math.round(hit * 100);
}

/** Which side of the target is being struck, from relative positions and target facing (dx,dy unit vector). */
export function attackFacing(attacker: { x: number; y: number }, target: { x: number; y: number; fx: number; fy: number }): Facing {
  const dx = attacker.x - target.x, dy = attacker.y - target.y;
  const dot = dx * target.fx + dy * target.fy;
  const cross = Math.abs(dx * target.fy - dy * target.fx);
  if (dot > 0 && dot >= cross) return 'front';
  if (dot < 0 && -dot >= cross) return 'back';
  return 'side';
}

/** Experience per action: 10 + (target level - actor level), min 1. Level up at 100. */
export function expGain(actorLv: number, targetLv: number, killed: boolean): number {
  return Math.max(1, 10 + targetLv - actorLv + (killed ? 10 : 0));
}

/** JP per action: 8 + 2 x job level + level / 4. */
export function jpGain(level: number, jobLevel: number, jpUp = false): number {
  const base = 8 + jobLevel * 2 + Math.floor(level / 4);
  return jpUp ? Math.floor((base * 3) / 2) : base;
}

/** Cumulative JP thresholds for job levels 2..8. */
export const JOB_LEVEL_JP = [0, 200, 400, 700, 1100, 1600, 2200, 3000];
export function jobLevel(totalJp: number): number {
  let lv = 1;
  for (let i = 1; i < JOB_LEVEL_JP.length; i++) if (totalJp >= JOB_LEVEL_JP[i]) lv = i + 1;
  return lv;
}
