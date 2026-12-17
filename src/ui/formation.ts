import { JOB } from '../data/jobs';
import { imgTag, unitArt } from '../art/assets';
import type { SaveData } from '../game/save';

/**
 * Choose who fights. Up to `slots` units; the captain (first founder) must go
 * to story battles, as the reference game's lead always deploys.
 */
export function openFormation(data: SaveData, slots: number, opts: { title: string; goal: string; required?: string }, onGo: () => void, onBack: () => void) {
  const root = document.getElementById('party')!;
  root.style.display = 'block';
  const ids = new Set(data.company.map((c) => c.id));
  let chosen = data.deploy.filter((id) => ids.has(id));
  for (const c of data.company) if (chosen.length < slots && !chosen.includes(c.id)) chosen.push(c.id);
  chosen = chosen.slice(0, slots);
  if (opts.required && !chosen.includes(opts.required)) chosen = [opts.required, ...chosen].slice(0, slots);

  const render = () => {
    root.innerHTML = `
      <div class="ptop"><h2>${opts.title}</h2><div class="pack">${opts.goal}</div><button id="fback">Back</button><button id="fgo" ${chosen.length ? '' : 'disabled'}>Fight ▸</button></div>
      <div class="formation">
        <p>Choose up to ${slots} units (${chosen.length}/${slots}). Click to add or remove; order sets starting positions.</p>
        <div class="fgrid">${data.company.map((c) => {
          const on = chosen.indexOf(c.id);
          const locked = c.id === opts.required;
          return `<button class="fcard ${on >= 0 ? 'on' : ''}" data-id="${c.id}" ${locked ? 'title="Must deploy"' : ''}>
            ${(() => { const a = unitArt(c); return a ? imgTag(a.kind, a.name, 'fimg') : ''; })()}${on >= 0 ? `<span class="fnum">${on + 1}</span>` : ''}<b>${c.name}</b>${locked ? ' ★' : ''}<br><small>${JOB[c.job].name} · Lv ${c.level}</small></button>`;
        }).join('')}</div>
      </div>`;
    root.querySelectorAll<HTMLButtonElement>('[data-id]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.id!;
        if (id === opts.required) return;
        if (chosen.includes(id)) chosen = chosen.filter((x) => x !== id);
        else if (chosen.length < slots) chosen.push(id);
        render();
      };
    });
    (document.getElementById('fback') as HTMLButtonElement).onclick = () => { root.style.display = 'none'; onBack(); };
    (document.getElementById('fgo') as HTMLButtonElement).onclick = () => { data.deploy = chosen; root.style.display = 'none'; onGo(); };
  };
  render();
}
