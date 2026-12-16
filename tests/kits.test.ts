import { describe, it, expect } from 'vitest';
import { Battle } from '../src/engine/battle';
import { planTurn } from '../src/engine/ai';
import { unitFromCharacter, type Unit } from '../src/engine/unit';
import { newCharacter } from '../src/engine/character';
import { Rng } from '../src/engine/rng';
import { ABILITIES, STARTING_PACK } from '../src/data/abilities';
import { JOBS } from '../src/data/jobs';
import mapJson from '../src/data/maps/proving-grounds.json';

const flat = { width: 8, depth: 8, heights: Array.from({ length: 8 }, () => Array(8).fill(0)), terrain: 'grass' };
let rng = new Rng(3);
function mk(team: 'player' | 'enemy', x: number, y: number, job: string, learned: string[] = [], id = 0, extra: Partial<Parameters<typeof newCharacter>[1]> = {}): Unit {
  const c = newCharacter(rng, { name: `${job}${id}`, gender: 'male', level: 20, equip: { rh: 'levySword' }, job, faith: 70, brave: 70, ...extra });
  c.learned.push(...learned);
  const u = unitFromCharacter(c, id, team, x, y);
  u.sign = 'Serpentarius';
  return u;
}
function turn(b: Battle, u: Unit) { for (const o of b.units) o.ct = o === u ? 100 : 0; expect(b.nextTurn()).toBe(u); }
const tick = (b: Battle, n: number) => { for (let i = 0; i < n; i++) (b as unknown as { tick(): void }).tick(); };

describe('kits', () => {
  it('every job but Mirror has learnable abilities', () => {
    for (const j of JOBS) {
      // Story-only jobs come with their arts innate (0 JP).
      const n = ABILITIES.filter((a) => a.job === j.id && (a.jp > 0 || j.unique)).length;
      if (j.id === 'mirror') expect(n).toBe(0); else expect(n, j.id).toBeGreaterThan(2);
    }
  });

  it('Leap: airborne while charging, untargetable, lands and strikes', () => {
    const l = mk('player', 0, 0, 'skylancer', ['leapReach3', 'leapHeight2'], 0, { equip: { rh: 'spear' } });
    const foe = mk('enemy', 3, 0, 'recruit', [], 1);
    const b = new Battle(flat, [l, foe], {}, 1);
    turn(b, l);
    expect(b.use('leap', 3, 0)).toBe(true);
    expect(l.statuses.airborne).toBeDefined();
    expect(b.unitAt(0, 0)).toBeUndefined();
    b.wait(1, 0);
    const hp = foe.hp;
    tick(b, 20);
    expect(l.statuses.airborne).toBeUndefined();
    expect(Math.abs(l.x - 3) + Math.abs(l.y - 0)).toBeLessThanOrEqual(2);
    expect(foe.hp).toBeLessThan(hp);
  });

  it('Reflect bounces a single-target spell to the far side', () => {
    const c = mk('player', 0, 0, 'evoker', ['nova'], 0);
    const shielded = mk('enemy', 2, 0, 'recruit', [], 1);
    const behind = mk('enemy', 4, 0, 'recruit', [], 2);
    const b = new Battle(flat, [c, shielded, behind], {}, 2);
    shielded.statuses.reflect = 99; c.mp = c.maxMp = 99;
    turn(b, c); b.use('nova', 2, 0); b.wait(1, 0);
    const h1 = shielded.hp, h2 = behind.hp;
    tick(b, 10);
    expect(shielded.hp).toBe(h1);
    expect(behind.hp).toBeLessThan(h2);
  });

  it('Invite recruits a foe; Lift Weapon takes their weapon', () => {
    rng = new Rng(9);
    const e = mk('player', 0, 0, 'envoy', ['invite'], 0);
    const foe = mk('enemy', 1, 0, 'recruit', [], 1, { brave: 0 });
    const r = mk('player', 0, 1, 'rogue', ['liftWeapon'], 2);
    const foe2 = mk('enemy', 1, 1, 'recruit', [], 3, { brave: 0 });
    const b = new Battle(flat, [e, foe, r, foe2], {}, 4);
    for (let i = 0; i < 30 && foe.team === 'enemy'; i++) { turn(b, e); b.use('invite', 1, 0); b.wait(1, 0); }
    expect(foe.team).toBe('player');
    expect(b.loot.recruits).toContain(foe.char);
    for (let i = 0; i < 30 && foe2.weapon.type !== 'unarmed'; i++) { turn(b, r); foe2.fx = -1; foe2.fy = 0; b.use('liftWeapon', 1, 1); b.wait(1, 0); }
    expect(foe2.weapon.type).toBe('unarmed');
    expect(foe2.char.equip.rh).toBeUndefined();
    expect(b.loot.items).toEqual(['levySword']);
  });

  it('Songs repeat until the singer\'s next turn', () => {
    const bard = mk('player', 0, 0, 'troubadour', ['lifeBallad'], 0, { equip: { rh: 'lyre' } });
    const ally = mk('player', 5, 5, 'recruit', [], 1);
    const foe = mk('enemy', 7, 7, 'recruit', [], 2);
    const b = new Battle(flat, [bard, ally, foe], {}, 5);
    turn(b, bard); b.use('lifeBallad', 0, 0); b.wait(1, 0);
    ally.hp = 1;
    tick(b, 6); const after1 = ally.hp;
    tick(b, 6); const after2 = ally.hp;
    expect(after1).toBeGreaterThan(1);
    expect(after2).toBeGreaterThan(after1);
    bard.ct = 100; foe.ct = 0; ally.ct = 0;
    b.nextTurn();
    expect(bard.statuses.performing).toBeUndefined();
    expect(bard.charge).toBeNull();
  });

  it('Reckoning casts free and instantly on every unit whose level divides', () => {
    const n = mk('player', 0, 0, 'numerist', ['gaugeLevel', 'factor3', 'fire1'], 0);
    const a = mk('enemy', 3, 3, 'recruit', [], 1), bb = mk('enemy', 5, 5, 'recruit', [], 2);
    a.level = 9; bb.level = 10; n.level = 20;
    const b = new Battle(flat, [n, a, bb], {}, 6);
    turn(b, n);
    const mp = n.mp, ha = a.hp, hb = bb.hp;
    expect(b.reckon('fire1', 'gaugeLevel', 'factor3')).toBe(true);
    expect(a.hp).toBeLessThan(ha);
    expect(bb.hp).toBe(hb);
    expect(n.mp).toBe(mp);
  });

  it('Mirror echoes an ally\'s action', () => {
    const r = mk('player', 0, 0, 'recruit', ['stoneToss'], 0);
    const m = mk('player', 0, 2, 'mirror', [], 1);
    const f1 = mk('enemy', 3, 0, 'recruit', [], 2), f2 = mk('enemy', 3, 2, 'recruit', [], 3);
    const b = new Battle(flat, [r, m, f1, f2], {}, 7);
    const events: string[] = [];
    b.on((e) => { if (e.type === 'action') events.push(`${e.unit.name}:${e.reaction ?? ''}`); });
    turn(b, r); b.use('stoneToss', 3, 0);
    expect(events).toContain(`${m.name}:Echo`);
  });

  it('Terrain abilities only target matching ground', () => {
    const w = mk('player', 4, 4, 'wayshaper', ['gritStorm', 'thornwhip'], 0);
    const b = new Battle(mapJson, [w, mk('enemy', 9, 9, 'recruit', [], 1)], {}, 8);
    const sand = b.rangeTiles(w, b.commands(w)[0].abilities.find((a) => a.id === 'gritStorm')!);
    expect(sand.length).toBeGreaterThan(0);
    expect(sand.every((t) => mapJson.terrainRows[t.y][t.x] === 'a')).toBe(true);
  });

  it('Charm makes a foe fight its own side', () => {
    const p = mk('player', 0, 0, 'recruit', [], 0);
    const charmed = mk('enemy', 4, 4, 'recruit', [], 1);
    const other = mk('enemy', 4, 5, 'recruit', [], 2);
    charmed.statuses.charm = 30;
    const b = new Battle(flat, [p, charmed, other], {}, 9);
    turn(b, charmed);
    const plan = planTurn(b);
    expect(plan.tx === other.x && plan.ty === other.y).toBe(true);
  });
});

