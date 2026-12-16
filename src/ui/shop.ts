import { ITEMS, ITEM, itemSummary, type ItemDef } from '../data/items';
import { canEquip, SLOTS } from '../engine/character';
import type { SaveData } from '../game/save';

const TABS: { label: string; match: (i: ItemDef) => boolean }[] = [
  { label: 'Weapons', match: (i) => i.slot === 'weapon' },
  { label: 'Shields', match: (i) => i.slot === 'shield' },
  { label: 'Head', match: (i) => i.slot === 'head' },
  { label: 'Body', match: (i) => i.slot === 'body' },
  { label: 'Accessories', match: (i) => i.slot === 'accessory' },
  { label: 'Supplies', match: (i) => i.slot === 'consumable' },
];

/** Highest shop tier on sale: grows as the company wins battles. */
export const shopTier = (d: SaveData) => Math.min(7, 1 + Math.floor(d.battlesWon / 2));

/** Outfitter: buy at list price, sell at half. Shows which company members could use each item. */
export function openShop(data: SaveData, onClose: () => void, onChange: () => void) {
  const root = document.getElementById('party')!;
  root.style.display = 'block';
  let tab = 0;
  const render = () => {
    const tier = shopTier(data);
    const stock = ITEMS.filter((i) => TABS[tab].match(i) && i.price > 0 && i.tier <= tier);
    const owned = Object.entries(data.pack).filter(([id, n]) => n > 0 && ITEM[id] && TABS[tab].match(ITEM[id]));
    const users = (i: ItemDef) => i.slot === 'consumable' ? '' : data.company.filter((c) => SLOTS.some((s) => canEquip(c, i.id, s))).map((c) => c.name).join(', ') || 'no one in their current job';
    root.innerHTML = `
      <div class="ptop"><h2>Outfitter</h2><div class="pack"><b>${data.gil} coin</b> · stock tier ${tier} (more after victories)</div><button id="pclose">Done</button></div>
      <div class="tabs">${TABS.map((t, i) => `<button class="${i === tab ? 'on' : ''}" data-tab="${i}">${t.label}</button>`).join('')}</div>
      <div class="shopcols">
        <div><h4>For sale</h4><div class="abils">${stock.map((i) => `<div class="ab"><b>${i.name}</b><span><button data-buy="${i.id}" ${data.gil < i.price ? 'disabled' : ''}>${i.price}</button></span>
          <div class="desc">${itemSummary(i)}</div>${i.slot !== 'consumable' ? `<div class="desc">Usable now by: ${users(i)}</div>` : ''}</div>`).join('') || '<i>Nothing in stock.</i>'}</div></div>
        <div><h4>Your pack</h4><div class="abils">${owned.map(([id, n]) => `<div class="ab"><b>${ITEM[id].name}</b> <small>×${n}</small><span><button data-sell="${id}" ${ITEM[id].price ? '' : 'disabled'}>Sell ${Math.floor(ITEM[id].price / 2)}</button></span><div class="desc">${itemSummary(ITEM[id])}</div></div>`).join('') || '<i>Empty.</i>'}</div></div>
      </div>`;
    root.querySelector<HTMLButtonElement>('#pclose')!.onclick = () => { root.style.display = 'none'; onClose(); };
    root.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => (b.onclick = () => { tab = +b.dataset.tab!; render(); }));
    root.querySelectorAll<HTMLElement>('[data-buy]').forEach((b) => (b.onclick = () => {
      const i = ITEM[b.dataset.buy!]; if (data.gil < i.price) return;
      data.gil -= i.price; data.pack[i.id] = (data.pack[i.id] ?? 0) + 1; onChange(); render();
    }));
    root.querySelectorAll<HTMLElement>('[data-sell]').forEach((b) => (b.onclick = () => {
      const i = ITEM[b.dataset.sell!]; if (!(data.pack[i.id] > 0)) return;
      data.pack[i.id]--; data.gil += Math.floor(i.price / 2); onChange(); render();
    }));
  };
  render();
}
