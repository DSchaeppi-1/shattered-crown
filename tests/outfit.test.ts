import { describe, it, expect } from 'vitest';
import { newCharacter, canEquip, type GearSlot } from '../src/engine/character';
import { outfit, itemLevel, TIER_LEVEL } from '../src/engine/outfit';
import { Rng } from '../src/engine/rng';
import { ITEM, ITEMS } from '../src/data/items';
import { JOBS } from '../src/data/jobs';
import { enemyUnits, PROLOGUE_ENEMIES, battleUnits, newCompany } from '../src/data/roster';

const mk = (job: string, level: number, gender: 'male' | 'female' = 'male') => newCharacter(new Rng(level), { name: job, gender, level, job });

describe('enemy outfitting', () => {
  it('only hands out gear the job may use and the level allows', () => {
    for (const j of JOBS) for (const level of [1, 10, 25, 50]) for (const g of ['male', 'female'] as const) {
      if (j.gender && j.gender !== g) continue;
      const c = mk(j.id, level, g);
      outfit(c, new Rng(level));
      for (const [slot, id] of Object.entries(c.equip)) {
        expect(canEquip(c, id!, slot as GearSlot), `${j.id} ${slot} ${id}`).toBe(true);
        if (slot !== 'rh') expect(itemLevel(ITEM[id!])).toBeLessThanOrEqual(level);
      }
      if (j.id !== 'mirror' && j.weapons.length) expect(c.equip.rh, j.id).toBeDefined();
    }
  });

  it('falls back to the lowest-level weapon when none fits', () => {
    const c = mk('skylancer', 1); outfit(c, new Rng(1));
    expect(c.equip.rh).toBe('javelin');
  });

  it('never hands out rare (unsold) items', () => {
    const c = mk('vanguard', 99); outfit(c, new Rng(1));
    for (const id of Object.values(c.equip)) expect(ITEM[id!].tier).toBeLessThan(9);
  });

  it('gives better gear at higher levels', () => {
    const lo = mk('vanguard', 3), hi = mk('vanguard', 30);
    outfit(lo, new Rng(1)); outfit(hi, new Rng(1));
    expect(ITEM[hi.equip.rh!].wp!).toBeGreaterThan(ITEM[lo.equip.rh!].wp!);
    expect(ITEM[hi.equip.body!].hp!).toBeGreaterThan(ITEM[lo.equip.body!].hp!);
  });

  it('a gear bonus outfits above the unit level', () => {
    const a = mk('vanguard', 10), b = mk('vanguard', 10);
    outfit(a, new Rng(2)); outfit(b, new Rng(2), { bonus: 10 });
    expect(ITEM[b.equip.body!].hp!).toBeGreaterThan(ITEM[a.equip.body!].hp!);
  });

  it('keeps fixed slots and respects two-handed weapons', () => {
    const c = mk('ranger', 20); outfit(c, new Rng(3), { fixed: { acc: 'marchBoots' } });
    expect(c.equip.acc).toBe('marchBoots');
    expect(ITEM[c.equip.rh!].twoHanded).toBe(true);
    expect(c.equip.lh).toBeUndefined();
  });

  it('tier levels rise with tier', () => {
    for (let i = 1; i < TIER_LEVEL.length; i++) expect(TIER_LEVEL[i]).toBeGreaterThan(TIER_LEVEL[i - 1]);
    expect(ITEMS.some(i => i.tier === 0 && i.slot === 'body')).toBe(true);
  });
});

describe('enemy scaling', () => {
  it('the prologue squad matches its hand-picked gear at the starting party level', () => {
    const foes = battleUnits(newCompany(1), 1).filter(u => u.team === 'enemy');
    expect(foes.map(u => u.char.level)).toEqual(PROLOGUE_ENEMIES.map(s => s.level));
    expect(foes.map(u => u.char.equip)).toEqual(PROLOGUE_ENEMIES.map(s => s.equip));
  });

  it('scales level and gear with the party', () => {
    const foes = enemyUnits(PROLOGUE_ENEMIES, 4, 1, 20);
    expect(foes[0].char.level).toBe(18);
    expect(foes[1].char.level).toBe(17);
    expect(ITEM[foes[1].char.equip.rh!].wp!).toBeGreaterThan(ITEM.levySword.wp!);
    expect(foes.every(u => u.char.equip.body)).toBe(true);
    // weapon types stay in character: axe brigand, sword brigand, rod evoker, knife cutpurse
    expect(foes.map(u => ITEM[u.char.equip.rh!].cat)).toEqual(['axe', 'sword', 'rod', 'dagger']);
  });

  it('is deterministic for a seed', () => {
    const a = enemyUnits(PROLOGUE_ENEMIES, 4, 7, 15).map(u => u.char.equip);
    const b = enemyUnits(PROLOGUE_ENEMIES, 4, 7, 15).map(u => u.char.equip);
    expect(a).toEqual(b);
  });
});
