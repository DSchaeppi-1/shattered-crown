import type { Character } from '../engine/character';
import { newCompany } from '../data/roster';
import { STARTING_PACK } from '../data/abilities';
import { ITEMS } from '../data/items';

/** `pack` is the shared inventory: consumables and unequipped gear. */
export interface SaveData { version: 2; company: Character[]; pack: Record<string, number>; battlesWon: number; gil: number }
const KEY = 'shattered-crown-save';

export function load(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch { /* fall through to a new game */ }
  return fresh();
}

/** Version 1 saves carried a single weapon object per character; map it onto an item id. */
function migrate(d: { version: number } & Record<string, unknown>): SaveData {
  if (d.version === 2) return d as unknown as SaveData;
  const old = d as unknown as { company: (Character & { weapon?: { name: string }; shieldEv?: number })[]; pack: Record<string, number>; battlesWon: number; gil?: number };
  for (const c of old.company) {
    const match = ITEMS.find((i) => i.slot === 'weapon' && i.name === c.weapon?.name);
    c.equip = match ? { rh: match.id } : {};
    delete c.weapon; delete c.shieldEv;
  }
  return { version: 2, company: old.company, pack: old.pack, battlesWon: old.battlesWon, gil: old.gil ?? 500 };
}

export function fresh(): SaveData { return { version: 2, company: newCompany(), pack: { ...STARTING_PACK }, battlesWon: 0, gil: 1500 }; }
export function save(d: SaveData) { localStorage.setItem(KEY, JSON.stringify(d)); }
export function reset(): SaveData { const d = fresh(); save(d); return d; }
