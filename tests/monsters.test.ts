import { describe, it, expect } from 'vitest';
import { CAMPAIGN_MAPS } from '../src/data/maps/campaign';
import { BATTLE, LOCATIONS } from '../src/data/story';
import { ITEM } from '../src/data/items';
import { ABILITY, ABILITIES, type ActionAbility } from '../src/data/abilities';
import { JOB, JOBS } from '../src/data/jobs';
import { FAMILIES, MONSTERS, MONSTER, MONSTER_ABILITIES, skillsOf, speciesOf, tierFor } from '../src/data/monsters';
import { layEgg, newCompany, newMonster, patrolBattle } from '../src/data/roster';
import { Battle } from '../src/engine/battle';
import { planTurn } from '../src/engine/ai';
import { canEquip, changeJob, derived, levelUp, newCharacter } from '../src/engine/character';
import { unitFromCharacter, type Unit } from '../src/engine/unit';
import { Rng } from '../src/engine/rng';
import { fxFor } from '../src/render/fxkind';
import type { MapData } from '../src/render/terrain';

const MAP = CAMPAIGN_MAPS.thornwood as MapData;
const human = (seed: number, job = 'rogue') => { const c = newCharacter(new Rng(seed), { name: 'H', gender: 'male', level: 20, job }); c.jobs[job] = { jp: 0, total: 0 }; return c; };
const ready = (b: Battle, u: Unit) => { for (const o of b.units) o.ct = o === u ? 100 : 0; expect(b.nextTurn()).toBe(u); };

describe('monster data', () => {
  it('has eight families of three tiers, every skill defined and innate', () => {
    expect(FAMILIES).toHaveLength(8);
    expect(MONSTERS).toHaveLength(24);
    for (const f of FAMILIES) expect(MONSTERS.filter((m) => m.family === f.id).map((m) => m.tier).sort()).toEqual([1, 2, 3]);
    for (const m of MONSTERS) {
      expect(JOB[m.id]?.monster, m.id).toBe(true);
      expect(JOBS.some((j) => j.id === m.id), 'not in the job tree').toBe(false);
      for (const id of skillsOf(m.id)) { expect(ABILITY[id]?.kind, `${m.id}:${id}`).toBe('action'); expect(ABILITY[id].jp).toBe(0); }
      expect(m.skills).not.toContain(m.beast);
      expect(ITEM[m.poach.common], m.poach.common).toBeDefined();
      expect(ITEM[m.poach.rare], m.poach.rare).toBeDefined();
    }
    expect(new Set(ABILITIES.map((a) => a.id)).size).toBe(ABILITIES.length);
    for (const a of MONSTER_ABILITIES) expect(fxFor(a, 'unarmed').style).toBeTruthy();
  });

  it('tiers step up with the party level', () => {
    expect([1, 9, 10, 24, 25, 60].map(tierFor)).toEqual([1, 1, 2, 2, 3, 3]);
    const t1 = newMonster(new Rng(1), speciesOf('wyrm', 1).id, 20), t3 = newMonster(new Rng(1), speciesOf('wyrm', 3).id, 20);
    expect(derived(t3).maxHp).toBeGreaterThan(derived(t1).maxHp);
  });

  it('monsters use monster stats, fight bare-handed and never change job or carry gear', () => {
    const c = newMonster(new Rng(2), 'gremlin', 10);
    expect(c.gender).toBe('monster');
    expect(c.raw.hp).toBeGreaterThanOrEqual(573440);
    expect(c.learned).toEqual(skillsOf('gremlin'));
    expect(derived(c).weapon.type).toBe('unarmed');
    expect(canEquip(c, 'tunic', 'body')).toBe(false);
    expect(changeJob(c, 'recruit')).toBe(false);
    expect(changeJob(human(1, 'recruit'), 'gremlin')).toBe(false);
    levelUp(c); expect(c.level).toBe(11);
    // Family traits: cinderlings float and absorb fire; gazers fly.
    const bomb = derived(newMonster(new Rng(3), 'cinderling', 5));
    expect(bomb.absorb).toContain('fire'); expect(bomb.always).toContain('float');
    expect(newMonster(new Rng(3), 'gazer', 5).movement).toBe('fly');
  });
});

