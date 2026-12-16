import { describe, it, expect } from 'vitest';
import proving from '../src/data/maps/proving-grounds.json';
import { CAMPAIGN_MAPS } from '../src/data/maps/campaign';
import { BATTLES, LOCATION, LOCATIONS, nextBattle, revealed } from '../src/data/story';
import { ITEM } from '../src/data/items';
import { ABILITY } from '../src/data/abilities';
import { JOB } from '../src/data/jobs';
import { autoKit, newCompany, patrolBattle, PROLOGUE_ENEMIES, storyBattle, storyCharacter, hireRecruit } from '../src/data/roster';
import { Battle } from '../src/engine/battle';
import { planTurn } from '../src/engine/ai';
import { isUnlocked, levelUp, newCharacter } from '../src/engine/character';
import { reachable, terrainAt, key, type Grid } from '../src/engine/grid';
import { unitFromCharacter } from '../src/engine/unit';
import { Rng } from '../src/engine/rng';
import { migrate } from '../src/game/save';
import { STARTING_PACK } from '../src/data/abilities';
import type { MapData } from '../src/render/terrain';

const MAPS: Record<string, MapData> = { proving: proving as MapData, ...CAMPAIGN_MAPS };

/** Tiles reachable from (x, y) for a Jump-3 walker, ignoring units. */
function region(g: Grid, x: number, y: number): Set<string> {
  const seen = new Set([key(x, y)]);
  const q = [[x, y]];
  while (q.length) {
    const [cx, cy] = q.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= g.width || ny >= g.depth || seen.has(key(nx, ny))) continue;
      if (Math.abs(g.heights[ny][nx] - g.heights[cy][cx]) > 3) continue;
      seen.add(key(nx, ny)); q.push([nx, ny]);
    }
  }
  return seen;
}

describe('campaign data', () => {
  it('has nine story battles across three chapters', () => {
    expect(BATTLES).toHaveLength(9);
    expect(new Set(BATTLES.map((b) => b.chapter))).toEqual(new Set([1, 2, 3]));
  });

  for (const def of BATTLES) {
    it(`${def.id}: map, tiles, objective and rewards are valid`, () => {
      const map = MAPS[def.map];
      expect(map, def.map).toBeDefined();
      expect(LOCATION[def.location]).toBeDefined();
      const enemies = def.id === 'prologue' ? PROLOGUE_ENEMIES : def.enemies;
      const tiles = [...def.start, ...enemies.map((e) => [e.x, e.y]), ...(def.guests ?? []).map((g) => [g.x, g.y])];
      expect(new Set(tiles.map(([x, y]) => key(x, y))).size, 'no shared tiles').toBe(tiles.length);
      const reach = region(map, def.start[0][0], def.start[0][1]);
      for (const [x, y] of tiles) {
        expect(x >= 0 && y >= 0 && x < map.width && y < map.depth, `${x},${y} in bounds`).toBe(true);
        expect(terrainAt(map, x, y), `${x},${y} not in water`).not.toBe('water');
        expect(reach.has(key(x, y)), `${def.id}: ${x},${y} reachable from the start`).toBe(true);
      }
      for (const e of enemies) expect(JOB[e.job], e.job).toBeDefined();
      for (const id of def.reward.items) expect(ITEM[id], id).toBeDefined();
      if (def.objective === 'leader') expect(def.enemies.filter((e) => e.leader)).toHaveLength(1);
      if (def.objective === 'protect') expect(def.guests?.filter((g) => g.protect)).toHaveLength(1);
      expect(def.intro.length).toBeGreaterThan(2);
      expect(def.outro.length).toBeGreaterThan(2);
    });
  }

  it('world links are two-way and every location is reachable from camp', () => {
    for (const l of LOCATIONS) for (const n of l.links) expect(LOCATION[n].links, `${l.id}-${n}`).toContain(l.id);
    const seen = new Set(['ashfall']); const q = ['ashfall'];
    while (q.length) for (const n of LOCATION[q.shift()!].links) if (!seen.has(n)) { seen.add(n); q.push(n); }
    expect(seen.size).toBe(LOCATIONS.length);
  });

  it('reveals the map as the story advances', () => {
    expect(nextBattle([])!.id).toBe('prologue');
    const done: string[] = [];
    for (const b of BATTLES) {
      expect(revealed(done).has(b.location), b.id).toBe(true);
      done.push(b.id);
    }
    expect(nextBattle(done)).toBeNull();
  });
});

