import { describe, it, expect } from 'vitest';
import { Battle } from '../src/engine/battle';
import { canEquip, derived, equipItem, newCharacter, validateEquip, changeJob, addJp } from '../src/engine/character';
import { unitFromCharacter, type Unit } from '../src/engine/unit';
import { Rng } from '../src/engine/rng';
import { ITEMS, ITEM } from '../src/data/items';
import { ABILITIES } from '../src/data/abilities';
import { JOBS } from '../src/data/jobs';

const flat = { width: 8, depth: 8, heights: Array.from({ length: 8 }, () => Array(8).fill(0)) };
let rng = new Rng(5);
const char = (job = 'recruit', equip = {}, extra = {}) => newCharacter(rng, { name: job, gender: 'male', level: 15, job, equip, faith: 70, brave: 70, ...extra });
function unit(team: 'player' | 'enemy', x: number, y: number, job: string, equip = {}, learned: string[] = [], id = 0, extra = {}): Unit {
  const c = char(job, equip, extra); c.learned.push(...learned);
  const u = unitFromCharacter(c, id, team, x, y); u.sign = 'Serpentarius'; return u;
}
const turn = (b: Battle, u: Unit) => { for (const o of b.units) o.ct = o === u ? 100 : 0; expect(b.nextTurn()).toBe(u); };

describe('item data', () => {
  it('ids are unique, every weapon has a range, and every ability item reference exists', () => {
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length);
    for (const i of ITEMS) if (i.slot === 'weapon') expect(i.range, i.id).toBeGreaterThan(0);
    for (const a of ABILITIES) if (a.kind === 'action') {
      if (a.item) expect(ITEM[a.item], `${a.id} -> ${a.item}`).toBeDefined();
      if (a.needs) expect(ITEM[a.needs], `${a.id} -> ${a.needs}`).toBeDefined();
    }
  });
  it('every job except Mirror and Brawler has at least one weapon for sale or found', () => {
    for (const j of JOBS) if (j.id !== 'mirror' && j.id !== 'brawler') expect(ITEMS.some((i) => i.slot === 'weapon' && (j.weapons as string[]).includes(i.cat)), j.id).toBe(true);
  });
});

describe('equip rules', () => {
  it('job weapon and armor categories are enforced; Equip supports widen them', () => {
    const c = char('recruit');
    expect(canEquip(c, 'levySword', 'rh')).toBe(true);
    expect(canEquip(c, 'ashBow', 'rh')).toBe(false);
    expect(canEquip(c, 'ironHelm', 'head')).toBe(false);
    expect(canEquip(c, 'leatherCap', 'head')).toBe(true);
    expect(canEquip(c, 'bucklerS', 'lh')).toBe(false);
    c.support = 'equipShield';
    expect(canEquip(c, 'bucklerS', 'lh')).toBe(true);
    c.support = 'equipArmor';
    expect(canEquip(c, 'ironHelm', 'head')).toBe(true);
  });
  it('two-handed weapons clear the off hand; changing job returns illegal gear', () => {
    const c = char('vanguard');
    const inv: Record<string, number> = { levySword: 1, bucklerS: 1, ironHelm: 1 };
    expect(equipItem(c, 'rh', 'levySword', inv)).toBe(true);
    expect(equipItem(c, 'lh', 'bucklerS', inv)).toBe(true);
    expect(equipItem(c, 'head', 'ironHelm', inv)).toBe(true);
    expect(inv.ironHelm).toBe(0);
    addJp(c, 'recruit', 500); changeJob(c, 'recruit'); validateEquip(c, inv);
    expect(c.equip.head).toBeUndefined();
    expect(c.equip.lh).toBeUndefined();
    expect(inv.ironHelm).toBe(1);
    expect(inv.bucklerS).toBe(1);
    expect(c.equip.rh).toBe('levySword');
  });
  it('gear adds HP, stats and evasion', () => {
    const bare = derived(char('vanguard'));
    rng = new Rng(5);
    const geared = derived(char('vanguard', { head: 'ironHelm', body: 'chainMail', lh: 'kiteShield', acc: 'leatherCape' }));
    rng = new Rng(5);
    expect(geared.maxHp - derived(char('vanguard')).maxHp).toBe(70);
    expect(geared.shieldEv).toBe(19);
    expect(geared.accEv).toBe(15);
    expect(bare.weapon.type).toBe('unarmed');
  });
});

