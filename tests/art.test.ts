import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import manifestJson from '../art/manifest.json';
import { ITEMS } from '../src/data/items';
import { MONSTERS } from '../src/data/monsters';
import { JOBS } from '../src/data/jobs';
import { BATTLES } from '../src/data/story';
import { CAST } from '../scripts/art/designs';
import { artUrl, castId, hasArt, imgTag, setIndex, spriteName, unitArt } from '../src/art/assets';
import { sheetRow } from '../src/render/sprites';

type Entry = { id: string; kind: string; status: string; out: string; refs: string[]; cells?: string[]; prompt: string; noun?: string; tier?: number; sd?: { p: string }; qa?: string };
const manifest = manifestJson as Entry[];
const ids = new Set(manifest.map((e) => e.id));

describe('item art prompts', () => {
  const item = (id: string) => manifest.find((e) => e.id === `item-${id}`)!;
  it('names the right object for every item, never a generic potion for tools', () => {
    for (const id of ['shuriken', 'fangstar', 'moonstar']) expect(item(id).noun, id).toMatch(/throwing star/);
    for (const id of ['firebomb', 'frostbomb', 'stormbomb']) expect(item(id).noun, id).toMatch(/bomb/);
    for (const it of ITEMS.filter((i) => i.slot === 'consumable' && !/tonic|draught|panacea/i.test(i.id))) expect(item(it.id).noun, it.id).not.toMatch(/potion/);
    for (const it of ITEMS) expect(item(it.id).noun, it.id).toBeTruthy();
  });
  it('asks for one object, plain at the bottom tier and god-given at the top', () => {
    for (const it of ITEMS) {
      const e = item(it.id);
      expect(e.sd!.p, it.id).toMatch(/, a single /);
      expect(e.sd!.p).not.toContain(it.name.includes('Twin') ? 'Twin' : '\u0000');
    }
    expect(item('dirk').sd!.p).toMatch(/plain/);
    expect(item('dawnBlade').sd!.p).toMatch(/divine/);
  });
  it('records a QA verdict for every regenerated item', () => {
    for (const e of manifest.filter((x) => x.kind === 'itemArt' && x.status === 'done')) expect(['pass', 'review', 'picked', undefined]).toContain(e.qa);
  });
});

describe('art manifest', () => {
  it('covers every item, monster, job class and speaking character', () => {
    for (const it of ITEMS) {
      expect(ids.has(`item-${it.id}`), `item art ${it.id}`).toBe(true);
      expect(ids.has(`icon-${it.id}`), `icon ${it.id}`).toBe(true);
    }
    for (const m of MONSTERS) { expect(ids.has(`monster-${m.id}`), m.id).toBe(true); expect(ids.has(`sprite-${m.id}`), m.id).toBe(true); }
    for (const j of JOBS) {
      const has = manifest.some((e) => e.id.startsWith(`class-${j.id}-`));
      expect(has, `class art ${j.id}`).toBe(true);
    }
    expect(ids.has('class-dervish-female') && !ids.has('class-dervish-male')).toBe(true);
    expect(ids.has('class-troubadour-male') && !ids.has('class-troubadour-female')).toBe(true);
    const speakers = new Set<string>();
    for (const b of BATTLES) for (const l of [...b.intro, ...b.outro]) if (l.who) speakers.add(castId(l.who));
    for (const s of speakers) expect(CAST[s], `cast design for ${s}`).toBeDefined();
    for (const c of Object.keys(CAST)) for (const k of ['portrait', 'bust', 'sprite']) expect(ids.has(`${k}-${c}`)).toBe(true);
  });

  it('is well formed: unique ids, references that exist and generate first, sensible prompts', () => {
    expect(ids.size).toBe(manifest.length);
    const order = new Map(manifest.map((e, i) => [e.id, i]));
    for (const e of manifest) {
      for (const r of e.refs) { expect(ids.has(r), `${e.id} -> ${r}`).toBe(true); expect(order.get(r)!).toBeLessThan(order.get(e.id)!); }
      expect(e.prompt.length).toBeGreaterThan(10);
      expect(e.prompt).not.toMatch(/genshin|lumine|final fantasy|baten|traveler/i);
    }
  });

  it('only marks art done when the processed file exists', () => {
    const index = JSON.parse(readFileSync('public/art/index.json', 'utf8')) as Record<string, string[]>;
    for (const e of manifest.filter((x) => x.status === 'done')) {
      const [dir, file] = e.out.split('/');
      const name = file.replace(/\.\w+$/, '');
      expect(index[dir], e.id).toContain(name);
    }
  });
});

describe('art loader fallbacks', () => {
  beforeEach(() => setIndex({}));

  it('returns nothing for art that does not exist, so callers use the procedural art', () => {
    expect(hasArt('portraits', 'rowan')).toBe(false);
    expect(artUrl('items', 'dirk')).toBeNull();
    expect(imgTag('icons', 'dirk', 'icon', 'fallback')).toBe('fallback');
    expect(spriteName({ name: 'Rowan', job: 'recruit', gender: 'male' })).toBeNull();
    expect(unitArt({ name: 'Rowan', job: 'recruit', gender: 'male' })).toBeNull();
  });

  it('prefers a cast sprite, then monster, then job-gender', () => {
    setIndex({ sprites: ['rowan', 'gremlin', 'cleric-female'], portraits: ['gast'], monsters: ['gremlin'], classes: ['cleric-female'] });
    expect(spriteName({ name: 'Rowan', job: 'cleric', gender: 'male' })).toBe('rowan');
    expect(spriteName({ name: 'Gremlin', job: 'gremlin', gender: 'monster' })).toBe('gremlin');
    expect(spriteName({ name: 'Bryn', job: 'cleric', gender: 'female' })).toBe('cleric-female');
    expect(unitArt({ name: 'Gast the Red', job: 'vanguard', gender: 'male' })).toEqual({ kind: 'portraits', name: 'gast' });
    expect(unitArt({ name: 'Bryn', job: 'cleric', gender: 'female' })).toEqual({ kind: 'classes', name: 'cleric-female' });
    expect(artUrl('portraits', 'gast')).toMatch(/art\/portraits\/gast\.webp$/);
  });
});

describe('sprite facing', () => {
  const cam = (angle: number) => {
    const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    c.position.set(20 * Math.cos(angle), 15, 20 * Math.sin(angle)); c.lookAt(0, 0, 0); c.updateMatrixWorld();
    return c;
  };
  it('picks a row from the facing relative to the camera, and rotates with it', () => {
    const rows = (a: number) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => sheetRow(x, y, cam(a)));
    for (let k = 0; k < 4; k++) {
      const r = rows(Math.PI / 4 + (k * Math.PI) / 2);
      expect(new Set(r).size, 'four facings use four different rows').toBe(4);
      expect(r.every((v) => v >= 0 && v <= 3)).toBe(true);
    }
    // Facing straight at the camera is a "toward" row (0 or 1); straight away is "away" (2 or 3).
    const c = cam(Math.PI / 4);
    expect(sheetRow(Math.cos(Math.PI / 4), Math.sin(Math.PI / 4), c)).toBeLessThan(2);
    expect(sheetRow(-Math.cos(Math.PI / 4), -Math.sin(Math.PI / 4), c)).toBeGreaterThanOrEqual(2);
  });
});