describe('stress', () => {
  it('random jobs with full kits fight to a finish without errors', () => {
    const jobs = JOBS.map((j) => j.id);
    const weaponFor: Record<string, string> = { ranger: 'ashBow', evoker: 'emberRod', cleric: 'oakStaff', chronomancer: 'oakStaff', seer: 'oakStaff', conjurer: 'emberRod', skylancer: 'spear', bladesworn: 'katIron', shadowblade: 'shadowKnife', troubadour: 'lyre', dervish: 'silkScarf', numerist: 'warLexicon', envoy: 'pistol' };
    for (let seed = 1; seed <= 25; seed++) {
      rng = new Rng(seed);
      const units: Unit[] = [];
      for (let i = 0; i < 8; i++) {
        const job = jobs[(seed * 7 + i * 3) % jobs.length];
        const team = i < 4 ? 'player' : 'enemy';
        const gender = job === 'dervish' ? 'female' : 'male';
        const learned = ABILITIES.filter((a) => a.job === job || a.job === 'apothecary').map((a) => a.id);
        const u = mk(team, team === 'player' ? i : 9 - (i - 4), team === 'player' ? 0 : 9, job, learned, i, { gender, equip: job === 'brawler' || job === 'mirror' ? {} : { rh: weaponFor[job] ?? 'levySword' } });
        u.char.secondary = 'apothecary';
        const passives = ABILITIES.filter((a) => a.job === job && a.kind !== 'action');
        for (const p of passives) (u.char as unknown as Record<string, string>)[p.kind] = p.id;
        units.push(u);
      }
      const b = new Battle(mapJson, units, { ...STARTING_PACK }, seed);
      let turns = 0;
      while (b.nextTurn() && turns++ < 600) {
        const p = planTurn(b);
        if (p.move) b.move(p.move.x, p.move.y);
        if (p.ability && !b.outcome) b.use(p.ability, p.tx!, p.ty!);
        if (b.outcome) break;
        b.wait(p.face.fx, p.face.fy);
      }
      expect(turns, `seed ${seed} ran out of turns`).toBeLessThan(600);
    }
  });
});
