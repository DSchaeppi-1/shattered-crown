import type { Unit } from '../engine/unit';
import type { AttackPreview } from '../engine/battle';

const $ = (id: string) => document.getElementById(id)!;

export function unitCard(u: Unit, label: string): string {
  const status = u.crystal ? 'Crystal' : u.deathCount !== null ? `KO (${u.deathCount})` : '';
  return `<div class="card ${u.team}">
    <div class="cname">${label} <b>${u.name}</b> <span>${u.job} · Lv ${u.level}</span></div>
    <div>HP ${u.hp}/${u.maxHp} &nbsp; MP ${u.mp}/${u.maxMp} &nbsp; CT ${Math.max(0, u.ct)}</div>
    <div>Br ${u.brave} · Fa ${u.faith} · ${u.sign} · Mv ${u.move} Jp ${u.jump} Sp ${u.speed}</div>
    <div>PA ${u.pa} · MA ${u.ma} · ${u.weapon.name} (WP ${u.weapon.wp})${status ? ` · <i>${status}</i>` : ''}</div>
    <div class="small">EXP ${u.exp} · JP ${u.jp}</div>
  </div>`;
}

export function showActive(u: Unit | null) { $('active').innerHTML = u ? unitCard(u, 'Turn:') : ''; }
export function showTarget(u: Unit | null, p?: AttackPreview) {
  $('target').innerHTML = u ? unitCard(u, 'Target:') + (p ? `<div class="preview">Hit ${p.hit}% · ~${p.damage} dmg · ${p.facing}</div>` : '') : '';
}
export function showTurns(list: Unit[]) {
  $('turns').innerHTML = '<b>Turn order</b>' + list.map((u) => `<div class="${u.team}">${u.name}</div>`).join('');
}
export function log(msg: string) {
  const el = $('log');
  el.innerHTML = `<div>${msg}</div>` + el.innerHTML;
  while (el.childElementCount > 6) el.lastElementChild!.remove();
}

export type MenuItem = { label: string; disabled?: boolean; onClick: () => void };
export function menu(items: MenuItem[] | null, title = '') {
  const el = $('menu');
  el.innerHTML = '';
  el.style.display = items ? 'block' : 'none';
  if (!items) return;
  if (title) { const h = document.createElement('div'); h.className = 'mtitle'; h.textContent = title; el.append(h); }
  for (const it of items) {
    const b = document.createElement('button');
    b.textContent = it.label; b.disabled = !!it.disabled; b.onclick = it.onClick;
    el.append(b);
  }
}

export function popup(text: string, x: number, y: number, color = '#fff') {
  const d = document.createElement('div');
  d.className = 'popup'; d.textContent = text; d.style.left = `${x}px`; d.style.top = `${y}px`; d.style.color = color;
  document.body.append(d);
  setTimeout(() => d.remove(), 1100);
}

export function banner(text: string, button?: { label: string; onClick: () => void }) {
  const el = $('banner');
  el.style.display = 'flex';
  el.innerHTML = `<div><h1>${text}</h1></div>`;
  if (button) { const b = document.createElement('button'); b.textContent = button.label; b.onclick = button.onClick; el.firstElementChild!.append(b); }
}
export function hideBanner() { $('banner').style.display = 'none'; }