describe('objectives', () => {
  const company = () => { const c = newCompany(3); c.forEach((x) => { while (x.level < 10) levelUp(x); }); return c; };

  it('defeating the leader wins while others still stand', () => {
    const def = BATTLES.find((b) => b.id === 'thornwood')!;
    const { units, objective } = storyBattle(def, company(), 3);
    const b = new Battle(MAPS[def.map], units, {}, 3); b.objective = objective;
    expect(objective.kind).toBe('leader');
    const leader = units.find((u) => u.leader)!;
    expect(leader.name).toBe('Gast the Red');
    leader.hp = 0; leader.deathCount = 3;
    b.nextTurn();
    expect(b.outcome).toBe('victory');
    expect(units.filter((u) => u.team === 'enemy' && u.hp > 0).length).toBeGreaterThan(0);
  });

  it('losing the protected guest loses the battle', () => {
    const def = BATTLES.find((b) => b.id === 'saltmere')!;
    const { units, objective } = storyBattle(def, company(), 4);
    const b = new Battle(MAPS[def.map], units, {}, 4); b.objective = objective;
    const guest = units.find((u) => u.guest)!;
    expect(objective).toEqual({ kind: 'protect', unitId: guest.id });
    expect(guest.char.job).toBe('numerist');
    expect(guest.statuses.protect).toBeGreaterThan(0);
    guest.hp = 0; guest.deathCount = 3;
    b.nextTurn();
    expect(b.outcome).toBe('defeat');
  });

  it('a guest alone does not keep the battle going', () => {
    const def = BATTLES.find((b) => b.id === 'saltmere')!;
    const { units, objective } = storyBattle(def, company(), 5);
    const b = new Battle(MAPS[def.map], units, {}, 5); b.objective = { kind: 'rout' };
    void objective;
    for (const u of units) if (u.team === 'player' && !u.guest) { u.hp = 0; u.deathCount = 3; }
    b.nextTurn();
    expect(b.outcome).toBe('defeat');
  });

  it('every story battle and a patrol play out AI vs AI', () => {
    BATTLES.forEach((def, i) => {
      const c = newCompany(i + 1);
      if (i >= 4) c.push(storyCharacter('oriel', 4 + i, i));
      c.forEach((x) => { while (x.level < 4 + i) levelUp(x); });
      const { units, objective } = storyBattle(def, c, i + 1);
      const b = new Battle(MAPS[def.map], units, { ...STARTING_PACK }, i + 1); b.objective = objective;
      let t = 0;
      while (b.nextTurn() && t++ < 700) { const p = planTurn(b); if (p.move) b.move(p.move.x, p.move.y); if (p.ability && !b.outcome) b.use(p.ability, p.tx!, p.ty!); if (b.outcome) break; b.wait(p.face.fx, p.face.fy); }
      expect(b.outcome, def.id).not.toBeNull();
    });
    const p = patrolBattle('ironvale', newCompany(9), 9);
    expect(p.units.filter((u) => u.team === 'enemy').length).toBeGreaterThanOrEqual(3);
    expect(p.def.map).toBe('ironvale');
  }, 60000);
});

describe('campaign characters', () => {
  it('Oriel is a Numerist who can reckon; Sera holds the story-only Oathknight job', () => {
    const o = storyCharacter('oriel', 7);
    expect(o.job).toBe('numerist');
    expect(isUnlocked(o, 'numerist')).toBe(true);
    expect(o.learned).toContain('gaugeCt');
    const s = storyCharacter('sera', 10);
    expect(s.job).toBe('oathknight');
    expect(s.equip.rh).toBe('oathblade');
    expect(s.learned).toEqual(expect.arrayContaining(['stillwardEdge', 'verdictBlade', 'sunderVow', 'stormOath', 'dawnbreak']));
    expect(o.story && s.story).toBe(true);
    // Nobody else can take up the Oathknight job.
    const other = newCompany(1)[0];
    expect(isUnlocked(other, 'oathknight')).toBe(false);
    expect(JOB.oathknight.unique).toBe(true);
  });

  it('generic enemies get a kit for their level, never pack-consuming abilities', () => {
    const c = newCharacter(new Rng(2), { name: 'x', gender: 'male', level: 10, job: 'apothecary' });
    autoKit(c, new Rng(2));
    expect(c.learned.every((id) => !(ABILITY[id].kind === 'action' && 'item' in ABILITY[id] && (ABILITY[id] as { item?: string }).item))).toBe(true);
    const e = newCharacter(new Rng(2), { name: 'y', gender: 'female', level: 8, job: 'evoker' });
    autoKit(e, new Rng(2));
    expect(e.learned.filter((id) => ABILITY[id].kind === 'action').length).toBeGreaterThan(2);
    const v = newCharacter(new Rng(2), { name: 'z', gender: 'male', level: 8, job: 'vanguard' });
    autoKit(v, new Rng(2));
    expect(v.reaction).toBe('parry');
  });

  it('hiring hall recruits start a little below the party', () => {
    const r = hireRecruit(5, 9);
    expect(r.level).toBe(7);
    expect(r.story).toBeFalsy();
  });
});

describe('terrain and saves', () => {
  it('wading into water ends the move unless the unit can cross it', () => {
    const g = { width: 5, depth: 1, heights: [[0, 0, 0, 0, 0]], terrainRows: ['ggwgg'] };
    const c = newCharacter(new Rng(1), { name: 'w', gender: 'male' });
    const u = unitFromCharacter(c, 0, 'player', 0, 0);
    u.move = 4;
    expect(reachable(g, u, [u]).dest.has('3,0')).toBe(false);
    expect(reachable(g, u, [u]).dest.has('2,0')).toBe(true);
    c.movement = 'waterStride';
    expect(reachable(g, u, [u]).dest.has('4,0')).toBe(true);
  });

  it('migrates a version 2 save into the campaign', () => {
    const company = newCompany(1);
    company.forEach((c) => delete c.story);
    const v3 = migrate({ version: 2, company, pack: {}, battlesWon: 3, gil: 900 } as never);
    expect(v3.version).toBe(3);
    expect(v3.story).toEqual({ done: ['prologue'], at: 'ashfall' });
    expect(v3.company.slice(0, 4).every((c) => c.story)).toBe(true);
    expect(v3.deploy).toHaveLength(4);
  });
});
