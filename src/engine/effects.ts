import type { Effect, HitSpec, StatusId } from '../data/abilities';
import { weaponDamage } from './formulas';
import { zodiacMultiplier } from './zodiac';
import type { Rng } from './rng';
import { has, type Unit } from './unit';

/**
 * All ability math lives here so it can be checked against the reference
 * in one place. `rng` null means "estimate" (expected value, used for
 * previews and AI scoring).
 */

/** Status durations in clock ticks (Infinity = until cured or battle end). */
export const STATUS_TICKS: Record<StatusId, number> = {
  poison: 36, regen: 36, protect: 32, shell: 32, haste: 32, slow: 24, stop: 20, sleep: 60,
  blind: Infinity, silence: Infinity, frog: Infinity, doom: 3, charging: Infinity,
};
export const BAD: StatusId[] = ['poison', 'slow', 'stop', 'sleep', 'blind', 'silence', 'frog', 'doom'];

const rnd = (rng: Rng | null, lo: number, hi: number) => (rng ? rng.int(lo, hi) : (lo + hi) / 2);

export function zodiac(a: Unit, t: Unit) { return zodiacMultiplier(a.sign, a.gender, t.sign, t.gender); }

/** PA after supports/status: Iron Fists x1.5 bare-handed, Frog cuts PA to a quarter. */
export function effPa(a: Unit, fist = false): number {
  let pa = a.pa;
  if (a.char.support === 'martialArts' && (fist || a.weapon.type === 'unarmed')) pa = Math.floor((pa * 3) / 2);
  if (has(a, 'frog')) pa = Math.max(1, Math.floor(pa / 4));
  return pa;
}
export function effMa(a: Unit): number {
  let ma = a.ma;
  if (a.char.support === 'magicAtkUp') ma = Math.floor((ma * 4) / 3);
  if (has(a, 'frog')) ma = Math.max(1, Math.floor(ma / 4));
  return ma;
}

/** Base physical damage for a formula, before target modifiers. */
export function physicalBase(a: Unit, formula: Extract<Effect, { kind: 'physical' }>['formula'], rng: Rng | null, bonusPa = 0): number {
  const br = a.brave / 100;
  switch (formula) {
    case 'weapon': {
      const pa = effPa(a) + bonusPa;
      if (!rng && ['axe', 'flail', 'bag'].includes(a.weapon.type)) return Math.floor(((1 + pa) / 2) * a.weapon.wp);
      return weaponDamage({ pa, ma: effMa(a), speed: a.speed, brave: a.brave, faith: a.faith }, a.weapon, rng ?? fixedRng);
    }
    case 'dash': return Math.floor(rnd(rng, 1, effPa(a)) * 2);
    case 'stone': return Math.floor(rnd(rng, 1, effPa(a)) * 1.5);
    case 'spin': { const pa = effPa(a, true); return Math.floor(pa * br * (pa / 2)); }
    case 'repeat': { const pa = effPa(a, true); return Math.floor(rnd(rng, 1, 9) * pa * br * (pa / 4)); }
    case 'wave': { const pa = effPa(a, true); return Math.floor(pa * br * (pa / 2)); }
    case 'earth': { const pa = effPa(a, true); return Math.floor(pa * br * (pa / 2)); }
  }
}
const fixedRng = { int: (lo: number, hi: number) => Math.floor((lo + hi) / 2), chance: () => false, next: () => 0.5 } as unknown as Rng;

/** Target-side physical modifiers: Protect x2/3, zodiac. */
export function physicalDamage(a: Unit, t: Unit, base: number): number {
  let d = base;
  if (has(t, 'protect')) d = Math.floor((d * 2) / 3);
  if (has(t, 'sleep') || has(t, 'frog') || has(t, 'charging')) d = Math.floor((d * 3) / 2);
  return Math.max(1, Math.floor(d * zodiac(a, t)));
}

export function magicDamage(a: Unit, t: Unit, q: number): number {
  let d = Math.floor((effMa(a) * q * a.faith * t.faith) / 10000);
  if (has(t, 'shell')) d = Math.floor((d * 2) / 3);
  if (t.char.support === 'magicDefUp') d = Math.floor((d * 2) / 3);
  return Math.max(1, Math.floor(d * zodiac(a, t)));
}
export function magicHeal(a: Unit, t: Unit, q: number): number {
  return Math.max(1, Math.floor(Math.floor((effMa(a) * q * a.faith * t.faith) / 10000) * zodiac(a, t)));
}

export function hitChance(a: Unit, t: Unit, h: HitSpec): number {
  let pct = (h.base === 'ma' ? effMa(a) : effPa(a)) + h.y;
  if (h.faith) pct = (pct * a.faith * t.faith) / 10000;
  return Math.max(0, Math.min(100, Math.floor(pct * zodiac(a, t))));
}

/** Physical hit chance from facing, with Parry, Concentration, Blind and disabled targets. */
export function evadeHit(a: Unit, t: Unit, facing: 'front' | 'side' | 'back'): number {
  if (a.char.support === 'concentrate' || has(t, 'sleep') || has(t, 'stop') || has(t, 'charging')) return 100;
  const parry = t.char.reaction === 'parry' ? 20 : 0;
  let hit = 1;
  if (facing === 'front') hit *= 1 - t.classEv / 100;
  if (facing !== 'back') hit *= (1 - t.shieldEv / 100) * (1 - parry / 100);
  hit *= 1 - t.accessoryEv / 100;
  let pct = Math.round(hit * 100);
  if (has(a, 'blind')) pct = Math.floor(pct / 2);
  return pct;
}
