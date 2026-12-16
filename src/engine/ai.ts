import type { Battle } from './battle';
import { key } from './grid';
import { isActive, type Unit } from './unit';

export interface AiPlan { move?: { x: number; y: number }; target?: Unit; face: { fx: number; fy: number } }

/**
 * Score every reachable tile by the best attack available from it
 * (expected damage, bonus for a KO), otherwise close distance to the
 * weakest enemy. Ends facing the nearest foe so its back isn't exposed.
 */
export function planTurn(b: Battle): AiPlan {
  const u = b.active!;
  const foes = b.units.filter((o) => o.team !== u.team && isActive(o));
  const reach = b.moveOptions();
  const tiles = [...reach.dest.values()];
  let best: { score: number; x: number; y: number; target?: Unit } = { score: -Infinity, x: u.x, y: u.y };
  for (const t of tiles) {
    const inRange = new Set(b.attackOptions(u, t.x, t.y).map((a) => key(a.x, a.y)));
    for (const f of foes) {
      if (!inRange.has(key(f.x, f.y))) continue;
      const p = b.preview(u, f, t.x, t.y);
      const exp = (Math.min(p.damage, f.hp) * p.hit) / 100;
      const score = 1000 + exp + (p.damage >= f.hp ? 500 * (p.hit / 100) : 0) - t.cost;
      if (score > best.score) best = { score, x: t.x, y: t.y, target: f };
    }
  }
  if (!best.target) {
    const weakest = [...foes].sort((a, c) => a.hp - c.hp)[0];
    for (const t of tiles) {
      const d = weakest ? Math.abs(t.x - weakest.x) + Math.abs(t.y - weakest.y) : 0;
      const score = -d;
      if (score > best.score) best = { score, x: t.x, y: t.y };
    }
  }
  const dest = { x: best.x, y: best.y };
  const near = [...foes].sort((a, c) => (Math.abs(a.x - dest.x) + Math.abs(a.y - dest.y)) - (Math.abs(c.x - dest.x) + Math.abs(c.y - dest.y)))[0];
  let face = { fx: u.fx, fy: u.fy };
  if (near) {
    const dx = near.x - dest.x, dy = near.y - dest.y;
    face = Math.abs(dx) >= Math.abs(dy) ? { fx: Math.sign(dx) || 1, fy: 0 } : { fx: 0, fy: Math.sign(dy) };
  }
  return { move: dest.x !== u.x || dest.y !== u.y ? dest : undefined, target: best.target, face };
}
