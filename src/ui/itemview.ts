import { ITEM, itemSummary } from '../data/items';
import { canEquip, SLOTS } from '../engine/character';
import type { SaveData } from '../game/save';
import { artUrl } from '../art/assets';

const GLYPH: Record<string, string> = { weapon: '⚔', shield: '◈', head: '♔', body: '♜', accessory: '◇', consumable: '⚗' };

/** Inventory icon (generated art when it exists, else a slot glyph). */
export function itemIcon(id: string): string {
  const url = artUrl('icons', id);
  return url ? `<img class="icon" src="${url}" alt="" loading="lazy" draggable="false">` : `<span class="icon glyph">${GLYPH[ITEM[id]?.slot] ?? '·'}</span>`;
}

/** Inspect an item: the large illustration, its stats and who in the company could use it. */
export function inspectItem(id: string, data?: SaveData) {
  const it = ITEM[id];
  const root = document.getElementById('inspect');
  if (!it || !root) return;
  const art = artUrl('items', id);
  const users = data && it.slot !== 'consumable' ? data.company.filter((c) => SLOTS.some((s) => canEquip(c, id, s))).map((c) => c.name).join(', ') || 'no one in their current job' : '';
  root.innerHTML = `<div class="ibox" role="dialog" aria-label="${it.name}">
    <div class="iart">${art ? `<img src="${art}" alt="${it.name}" draggable="false">` : `<span class="glyph big">${GLYPH[it.slot] ?? '·'}</span>`}</div>
    <div class="iinfo"><h3>${it.name}</h3><div class="small">${it.slot}${it.cat !== it.slot ? ` · ${it.cat}` : ''} · tier ${it.tier}${it.price ? ` · ${it.price} coin` : ' · not sold'}</div>
      <p>${itemSummary(it)}</p>${it.desc ? `<p class="small">${it.desc}</p>` : ''}${users ? `<p class="small">Usable now by: ${users}</p>` : ''}
      ${data?.pack[id] ? `<p class="small">In pack: ×${data.pack[id]}</p>` : ''}<button id="iclose">Close</button></div></div>`;
  root.style.display = 'flex';
  const close = () => { root.style.display = 'none'; window.removeEventListener('keydown', onKey); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  window.addEventListener('keydown', onKey);
  root.onclick = (e) => { if (e.target === root) close(); };
  (document.getElementById('iclose') as HTMLButtonElement).onclick = close;
}