describe('monster rules', () => {
  const setup = (monsterJob: string, poacher = 'poach') => {
    const r = human(4); r.support = poacher;
    const pu = unitFromCharacter(r, 0, 'player', 3, 3, 1, 0);
    const mu = unitFromCharacter(newMonster(new Rng(5), monsterJob, 5), 1, 'enemy', 4, 3, -1, 0);
    const b = new Battle(MAP, [pu, mu, unitFromCharacter(newMonster(new Rng(6), 'gremlin', 1), 2, 'enemy', 10, 10)], {}, 7);
    return { b, pu, mu };
  };

  it('poaching a monster removes it and banks its goods', () => {
    const { b, pu, mu } = setup('prowler');
    mu.hp = 1; mu.classEv = 0;
    ready(b, pu);
    const events: string[] = [];
    b.on((e) => events.push(e.type));
    expect(b.use('attack', mu.x, mu.y)).toBe(true);
    expect(mu.poached).toBe(true);
    expect(mu.crystal).toBe(true);
    expect(b.loot.poached).toHaveLength(1);
    expect([MONSTER.prowler.poach.common, MONSTER.prowler.poach.rare]).toContain(b.loot.poached[0]);
    expect(events).toContain('poached');
  });

  it('without Poach the monster just falls', () => {
    const { b, pu, mu } = setup('prowler', 'jpBoost');
    mu.hp = 1; mu.classEv = 0;
    ready(b, pu);
    b.use('attack', mu.x, mu.y);
    expect(mu.deathCount).toBe(3);
    expect(mu.poached).toBeFalsy();
    expect(b.loot.poached).toHaveLength(0);
  });

  it('healing hurts the undead; regen too', () => {
    const { b, pu, mu } = setup('rattlebones');
    b.pack.tonic = 1;
    const before = mu.hp;
    ready(b, pu);
    b.use('useTonic', mu.x, mu.y);
    expect(mu.hp).toBe(Math.max(0, before - 30));
    expect(b.preview(pu, mu, ABILITY.mend as ActionAbility).kind).toBe('damage');
    mu.hp = mu.maxHp; mu.statuses.regen = 10;
    ready(b, mu);
    b.wait(-1, 0);
    expect(mu.hp).toBe(mu.maxHp - Math.floor(mu.maxHp / 8));
  });

  it('the undead may rise when their count runs out', () => {
    let rose = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const { b, mu } = setup('rattlebones');
      const b2 = new Battle(MAP, b.units, {}, seed);
      mu.hp = 0; mu.deathCount = 1;
      for (const o of b2.units) o.ct = o === mu ? 100 : 0;
      b2.nextTurn();
      if (mu.deathCount === null && mu.hp === mu.maxHp) rose++; else expect(mu.crystal).toBe(true);
    }
    expect(rose).toBeGreaterThan(2);
    expect(rose).toBeLessThan(18);
  });

  it('the beast skill needs an adjacent ally with Beastmaster', () => {
    const tamer = human(8, 'envoy');
    const pet = newMonster(new Rng(9), 'plumedStrider', 8);
    const tu = unitFromCharacter(tamer, 0, 'player', 3, 3);
    const mu = unitFromCharacter(pet, 1, 'player', 5, 3);
    const b = new Battle(MAP, [tu, mu, unitFromCharacter(newMonster(new Rng(1), 'gremlin', 1), 2, 'enemy', 10, 10)], {}, 1);
    const names = () => b.commands(mu)[0].abilities.map((a) => a.id);
    expect(names()).not.toContain('strCleanse');
    tamer.support = 'beastmaster';
    expect(names()).not.toContain('strCleanse');
    mu.x = 4;
    expect(names()).toContain('strCleanse');
  });

  it('Parley needs Beast Tongue on monsters; Invite needs Tame, and recruits the beast', () => {
    const { b, pu, mu } = setup('gremlin', 'jpBoost');
    pu.job = 'envoy'; pu.ma = 60; mu.char.reaction = null; mu.faith = 100; pu.faith = 100;
    ready(b, pu);
    b.use('invite', mu.x, mu.y);
    expect(mu.team).toBe('enemy');
    pu.char.support = 'tame';
    let joined = false;
    for (let i = 0; i < 10 && !joined; i++) { ready(b, pu); b.use('invite', mu.x, mu.y); joined = mu.team === 'player'; if (!joined) b.wait(1, 0); }
    expect(joined).toBe(true);
    expect(b.loot.recruits).toContain(mu.char);
  });

  it('Burst hits its neighbours for its HP and fells the cinderling', () => {
    const bomb = unitFromCharacter(newMonster(new Rng(1), 'cinderling', 8), 0, 'enemy', 4, 4);
    const foe = unitFromCharacter(human(2), 1, 'player', 5, 4);
    foe.maxHp = foe.hp = 999;
    const b = new Battle(MAP, [bomb, foe, unitFromCharacter(human(3), 2, 'player', 10, 10)], {}, 1);
    ready(b, bomb);
    const hp = bomb.hp;
    expect(b.preview(bomb, foe, ABILITY.cinBurst as ActionAbility).amount).toBe(hp);
    b.use('cinBurst', bomb.x, bomb.y);
    expect(foe.hp).toBeLessThanOrEqual(999 - hp + 0);
    expect(bomb.deathCount).toBe(3);
  });

  it('Spite Punch deals the HP the gremlin has lost', () => {
    const g = unitFromCharacter(newMonster(new Rng(1), 'graveGremlin', 12), 0, 'enemy', 4, 4);
    const foe = unitFromCharacter(human(2), 1, 'player', 5, 4);
    const b = new Battle(MAP, [g, foe], {}, 1);
    g.hp = g.maxHp - 25;
    expect(b.preview(g, foe, ABILITY.grmGrudge as ActionAbility).amount).toBe(25);
  });
});

