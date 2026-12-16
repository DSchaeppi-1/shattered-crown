import { settings, updateSettings } from '../game/settings';
import { sfx } from '../audio/audio';

/** Settings overlay: volumes, mute, battle speed and screen shake. */
export function openSettings() {
  const root = document.getElementById('settings')!;
  root.style.display = 'flex';
  const slider = (key: 'master' | 'music' | 'sfx', label: string) =>
    `<label>${label}<input type="range" min="0" max="1" step="0.05" value="${settings[key]}" data-vol="${key}"><span>${Math.round(settings[key] * 100)}%</span></label>`;
  root.innerHTML = `<div class="sbox">
    <h2>Settings</h2>
    ${slider('master', 'Master volume')}${slider('music', 'Music')}${slider('sfx', 'Sound effects')}
    <label class="check"><input type="checkbox" data-flag="muted" ${settings.muted ? 'checked' : ''}> Mute all <small>(M)</small></label>
    <label>Battle speed<span class="speeds">${[1, 1.5, 2, 3].map((v) => `<button data-speed="${v}" class="${settings.speed === v ? 'on' : ''}">${v}×</button>`).join('')}</span></label>
    <label class="check"><input type="checkbox" data-flag="shake" ${settings.shake ? 'checked' : ''}> Screen shake</label>
    <p class="small">Music and sound are synthesized live; nothing is downloaded.</p>
    <button id="sclose">Close</button>
  </div>`;
  root.querySelectorAll<HTMLInputElement>('[data-vol]').forEach((el) => {
    el.oninput = () => { updateSettings({ [el.dataset.vol!]: Number(el.value) }); el.nextElementSibling!.textContent = `${Math.round(Number(el.value) * 100)}%`; };
    el.onchange = () => sfx('confirm');
  });
  root.querySelectorAll<HTMLInputElement>('[data-flag]').forEach((el) => { el.onchange = () => updateSettings({ [el.dataset.flag!]: el.checked }); });
  root.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) => { b.onclick = () => { updateSettings({ speed: Number(b.dataset.speed) }); openSettings(); }; });
  (document.getElementById('sclose') as HTMLButtonElement).onclick = () => { root.style.display = 'none'; };
  root.onclick = (e) => { if (e.target === root) root.style.display = 'none'; };
}

export function toggleMute() { updateSettings({ muted: !settings.muted }); }
