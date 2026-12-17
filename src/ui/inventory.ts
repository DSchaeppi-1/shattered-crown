import { ITEM, itemSummary, type ItemDef, type Slot } from '../data/items';
import { canEquip, equipItem, SLOTS, SLOT_LABEL, type Character } from '../engine/character';
import type { SaveData } from '../game/save';
import { artUrl } from '../art/assets';
import { itemIcon, rarityIndex, rarityOf } from './itemview';

export type InvTab = 'equipment' | 'usable' | 'quest' | 'chaff';

const GEAR: Slot[] = ['weapon', 'shield', 'head', 'body', 'accessory'];
const TABS: { id: InvTab; label: string; blurb: string; match: (i: ItemDef) => boolean }[] = [
  { id: 'equipment', label: 'Equipment', blurb: 'Weapons and armor in the pack. Pick one to see who can wield it.', match: (i) => GEAR.includes(i.slot) },
  { id: 'usable', label: 'Usable', blurb: 'Potions, cures and throwing tools. In battle, the Apothecary\'s Item command spends them.', match: (i) => i.slot === 'consumable' },
  { id: 'quest', label: 'Quest', blurb: 'Keepsakes of the story. They cannot be sold or lost.', match: (i) => i.slot === 'quest' },
  { id: 'chaff', label: 'Chaff', blurb: 'Trophies and scrap worth coin and nothing else. Sell them at any outfitter.', match: (i) => i.slot === 'chaff' },
];
const FILTERS: { label: string; slot: Slot | null }[] = [
  { label: 'All', slot: null }, { label: 'Weapons', slot: 'weapon' }, { label: 'Shields', slot: 'shield' },
  { label: 'Head', slot: 'head' }, { label: 'Body', slot: 'body' }, { label: 'Accessories', slot: 'accessory' },
];

/** Which tab an item lives in (null for ids the game does not know). */
export const invTabOf = (id: string): InvTab | null => TABS.find((t) => ITEM[id] && t.match(ITEM[id]))?.id ?? null;

/** Pack contents for one tab, sorted by slot, tier and name. */
export function packFor(data: SaveData, tab: InvTab): [ItemDef, number][] {
  const def = TABS.find((t) => t.id === tab)!;
  const order = [...GEAR, 'consumable', 'quest', 'chaff'];
  return Object.entries(data.pack)
    .filter(([id, n]) => n > 0 && ITEM[id] && def.match(ITEM[id]))
    .map(([id, n]) => [ITEM[id], n] as [ItemDef, number])
    .sort((a, b) => order.indexOf(a[0].slot) - order.indexOf(b[0].slot) || a[0].tier - b[0].tier || a[0].name.localeCompare(b[0].name));
}

/** Total vendor value of the chaff in the pack. */
export const chaffValue = (data: SaveData) => packFor(data, 'chaff').reduce((s, [i, n]) => s + i.price * n, 0);

const GLYPH: Record<string, string> = { weapon: '⚔', shield: '◈', head: '♔', body: '♜', accessory: '◇', consumable: '⚗', quest: '✉', chaff: '✦' };

/** Where in the company an item could go: the first free slot it fits, else the first it fits at all. */
function slotFor(c: Character, id: string): (typeof SLOTS)[number] | null {
  const fits = SLOTS.filter((s) => canEquip(c, id, s));
  return fits.find((s) => !c.equip[s]) ?? fits[0] ?? null;
}

/**
 * The pack as an icon grid with four tabs (Equipment, Usable, Quest, Chaff) and a detail pane with the large
 * item art, its stats and, for equipment, buttons that equip it on anyone who can use it.
 */
