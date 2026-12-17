import { BATTLES, LOCATIONS, LOCATION, nextBattle, type StoryBattle } from '../data/story';
import { ITEMS, ITEM, type ItemDef } from '../data/items';
import { JOBS, JOB } from '../data/jobs';
import { JOB_LEVEL_JP } from '../engine/formulas';
import { addJp, levelUp, newCharacter, type Character } from '../engine/character';
import { Rng } from '../engine/rng';
import { partyLevel, storyCharacter } from '../data/roster';
import { reset, save, type SaveData } from '../game/save';
import { artUrl, itemQa } from '../art/assets';
import { rarityIndex, rarityOf } from './itemview';
import { openPicker } from './picker';

export interface DevActions {
  /** Open the world map on the current save. */
  world: () => void;
  /** Start a story battle (formation screen first). */
  battle: (def: StoryBattle) => void;
  /** Close dev mode and show the title screen again. */
  title: () => void;
}

/** Set a character's level directly. Raising keeps their stats growing from where they are; lowering regrows them from level 1. */
export function setLevel(c: Character, target: number) {
  target = Math.max(1, Math.min(99, Math.floor(target)));
  if (target < c.level) {
    let h = 0; for (const ch of c.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const base = newCharacter(new Rng(h), { name: c.name, gender: c.gender });
    c.raw = base.raw; c.level = 1;
  }
  while (c.level < target) levelUp(c);
  c.exp = 0;
}

/** Make a save look like the company has just finished the first `count` story battles. */
export function jumpStory(data: SaveData, count: number) {
  const done = BATTLES.slice(0, count);
  data.story.done = done.map((b) => b.id);
  data.battlesWon = Math.max(data.battlesWon, count);
  const next = nextBattle(data.story.done);
  data.story.at = next ? next.location : BATTLES[BATTLES.length - 1].location;
  for (const b of done) {
    if (b.joins && !data.company.some((c) => c.story && c.name.toLowerCase() === b.joins)) {
      const c = storyCharacter(b.joins, partyLevel(data.company), Date.now());
      c.id = `c${Date.now().toString(36)}${b.joins}`;
      data.company.push(c);
      if (data.deploy.length < 5) data.deploy.push(c.id);
    }
    // keepsakes of the story come along; ordinary rewards are left to the battles themselves
    for (const id of b.reward.items) if (ITEM[id]?.slot === 'quest' && !(data.pack[id] > 0)) data.pack[id] = 1;
  }
}

const slotGroups: [string, (i: ItemDef) => boolean][] = [
  ['Weapons', (i) => i.slot === 'weapon'], ['Shields', (i) => i.slot === 'shield'], ['Head', (i) => i.slot === 'head'], ['Body', (i) => i.slot === 'body'],
  ['Accessories', (i) => i.slot === 'accessory'], ['Usable', (i) => i.slot === 'consumable'], ['Quest items', (i) => i.slot === 'quest'], ['Chaff', (i) => i.slot === 'chaff'],
];


/** Every item's art, grouped by kind and sorted by tier, so the look can be checked against the power at a glance. */
function galleryHtml(): string {
  const groups = new Map<string, ItemDef[]>();
  for (const i of ITEMS) { const k = i.slot === 'weapon' ? `Weapons: ${i.cat}` : i.slot === 'consumable' ? 'Usable' : i.slot[0].toUpperCase() + i.slot.slice(1); (groups.get(k) ?? groups.set(k, []).get(k)!).push(i); }
  const judged = ITEMS.filter((i) => itemQa(i.id)).length, passed = ITEMS.filter((i) => itemQa(i.id) === 'pass').length;
  return `<p class="small">Each row runs from the weakest item to the strongest. Tier 0-1 should look plain, the top tiers god-given. QA: ${passed} pass / ${judged} judged by the automatic checker (right object, one object, look matches tier); the rest still show older art.</p>` +
    [...groups].map(([k, list]) => `<h4>${k}</h4><div class="galrow">${list.sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name)).map((i) => {
      const url = artUrl('items', i.id); const q = itemQa(i.id);
      return `<div class="galcell r${rarityIndex(i.id)}" data-tip="${i.id}">${url ? `<img src="${url}" alt="" loading="lazy" draggable="false">` : '<span class="glyph big">?</span>'}
        <b>${i.name}</b><small>tier ${i.tier} · ${rarityOf(i.id)}</small><em class="qa ${q ?? 'old'}">${q === 'pass' ? 'QA pass' : q === 'review' ? 'QA review' : 'old art'}</em></div>`;
    }).join('')}</div>`).join('');
}

/** Developer panel: jump around the story and map, set character levels, spawn items and coin. */
export function openDev(data: SaveData, act: DevActions) {
  const root = document.getElementById('dev')!;
  root.style.display = 'block';
  let note = '';
  let pick = ITEMS[0].id;
  let qty = 1;
  let gallery = false;

  const close = () => { root.style.display = 'none'; };
  const changed = (msg: string) => { save(data); note = msg; render(); };

  const render = () => {
    const progress = data.story.done.length;
    if (gallery) {
      root.innerHTML = `<div class="ptop"><h2>Item gallery</h2><div class="pack">${ITEMS.length} items</div><button id="dv-galback">Back</button></div>${galleryHtml()}`;
      root.querySelector<HTMLButtonElement>('#dv-galback')!.onclick = () => { gallery = false; render(); };
      return;
    }
    root.innerHTML = `
      <div class="ptop"><h2>Developer mode</h2><div class="pack"><b>${data.gil} coin</b> · ${progress}/${BATTLES.length} story battles done · company at ${LOCATION[data.story.at].name} · changes save at once</div>
        <button id="dv-world">World map</button><button id="dv-title">Title screen</button></div>
      ${note ? `<p class="wnote">${note}</p>` : ''}
      <div class="devgrid">
        <section class="devcard"><h4>Story</h4>
          <label>Progress <select id="dv-story">${[...BATTLES.map((b, i) => `<option value="${i}" ${i === progress ? 'selected' : ''}>${i === 0 ? 'New game' : `After ${BATTLES[i - 1].title}`} → next: ${b.title}</option>`), `<option value="${BATTLES.length}" ${progress === BATTLES.length ? 'selected' : ''}>Story complete</option>`].join('')}</select></label>
          <div class="row"><button id="dv-jump">Set progress</button><button id="dv-fight">Set progress and fight the next battle</button></div>
          <p class="small">Setting progress marks earlier battles won, brings in Oriel and Sera when due and grants the story's quest items.</p>
        </section>
        <section class="devcard"><h4>Map</h4>
          <label>Company location <select id="dv-loc">${LOCATIONS.map((l) => `<option value="${l.id}" ${l.id === data.story.at ? 'selected' : ''}>${l.name}</option>`).join('')}</select></label>
          <div class="row"><button id="dv-move">Move company here</button></div>
          <p class="small">The map shows locations as the story reveals them; move the progress to reveal more.</p>
        </section>
        <section class="devcard"><h4>Coin</h4>
          <div class="row"><button data-gil="1000">+1,000</button><button data-gil="10000">+10,000</button><button data-gil="100000">+100,000</button><button data-gil="0">Set to 0</button></div>
        </section>
        <section class="devcard wide"><h4>Items</h4>
          <div class="row"><label>Item <select id="dv-item">${slotGroups.map(([label, match]) => `<optgroup label="${label}">${ITEMS.filter(match).map((i) => `<option value="${i.id}" ${i.id === pick ? 'selected' : ''}>${i.name}</option>`).join('')}</optgroup>`).join('')}</select></label>
            <label>Qty <input id="dv-qty" type="number" min="1" max="99" value="${qty}"></label><button id="dv-add">Add to pack</button></div>
          <div class="row"><button id="dv-supplies">+9 of every usable</button><button id="dv-all">One of every item</button><button id="dv-quest">All quest items</button><button id="dv-chaff">+5 of every chaff</button><button id="dv-gallery">Item gallery (check the art)</button><button id="dv-picker">Pick item art</button></div>
        </section>
        <section class="devcard wide"><h4>Characters</h4>
          <div class="devchars">${data.company.map((c, i) => `<div class="devchar"><b>${c.name}</b><small>${JOB[c.job]?.name ?? c.job} · Lv ${c.level}</small>
            <input type="number" min="1" max="99" value="${c.level}" data-lv="${i}"><button data-set="${i}">Set level</button><button data-up="${i}">+5</button><button data-max="${i}">99</button>
            ${c.gender === 'monster' ? '' : `<button data-jp="${i}" title="Grant 3000 JP in every job so all of them unlock">Master all jobs</button>`}</div>`).join('')}</div>
        </section>
        <section class="devcard"><h4>Save</h4>
          <div class="row"><button id="dv-reset">Wipe save and start fresh</button></div>
        </section>
      </div>`;

    const $ = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
    const storyIdx = () => +$<HTMLSelectElement>('#dv-story').value;
    $('#dv-world').onclick = () => { close(); save(data); act.world(); };
    $('#dv-title').onclick = () => { close(); act.title(); };
    $('#dv-jump').onclick = () => { jumpStory(data, storyIdx()); changed(`Story set: ${data.story.done.length} battle(s) done.`); };
    $('#dv-fight').onclick = () => {
      jumpStory(data, storyIdx());
      const next = nextBattle(data.story.done);
      save(data);
      if (!next) { changed('The story is complete: there is no next battle.'); return; }
      close(); act.battle(next);
    };
    $('#dv-move').onclick = () => { data.story.at = $<HTMLSelectElement>('#dv-loc').value; changed(`Company moved to ${LOCATION[data.story.at].name}.`); };
    root.querySelectorAll<HTMLElement>('[data-gil]').forEach((b) => (b.onclick = () => { const n = +b.dataset.gil!; data.gil = n === 0 ? 0 : data.gil + n; changed(`Coin: ${data.gil}.`); }));
    $<HTMLSelectElement>('#dv-item').onchange = (e) => { pick = (e.target as HTMLSelectElement).value; };
    $<HTMLInputElement>('#dv-qty').onchange = (e) => { qty = Math.max(1, Math.min(99, +(e.target as HTMLInputElement).value || 1)); };
    $('#dv-add').onclick = () => { data.pack[pick] = (data.pack[pick] ?? 0) + qty; changed(`Added ${qty} × ${ITEM[pick].name}.`); };
    $('#dv-supplies').onclick = () => { for (const i of ITEMS.filter((x) => x.slot === 'consumable')) data.pack[i.id] = (data.pack[i.id] ?? 0) + 9; changed('Added 9 of every usable item.'); };
    $('#dv-all').onclick = () => { for (const i of ITEMS) data.pack[i.id] = (data.pack[i.id] ?? 0) + 1; changed(`Added one of every item (${ITEMS.length}).`); };
    $('#dv-quest').onclick = () => { for (const i of ITEMS.filter((x) => x.slot === 'quest')) data.pack[i.id] = Math.max(1, data.pack[i.id] ?? 0); changed('Quest items granted.'); };
    $('#dv-gallery').onclick = () => { gallery = true; render(); root.scrollTop = 0; };
    $('#dv-picker').onclick = () => { root.scrollTop = 0; void openPicker(root, render); };
    $('#dv-chaff').onclick = () => { for (const i of ITEMS.filter((x) => x.slot === 'chaff')) data.pack[i.id] = (data.pack[i.id] ?? 0) + 5; changed('Added 5 of every chaff item.'); };
    const lv = (i: string) => +root.querySelector<HTMLInputElement>(`[data-lv="${i}"]`)!.value;
    root.querySelectorAll<HTMLElement>('[data-set]').forEach((b) => (b.onclick = () => { const c = data.company[+b.dataset.set!]; setLevel(c, lv(b.dataset.set!)); changed(`${c.name} is now level ${c.level}.`); }));
    root.querySelectorAll<HTMLElement>('[data-up]').forEach((b) => (b.onclick = () => { const c = data.company[+b.dataset.up!]; setLevel(c, c.level + 5); changed(`${c.name} is now level ${c.level}.`); }));
    root.querySelectorAll<HTMLElement>('[data-max]').forEach((b) => (b.onclick = () => { const c = data.company[+b.dataset.max!]; setLevel(c, 99); changed(`${c.name} is now level 99.`); }));
    root.querySelectorAll<HTMLElement>('[data-jp]').forEach((b) => (b.onclick = () => {
      const c = data.company[+b.dataset.jp!];
      for (const j of JOBS) if (!j.unique && (!j.gender || j.gender === c.gender) && !(c.jobs[j.id]?.total >= JOB_LEVEL_JP[JOB_LEVEL_JP.length - 1])) addJp(c, j.id, JOB_LEVEL_JP[JOB_LEVEL_JP.length - 1] - (c.jobs[j.id]?.total ?? 0));
      changed(`${c.name} has mastered every open job.`);
    }));
    $('#dv-reset').onclick = () => { if (confirm('Wipe the saved game and start fresh?')) { const fresh = reset(); Object.assign(data, fresh); changed('Save wiped.'); } };
  };
  render();
}
