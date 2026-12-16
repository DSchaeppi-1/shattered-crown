/** Player settings, kept in localStorage separately from the save. */
export interface Settings { master: number; music: number; sfx: number; speed: number; shake: boolean; muted: boolean }

const KEY = 'shattered-crown-settings';
const DEFAULTS: Settings = { master: 0.8, music: 0.45, sfx: 0.8, speed: 1, shake: true, muted: false };

function read(): Settings {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    return { ...DEFAULTS, ...(raw ? JSON.parse(raw) : {}) };
  } catch { return { ...DEFAULTS }; }
}

export const settings: Settings = read();
const listeners: (() => void)[] = [];

export function updateSettings(patch: Partial<Settings>) {
  Object.assign(settings, patch);
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode */ }
  for (const l of listeners) l();
}
export const onSettings = (fn: () => void) => listeners.push(fn);

/** Scale an animation duration by the battle speed setting. */
export const scaled = (seconds: number) => seconds / Math.max(0.25, settings.speed);
