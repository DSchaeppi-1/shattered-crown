import type { Line } from '../data/story';
import { artUrl, castId } from '../art/assets';

const COLORS: Record<string, string> = {
  Rowan: '#ffd27a', Ilse: '#9fe3a5', Teodor: '#f0a46b', Mara: '#e79ad8', Oriel: '#9cc7ff', Sera: '#f4f4f4',
  Hollis: '#d8c39a', Gast: '#ff7b6b', Corvin: '#c49bff', Isolde: '#a6b4ff',
};
/** Heroes stand on the left of a scene, everyone else on the right (unless a line says `side`). */
const LEFT = new Set(['rowan', 'ilse', 'teodor', 'mara', 'oriel', 'hollis']);
const sideOf = (l: Line) => l.side ?? (LEFT.has(castId(l.who)) ? 'left' : 'right');

/**
 * Play a scene as a visual-novel conversation: the speaker's portrait (when generated art exists) slides in on
 * their side, the other speaker dims, and the text types out. Click, Space or Enter finishes the line, then
 * advances; Skip ends the scene. Without art it is the plain dialogue box.
 */
export function playScene(lines: Line[], heading?: string, backdrop?: string): Promise<void> {
  const box = document.getElementById('dialogue')!;
  return new Promise((done) => {
    let i = 0;
    let typer = 0;
    let full = '';
    let typing = false;
    const stage: Record<'left' | 'right', string | null> = { left: null, right: null };
    const close = () => { clearInterval(typer); box.style.display = 'none'; box.classList.remove('vn'); box.style.removeProperty('--bd'); window.removeEventListener('keydown', onKey); done(); };
    const finishTyping = () => { clearInterval(typer); typing = false; const t = box.querySelector<HTMLElement>('.dtext'); if (t) t.textContent = full; };
    const advance = () => { if (typing) return finishTyping(); i++; show(); };
    const show = () => {
      clearInterval(typer);
      if (i >= lines.length) return close();
      const l = lines[i];
      const side = sideOf(l);
      if (l.who) {
        const id = castId(l.who);
        const url = artUrl('portraits', id) ?? artUrl('busts', id);
        if (url) stage[side] = url;
      }
      const speaking = l.who && stage[side] ? side : null;
      const portrait = (s: 'left' | 'right') => stage[s] ? `<img class="dport ${s} ${speaking === s ? 'speak' : 'dim'}" src="${stage[s]}" alt="" draggable="false">` : '';
      box.classList.toggle('vn', !!(stage.left || stage.right || backdrop));
      // Custom properties resolve url() against the stylesheet, so hand it an absolute URL.
      if (backdrop) box.style.setProperty('--bd', `url("${new URL(backdrop, document.baseURI).href}")`);
      box.innerHTML = `<div class="dstage">${portrait('left')}${portrait('right')}</div>
        <div class="dbox">
        ${heading && i === 0 ? `<div class="dhead">${heading}</div>` : ''}
        ${l.who ? `<div class="dwho" style="color:${COLORS[l.who] ?? '#ffe9b0'}">${l.who}</div>` : ''}
        <div class="dtext ${l.who ? '' : 'narr'}"></div>
        <div class="dnav"><span>${i + 1}/${lines.length}</span><button id="dskip">Skip</button><button id="dnext">${i + 1 < lines.length ? 'Next ▸' : 'Continue ▸'}</button></div>
        </div>`;
      (document.getElementById('dskip') as HTMLButtonElement).onclick = (e) => { e.stopPropagation(); close(); };
      (document.getElementById('dnext') as HTMLButtonElement).onclick = (e) => { e.stopPropagation(); advance(); };
      full = l.text; typing = true;
      const el = box.querySelector<HTMLElement>('.dtext')!;
      let n = 0;
      typer = window.setInterval(() => { n += 2; el.textContent = full.slice(0, n); if (n >= full.length) finishTyping(); }, 22);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); advance(); } if (e.key === 'Escape') close(); };
    box.onclick = advance;
    window.addEventListener('keydown', onKey);
    box.style.display = 'block';
    if (!lines.length) return close();
    show();
  });
}
