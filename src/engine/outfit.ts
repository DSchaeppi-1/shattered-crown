/**
 * Enemy outfitting, as the reference game does for generic units: each
 * slot gets the best item the job can use among items whose level
 * requirement the unit meets. Item level comes from the shop tier.
 */
import { ITEMS, type ItemDef } from '../data/items';
import { canEquip, derived, type Character, type Equip, type GearSlot } from './character';
import type { Rng } from './rng';

/** Minimum unit level for each shop tier (index = tier). Tier 9 items are never handed out. */
export const TIER_LEVEL = [1, 4, 8, 13, 19, 26, 34, 43];

export const itemLevel = (it: ItemDef) => TIER_LEVEL[it.tier] ?? Infinity;

/** Chance each optional slot is filled (weapon and body are always filled when possible). */
const FILL: Record<GearSlot, number> = { rh: 1, lh: 0.8, head: 0.9, body: 1, acc: 0.5 };

/** Average damage of a weapon for this character, using the weapon-type formula. */
export function weaponScore(c: Character, it: ItemDef): number {
  const s = derived({ ...c, equip: {} });
  const wp = it.wp ?? 0, br = c.brave / 100;
  let d: number;
  switch (it.cat) {
    case 'knuckle': d = s.pa * br * wp; break;
    case 'dagger': case 'ninjaBlade': case 'bow': d = Math.floor((s.pa + s.speed) / 2) * wp; break;
    case 'knightSword': case 'katana': d = Math.floor(s.pa * br) * wp; break;
    case 'staff': case 'pole': d = s.ma * wp; break;
    case 'harp': case 'book': case 'cloth': d = Math.floor((s.pa + s.ma) / 2) * wp; break;
    case 'gun': d = wp * wp; break;
    case 'axe': case 'flail': case 'bag': d = ((s.pa + 1) / 2) * wp; break;
    default: d = s.pa * wp;
  }
  // Ranged weapons get a bonus for reach; stat bonuses matter to casters.
  const reach = (it.range ?? 1) > 1 ? 1.2 : 1;
  return d * reach + (it.ma ?? 0) * 6 + (it.pa ?? 0) * 6 + (it.wev ?? 0) / 5 + (it.element ? 2 : 0) + (it.onHit ? 3 : 0);
}

function gearScore(it: ItemDef): number {
  return (it.hp ?? 0) + (it.mp ?? 0) / 2 + ((it.pa ?? 0) + (it.ma ?? 0) + (it.speed ?? 0) * 3) * 8
    + (it.pev ?? 0) + (it.mev ?? 0) / 2 + (it.immune?.length ?? 0) * 3 + (it.half?.length ?? 0) * 3 + (it.always?.length ?? 0) * 8;
}

function best(c: Character, slot: GearSlot, level: number, score: (it: ItemDef) => number): ItemDef | undefined {
  let top: ItemDef | undefined, topScore = -Infinity;
  for (const it of ITEMS) {
    if (itemLevel(it) > level || !canEquip(c, it.id, slot)) continue;
    const v = score(it);
    if (v > topScore || (v === topScore && top && it.price > top.price)) { top = it; topScore = v; }
  }
  return top;
}

/**
 * Pick gear for a generic unit. `bonus` shifts the effective level for
 * stronger (positive) or poorer (negative) squads; `fixed` keeps any slots
 * already chosen by hand; `weaponCat` keeps the unit's weapon type
 * (a cutpurse stays with knives) when the job can use it.
 */
export function outfit(c: Character, rng: Rng, opts: { bonus?: number; fixed?: Equip; weaponCat?: string } = {}): Equip {
  const level = Math.max(1, c.level + (opts.bonus ?? 0));
  c.equip = { ...(opts.fixed ?? {}) };
  if (!c.equip.rh) {
    // If nothing fits the level, fall back to the job's lowest-level weapon so armed jobs never spawn empty-handed.
    const pick = (lvl: number) => (opts.weaponCat ? best(c, 'rh', lvl, it => it.cat === opts.weaponCat ? weaponScore(c, it) : -1) : undefined);
    let w = pick(level);
    if (w && w.cat !== opts.weaponCat) w = undefined;
    w ??= best(c, 'rh', level, it => weaponScore(c, it)) ?? best(c, 'rh', 99, it => -itemLevel(it) * 1000 - it.price);
    if (w) c.equip.rh = w.id;
  }
  for (const slot of ['lh', 'head', 'body', 'acc'] as GearSlot[]) {
    if (c.equip[slot] || rng.int(0, 99) >= FILL[slot] * 100) continue;
    // Accessories vary: sometimes one tier lower than the best, for variety.
    const lvl = slot === 'acc' && rng.chance(40) ? level - 6 : level;
    const it = best(c, slot, lvl, it => slot === 'lh' ? (it.slot === 'shield' ? gearScore(it) : -1) : gearScore(it));
    if (it && (slot !== 'lh' || it.slot === 'shield')) c.equip[slot] = it.id;
  }
  return c.equip;
}
