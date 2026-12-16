import type { Character, WeaponItem } from '../engine/character';
import { newCompany } from '../data/roster';
import { STARTING_PACK } from '../data/abilities';

export interface SaveData { version: 1; company: Character[]; pack: Record<string, number>; battlesWon: number; gil?: number; stash?: WeaponItem[] }
const KEY = 'shattered-crown-save';

export function load(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const d = JSON.parse(raw) as SaveData; if (d.version === 1) return d; }
  } catch { /* fall through to a new game */ }
  return fresh();
}
export function fresh(): SaveData { return { version: 1, company: newCompany(), pack: { ...STARTING_PACK }, battlesWon: 0, gil: 500, stash: [] }; }
export function save(d: SaveData) { localStorage.setItem(KEY, JSON.stringify(d)); }
export function reset(): SaveData { const d = fresh(); save(d); return d; }
