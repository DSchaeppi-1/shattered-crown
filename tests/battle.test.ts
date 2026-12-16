import { describe, it, expect } from 'vitest';
import { reachable, attackTiles } from '../src/engine/grid';
import { Battle } from '../src/engine/battle';
import { planTurn } from '../src/engine/ai';
import { prologueUnits } from '../src/data/roster';
import mapJson from '../src/data/maps/proving-grounds.json';

const flat = { width: 5, depth: 5, heights: Array.from({ length: 5 }, () => [0, 0, 0, 0, 0]) };

describe('movement', () => {
  it('respects Move, Jump and enemy blocking', () => {
    const [u, , , , foe] = prologueUnits();
    Object.assign(u, { x: 0, y: 0, move: 2, jump: 1 });
    const cliff = { ...flat, heights: flat.heights.map((r) => [...r]) };
    cliff.heights[0][1] = 3;
    Object.assign(foe, { x: 0, y: 1 });
    const r = reachable(cliff, u, [u, foe]);
    expect(r.dest.has('1,0')).toBe(false); // too tall
    expect(r.dest.has('0,1')).toBe(false); // enemy
    expect(r.dest.size).toBe(1); // boxed in
  });
  it('can pass through allies but not stop on them', () => {
    const [u, ally] = prologueUnits();
    Object.assign(u, { x: 0, y: 0, move: 2, jump: 3 });
    Object.assign(ally, { x: 1, y: 0 });
    const r = reachable(flat, u, [u, ally]);
    expect(r.dest.has('1,0')).toBe(false);
    expect(r.dest.has('2,0')).toBe(true);
  });
  it('melee range 1, bows reach further from high ground', () => {
    const [u, archer] = prologueUnits();
    Object.assign(u, { x: 2, y: 2 });
    expect(attackTiles(flat, u).length).toBe(4);
    const hill = { ...flat, heights: flat.heights.map((r) => [...r]) };
    hill.heights[0][0] = 4;
    Object.assign(archer, { x: 0, y: 0 });
    expect(attackTiles(hill, archer).some((t) => t.x === 4 && t.y === 3)).toBe(true); // distance 7 with +2 height bonus
  });
});

describe('full battle', () => {
  it('AI vs AI always terminates with an outcome', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const b = new Battle(mapJson, prologueUnits(), seed);
      let turns = 0;
      while (b.nextTurn() && turns++ < 500) {
        const p = planTurn(b);
        if (p.move) b.move(p.move.x, p.move.y);
        if (p.target && !b.outcome) b.attack(p.target);
        if (b.outcome) break;
        b.wait(p.face.fx, p.face.fy);
      }
      expect(b.outcome, `seed ${seed}`).not.toBeNull();
    }
  });
});
