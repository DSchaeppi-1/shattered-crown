import { describe, it, expect } from 'vitest';
import { reachable, attackTiles } from '../src/engine/grid';
import { Battle } from '../src/engine/battle';
import { planTurn } from '../src/engine/ai';
import { battleUnits, newCompany, enemyUnits, WEAPONS } from '../src/data/roster';
import { unitFromCharacter, type Unit } from '../src/engine/unit';
import { newCharacter, addJp } from '../src/engine/character';
import { Rng } from '../src/engine/rng';
import { STARTING_PACK } from '../src/data/abilities';
import mapJson from '../src/data/maps/proving-grounds.json';

const flat = { width: 6, depth: 6, heights: Array.from({ length: 6 }, () => [0, 0, 0, 0, 0, 0]) };
const rng = new Rng(7);
function mk(team: 'player' | 'enemy', x: number, y: number, opts: Partial<Parameters<typeof newCharacter>[1]> = {}, id = 0): Unit {
  const c = newCharacter(rng, { name: `${team}${id}`, gender: 'male', level: 10, weapon: WEAPONS.levySword, ...opts });
  return unitFromCharacter(c, id, team, x, y);
}

describe('movement', () => {
  it('respects Move, Jump and enemy blocking', () => {
    const u = mk('player', 0, 0), foe = mk('enemy', 0, 1, {}, 1);
    Object.assign(u, { move: 2, jump: 1 });
    const cliff = { ...flat, heights: flat.heights.map((r) => [...r]) };
    cliff.heights[0][1] = 3;
    const r = reachable(cliff, u, [u, foe]);
    expect(r.dest.size).toBe(1);
  });
  it('can pass through allies but not stop on them', () => {
    const u = mk('player', 0, 0), ally = mk('player', 1, 0, {}, 1);
    Object.assign(u, { move: 2, jump: 3 });
    const r = reachable(flat, u, [u, ally]);
    expect(r.dest.has('1,0')).toBe(false);
    expect(r.dest.has('2,0')).toBe(true);
  });
  it('bows reach further from high ground', () => {
    const archer = mk('player', 0, 0, { weapon: WEAPONS.ashBow });
    const hill = { ...flat, heights: flat.heights.map((r) => [...r]) };
    hill.heights[0][0] = 4;
    expect(attackTiles(hill, archer).some((t) => t.x === 5 && t.y === 2)).toBe(true); // distance 7 = 5 + 2 height bonus
  });
});

describe('abilities', () => {
  it('charged spells resolve after their tick count and can be dodged by moving', () => {
    const caster = mk('player', 0, 0, { job: 'evoker' }, 0);
    caster.char.learned.push('fire1');
    const foe = mk('enemy', 3, 0, {}, 1);
    const b = new Battle(flat, [caster, foe], {}, 1);
    caster.ct = 100; foe.ct = 0; foe.speed = 1;
    expect(b.nextTurn()).toBe(caster);
    expect(b.use('fire1', 3, 0)).toBe(true);
    expect(caster.charge?.ticks).toBe(4);
    const hpBefore = foe.hp;
    b.wait(1, 0);
    // run the clock: spell resolves on tick 4, well before either unit acts again
    for (let i = 0; i < 4; i++) (b as unknown as { tick(): void }).tick();
    expect(caster.charge).toBeNull();
    expect(foe.hp).toBeLessThan(hpBefore);
    expect(caster.mp).toBe(caster.maxMp - 6);
  });
  it('magic damage scales with both Faiths', () => {
    const c = mk('player', 0, 0, { job: 'evoker', faith: 70 });
    const t1 = mk('enemy', 1, 0, { faith: 30 }, 1), t2 = mk('enemy', 2, 0, { faith: 90 }, 2);
    t1.sign = t2.sign = c.sign = 'Serpentarius';
    const b = new Battle(flat, [c, t1, t2]);
    const fire = { id: 'x', name: 'x', job: '', kind: 'action' as const, jp: 0, desc: '', range: 4, aoe: 0, vert: 0, target: 'enemy' as const, effects: [{ kind: 'magicDamage' as const, q: 14 }] };
    expect(b.preview(c, t2, fire).amount).toBeCloseTo(3 * b.preview(c, t1, fire).amount, -1);
  });
  it('poison ticks at end of turn and items are consumed', () => {
    const u = mk('player', 0, 0, { job: 'apothecary' });
    u.char.learned.push('useAntivenom');
    const foe = mk('enemy', 5, 5, {}, 1);
    const pack = { antivenom: 1 };
    const b = new Battle(flat, [u, foe], pack, 3);
    u.ct = 100;
    b.nextTurn();
    b.addStatus(u, 'poison');
    const hp = u.hp;
    b.wait(1, 0);
    expect(u.hp).toBe(hp - Math.floor(u.maxHp / 8));
    u.ct = 100; foe.ct = 0;
    b.nextTurn();
    expect(b.use('useAntivenom', 0, 0)).toBe(true);
    expect(u.statuses.poison).toBeUndefined();
    expect(pack.antivenom).toBe(0);
  });
  it('JP spills over to allies at 1/4', () => {
    const a = mk('player', 0, 0, {}, 0), ally = mk('player', 0, 1, {}, 1), foe = mk('enemy', 1, 0, {}, 2);
    const b = new Battle(flat, [a, ally, foe], {}, 5);
    a.ct = 100;
    b.nextTurn();
    b.use('attack', 1, 0);
    const earned = a.char.jobs.recruit.total;
    expect(earned).toBeGreaterThan(0);
    expect(ally.char.jobs.recruit.total).toBe(Math.floor(earned / 4));
  });
});

describe('full battle', () => {
  it('AI vs AI with abilities always terminates', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const company = newCompany(seed);
      // give the party a broad kit so many code paths run
      for (const c of company) { addJp(c, 'recruit', 2000); addJp(c, 'apothecary', 2000); }
      company[0].learned.push('focus', 'rally', 'hearten'); company[0].reaction = 'counterRush';
      company[3].learned.push('useStrongTonic', 'useAntivenom'); company[3].reaction = 'autoTonic';
      const units = battleUnits(company, seed);
      const b = new Battle(mapJson, units, { ...STARTING_PACK }, seed);
      for (const u of units) if (u.team === 'player') u.char.learned.push('mend', 'fire1');
      let turns = 0;
      while (b.nextTurn() && turns++ < 400) {
        const p = planTurn(b);
        if (p.move) b.move(p.move.x, p.move.y);
        if (p.ability && !b.outcome) b.use(p.ability, p.tx!, p.ty!);
        if (b.outcome) break;
        b.wait(p.face.fx, p.face.fy);
      }
      expect(b.outcome, `seed ${seed}`).not.toBeNull();
    }
  });
});

export { enemyUnits };