describe('equipment in battle', () => {
  it('elements: absorb heals, weakness doubles', () => {
    const c = unit('player', 0, 0, 'evoker', {}, ['fire1', 'ice1'], 0);
    const t = unit('enemy', 2, 0, 'vanguard', { lh: 'emberShield' }, [], 1); // absorb fire, weak water, half ice
    const b = new Battle(flat, [c, t], {}, 1);
    const fire = ABILITIES.find((a) => a.id === 'fire1')! as never;
    const ice = ABILITIES.find((a) => a.id === 'ice1')! as never;
    expect(b.preview(c, t, fire).amount).toBeLessThan(0);
    const plain = unit('enemy', 3, 0, 'vanguard', {}, [], 2);
    expect(b.preview(c, t, ice).amount).toBe(Math.floor(b.preview(c, plain, ice).amount / 2));
  });
  it('status immunity from gear', () => {
    const c = unit('player', 0, 0, 'seer', {}, ['hush'], 0);
    const t = unit('enemy', 2, 0, 'cleric', { head: 'goldPin' }, [], 1);
    const b = new Battle(flat, [c, t], {}, 2);
    expect(b.addStatus(t, 'silence')).toBe(false);
    expect(b.addStatus(t, 'poison')).toBe(true);
  });
  it('always-on statuses from gear start active', () => {
    const t = unit('enemy', 2, 0, 'recruit', { acc: 'mirrorRing' }, [], 1);
    expect(t.statuses.reflect).toBe(Infinity);
  });
  it('stealing armor lowers max HP and lands in the loot', () => {
    const r = unit('player', 0, 0, 'rogue', {}, ['liftArmor'], 0, { level: 40 });
    const t = unit('enemy', 1, 0, 'vanguard', { body: 'plateMail' }, [], 1, { brave: 0 });
    const b = new Battle(flat, [r, t], {}, 3);
    const maxBefore = t.maxHp;
    for (let i = 0; i < 40 && t.char.equip.body; i++) { turn(b, r); t.fx = -1; t.fy = 0; b.use('liftArmor', 1, 0); b.wait(1, 0); }
    expect(t.char.equip.body).toBeUndefined();
    expect(t.maxHp).toBe(maxBefore - 60);
    expect(b.loot.items).toContain('plateMail');
  });
  it('Rend Weapon destroys it; Maintenance protects', () => {
    const v = unit('player', 0, 0, 'vanguard', { rh: 'levySword' }, ['rendWeapon'], 0, { level: 60 });
    const t = unit('enemy', 1, 0, 'recruit', { rh: 'ironSword' }, [], 1);
    const safe = unit('enemy', 0, 1, 'recruit', { rh: 'ironSword' }, [], 2);
    safe.char.support = 'maintenance';
    const b = new Battle(flat, [v, t, safe], {}, 4);
    for (let i = 0; i < 40 && t.char.equip.rh; i++) { turn(b, v); t.fx = -1; t.fy = 0; b.use('rendWeapon', 1, 0); b.wait(1, 0); }
    expect(t.char.equip.rh).toBeUndefined();
    expect(b.loot.items).not.toContain('ironSword');
    for (let i = 0; i < 10; i++) { turn(b, v); safe.fx = 0; safe.fy = -1; b.use('rendWeapon', 0, 1); b.wait(1, 0); }
    expect(safe.char.equip.rh).toBe('ironSword');
  });
  it('Hurl throws the strongest weapon of the category from the pack', () => {
    const n = unit('player', 0, 0, 'shadowblade', {}, ['hurlSword'], 0);
    const t = unit('enemy', 3, 0, 'recruit', {}, [], 1);
    const pack = { levySword: 2, diamondSword: 1 };
    const b = new Battle(flat, [n, t], pack, 5);
    turn(b, n);
    expect(b.use('hurlSword', 3, 0)).toBe(true);
    expect(pack.diamondSword).toBe(0);
    expect(pack.levySword).toBe(2);
  });
  it('blade arts need their katana in the pack', () => {
    const s = unit('player', 0, 0, 'bladesworn', { rh: 'katIron' }, ['crimsonOath'], 0);
    const t = unit('enemy', 1, 0, 'recruit', {}, [], 1);
    const b = new Battle(flat, [s, t], {}, 6);
    turn(b, s);
    expect(b.blocked(s, b.commands(s)[0].abilities[0])).toMatch(/Needs/);
    b.pack.katCrimson = 1;
    expect(b.blocked(s, b.commands(s)[0].abilities[0])).toBeNull();
  });
  it('Twin Fangs strikes with both weapons only when dual wielding', () => {
    const n = unit('player', 0, 0, 'shadowblade', { rh: 'shadowKnife', lh: 'nightEdge' }, [], 0);
    n.char.support = 'twoSwords';
    const t = unit('enemy', 1, 0, 'recruit', {}, [], 1, { level: 99 });
    const b = new Battle(flat, [n, t], {}, 7);
    const names: string[] = [];
    b.on((e) => { if (e.type === 'action') names.push(e.reaction ?? 'main'); });
    turn(b, n); b.use('attack', 1, 0);
    expect(names).toEqual(['main', 'Twin Fangs']);
  });
});
