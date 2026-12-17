/// <reference types="vite/client" />
/**
 * Generated art loader. Every lookup is optional: `public/art/index.json` lists the files that exist, and
 * anything missing returns null so callers fall back to the procedural art. A half-finished art set never
 * breaks the game. Art is produced by scripts/art (see art/CHECKLIST.md).
 */
export type ArtKind = 'items' | 'icons' | 'classes' | 'portraits' | 'busts' | 'monsters' | 'sprites' | 'ui' | 'maps' | 'backdrops';
export type ArtIndex = Record<ArtKind, string[]>;

const EMPTY: ArtIndex = { items: [], icons: [], classes: [], portraits: [], busts: [], monsters: [], sprites: [], ui: [], maps: [], backdrops: [] };
export const ART_BASE = `${import.meta.env.BASE_URL}art/`;
const BASE = ART_BASE;
let index: Record<ArtKind, Set<string>> = Object.fromEntries(Object.keys(EMPTY).map((k) => [k, new Set<string>()])) as never;
/** Content stamp of the art set: added to URLs so a regenerated image replaces the browser's cached copy. */
let ver = '';
/** Item art QA verdicts from scripts/art/judge.py: 'pass' or 'review'. */
let qa: Record<string, string> = {};
const cache = new Map<string, Promise<HTMLImageElement | null>>();

/** Fetch the file list once at boot. Failure just means "no art". */
export async function initArt(): Promise<void> {
  try {
    const res = await fetch(`${BASE}index.json`, { cache: 'no-cache' });
    if (res.ok) setIndex(await res.json());
    applyUiSkin();
  } catch { /* offline or missing: procedural art only */ }
}
export function setIndex(i: Partial<ArtIndex> & { v?: string; qa?: Record<string, string> }) {
  index = Object.fromEntries(Object.keys(EMPTY).map((k) => [k, new Set(i[k as ArtKind] ?? [])])) as never;
  ver = i.v ?? ''; qa = i.qa ?? {};
}
/** QA verdict for an item's art, if it has been judged. */
export const itemQa = (id: string): string | null => qa[id] ?? null;

const EXT: Record<ArtKind, string> = { items: 'webp', icons: 'webp', classes: 'webp', portraits: 'webp', busts: 'webp', monsters: 'webp', sprites: 'webp', ui: 'png', maps: 'webp', backdrops: 'webp' };
export const hasArt = (kind: ArtKind, name: string) => index[kind].has(name);
export const artUrl = (kind: ArtKind, name: string) => (hasArt(kind, name) ? `${BASE}${kind}/${name}.${EXT[kind]}${ver ? `?v=${ver}` : ''}` : null);

/** Load (and cache) an image, resolving null if it doesn't exist or fails. */
export function loadArt(kind: ArtKind, name: string): Promise<HTMLImageElement | null> {
  const url = artUrl(kind, name);
  if (!url) return Promise.resolve(null);
  let p = cache.get(url);
  if (!p) {
    p = new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
    cache.set(url, p);
  }
  return p;
}

/**
 * Menu kit: when the generated frames exist, expose them as CSS variables (absolute URLs, since custom properties
 * resolve url() against the stylesheet) and flag the body so style.css switches from the CSS-only skin to the art.
 */
export function applyUiSkin() {
  const root = document.documentElement;
  const abs = (n: string) => { const u = artUrl('ui', n); return u ? `url("${new URL(u, document.baseURI).href}")` : null; };
  for (const n of ['panel', 'panel-wide', 'button', 'button-hover', 'tab', 'dialogue-box', 'portrait-card', 'cursor', 'bg-title']) {
    const v = abs(n); if (v) root.style.setProperty(`--ui-${n}`, v);
  }
  document.body.classList.toggle('art-ui', hasArt('ui', 'panel') && hasArt('ui', 'button'));
  document.body.classList.toggle('art-title', hasArt('ui', 'bg-title'));
}

/** Cast id from a display name: "Gast the Red" -> "gast", "Oriel Fane" -> "oriel". */
export const castId = (name: string) => name.trim().split(/\s+/)[0].toLowerCase();

/** Sprite sheet name for a unit: a named character, a monster species, or job-gender. */
export function spriteName(u: { name: string; job: string; gender: string }): string | null {
  for (const n of [castId(u.name), u.job, `${u.job}-${u.gender}`]) if (hasArt('sprites', n)) return n;
  return null;
}
/** Large art for a unit: cast portrait, monster art or class art. */
export function unitArt(u: { name: string; job: string; gender: string }): { kind: ArtKind; name: string } | null {
  const id = castId(u.name);
  if (hasArt('portraits', id)) return { kind: 'portraits', name: id };
  if (hasArt('monsters', u.job)) return { kind: 'monsters', name: u.job };
  if (hasArt('classes', `${u.job}-${u.gender}`)) return { kind: 'classes', name: `${u.job}-${u.gender}` };
  return null;
}
/** HTML for an inline <img>, or the fallback string when the art doesn't exist. */
export function imgTag(kind: ArtKind, name: string, cls: string, fallback = ''): string {
  const url = artUrl(kind, name);
  return url ? `<img class="${cls}" src="${url}" alt="" loading="lazy" draggable="false">` : fallback;
}