export function openInventory(data: SaveData, onClose: () => void, onChange: () => void, startTab: InvTab = 'equipment') {
  const root = document.getElementById('inventory')!;
  root.style.display = 'block';
  let tab: InvTab = startTab;
  let filter: Slot | null = null;
  let sel: string | null = null;
  let note = '';

  const close = () => { root.style.display = 'none'; window.removeEventListener('keydown', onKey); onClose(); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  window.addEventListener('keydown', onKey);

  const render = () => {
    const def = TABS.find((t) => t.id === tab)!;
    let list = packFor(data, tab);
    if (tab === 'equipment' && filter) list = list.filter(([i]) => i.slot === filter);
    if (!list.some(([i]) => i.id === sel)) sel = list[0]?.[0].id ?? null;
    const counts = Object.fromEntries(TABS.map((t) => [t.id, packFor(data, t.id).reduce((s, [, n]) => s + n, 0)])) as Record<InvTab, number>;
    const cell = ([i, n]: [ItemDef, number]) =>
      `<button class="cell r${rarityIndex(i.id)} ${i.id === sel ? 'on' : ''}" data-id="${i.id}" data-tip="${i.id}">${itemIcon(i.id)}${n > 1 ? `<span class="qty">×${n}</span>` : ''}</button>`;
    // The usable tab groups remedies apart from throwing tools.
    const grid = tab === 'usable'
      ? [['Potions & cures', list.filter(([i]) => i.wp === undefined)], ['Throwing tools', list.filter(([i]) => i.wp !== undefined)]]
          .map(([h, l]) => (l as [ItemDef, number][]).length ? `<h5>${h}</h5><div class="igrid">${(l as [ItemDef, number][]).map(cell).join('')}</div>` : '').join('')
      : `<div class="igrid">${list.map(cell).join('')}</div>`;

    const it = sel ? ITEM[sel] : null;
    const have = it ? data.pack[it.id] ?? 0 : 0;
    const art = it ? artUrl('items', it.id) : null;
    const who = it && tab === 'equipment' ? data.company.filter((c) => slotFor(c, it.id)) : [];
    const detail = it ? `
      <div class="dart">${art ? `<img src="${art}" alt="${it.name}" draggable="false">` : `<span class="glyph big">${GLYPH[it.slot]}</span>`}</div>
      <h3 class="r${rarityIndex(it.id)}">${it.name} <small>×${have}</small></h3>
      <div class="small r${rarityIndex(it.id)}">${rarityOf(it.id)} · ${it.slot === 'consumable' ? (it.wp !== undefined ? 'throwing tool' : 'remedy') : it.slot}${it.cat !== it.slot && it.slot !== 'consumable' ? ` · ${it.cat}` : ''}${GEAR.includes(it.slot) ? ` · tier ${it.tier}` : ''}</div>
      ${itemSummary(it) ? `<p>${itemSummary(it)}</p>` : ''}
      ${it.slot === 'chaff' ? `<p class="small">Sells for <b>${it.price}</b> coin each (${it.price * have} for all ${have}). Chaff is worth only its price.</p>` : ''}
      ${it.slot === 'quest' ? '<p class="small">Quest item: kept for the story, never sold.</p>' : ''}
      ${GEAR.includes(it.slot) ? `<div class="equipwho"><b>Equip on</b>${who.length ? who.map((c) => `<button data-equip="${c.id}">${c.name}<small>${SLOT_LABEL[slotFor(c, it.id)!]}${c.equip[slotFor(c, it.id)!] ? ' (swap)' : ''}</small></button>`).join('') : '<i>No one in their current job.</i>'}</div>` : ''}
      ${note ? `<p class="wnote">${note}</p>` : ''}`
      : `<p class="small">${tab === 'equipment' ? 'No equipment in this filter.' : 'Nothing here yet.'}</p>`;

    root.innerHTML = `
      <div class="ptop"><h2>Inventory</h2><div class="pack"><b>${data.gil} coin</b>${tab === 'chaff' ? ` · chaff worth ${chaffValue(data)} coin` : ''}</div><button id="iv-close">Done</button></div>
      <div class="tabs invtabs">${TABS.map((t) => `<button class="${t.id === tab ? 'on' : ''}" data-tab="${t.id}">${t.label} <small>${counts[t.id]}</small></button>`).join('')}</div>
      <p class="small invblurb">${def.blurb}</p>
      ${tab === 'equipment' ? `<div class="tabs invfilter">${FILTERS.map((f) => `<button class="${f.slot === filter ? 'on' : ''}" data-filter="${f.slot ?? ''}">${f.label}</button>`).join('')}</div>` : ''}
      <div class="invbody"><div class="invlist">${grid || ''}${list.length ? '' : `<i class="small">${tab === 'quest' ? 'No quest items yet.' : tab === 'chaff' ? 'No chaff. Felled enemies sometimes leave some.' : 'Empty.'}</i>`}</div><div class="invdetail">${detail}</div></div>`;

    root.querySelector<HTMLButtonElement>('#iv-close')!.onclick = close;
    root.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab as InvTab; sel = null; note = ''; render(); }));
    root.querySelectorAll<HTMLElement>('[data-filter]').forEach((b) => (b.onclick = () => { filter = (b.dataset.filter || null) as Slot | null; sel = null; note = ''; render(); }));
    root.querySelectorAll<HTMLElement>('[data-id]').forEach((b) => (b.onclick = () => { sel = b.dataset.id!; note = ''; render(); }));
    root.querySelectorAll<HTMLElement>('[data-equip]').forEach((b) => (b.onclick = () => {
      const c = data.company.find((m) => m.id === b.dataset.equip)!;
      const slot = slotFor(c, sel!);
      if (!slot) return;
      equipItem(c, slot, sel!, data.pack);
      note = `${c.name} equips ${ITEM[sel!].name}.`;
      onChange(); render();
    }));
  };
  render();
}