describe('monster encounters and breeding', () => {
  it('locations with monsters field monster packs, and those battles play out', () => {
    expect(LOCATIONS.filter((l) => l.patrol?.monsters?.length).length).toBeGreaterThanOrEqual(6);
    let packs = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const company = newCompany(seed);
      company.forEach((x) => { while (x.level < 12) levelUp(x); });
      const p = patrolBattle('thornwood', company, seed);
      const foes = p.units.filter((u) => u.team === 'enemy');
      if (!foes.every((u) => MONSTER[u.job])) continue;
      packs++;
      for (const f of foes) expect(MONSTER[f.job].tier).toBeGreaterThanOrEqual(2);
      const b = new Battle(CAMPAIGN_MAPS[p.def.map] as MapData, p.units, {}, seed); b.objective = p.objective;
      let t = 0;
      while (b.nextTurn() && t++ < 600) { const pl = planTurn(b); if (pl.move) b.move(pl.move.x, pl.move.y); if (pl.ability && !b.outcome) b.use(pl.ability, pl.tx!, pl.ty!); if (b.outcome) break; b.wait(pl.face.fx, pl.face.fy); }
      expect(b.outcome).not.toBeNull();
    }
    expect(packs).toBeGreaterThan(1);
    expect(BATTLE.thornwood).toBeDefined();
  }, 60000);

  it('a monster in the company sometimes lays an egg of its family', () => {
    const company = [...newCompany(1), newMonster(new Rng(1), 'duskStrider', 12)];
    const eggs = Array.from({ length: 200 }, (_, s) => layEgg(company, s, 12)).filter(Boolean);
    expect(eggs.length).toBeGreaterThan(3);
    expect(eggs.length).toBeLessThan(40);
    for (const e of eggs) expect(MONSTER[e!.job].family).toBe('strider');
    expect(layEgg(newCompany(1), 1, 5)).toBeNull();
  });
});
