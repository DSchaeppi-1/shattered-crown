import { ATTACK, type Battle } from './battle';
import { ticksFor, type ActionAbility, type Effect, type StatusId } from '../data/abilities';
import { has, isActive, type Unit } from './unit';
import { key, type Tile } from './grid';

export interface AiPlan { move?: Tile; ability?: string; tx?: number; ty?: number; face: { fx: number; fy: number } }

const STATUS_VALUE: Partial<Record<StatusId, number>> = {
  poison: 18, slow: 30, stop: 60, sleep: 40, blind: 18, silence: 22, frog: 55, doom: 50,
  protect: 18, shell: 14, regen: 20, haste: 35,
};

/** Value of one effect on one unit from the caster's point of view (positive = good for the caster's side). */
function effectValue(b: Battle, c: Unit, t: Unit, ab: ActionAbility, e: Effect, hitPct: number): number {
  const foe = t.team !== c.team;
  const p = hitPct / 100;
  switch (e.kind) {
    case 'physical': case 'magicDamage': {
      const d = b.preview(c, t, { ...ab, effects: [e], evadable: false }).amount;
      const v = Math.min(d, t.hp) + (d >= t.hp ? 60 + t.level * 2 : 0);
      return (foe ? 1 : -1.3) * v * p;
    }
    case 'magicHeal': case 'item': case 'chakra': {
      if (e.kind === 'item' && !e.hp && !e.full) return foe ? 0 : (e.mp ? Math.min(e.mp, t.maxMp - t.mp) * 0.5 : 0);
      const h = b.preview(c, t, { ...ab, effects: [e], evadable: false }).amount;
      const missing = t.maxHp - t.hp;
      const urgency = t.hp < t.maxHp / 3 ? 1.6 : 1;
      return (foe ? -1 : 1) * Math.min(h, missing) * urgency * p;
    }
    case 'revive': return foe ? -120 : 140 * p;
    case 'kill': return foe ? (t.hp + 60) * p : -200;
    case 'cure': {
      const n = e.status.filter((s) => has(t, s)).reduce((sum, s) => sum + (STATUS_VALUE[s] ?? 10), 0);
      return (foe ? -1 : 1) * n;
    }
    case 'addStatus': {
      const v = e.status.filter((s) => !has(t, s)).reduce((sum, s) => sum + (STATUS_VALUE[s] ?? 10), 0);
      const bad = e.status.some((s) => ['poison', 'slow', 'stop', 'sleep', 'blind', 'silence', 'frog', 'doom'].includes(s));
      return (bad === foe ? 1 : -1) * v * p;
    }
    case 'buff': {
      const per = { pa: 9, ma: 8, speed: 16, brave: 1, faith: 1 }[e.stat];
      const v = e.amount * per;
      return (foe ? -v : v) * p;
    }
    case 'mpDamage': return foe ? (t.mp / 2) * 0.4 * p : 0;
  }
}

function scoreAction(b: Battle, c: Unit, ab: ActionAbility, tx: number, ty: number, fromX: number, fromY: number): number {
  const saved = { x: c.x, y: c.y };
  c.x = fromX; c.y = fromY; // evaluate as if standing on the candidate tile
  const targets = b.affected(c, ab, tx, ty);
  c.x = saved.x; c.y = saved.y;
  let total = 0;
  for (const t of targets) {
    const pv = b.preview(c, t, ab, fromX, fromY);
    for (const e of ab.effects) total += effectValue(b, c, t, ab, e, pv.hit);
  }
  if (total <= 0) return total;
  if (ab.speed) total *= Math.max(0.35, 1 - ticksFor(ab) * 0.06); // targets may walk out of charged areas
  if (ab.mp) total -= ab.mp * 0.3;
  if (ab.item) total -= 4;
  return total;
}

/**
 * Evaluate every reachable tile x every usable ability x every target tile,
 * pick the best expected value; otherwise advance toward the weakest foe.
 * Ends facing the nearest foe so the unit's back isn't exposed.
 */
export function planTurn(b: Battle): AiPlan {
  const u = b.active!;
  const foes = b.units.filter((o) => o.team !== u.team && isActive(o));
  const reach = b.moveOptions();
  const tiles = [...reach.dest.values()];
  const abilities = [ATTACK, ...b.commands(u).flatMap((c) => c.abilities)].filter((a) => !b.blocked(u, a));
  let best: { score: number; tile: Tile; ab?: ActionAbility; tx?: number; ty?: number } = { score: 0, tile: { x: u.x, y: u.y } };
  for (const t of tiles) {
    for (const ab of abilities) {
      for (const target of b.rangeTiles(u, ab, t.x, t.y)) {
        const s = scoreAction(b, u, ab, target.x, target.y, t.x, t.y) - t.cost * 0.1;
        if (s > best.score) best = { score: s, tile: t, ab, tx: target.x, ty: target.y };
      }
    }
  }
  if (!best.ab) {
    const weakest = [...foes].sort((a, c) => a.hp - c.hp)[0];
    let bestD = Infinity;
    for (const t of tiles) {
      const d = weakest ? Math.abs(t.x - weakest.x) + Math.abs(t.y - weakest.y) : 0;
      if (d < bestD) { bestD = d; best.tile = t; }
    }
  }
  const dest = best.tile;
  const near = [...foes].sort((a, c) => (Math.abs(a.x - dest.x) + Math.abs(a.y - dest.y)) - (Math.abs(c.x - dest.x) + Math.abs(c.y - dest.y)))[0];
  let face = { fx: u.fx, fy: u.fy };
  if (near) {
    const dx = near.x - dest.x, dy = near.y - dest.y;
    face = Math.abs(dx) >= Math.abs(dy) ? { fx: Math.sign(dx) || 1, fy: 0 } : { fx: 0, fy: Math.sign(dy) };
  }
  return {
    move: dest.x !== u.x || dest.y !== u.y ? { x: dest.x, y: dest.y } : undefined,
    ability: best.ab?.id, tx: best.tx, ty: best.ty, face,
  };
}

export { key };
