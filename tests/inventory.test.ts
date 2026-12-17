import { describe, expect, it } from 'vitest';
import { ITEMS, ITEM } from '../src/data/items';
import { FAMILY_CHAFF, HUMAN_CHAFF, MONSTERS } from '../src/data/monsters';
import { BATTLES, OPENING } from '../src/data/story';
import { fresh } from '../src/game/save';
import { invTabOf, packFor, chaffValue } from '../src/ui/inventory';
import { sellPrice } from '../src/ui/shop';
import { jumpStory, setLevel } from '../src/ui/dev';

describe('inventory tabs', () => {
  it('puts every item in exactly one of the four tabs', () => {
    for (const i of ITEMS) expect(invTabOf(i.id), i.id).not.toBeNull();
    expect(invTabOf('longSword')).toBe('equipment');
    expect(invTabOf('tonic')).toBe('usable');
    expect(invTabOf('charterIron')).toBe('quest');
    expect(invTabOf('wyrmScale')).toBe('chaff');
  });
  it('lists only what the pack holds, per tab', () => {
    const d = fresh();
    d.pack.wyrmScale = 2; d.pack.gremlinEar = 3; d.pack.ducalSilver = 1;
    expect(packFor(d, 'chaff').map(([i, n]) => [i.id, n])).toEqual(expect.arrayContaining([['wyrmScale', 2], ['gremlinEar', 3]]));
    expect(packFor(d, 'quest').map(([i]) => i.id)).toEqual(['ducalSilver']);
    expect(packFor(d, 'usable').every(([i]) => i.slot === 'consumable')).toBe(true);
    expect(chaffValue(d)).toBe(ITEM.wyrmScale.price * 2 + ITEM.gremlinEar.price * 3);
  });
  it('gives chaff and quest items no purchase price and sells chaff for its full value', () => {
    for (const i of ITEMS.filter((x) => x.slot === 'quest')) expect(i.price).toBe(0);
    for (const i of ITEMS.filter((x) => x.slot === 'chaff')) { expect(i.price).toBeGreaterThan(0); expect(sellPrice(i)).toBe(i.price); }
    expect(sellPrice(ITEM.longSword)).toBe(Math.floor(ITEM.longSword.price / 2));
  });
  it('maps every monster family and human scrap to real chaff', () => {
    for (const m of MONSTERS) expect(ITEM[FAMILY_CHAFF[m.family]]?.slot, m.id).toBe('chaff');
    for (const id of HUMAN_CHAFF) expect(ITEM[id]?.slot).toBe('chaff');
  });
  it('hands out every quest item through story rewards', () => {
    const rewarded = new Set(BATTLES.flatMap((b) => b.reward.items));
    for (const i of ITEMS.filter((x) => x.slot === 'quest')) expect(rewarded.has(i.id), i.id).toBe(true);
  });
});

describe('opening and dev tools', () => {
  it('has a cold open before the first fight', () => {
    expect(OPENING.length).toBeGreaterThanOrEqual(6);
    expect(BATTLES[0].id).toBe('prologue');
  });
  it('jumps the story, adds joiners and quest items, and sets levels both ways', () => {
    const d = fresh();
    jumpStory(d, 5);
    expect(d.story.done).toEqual(BATTLES.slice(0, 5).map((b) => b.id));
    expect(d.company.some((c) => c.name === 'Oriel')).toBe(true);
    expect(d.pack.charterMarrow).toBe(1);
    expect(d.pack.charterArchive ?? 0).toBe(0);
    const c = d.company[0];
    const hp = c.raw.hp;
    setLevel(c, 30); expect(c.level).toBe(30); expect(c.raw.hp).toBeGreaterThan(hp);
    setLevel(c, 3); expect(c.level).toBe(3);
    setLevel(c, 500); expect(c.level).toBe(99);
  });
});
