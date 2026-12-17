import { ITEMS, ITEM } from '../data/items';
import { ART_BASE } from '../art/assets';

/**
 * Pick item art by hand. scripts/art/candidates.py (run on a free Colab GPU) draws several candidates per item and the
 * CLIP checker sorts them best-first, flagging "several objects?" or "looks like: ...". This page shows them; a click
 * picks one. Picks are kept in this browser, and "Copy pick code" gives a short code that scripts/art/apply-picks.mjs
 * turns into the final art.
 */
interface Cand { k: number; pass: boolean; flags: string[]; single: number; top: string }
interface Entry { name: string; tier: number; noun?: string; cands: Cand[] }
type Index = Record<string, Entry>;

const KEY = 'sc-art-picks';
/** Pick per item id: candidate number, or -1 for "none of these fit". */
type Picks = Record<string, number>;
const loadPicks = (): Picks => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } };
const savePicks = (p: Picks) => localStorage.setItem(KEY, JSON.stringify(p));

/** One character per item, in sorted-id order: 1-9 = candidate k+1, 0 = none fit, '-' = not picked. */
export function pickCode(index: Index, picks: Picks): string {
  return 'PICKS1:' + Object.keys(index).sort().map((id) => (id in picks ? (picks[id] < 0 ? '0' : String(picks[id] + 1)) : '-')).join('');
}

/** The checker's choice: its best candidate, when that one passed every check. */
const suggested = (e: Entry) => (e.cands[0]?.pass ? e.cands[0].k : undefined);

export async function openPicker(root: HTMLElement, onBack: () => void) {
  let index: Index;
  try {
    const res = await fetch(`${ART_BASE}candidates/index.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(String(res.status));
    index = await res.json();
  } catch {
    root.innerHTML = `<div class="ptop"><h2>Pick item art</h2><button id="pk-back">Back</button></div>
      <p>No candidates yet. Run <code>scripts/art/colab_items.ipynb</code> on Colab first; once its branch is merged, the candidates show up here.</p>`;
    root.querySelector<HTMLButtonElement>('#pk-back')!.onclick = onBack;
    return;
  }
  const picks = loadPicks();
  // start from the checker's suggestions so only the doubtful ones need a click
  for (const [id, e] of Object.entries(index)) if (!(id in picks) && suggested(e) !== undefined) picks[id] = suggested(e)!;
  savePicks(picks);
  let onlyOpen = true;
  const order = ITEMS.map((i) => `item-${i.id}`).filter((id) => index[id]);
  const label = (id: string) => ITEM[id.slice(5)]?.name ?? id;

  const render = () => {
    const open = order.filter((id) => !(id in picks));
    const shown = onlyOpen ? open : order;
    const thumb = (id: string, e: Entry, c: Cand) => `<button class="pkc ${picks[id] === c.k ? 'on' : ''} ${c.pass ? 'ok' : 'bad'}" data-id="${id}" data-k="${c.k}">
      <img src="${ART_BASE}candidates/${e.name}/${c.k}.webp" alt="" loading="lazy" draggable="false">
      <span>${c.pass ? 'checker: OK' : c.flags.join(' · ') || 'unsure'}</span></button>`;
    root.innerHTML = `<div class="ptop"><h2>Pick item art</h2><div class="pack">${order.length - open.length} / ${order.length} picked · checker suggestions are pre-selected (gold); click a picture to choose it, or "None fit" to have it redrawn.</div>
        <button id="pk-filter">${onlyOpen ? `Show all items` : `Show only unpicked (${open.length})`}</button><button id="pk-code">Copy pick code</button><button id="pk-back">Back</button></div>
      <textarea id="pk-out" readonly rows="2" style="display:none"></textarea>
      ${shown.length ? '' : '<p>Every item has a pick. Press <b>Copy pick code</b> and paste the code to Claude.</p>'}
      ${shown.map((id) => { const e = index[id]; return `<div class="pkrow"><div class="pkname"><b>${label(id)}</b><small>tier ${e.tier} · ${e.noun ?? ''}</small>
        <button class="pknone ${picks[id] === -1 ? 'on' : ''}" data-id="${id}" data-k="-1">None fit</button></div>
        <div class="pkcands">${e.cands.map((c) => thumb(id, e, c)).join('')}</div></div>`; }).join('')}`;
    root.querySelector<HTMLButtonElement>('#pk-back')!.onclick = onBack;
    root.querySelector<HTMLButtonElement>('#pk-filter')!.onclick = () => { onlyOpen = !onlyOpen; render(); };
    root.querySelector<HTMLButtonElement>('#pk-code')!.onclick = () => {
      const code = pickCode(index, picks);
      const out = root.querySelector<HTMLTextAreaElement>('#pk-out')!;
      out.style.display = 'block'; out.value = code; out.select();
      void navigator.clipboard?.writeText(code).catch(() => undefined);
    };
    root.querySelectorAll<HTMLElement>('[data-k]').forEach((b) => (b.onclick = () => {
      picks[b.dataset.id!] = +b.dataset.k!;
      savePicks(picks);
      // keep the row in view while the unpicked list shrinks
      const y = root.scrollTop; render(); root.scrollTop = y;
    }));
  };
  render();
}
