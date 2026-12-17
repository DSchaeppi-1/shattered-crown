import { BATTLES, CHAPTERS, LOCATION, LOCATIONS, nextBattle, revealed, type Location, type StoryBattle } from '../data/story';
import type { SaveData } from '../game/save';
import { artUrl } from '../art/assets';

export interface WorldActions {
  story: (b: StoryBattle) => void;
  patrol: (loc: string) => void;
  travel: (loc: string) => void;
  shop: () => void;
  hire: () => string;
  hireLabel: () => string;
  company: () => void;
  inventory: () => void;
  title: () => void;
}

const KIND_ICON: Record<Location['kind'], string> = { camp: '⛺', town: '⌂', field: '◆', stronghold: '♜' };

/** Hand-drawn map backdrop: coast, the river Marrow, forest and hills. Original art. */
const BACKDROP = `
<svg viewBox="0 0 100 100" preserveAspectRatio="none" class="wbg">
  <defs><pattern id="hatch" width="2" height="2" patternUnits="userSpaceOnUse"><path d="M0 2 L2 0" stroke="#6f6248" stroke-width="0.15"/></pattern></defs>
  <rect width="100" height="100" fill="#3b5a73"/>
  <path d="M0 8 Q20 2 45 6 T100 4 L100 96 Q70 100 40 94 T0 97 Z" fill="#cdbb8b"/>
  <path d="M0 8 Q20 2 45 6 T100 4 L100 96 Q70 100 40 94 T0 97 Z" fill="url(#hatch)" opacity="0.5"/>
  <path d="M38 6 C36 22 28 38 31 52 S 40 70 46 82 S 60 92 64 99" fill="none" stroke="#4b7fa3" stroke-width="1.6"/>
  <path d="M46 82 Q52 84 56 86 Q60 88 66 86" fill="none" stroke="#4b7fa3" stroke-width="0.8"/>
  <ellipse cx="54" cy="83" rx="9" ry="5" fill="#7f9a7a" opacity="0.55"/>
  <g fill="#5d7d4c" opacity="0.8">${[...Array(18)].map((_, i) => `<circle cx="${24 + (i % 6) * 3.2}" cy="${20 + Math.floor(i / 6) * 4 + (i % 2)}" r="2"/>`).join('')}</g>
  <g fill="#8f7d63" stroke="#6b5a44" stroke-width="0.3">${[[62, 30], [67, 26], [72, 12], [77, 16], [82, 10], [68, 38], [55, 40]].map(([x, y]) => `<path d="M${x - 3} ${y + 3} L${x} ${y - 3} L${x + 3} ${y + 3} Z"/>`).join('')}</g>
  <path d="M84 24 L96 24 L96 36 L84 36 Z" fill="none" stroke="#6b5a44" stroke-width="0.4" stroke-dasharray="1 0.6"/>
  <text x="5" y="93" font-size="2.4" fill="#6b5a44" font-style="italic">The Marrow Valley · Calder</text>
</svg>`;

export function openWorld(data: SaveData, act: WorldActions) {
  const root = document.getElementById('world')!;
  root.style.display = 'block';
  const done = data.story.done;
  const shown = revealed(done);
  const next = nextBattle(done);
  const chapter = next ? next.chapter : 3;
  let sel = data.story.at;
  let note = '';

  const render = () => {
    const here = LOCATION[data.story.at];
    const view = LOCATION[sel];
    const lines = LOCATIONS.flatMap((a) => a.links.filter((l) => a.id < l && shown.has(a.id) && shown.has(l)).map((l) => {
      const b = LOCATION[l];
      return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`;
    })).join('');
    const nodes = LOCATIONS.filter((l) => shown.has(l.id)).map((l) => {
      const story = next?.location === l.id;
      return `<button class="wnode ${l.kind} ${story ? 'story' : ''} ${l.id === data.story.at ? 'here' : ''} ${l.id === sel ? 'sel' : ''}" data-loc="${l.id}" style="left:${l.x}%;top:${l.y}%">
        <span class="wicon">${KIND_ICON[l.kind]}</span><span class="wlabel">${l.name}${story ? ' ⚔' : ''}</span></button>`;
    }).join('');

    const atView = sel === data.story.at;
    const cleared = BATTLES.some((b) => b.location === sel && done.includes(b.id));
    const actions: string[] = [];
    if (!atView) actions.push(`<button data-act="travel">Travel to ${view.name}</button>`);
    else {
      if (next && next.location === sel) actions.push(`<button class="primary" data-act="story">⚔ ${next.title}</button>`);
      if (cleared && view.patrol) actions.push(`<button data-act="patrol">Patrol (random battle)</button>`);
      if (view.kind === 'town') actions.push(`<button data-act="shop">Outfitter</button>`, `<button data-act="hire">${act.hireLabel()}</button>`);
    }
    actions.push(`<button data-act="company">Company</button>`, `<button data-act="inventory">Inventory</button>`, `<button data-act="title">Title screen</button>`);
    const hint = next
      ? (next.location === data.story.at ? `Next: <b>${next.title}</b> — ${next.goal}` : `Next: travel to <b>${LOCATION[next.location].name}</b> (⚔ on the map).`)
      : 'The charter is read. Patrol the valley as you please.';

    root.innerHTML = `
      <div class="wtop"><h2>${CHAPTERS[chapter]}</h2><span>${data.gil} coin · ${data.company.length} in company · ${done.length}/${BATTLES.length} story battles</span></div>
      <div class="wmap ${artUrl('maps', 'world') ? 'painted' : ''}">${artUrl('maps', 'world') ? `<img class="wbg" src="${artUrl('maps', 'world')}" alt="" draggable="false">` : BACKDROP}<svg viewBox="0 0 100 100" preserveAspectRatio="none" class="wlinks">${lines}</svg>${nodes}</div>
      <div class="wside">
        ${artUrl('backdrops', view.id) ? `<img class="wthumb" src="${artUrl('backdrops', view.id)}" alt="" draggable="false">` : ''}
        <h3>${KIND_ICON[view.kind]} ${view.name}${atView ? ' <small>(you are here)</small>' : ''}</h3>
        <p>${view.blurb}</p>
        <p class="whint">${hint}</p>${note ? `<p class="wnote">${note}</p>` : ''}
        <div class="wacts">${actions.join('')}</div>
        <p class="small">Company at ${here.name}.</p>
      </div>`;
    root.querySelectorAll<HTMLButtonElement>('[data-loc]').forEach((b) => { b.onclick = () => { sel = b.dataset.loc!; note = ''; render(); }; b.ondblclick = () => { if (b.dataset.loc !== data.story.at) { close(); act.travel(b.dataset.loc!); } }; });
    root.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((b) => {
      b.onclick = () => {
        const a = b.dataset.act!;
        if (a === 'hire') { note = act.hire(); render(); return; }
        close();
        if (a === 'travel') act.travel(sel);
        if (a === 'story') act.story(next!);
        if (a === 'patrol') act.patrol(sel);
        if (a === 'shop') act.shop();
        if (a === 'company') act.company();
        if (a === 'inventory') act.inventory();
        if (a === 'title') act.title();
      };
    });
  };
  const close = () => { root.style.display = 'none'; };
  render();
}
