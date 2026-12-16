import { describe, it, expect } from 'vitest';
import { nextActor, endTurn, predictTurns } from '../src/engine/clock';
import { weaponDamage, magicDamage, magicHit, physicalHit, attackFacing, jobLevel, jpGain, expGain } from '../src/engine/formulas';
import { zodiacMultiplier } from '../src/engine/zodiac';
import { Rng } from '../src/engine/rng';

describe('CT clock', () => {
  it('faster unit acts first and more often', () => {
    const order = predictTurns([{ id: 0, speed: 10, ct: 0 }, { id: 1, speed: 5, ct: 0 }], 6);
    expect(order.filter((i) => i === 0).length).toBe(4);
  });
  it('ties go to the lowest id', () => {
    expect(nextActor([{ id: 1, speed: 10, ct: 0 }, { id: 0, speed: 10, ct: 0 }])!.id).toBe(0);
  });
  it('end-turn CT costs and 60 cap', () => {
    const u = { id: 0, speed: 8, ct: 104 };
    endTurn(u, true, true); expect(u.ct).toBe(4);
    u.ct = 150; endTurn(u, false, false); expect(u.ct).toBe(60);
    u.ct = 100; endTurn(u, true, false); expect(u.ct).toBe(20);
  });
});

describe('formulas', () => {
  const a = { pa: 10, ma: 8, speed: 8, brave: 70, faith: 60 };
  const rng = new Rng(1);
  it('weapon types', () => {
    expect(weaponDamage(a, { type: 'sword', wp: 8 }, rng)).toBe(80);
    expect(weaponDamage(a, { type: 'knightSword', wp: 10 }, rng)).toBe(70);
    expect(weaponDamage(a, { type: 'dagger', wp: 4 }, rng)).toBe(36);
    expect(weaponDamage(a, { type: 'gun', wp: 6 }, rng)).toBe(36);
    expect(weaponDamage(a, { type: 'unarmed', wp: 0 }, rng)).toBe(70);
  });
  it('magic scales with both faiths', () => {
    expect(magicDamage(10, 14, 70, 50)).toBe(49);
    expect(magicHit(10, 140, 70, 70)).toBe(73);
  });
  it('facing and evasion', () => {
    const t = { x: 0, y: 0, fx: 1, fy: 0 };
    expect(attackFacing({ x: 1, y: 0 }, t)).toBe('front');
    expect(attackFacing({ x: -1, y: 0 }, t)).toBe('back');
    expect(attackFacing({ x: 0, y: 1 }, t)).toBe('side');
    const ev = { classEv: 10, shieldEv: 20, accessoryEv: 0 };
    expect(physicalHit('front', ev)).toBe(72);
    expect(physicalHit('side', ev)).toBe(80);
    expect(physicalHit('back', ev)).toBe(100);
  });
  it('progression', () => {
    expect(jobLevel(0)).toBe(1);
    expect(jobLevel(700)).toBe(4);
    expect(jobLevel(3000)).toBe(8);
    expect(jpGain(8, 1)).toBe(12);
    expect(expGain(5, 7, false)).toBe(12);
  });
  it('zodiac', () => {
    expect(zodiacMultiplier('Aries', 'male', 'Leo', 'female')).toBe(1.25);
    expect(zodiacMultiplier('Aries', 'male', 'Cancer', 'male')).toBe(0.75);
    expect(zodiacMultiplier('Aries', 'male', 'Libra', 'female')).toBe(1.5);
    expect(zodiacMultiplier('Aries', 'male', 'Libra', 'male')).toBe(0.5);
  });
});
