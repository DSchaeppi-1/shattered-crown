import type { Line } from '../data/story';

const COLORS: Record<string, string> = {
  Rowan: '#ffd27a', Ilse: '#9fe3a5', Teodor: '#f0a46b', Mara: '#e79ad8', Oriel: '#9cc7ff', Sera: '#f4f4f4',
  Hollis: '#d8c39a', Gast: '#ff7b6b', Corvin: '#c49bff', Isolde: '#a6b4ff',
};

/** Play a scene line by line in the dialogue box. Click, Space or Enter advances; Skip ends it. */
export function playScene(lines: Line[], heading?: string): Promise<void> {
  const box = document.getElementById('dialogue')!;
  return new Promise((done) => {
    let i = 0;
    const close = () => { box.style.display = 'none'; window.removeEventListener('keydown', onKey); done(); };
    const show = () => {
      if (i >= lines.length) return close();
      const l = lines[i];
      box.innerHTML = `${heading && i === 0 ? `<div class="dhead">${heading}</div>` : ''}
        ${l.who ? `<div class="dwho" style="color:${COLORS[l.who] ?? '#ffe9b0'}">${l.who}</div>` : ''}
        <div class="dtext ${l.who ? '' : 'narr'}">${l.text}</div>
        <div class="dnav"><span>${i + 1}/${lines.length}</span><button id="dskip">Skip</button><button id="dnext">${i + 1 < lines.length ? 'Next ▸' : 'Continue ▸'}</button></div>`;
      (document.getElementById('dskip') as HTMLButtonElement).onclick = (e) => { e.stopPropagation(); close(); };
      (document.getElementById('dnext') as HTMLButtonElement).onclick = (e) => { e.stopPropagation(); i++; show(); };
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); i++; show(); } if (e.key === 'Escape') close(); };
    box.onclick = () => { i++; show(); };
    window.addEventListener('keydown', onKey);
    box.style.display = 'block';
    if (!lines.length) return close();
    show();
  });
}
