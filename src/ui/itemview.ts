import { ITEM, itemSummary } from '../data/items';
import { canEquip, SLOTS } from '../engine/character';
import type { SaveData } from '../game/save';
import { artUrl } from '../art/assets';

export const RARITY = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Quest'];
/** Rarity grows with power: tier 0-1 common, 2-3 uncommon, 4-5 rare, 6-7 epic, 8+ legendary; keepsakes are their own colour. */
export const rarityIndex = (id: string) => { const i = ITEM[id]; return !i ? 0 : i.slot === 'quest' ? 5 : i.slot === 'chaff' ? 0 : Math.min(4, Math.floor(i.tier / 2)); };
export const rarityOf = (id: string) => RARITY[rarityIndex(id)];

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

/** Hover card for any element carrying data-tip="<item id>": name, rarity, kind, stats and flavour. One listener for the whole page. */
export function initTips() {
  const tip = document.createElement('div');
  tip.id = 'tip';
  document.body.append(tip);
  const place = (e: MouseEvent) => {
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = `${Math.min(e.clientX + 18, window.innerWidth - w - 8)}px`;
    tip.style.top = `${Math.min(Math.max(8, e.clientY - 12), window.innerHeight - h - 8)}px`;
  };
  document.addEventListener('mouseover', (e) => {
    const el = (e.target as HTMLElement).closest?.('[data-tip]') as HTMLElement | null;
    const it = el && ITEM[el.dataset.tip!];
    if (!el || !it) { tip.style.display = 'none'; return; }
    const r = rarityIndex(it.id);
    tip.innerHTML = `<b class="r${r}">${it.name}</b><div class="r${r} tsub">${RARITY[r]} · ${it.slot === 'consumable' ? (it.wp !== undefined ? 'throwing tool' : 'remedy') : it.slot}${it.cat !== it.slot && it.slot !== 'consumable' ? ` · ${it.cat}` : ''}</div>
      ${itemSummary(it) ? `<div class="tstat">${itemSummary(it)}</div>` : ''}${it.price ? `<div class="tsub">${it.price} coin</div>` : ''}`;
    tip.style.display = 'block';
    place(e as MouseEvent);
  });
  document.addEventListener('mousemove', (e) => { if (tip.style.display === 'block') place(e); });
  document.addEventListener('mouseleave', () => { tip.style.display = 'none'; });
  document.addEventListener('click', () => { tip.style.display = 'none'; }, true);
}
