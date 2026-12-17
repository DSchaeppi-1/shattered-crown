import { JOBS, JOB } from '../data/jobs';
import { ABILITIES, ABILITY } from '../data/abilities';
import { ITEM, ITEM_NAME, itemSummary } from '../data/items';
import { canEquip, canLearn, changeJob, derived, equipItem, isUnlocked, jobLevelOf, learn, validateEquip, SLOTS, SLOT_LABEL, type Character } from '../engine/character';
import { JOB_LEVEL_JP } from '../engine/formulas';
import { FAMILY, MONSTER, skillsOf } from '../data/monsters';
import type { SaveData } from '../game/save';
import { imgTag, unitArt, hasArt } from '../art/assets';
import { openInventory } from './inventory';
import { itemIcon, rarityIndex } from './itemview';

/** Full-screen company screen: change jobs, learn abilities with JP, set ability slots. */
export function openParty(data: SaveData, onClose: () => void, onChange: () => void) {
  const root = document.getElementById('party')!;
  root.style.display = 'block';
  let sel = 0;
  let browseJob = data.company[0].job;
  let pick: (typeof SLOTS)[number] | null = null;

  const render = () => {
    const c = data.company[sel];
    const d = derived(c);
    const mon = MONSTER[c.job];
    const elems = (['absorb', 'half', 'weak'] as const).map((k) => d[k].length ? `${k[0].toUpperCase() + k.slice(1)}: ${d[k].join(', ')}` : '').filter(Boolean).join(' · ');
    const monsterPanel = () => `
          <h4>${FAMILY[mon.family].command} <small>innate · ${FAMILY[mon.family].blurb}</small></h4>
          <div class="abils">${skillsOf(c.job).map((id) => { const a = ABILITY[id]; const beast = id === mon.beast; return `<div class="ab known"><b>${a.name}</b> <small>${beast ? 'beast skill: needs an adjacent ally with Beastmaster' : ''}</small><div class="desc">${a.desc}</div></div>`; }).join('')}</div>
          <p><small>Monsters cannot change jobs, learn abilities or carry gear.${FAMILY[mon.family].undead ? ' Undead: healing harms it, and when its count runs out it may rise again.' : ''} A monster in the company may lay an egg after a victory.</small></p>`;
    const reqText = (job: string) => Object.entries(JOB[job].requires).map(([j, lv]) => `${JOB[j].name} ${lv}`).join(', ') || 'None';
    const nextJp = (job: string) => { const t = c.jobs[job]?.total ?? 0; const n = JOB_LEVEL_JP.find((x) => x > t); return n ? `${n - t} to next` : 'Mastered'; };
    const learnedOf = (kind: string) => c.learned.filter((id) => ABILITY[id]?.kind === kind);
    const secondaryJobs = [...new Set(c.learned.filter((id) => ABILITY[id]?.kind === 'action').map((id) => ABILITY[id].job))].filter((j) => j !== c.job);
    const opt = (v: string | null, label: string, cur: string | null) => `<option value="${v ?? ''}" ${v === cur ? 'selected' : ''}>${label}</option>`;
    const slot = (name: string, kind: string, cur: string | null) =>
      `<label>${name}<select data-slot="${kind}">${opt(null, '—', cur)}${learnedOf(kind).map((id) => opt(id, ABILITY[id].name, cur)).join('')}</select></label>`;

    const SHORT: Record<(typeof SLOTS)[number], string> = { rh: 'Weapon', lh: 'Off-hand', head: 'Head', body: 'Body', acc: 'Accessory' };
    const gslot = (slot: (typeof SLOTS)[number]) => {
      const cur = c.equip[slot];
      return `<button class="gslot ${cur ? `filled r${rarityIndex(cur)}` : ''} ${pick === slot ? 'on' : ''}" data-gslot="${slot}" ${cur ? `data-tip="${cur}"` : ''} title="${cur ? '' : SLOT_LABEL[slot]}"><span class="gname">${SHORT[slot]}</span>${cur ? itemIcon(cur) : '<span class="gempty">+</span>'}</button>`;
    };
    const doll = () => {
      const a = unitArt(c);
      return `<div class="doll"><div class="dollcol">${gslot('head')}${gslot('body')}${gslot('acc')}</div>
        <div class="dollart">${a ? imgTag(a.kind, a.name, 'dollimg') : '<span class="glyph big">♜</span>'}<div class="dollname"><b>Lv ${c.level}</b> · ${JOB[c.job].name}</div></div>
        <div class="dollcol">${gslot('rh')}${gslot('lh')}</div></div>`;
    };
    const pickPanel = () => {
      if (!pick) return '';
      const cur = c.equip[pick];
      const options = Object.entries(data.pack).filter(([id, n]) => n > 0 && canEquip(c, id, pick!) && id !== cur).map(([id]) => id).sort((x, y) => ITEM[y].tier - ITEM[x].tier);
      return `<div class="pickpanel"><h4>${SLOT_LABEL[pick]} <small>pick an item from the pack</small></h4>
        ${cur ? `<button class="pk" data-pick="">${itemIcon(cur)}<b>Remove ${ITEM_NAME(cur)}</b><small>back to the pack</small></button>` : ''}
        ${options.map((id) => `<button class="pk r${rarityIndex(id)}" data-pick="${id}" data-tip="${id}">${itemIcon(id)}<b>${ITEM_NAME(id)}</b><small>${itemSummary(ITEM[id])}</small></button>`).join('') || '<i class="small">Nothing in the pack fits this slot for their job.</i>'}</div>`;
    };
    root.innerHTML = `
      <div class="ptop"><h2>Company</h2><div class="pack"><b>${data.gil} coin</b> <button id="pinv">Inventory</button></div><button id="pclose">Done</button></div>
      <div class="pbody">
        <div class="plist">${data.company.map((m, i) => `<button class="${i === sel ? 'on' : ''}" data-sel="${i}"><b>${m.name}</b><br><small>${JOB[m.job].name} · Lv ${m.level}</small></button>`).join('')}</div>
        <div class="pdetail">
          <div class="pstats ${mon ? (unitArt(c) ? 'withart' : '') : 'dollmode'}">
            ${mon ? (() => { const a = unitArt(c); return a ? imgTag(a.kind, a.name, 'pfull') : ''; })() : doll()}
            <div class="${mon ? '' : 'pinfo'}">
            <h3>${c.name}${c.story ? '' : ` <button id="dismiss" title="Send this recruit home; their gear returns to the pack">Dismiss</button>`} <small>${mon ? `${FAMILY[mon.family].name} (tier ${mon.tier})` : c.gender === 'male' ? '♂' : '♀'} ${c.sign} · Lv ${c.level} · EXP ${c.exp}</small></h3>
            <div>HP ${d.maxHp} · MP ${d.maxMp} · Speed ${d.speed} · PA ${d.pa} · MA ${d.ma} · Move ${d.move} · Jump ${d.jump} · C-Ev ${d.classEv}%</div>
            <div>Brave ${c.brave} · Faith ${c.faith} · ${d.weapon.name} (WP ${d.weapon.wp}${d.offhand ? ` + ${d.offhand.name}` : ''}) · Shield ${d.shieldEv}%/${d.shieldMev}% · Cape ${d.accEv}%/${d.accMev}%</div>
            ${mon ? `<div>${elems || 'No elemental affinities.'}</div>` : `${pickPanel()}
            <div class="slots">
              <label>Secondary<select data-slot="secondary">${opt(null, '—', c.secondary)}${secondaryJobs.map((j) => opt(j, JOB[j].command, c.secondary)).join('')}</select></label>
              ${slot('Reaction', 'reaction', c.reaction)}${slot('Support', 'support', c.support)}${slot('Movement', 'movement', c.movement)}
            </div>`}
            </div>
          </div>
          ${mon ? monsterPanel() : `
          <h4>Jobs <small>click a job to view its abilities; "Become" to change</small></h4>
          <div class="jobs">${JOBS.filter((j) => !j.unique || c.jobs[j.id]).map((j) => {
            const unlocked = isUnlocked(c, j.id);
            const lv = jobLevelOf(c, j.id);
            return `<div class="job ${hasArt('classes', `${j.id}-${c.gender}`) ? 'withart' : ''} ${unlocked ? '' : 'locked'} ${j.id === c.job ? 'cur' : ''} ${j.id === browseJob ? 'browse' : ''}" data-browse="${j.id}" title="${j.blurb}\nRequires: ${reqText(j.id)}">
              ${imgTag('classes', `${j.id}-${c.gender}`, 'jimg')}<b>${j.name}</b><small>${unlocked ? `Lv ${lv} · JP ${c.jobs[j.id]?.jp ?? 0}` : `Needs ${reqText(j.id)}`}</small>
              ${unlocked && j.id !== c.job ? `<button data-job="${j.id}">Become</button>` : j.id === c.job ? '<em>current</em>' : ''}
            </div>`;
          }).join('')}</div>
          <h4>${JOB[browseJob].name} abilities <small>${JOB[browseJob].command} · JP ${c.jobs[browseJob]?.jp ?? 0} · ${nextJp(browseJob)}</small></h4>
          <div class="abils">${ABILITIES.filter((a) => a.job === browseJob && (a.jp > 0 || JOB[browseJob].unique)).map((a) => {
            const known = c.learned.includes(a.id);
            const extra = a.kind === 'action' ? [a.mp ? `MP ${a.mp}` : '', a.speed ? `CT ${Math.ceil(100 / a.speed)}` : '', a.item ? 'item' : ''].filter(Boolean).join(' · ') : a.kind;
            return `<div class="ab ${known ? 'known' : ''}" title="${a.desc}"><b>${a.name}</b> <small>${extra}</small><span>${known ? 'Learned' : `<button data-learn="${a.id}" ${canLearn(c, a.id) ? '' : 'disabled'}>${a.jp} JP</button>`}</span><div class="desc">${a.desc}</div></div>`;
          }).join('') || '<i>Mirrors learn nothing: they echo every ally\'s action automatically, free of MP and items.</i>'}</div>`}
        </div>
      </div>`;

    const dismiss = root.querySelector<HTMLButtonElement>('#dismiss');
    if (dismiss) dismiss.onclick = () => {
      if (data.company.length <= 1 || !confirm(`Dismiss ${c.name}? They leave the company for good.`)) return;
      for (const slot of SLOTS) if (c.equip[slot]) equipItem(c, slot, null, data.pack);
      data.company.splice(sel, 1);
      data.deploy = data.deploy.filter((id) => id !== c.id);
      sel = 0; browseJob = data.company[0].job; onChange(); render();
    };
    root.querySelector<HTMLButtonElement>('#pclose')!.onclick = () => { root.style.display = 'none'; onClose(); };
    root.querySelector<HTMLButtonElement>('#pinv')!.onclick = () => openInventory(data, render, onChange);
    root.querySelectorAll<HTMLElement>('[data-sel]').forEach((b) => (b.onclick = () => { pick = null; sel = +b.dataset.sel!; browseJob = data.company[sel].job; render(); }));
    root.querySelectorAll<HTMLElement>('[data-browse]').forEach((b) => (b.onclick = () => { browseJob = b.dataset.browse!; render(); }));
    root.querySelectorAll<HTMLElement>('[data-job]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); changeJob(c, b.dataset.job!); validateEquip(c, data.pack); browseJob = c.job; onChange(); render(); }));
    root.querySelectorAll<HTMLElement>('[data-gslot]').forEach((b) => (b.onclick = () => { const sl = b.dataset.gslot as (typeof SLOTS)[number]; pick = pick === sl ? null : sl; render(); }));
    root.querySelectorAll<HTMLElement>('[data-pick]').forEach((b) => (b.onclick = () => { equipItem(c, pick!, b.dataset.pick || null, data.pack); pick = null; onChange(); render(); }));
    root.querySelectorAll<HTMLElement>('[data-learn]').forEach((b) => (b.onclick = () => { learn(c, b.dataset.learn!); onChange(); render(); }));
    root.querySelectorAll<HTMLSelectElement>('[data-slot]').forEach((s) => (s.onchange = () => {
      const v = s.value || null;
      (c as unknown as Record<string, string | null>)[s.dataset.slot!] = v;
      if (s.dataset.slot === 'support') validateEquip(c, data.pack);
      onChange(); render();
    }));
  };
  render();
}

export type { Character };
