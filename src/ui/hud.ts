import type { Unit } from '../engine/unit';
import type { Preview } from '../engine/battle';
import { JOB } from '../data/jobs';
import { jobLevelOf } from '../engine/character';
import { ITEM_NAME } from '../data/items';
import { artUrl, imgTag, unitArt } from '../art/assets';

const $ = (id: string) => document.getElementById(id)!;
const STATUS_LABEL: Record<string, string> = { poison: 'Poison', regen: 'Regen', protect: 'Protect', shell: 'Shell', haste: 'Haste', slow: 'Slow', stop: 'Stop', blind: 'Blind', silence: 'Silence', frog: 'Frog', doom: 'Doom', sleep: 'Sleep', charging: 'Charging', immobilize: 'Immobilize', disable: 'Disable', float: 'Float', reflect: 'Reflect', berserk: 'Berserk', confuse: 'Confuse', charm: 'Charm', petrify: 'Stone', reraise: 'Reraise', devout: 'Devout', atheist: 'Atheist', airborne: 'Airborne', performing: 'Performing' };

export function unitCard(u: Unit, label: string): string {
  const st = u.crystal ? ['Crystal'] : u.deathCount !== null ? [`KO (${u.deathCount})`] :
    Object.keys(u.statuses).filter((s) => s !== 'charging' && s !== 'performing').map((s) => (s === 'doom' ? `Doom ${u.statuses.doom}` : STATUS_LABEL[s] ?? s));
  const jp = u.char.jobs[u.job]?.jp ?? 0;
  const art = unitArt(u);
  return `<div class="card ${u.team} ${art ? 'withimg' : ''}">${art ? imgTag(art.kind, art.name, 'cardimg') : ''}
    <div class="cname">${label} <b>${u.name}</b>${u.leader ? ' <em class="tag">Leader</em>' : ''}${u.guest ? ' <em class="tag">Guest</em>' : ''} <span>${JOB[u.job].name} ${jobLevelOf(u.char, u.job)} · Lv ${u.level}</span></div>
    <div>HP ${u.hp}/${u.maxHp} &nbsp; MP ${u.mp}/${u.maxMp} &nbsp; CT ${Math.max(0, u.ct)}</div>
    <div>Br ${u.brave} · Fa ${u.faith} · ${u.sign} · Mv ${u.move} Jp ${u.jump} Sp ${u.speed}</div>
    <div>PA ${u.pa} · MA ${u.ma} · ${u.weapon.name} (WP ${u.weapon.wp})</div>
    ${gearLine(u)}
    ${st.length ? `<div class="status">${st.join(' · ')}</div>` : ''}
    ${u.charge ? `<div class="status">${u.statuses.performing ? 'Performing' : 'Charging'} (${u.charge.ticks})</div>` : ''}
    ${u.team === 'player' ? `<div class="small">EXP ${u.char.exp} · JP ${jp}</div>` : ''}
  </div>`;
}

function gearLine(u: Unit): string {
  const e = u.char.equip;
  const names = (['lh', 'head', 'body', 'acc'] as const).map((k) => e[k] && ITEM_NAME(e[k]!)).filter(Boolean);
  return names.length ? `<div class="small">${names.join(' · ')}</div>` : '';
}

export function showActive(u: Unit | null) { $('active').innerHTML = u ? unitCard(u, 'Turn:') : ''; }
export function showTarget(u: Unit | null, p?: Preview, extra = '') {
  const pv = p ? `<div class="preview">${p.hit}% · ${p.kind === 'damage' ? `~${p.amount} dmg` : p.kind === 'heal' ? `~${p.amount} HP` : 'effect'}${p.facing && p.kind === 'damage' ? ` · ${p.facing}` : ''}</div>` : '';
  $('target').innerHTML = u ? unitCard(u, 'Target:') + pv + extra : extra;
}
export function showTurns(list: Unit[], charging: Unit[]) {
  $('turns').innerHTML = '<b>Turn order</b>' + list.map((u) => `<div class="${u.guest ? 'guest' : u.team}">${u.name}${u.leader ? ' ★' : ''}</div>`).join('')
    + (charging.length ? '<b class="sub">Charging</b>' + charging.map((u) => `<div class="${u.team}">${u.name} (${u.charge!.ticks})</div>`).join('') : '');
}
export function log(msg: string) {
  const el = $('log');
  el.innerHTML = `<div>${msg}</div>` + el.innerHTML;
  while (el.childElementCount > 7) el.lastElementChild!.remove();
}

export function clearLog() { $('log').innerHTML = ''; }

export type MenuItem = { label: string; sub?: string; disabled?: boolean; title?: string; onClick: () => void };
export function menu(items: MenuItem[] | null, title = '') {
  const el = $('menu');
  el.innerHTML = '';
  el.style.display = items ? 'block' : 'none';
  if (!items) return;
  if (title) { const h = document.createElement('div'); h.className = 'mtitle'; h.textContent = title; el.append(h); }
  const wrap = document.createElement('div'); wrap.className = items.length > 5 ? 'grid' : '';
  for (const it of items) {
    const b = document.createElement('button');
    b.innerHTML = it.label + (it.sub ? ` <small>${it.sub}</small>` : '');
    b.disabled = !!it.disabled; b.onclick = it.onClick; if (it.title) b.title = it.title;
    wrap.append(b);
  }
  el.append(wrap);
}

export function popup(text: string, x: number, y: number, color = '#fff') {
  const d = document.createElement('div');
  d.className = 'popup'; d.textContent = text; d.style.left = `${x}px`; d.style.top = `${y}px`; d.style.color = color;
  document.body.append(d);
  setTimeout(() => d.remove(), 1300);
}

export function banner(text: string, buttons: { label: string; onClick: () => void; disabled?: boolean; title?: string }[] = [], sub = '') {
  const el = $('banner');
  el.style.display = 'flex';
  const logo = text === 'Shattered Crown' ? artUrl('ui', 'title-logo') : null;
  el.classList.toggle('titlescreen', text === 'Shattered Crown');
  el.innerHTML = `<div>${logo ? `<img class="logo" src="${logo}" alt="${text}" draggable="false">` : `<h1>${text}</h1>`}${sub ? `<p class="bsub">${sub}</p>` : ''}</div>`;
  for (const btn of buttons) { const b = document.createElement('button'); b.textContent = btn.label; b.onclick = btn.onClick; b.disabled = !!btn.disabled; if (btn.title) b.title = btn.title; el.firstElementChild!.append(b); }
}
export function hideBanner() { $('banner').style.display = 'none'; }
