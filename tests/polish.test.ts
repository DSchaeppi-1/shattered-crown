import { describe, it, expect } from 'vitest';
import { ABILITIES, ABILITY, type ActionAbility } from '../src/data/abilities';
import { ATTACK } from '../src/engine/battle';
import { fxFor, ELEMENT_COLOR } from '../src/render/fxkind';
import { TRACKS, parseMelody, chordTones, midi } from '../src/audio/music';
import { sfx, playMusic, SFX_NAMES, audioReady } from '../src/audio/audio';
import { scaled, settings, updateSettings } from '../src/game/settings';

const act = (id: string) => ABILITY[id] as ActionAbility;

describe('effect selection', () => {
  it('weapon attacks look like their weapon', () => {
    expect(fxFor(ATTACK, 'sword').style).toBe('melee');
    expect(fxFor(ATTACK, 'bow').style).toBe('arrow');
    expect(fxFor(ATTACK, 'crossbow').projectile).toBe(true);
    expect(fxFor(ATTACK, 'gun').sound).toBe('gun');
    expect(fxFor(ATTACK, 'unarmed').style).toBe('punch');
    expect(fxFor(ATTACK, 'sword', 'ice').element).toBe('ice');
  });

  it('spells take their element; heals, revives and statuses get their own look', () => {
    expect(fxFor(act('fire1'), 'rod')).toMatchObject({ style: 'spell', element: 'fire', sound: 'fire' });
    expect(fxFor(act('lightning2'), 'rod').color).toBe(ELEMENT_COLOR.lightning);
    expect(fxFor(act('mend'), 'staff').style).toBe('heal');
    expect(fxFor(act('rekindle'), 'staff').style).toBe('revive');
    expect(fxFor(act('venom'), 'rod')).toMatchObject({ style: 'curse', sound: 'poison' });
    expect(fxFor(act('aegis'), 'staff').style).toBe('buff');
    expect(fxFor(act('liftWeapon'), 'dagger').style).toBe('steal');
    expect(fxFor(act('dawnbreak'), 'knightSword')).toMatchObject({ style: 'strike', element: 'holy', projectile: true });
  });

  it('every action ability gets an effect with a known color and sound', () => {
    for (const a of ABILITIES) {
      if (a.kind !== 'action') continue;
      const k = fxFor(a, 'sword');
      expect(typeof k.color, a.id).toBe('number');
      expect(SFX_NAMES, a.id).toContain(k.sound);
    }
  });
});

describe('music', () => {
  it('every track fills its bars exactly and every note and chord parses', () => {
    for (const [name, t] of Object.entries(TRACKS)) {
      const notes = parseMelody(t.melody);
      const steps = notes.reduce((n, x) => n + x.len, 0);
      expect(steps, name).toBe(t.chords.length * 8);
      for (const c of t.chords) expect(chordTones(c)).toHaveLength(3);
    }
  });

  it('parses note names', () => {
    expect(midi('A4')).toBe(69);
    expect(midi('C#5')).toBe(73);
    expect(midi('Bb4')).toBe(70);
    expect(chordTones('Am')).toEqual([57, 60, 64]);
  });

  it('audio calls are harmless before audio is unlocked', () => {
    expect(audioReady()).toBe(false);
    expect(() => { sfx('fire'); playMusic('battle'); playMusic(null); }).not.toThrow();
  });
});

describe('settings', () => {
  it('battle speed scales animation time', () => {
    const before = settings.speed;
    updateSettings({ speed: 2 });
    expect(scaled(1)).toBe(0.5);
    updateSettings({ speed: before });
  });
});
