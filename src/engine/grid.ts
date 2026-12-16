import type { Unit } from './unit';
import { has, isActive, side } from './unit';

export interface Grid { width: number; depth: number; heights: number[][]; terrain?: string; terrainRows?: string[] }
const TERRAIN_CODES: Record<string, string> = { g: 'grass', d: 'soil', s: 'stone', a: 'sand', w: 'water', n: 'snow', m: 'swamp', l: 'lava', t: 'wood' };
export const terrainAt = (g: Grid, x: number, y: number) => (g.terrainRows ? TERRAIN_CODES[g.terrainRows[y][x]] : undefined) ?? g.terrain ?? 'grass';
export interface Tile { x: number; y: number }

export const key = (x: number, y: number) => `${x},${y}`;
export const height = (g: Grid, x: number, y: number) => g.heights[y][x];
export const inBounds = (g: Grid, x: number, y: number) => x >= 0 && y >= 0 && x < g.width && y < g.depth;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Tiles a unit can end its move on. Each step costs 1 Move; height change
 * between neighbours must not exceed Jump. Enemies block, allies can be
 * passed through but not stopped on.
 */
export type Step = Tile & { cost: number; from?: string };
export interface Reach { dest: Map<string, Step>; all: Map<string, Step> }

export function reachable(g: Grid, u: Unit, units: Unit[]): Reach {
  const occ = new Map<string, Unit>();
  for (const o of units) if (o !== u && !o.crystal && !has(o, 'airborne')) occ.set(key(o.x, o.y), o);
  const out = new Map<string, Step>();
  out.set(key(u.x, u.y), { x: u.x, y: u.y, cost: 0 });
  const mv = u.char.movement;
  if (has(u, 'immobilize')) return { dest: new Map(out), all: out };
  if (mv === 'teleport') {
    for (let y = 0; y < g.depth; y++) for (let x = 0; x < g.width; x++) {
      const d = Math.abs(x - u.x) + Math.abs(y - u.y);
      if (d > 0 && d <= u.move && !occ.has(key(x, y))) out.set(key(x, y), { x, y, cost: d, from: key(u.x, u.y) });
    }
    return { dest: new Map(out), all: out };
  }
  const ignoreHeight = mv === 'ignoreHeight' || mv === 'fly' || mv === 'flyDancer';
  const passFoes = mv === 'fly' || mv === 'flyDancer';
  // Wading into water or swamp ends the move (Surefoot, Water Stride, Float and flight ignore this).
  const wades = (x: number, y: number) => {
    const t = terrainAt(g, x, y);
    if (t !== 'water' && t !== 'swamp') return false;
    return !(ignoreHeight || mv === 'anyGround' || has(u, 'float') || (t === 'water' && mv === 'waterStride'));
  };
  const queue: Tile[] = [{ x: u.x, y: u.y }];
  while (queue.length) {
    const t = queue.shift()!;
    const cur = out.get(key(t.x, t.y))!;
    if (cur.cost >= u.move) continue;
    for (const [dx, dy] of DIRS) {
      const nx = t.x + dx, ny = t.y + dy, k = key(nx, ny);
      if (!inBounds(g, nx, ny) || out.has(k)) continue;
      if (!ignoreHeight && Math.abs(height(g, nx, ny) - height(g, t.x, t.y)) > u.jump) continue;
      const o = occ.get(k);
      if (o && side(o) !== side(u) && isActive(o) && !passFoes) continue;
      out.set(k, { x: nx, y: ny, cost: wades(nx, ny) ? u.move : cur.cost + 1, from: key(t.x, t.y) });
      queue.push({ x: nx, y: ny });
    }
  }
  const dest = new Map(out);
  for (const k of occ.keys()) dest.delete(k);
  return { dest, all: out };
}

/** Path (list of tiles) from the mover's origin to a reachable destination. */
export function pathTo(r: Reach, x: number, y: number): Tile[] {
  const path: Tile[] = [];
  let cur = r.dest.get(key(x, y));
  while (cur) { path.unshift({ x: cur.x, y: cur.y }); cur = cur.from ? r.all.get(cur.from) : undefined; }
  return path;
}

/** Tiles within weapon range. Melee (range 1) has a vertical tolerance of 3; ranged gets +1 range per 2 height above target. */
export function attackTiles(g: Grid, u: Unit, fromX = u.x, fromY = u.y): Tile[] {
  const out: Tile[] = [];
  const r = u.weapon.range;
  const h0 = height(g, fromX, fromY);
  for (let y = 0; y < g.depth; y++) for (let x = 0; x < g.width; x++) {
    const d = Math.abs(x - fromX) + Math.abs(y - fromY);
    if (d === 0) continue;
    const dh = h0 - height(g, x, y);
    if (r === 1) { if (d === 1 && Math.abs(dh) <= 3) out.push({ x, y }); }
    else {
      const bonus = Math.max(0, Math.floor(dh / 2));
      if (d <= r + bonus) out.push({ x, y });
    }
  }
  return out;
}
