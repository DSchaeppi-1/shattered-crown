import type { Character } from '../engine/character';
import { newCompany } from '../data/roster';
import { STARTING_PACK } from '../data/abilities';
import { ITEMS } from '../data/items';

/**
 * `pack` is the shared inventory: consumables and unequipped gear.
 * `story.done` lists won story battles; `story.at` is the location the company is at.
 * `deploy` holds the ids of the characters chosen for battle, in order.
 * `den` is the Poachers' Den stock: goods poached from monsters, for sale.
 */
export interface StoryState { done: string[]; at: string }
export interface SaveData { version: 3; company: Character[]; pack: Record<string, number>; battlesWon: number; gil: number; story: StoryState; deploy: string[]; den?: Record<string, number> }
const KEY = 'shattered-crown-save';

export function load(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch { /* fall through to a new game */ }
  return fresh();
}

/** Version 1 saves carried a single weapon object per character; map it onto an item id. Version 2 had no story progress. */
export function migrate(d: { version: number } & Record<string, unknown>): SaveData {
  if (d.version === 3) return d as unknown as SaveData;
  if (d.version === 2) {
    const v2 = d as unknown as Omit<SaveData, 'version' | 'story' | 'deploy'>;
    // The four founders are story characters.
    v2.company.slice(0, 4).forEach((c) => { c.story = true; });
    return { ...v2, version: 3, story: { done: v2.battlesWon > 0 ? ['prologue'] : [], at: 'ashfall' }, deploy: v2.company.slice(0, 5).map((c) => c.id) };
  }
  const old = d as unknown as { company: (Character & { weapon?: { name: string }; shieldEv?: number })[]; pack: Record<string, number>; battlesWon: number; gil?: number };
  for (const c of old.company) {
    const match = ITEMS.find((i) => i.slot === 'weapon' && i.name === c.weapon?.name);
    c.equip = match ? { rh: match.id } : {};
    delete c.weapon; delete c.shieldEv;
  }
  return migrate({ version: 2, company: old.company, pack: old.pack, battlesWon: old.battlesWon, gil: old.gil ?? 500 } as never);
}

export function fresh(): SaveData {
  const company = newCompany();
  return { version: 3, company, pack: { ...STARTING_PACK }, battlesWon: 0, gil: 1500, story: { done: [], at: 'ashfall' }, deploy: company.map((c) => c.id) };
}
export const hasSave = () => !!localStorage.getItem(KEY);
export function save(d: SaveData) { localStorage.setItem(KEY, JSON.stringify(d)); }
export function reset(): SaveData { const d = fresh(); save(d); return d; }
