/**
 * Decide how an ability looks and sounds from its data alone, so every kit
 * gets fitting effects without per-ability art. Pure, for testing.
 */
import type { ActionAbility, Element, Effect } from '../data/abilities';
import { BAD } from '../engine/effects';
import type { Sfx } from '../audio/audio';

export type FxStyle = 'melee' | 'punch' | 'arrow' | 'gun' | 'throw' | 'spell' | 'heal' | 'revive' | 'buff' | 'curse' | 'steal' | 'drain' | 'song' | 'leap' | 'strike';
export interface FxKind { style: FxStyle; element: Element | 'none'; color: number; sound: Sfx; projectile: boolean }

export const ELEMENT_COLOR: Record<Element | 'none', number> = {
  fire: 0xff6a2a, ice: 0x9fe8ff, lightning: 0xfff36a, water: 0x4aa8ff, wind: 0x9effa8, earth: 0xc89a5a, holy: 0xfff6d0, dark: 0x9a5cff, none: 0xd8a8ff,
};
const ELEMENT_SOUND: Record<Element | 'none', Sfx> = {
  fire: 'fire', ice: 'ice', lightning: 'lightning', water: 'water', wind: 'wind', earth: 'earth', holy: 'holy', dark: 'dark', none: 'arcane',
};
const BAD_SET = new Set<string>(BAD);

function statusBad(e: Effect): boolean {
  if (e.kind === 'addStatus') return e.status.some((s) => BAD_SET.has(s));
  if (e.kind === 'randomStatus') return true;
  if (e.kind === 'buff') return e.amount < 0;
  return true;
}

export function fxFor(a: ActionAbility, weaponType: string, weaponElement?: Element): FxKind {
  const k = (style: FxStyle, element: Element | 'none', sound?: Sfx, projectile = false): FxKind =>
    ({ style, element, color: ELEMENT_COLOR[element], sound: sound ?? ELEMENT_SOUND[element], projectile });
  const fx = a.effects;
  if (a.repeat) return k('song', 'none', 'song');
  if (a.leap) return k('leap', 'wind', 'leap');
  const phys = fx.find((e): e is Extract<Effect, { kind: 'physical' }> => e.kind === 'physical');
  if (phys) {
    const el = phys.element ?? (phys.formula === 'earth' ? 'earth' : phys.formula === 'wave' ? 'wind' : phys.formula === 'weapon' || phys.formula === 'dash' ? weaponElement : undefined) ?? 'none';
    if (a.throwCat || phys.formula === 'throw' || phys.formula === 'stone') return k('throw', el, 'throw', true);
    if (phys.formula === 'weapon' || phys.formula === 'dash' || phys.formula === 'leap') {
      if (weaponType === 'bow' || weaponType === 'crossbow') return k('arrow', el, 'arrow', true);
      if (weaponType === 'gun') return k('gun', el, 'gun', true);
      if (weaponType === 'unarmed' || weaponType === 'knuckle') return k('punch', el, 'punch');
      // Weapon arts used at a distance (Oathknight, Unsheathe) fly as a wave of force.
      if (typeof a.range === 'number' && a.range > 1) return k('strike', el === 'none' ? 'holy' : el, el === 'none' ? 'slash' : ELEMENT_SOUND[el], true);
      return k('melee', el, 'slash');
    }
    return k('strike', el, el === 'none' ? 'punch' : ELEMENT_SOUND[el]);
  }
  if (fx.some((e) => e.kind === 'selfDestruct')) return k('spell', 'fire', 'fire');
  if (fx.some((e) => e.kind === 'hpGap')) return k('punch', 'none', 'punch');
  const dmg = fx.find((e): e is Extract<Effect, { kind: 'magicDamage' }> => e.kind === 'magicDamage');
  if (dmg) return k('spell', dmg.element ?? 'none');
  if (fx.some((e) => e.kind === 'revive')) return k('revive', 'holy', 'revive');
  if (fx.some((e) => e.kind === 'magicHeal' || e.kind === 'chakra' || (e.kind === 'item' && (e.hp || e.mp || e.full)))) return k('heal', 'none', 'heal');
  if (fx.some((e) => e.kind === 'drain')) return k('drain', 'dark', 'dark');
  if (fx.some((e) => e.kind === 'steal' || e.kind === 'rend' || e.kind === 'invite')) return k('steal', 'none', 'steal');
  if (fx.some((e) => e.kind === 'pctDamage' || e.kind === 'kill' || e.kind === 'mpDamage')) return k('spell', 'dark', 'dark');
  const st = fx.find((e) => e.kind === 'addStatus' || e.kind === 'randomStatus' || e.kind === 'buff' || e.kind === 'setCt');
  if (st) {
    const bad = st.kind === 'setCt' ? (a.target === 'enemy') : statusBad(st);
    if (bad) return { ...k('curse', 'dark', 'curse'), color: st.kind === 'addStatus' && st.status.includes('poison') ? 0x8bd650 : 0xb070ff, sound: st.kind === 'addStatus' && st.status.includes('poison') ? 'poison' : 'curse' };
    return { ...k('buff', 'holy', 'buff'), color: 0x8ff0ff };
  }
  if (fx.some((e) => e.kind === 'cure')) return k('heal', 'none', 'heal');
  return k('spell', 'none');
}
