import { ITEMS, ITEM, itemSummary, type ItemDef } from '../data/items';
import { canEquip, SLOTS } from '../engine/character';
import type { SaveData } from '../game/save';
import { inspectItem, itemIcon } from './itemview';

const TABS: { label: string; match: (i: ItemDef) => boolean }[] = [
  { label: 'Weapons', match: (i) => i.slot === 'weapon' },
  { label: 'Shields', match: (i) => i.slot === 'shield' },
  { label: 'Head', match: (i) => i.slot === 'head' },
  { label: 'Body', match: (i) => i.slot === 'body' },
  { label: 'Accessories', match: (i) => i.slot === 'accessory' },
  { label: 'Supplies', match: (i) => i.slot === 'consumable' },
  { label: 'Sell chaff', match: (i) => i.slot === 'chaff' },
  { label: 'Poachers\' Den', match: () => true },
];
const DEN = TABS.length - 1;
const GOODS = DEN - 1;

/** Vendors pay half for gear, but chaff sells for its full value. */
export const sellPrice = (i: ItemDef) => (i.slot === 'chaff' ? i.price : Math.floor(i.price / 2));

/** Poached goods sell at list price; rare goods with no list price at a fixed premium. */
export const denPrice = (i: ItemDef) => i.price || 30000;

/** Highest shop tier on sale: grows as the company wins battles. */
export const shopTier = (d: SaveData) => Math.min(7, 1 + Math.floor(d.battlesWon / 2));

/** Outfitter: buy at list price, sell at half. Shows which company members could use each item. */
export function openShop(data: SaveData, onClose: () => void, onChange: () => void) {
  const root = document.getElementById('party')!;
  root.style.display = 'block';
  let tab = 0;
  const render = () => {
    const tier = shopTier(data);
    const den = tab === DEN;
    const goods = tab === GOODS;
    const stock = goods ? [] : den ? Object.entries(data.den ?? {}).filter(([id, n]) => n > 0 && ITEM[id]).map(([id]) => ITEM[id])
      : ITEMS.filter((i) => TABS[tab].match(i) && i.price > 0 && i.tier <= tier);
    const price = (i: ItemDef) => (den ? denPrice(i) : i.price);
    const owned = den ? [] : Object.entries(data.pack).filter(([id, n]) => n > 0 && ITEM[id] && TABS[tab].match(ITEM[id]));
    const users = (i: ItemDef) => i.slot === 'consumable' ? '' : data.company.filter((c) => SLOTS.some((s) => canEquip(c, i.id, s))).map((c) => c.name).join(', ') || 'no one in their current job';
    root.innerHTML = `
      <div class="ptop"><h2>Outfitter</h2><div class="pack"><b>${data.gil} coin</b> · stock tier ${tier} (more after victories)</div><button id="pclose">Done</button></div>
      <div class="tabs">${TABS.map((t, i) => `<button class="${i === tab ? 'on' : ''}" data-tab="${i}">${t.label}</button>`).join('')}</div>
      <div class="shopcols">
        <div><h4>${den ? 'Poached goods' : goods ? 'Chaff' : 'For sale'}</h4><div class="abils">${stock.map((i) => `<div class="ab has-icon" data-inspect="${i.id}" data-tip="${i.id}">${itemIcon(i.id)}<div class="nm"><b>${i.name}</b>${den ? ` <small>×${data.den![i.id]}</small>` : ''}</div><span><button data-buy="${i.id}" ${data.gil < price(i) ? 'disabled' : ''}>${price(i)}</button></span>
          <div class="desc">${itemSummary(i)}</div>${i.slot !== 'consumable' ? `<div class="desc">Usable now by: ${users(i)}</div>` : ''}</div>`).join('') || `<i>${den ? 'Nothing yet. A Rogue\'s Poach support turns felled monsters into goods sold here.' : goods ? 'Vendors do not stock chaff. Sell yours from the right-hand list: trophies and scrap fetch their full value.' : 'Nothing in stock.'}</i>`}</div></div>
        <div><h4>Your pack${goods && owned.length ? ` <button id="sellall">Sell all chaff (${owned.reduce((t, [id, n]) => t + ITEM[id].price * n, 0)})</button>` : ''}</h4><div class="abils">${owned.map(([id, n]) => `<div class="ab has-icon" data-inspect="${id}" data-tip="${id}">${itemIcon(id)}<div class="nm"><b>${ITEM[id].name}</b> <small>×${n}</small></div><span><button data-sell="${id}" ${ITEM[id].price ? '' : 'disabled'}>Sell ${sellPrice(ITEM[id])}</button></span><div class="desc">${itemSummary(ITEM[id])}</div></div>`).join('') || '<i>Empty.</i>'}</div></div>
      </div>`;
    root.querySelector<HTMLButtonElement>('#pclose')!.onclick = () => { root.style.display = 'none'; onClose(); };
    root.querySelectorAll<HTMLElement>('[data-inspect]').forEach((el) => (el.onclick = (e) => { if ((e.target as HTMLElement).closest('button')) return; inspectItem(el.dataset.inspect!, data); }));
    root.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => (b.onclick = () => { tab = +b.dataset.tab!; render(); }));
    root.querySelectorAll<HTMLElement>('[data-buy]').forEach((b) => (b.onclick = () => {
      const i = ITEM[b.dataset.buy!]; if (data.gil < price(i)) return;
      if (den) { if (!(data.den![i.id] > 0)) return; data.den![i.id]--; }
      data.gil -= price(i); data.pack[i.id] = (data.pack[i.id] ?? 0) + 1; onChange(); render();
    }));
    const all = root.querySelector<HTMLButtonElement>('#sellall');
    if (all) all.onclick = () => { for (const [id, n] of owned) { data.gil += ITEM[id].price * n; data.pack[id] = 0; } onChange(); render(); };
    root.querySelectorAll<HTMLElement>('[data-sell]').forEach((b) => (b.onclick = () => {
      const i = ITEM[b.dataset.sell!]; if (!(data.pack[i.id] > 0)) return;
      data.pack[i.id]--; data.gil += sellPrice(i); onChange(); render();
    }));
  };
  render();
}
