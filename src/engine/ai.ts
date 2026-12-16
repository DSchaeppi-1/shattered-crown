import { ATTACK, type Battle } from './battle';
import { type ActionAbility, type Effect, type StatusId } from '../data/abilities';
import { has, isActive, side, type Unit } from './unit';
import { key, type Tile } from './grid';
import { isUndead } from '../data/monsters';

export interface AiPlan { move?: Tile; ability?: string; tx?: number; ty?: number; face: { fx: number; fy: number } }

const STATUS_VALUE: Partial<Record<StatusId, number>> = {
  poison: 18, slow: 30, stop: 60, sleep: 40, blind: 18, silence: 22, frog: 55, doom: 50,
  protect: 18, shell: 14, regen: 20, haste: 35, immobilize: 15, disable: 40, berserk: 25, confuse: 45,
  charm: 60, petrify: 80, reflect: 12, float: 6, reraise: 30, devout: 5, atheist: 5,
};
const BAD_SET = new Set<StatusId>(['poison', 'slow', 'stop', 'sleep', 'blind', 'silence', 'frog', 'doom', 'immobilize', 'disable', 'berserk', 'confuse', 'charm', 'petrify', 'atheist']);

/** Value of one effect on one unit from the caster's point of view (positive = good for the caster's side). */
function effectValue(b: Battle, c: Unit, t: Unit, ab: ActionAbility, e: Effect, hitPct: number): number {
  const foe = side(t) !== side(c);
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
      // Mending the undead wounds them.
      if (isUndead(t.job)) return (foe ? 1 : -1.3) * Math.min(h, t.hp) * p;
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
      const bad = e.status.some((s) => BAD_SET.has(s));
      return (bad === foe ? 1 : -1) * v * p;
    }
    case 'randomStatus': return (foe === BAD_SET.has(e.pool[0]) ? 1 : -1) * 20 * p;
    case 'pctDamage': return (foe ? 1 : -1.3) * Math.min(t.hp, Math.floor((t.maxHp * e.pct) / 100));
    case 'drain': {
      if (e.stat === 'mp') return foe ? Math.min(t.mp, (t.maxMp * Math.abs(e.pct)) / 100) * 0.4 * p : -10;
      const d = Math.min(t.hp, Math.floor((t.maxHp * Math.abs(e.pct)) / 100));
      return (foe ? 1 : -1.3) * (d + (d >= t.hp ? 60 : 0)) * p;
    }
    case 'setCt': return (e.value >= 100 ? (foe ? -40 : 40) : (foe ? t.ct * 0.6 : -t.ct * 0.6)) * p;
    case 'steal': return foe ? (e.what === 'gil' ? 6 : 20) * p : 0;
    case 'rend': return foe && t.char.equip[e.slot] ? 28 * p : 0;
    case 'invite': return foe ? (t.hp + 80) * p : 0;
    case 'buff': {
      const per = { pa: 9, ma: 8, speed: 16, brave: 1, faith: 1 }[e.stat];
      const v = e.amount * per;
      return (foe ? -v : v) * p;
    }
    case 'mpDamage': return foe ? (t.mp / 2) * 0.4 * p : 0;
    case 'hpGap': case 'selfDestruct': {
      const d = b.preview(c, t, { ...ab, effects: [e], evadable: false }).amount;
      const v = Math.min(d, t.hp) + (d >= t.hp ? 60 + t.level * 2 : 0);
      // Bursting costs the caster itself.
      return (foe ? 1 : -1.3) * v * p - (e.kind === 'selfDestruct' ? 25 : 0);
    }
  }
}

function scoreAction(b: Battle, c: Unit, ab: ActionAbility, tx: number, ty: number, fromX: number, fromY: number): number {
  const saved = { x: c.x, y: c.y };
  c.x = fromX; c.y = fromY; // evaluate as if standing on the candidate tile
  const targets = b.affected(c, ab, tx, ty);
  c.x = saved.x; c.y = saved.y;
  if (!targets.length) return 0;
  let total = 0;
  for (const t of targets) {
    const pv = b.preview(c, t, ab, fromX, fromY);
    // Striking the enemy leader in a defeat-the-leader battle is worth more.
    const focus = b.objective.kind === 'leader' && b.objective.unitId === t.id && side(t) !== side(c) ? 1.5 : 1;
    for (const e of ab.effects) { const v = effectValue(b, c, t, ab, e, pv.hit); total += v > 0 ? v * focus : v; }
  }
  if (total <= 0) return total;
  const ticks = b.chargeTicks(c, ab);
  if (ticks && !ab.mapWide && !ab.smart) total *= Math.max(0.35, 1 - ticks * 0.06); // targets may walk out of charged areas
  if (ab.repeat) total *= 1.5;
  if (ab.mp) total -= b.mpCost(c, ab) * 0.3;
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
  const confused = has(u, 'confuse');
  const foes = b.units.filter((o) => o !== u && isActive(o) && (confused || side(o) !== side(u)));
  const reach = b.moveOptions();
  let tiles = [...reach.dest.values()];
  const commands = has(u, 'berserk') || confused ? [] : b.commands(u).filter((c) => !c.reckoning);
  const abilities = [ATTACK, ...commands.flatMap((c) => c.abilities)].filter((a) => !b.blocked(u, a));
  if (confused) {
    // Confused units wander and lash out at whoever is nearest.
    tiles = [tiles[b.rng.int(0, tiles.length - 1)]];
    const t = tiles[0];
    const near = foes.find((f) => b.rangeTiles(u, ATTACK, t.x, t.y).some((r) => r.x === f.x && r.y === f.y));
    return { move: t.x !== u.x || t.y !== u.y ? t : undefined, ability: near && !b.blocked(u, ATTACK) ? 'attack' : undefined, tx: near?.x, ty: near?.y, face: { fx: u.fx, fy: u.fy } };
  }
  // A guest the company must protect fights cautiously: it weighs how many foes could reach each tile.
  const cautious = b.objective.kind === 'protect' && b.objective.unitId === u.id;
  const danger = (t: Tile) => foes.filter((f) => Math.abs(f.x - t.x) + Math.abs(f.y - t.y) <= f.move + Math.max(1, f.weapon.range)).length;
  let best: { score: number; tile: Tile; ab?: ActionAbility; tx?: number; ty?: number } = { score: 0, tile: { x: u.x, y: u.y } };
  if (cautious) {
    // Baseline: the safest tile, preferring to stay near allies.
    const allies = b.units.filter((o) => o !== u && isActive(o) && side(o) === side(u));
    const near = (t: Tile) => Math.min(99, ...allies.map((a) => Math.abs(a.x - t.x) + Math.abs(a.y - t.y)));
    best.tile = [...tiles].sort((a, c) => danger(a) * 10 + near(a) - (danger(c) * 10 + near(c)))[0];
    best.score = -danger(best.tile) * 40;
  }
  for (const t of tiles) {
    for (const ab of abilities) {
      if (has(u, 'disable')) break;
      for (const target of b.rangeTiles(u, ab, t.x, t.y)) {
        const s = scoreAction(b, u, ab, target.x, target.y, t.x, t.y) - t.cost * 0.1 - (cautious ? danger(t) * 40 : 0);
        if (s > best.score) best = { score: s, tile: t, ab, tx: target.x, ty: target.y };
      }
    }
  }
  if (!best.ab && !cautious) {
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
    move: (dest.x !== u.x || dest.y !== u.y) && !has(u, 'immobilize') ? { x: dest.x, y: dest.y } : undefined,
    ability: best.ab?.id, tx: best.tx, ty: best.ty, face,
  };
}

export { key };
