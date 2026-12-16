/**
 * Job table. Growth constants (C, lower = faster growth) and multipliers (%)
 * follow the classic tactics model: displayed stat = raw x mult / 1638400,
 * level-up raw += raw / (C + level). Values mirror the reference game's job
 * data (see docs/JOBS.md for the mapping); names are original.
 */
import { FAMILY, MONSTERS } from './monsters';

export type StatKey = 'hp' | 'mp' | 'speed' | 'pa' | 'ma';
export type WeaponCat = 'unarmed' | 'knuckle' | 'dagger' | 'sword' | 'knightSword' | 'katana' | 'ninjaBlade' | 'axe' | 'rod' | 'staff' | 'flail' | 'gun' | 'crossbow' | 'bow' | 'polearm' | 'pole' | 'harp' | 'book' | 'cloth' | 'bag';

export interface JobDef {
  id: string;
  name: string;
  command: string;            // name of the job's action command
  growth: Record<StatKey, number>;
  mult: Record<StatKey, number>;
  move: number; jump: number; cev: number;
  requires: Record<string, number>;   // jobId -> job level
  gender?: 'male' | 'female';
  weapons: WeaponCat[];
  shield: boolean;
  blurb: string;
  /** Story-only job: never unlocked through the job tree. */
  unique?: boolean;
  /** A monster species. */
  monster?: boolean;
}

const j = (id: string, name: string, command: string, g: number[], m: number[], move: number, jump: number, cev: number,
  requires: Record<string, number>, weapons: WeaponCat[], shield: boolean, blurb: string, gender?: 'male' | 'female'): JobDef => ({
  id, name, command, move, jump, cev, requires, weapons, shield, blurb, gender,
  growth: { hp: g[0], mp: g[1], speed: g[2], pa: g[3], ma: g[4] },
  mult: { hp: m[0], mp: m[1], speed: m[2], pa: m[3], ma: m[4] },
});

export const JOBS: JobDef[] = [
  j('recruit', 'Recruit', 'Fundaments', [11, 15, 100, 75, 50], [100, 75, 100, 90, 80], 4, 3, 5, {}, ['dagger', 'sword', 'axe', 'flail'], false, 'Levy soldier. Learns the basics everyone builds on.'),
  j('apothecary', 'Apothecary', 'Remedies', [12, 16, 100, 75, 50], [80, 75, 100, 75, 80], 3, 3, 5, {}, ['dagger', 'gun'], false, 'Field healer who works wonders with tonics and salves.'),
  j('vanguard', 'Vanguard', 'Sundering', [10, 15, 100, 40, 50], [120, 80, 100, 120, 80], 3, 3, 10, { recruit: 2 }, ['sword', 'knightSword'], true, 'Armored front-liner who cripples foes and their gear.'),
  j('ranger', 'Ranger', 'Draw', [11, 16, 100, 45, 50], [100, 65, 100, 110, 80], 3, 3, 10, { recruit: 2 }, ['bow', 'crossbow'], true, 'Patient archer whose shots grow deadlier the longer she aims.'),
  j('brawler', 'Brawler', 'Fistcraft', [9, 13, 100, 48, 50], [135, 80, 110, 129, 80], 3, 4, 20, { vanguard: 3 }, [], false, 'Bare-handed fighter who heals with breath and fells with qi.'),
  j('cleric', 'Cleric', 'Benedictions', [10, 10, 100, 50, 50], [80, 120, 110, 90, 110], 3, 3, 5, { apothecary: 2 }, ['staff'], false, 'Restorative mage of the Lantern faith.'),
  j('evoker', 'Evoker', 'Evocation', [12, 9, 100, 60, 50], [75, 120, 100, 60, 150], 3, 3, 5, { apothecary: 2 }, ['rod'], false, 'Destructive mage who calls fire, lightning and frost.'),
  j('rogue', 'Rogue', 'Pilfer', [11, 16, 90, 50, 50], [90, 50, 110, 100, 60], 4, 4, 25, { ranger: 3 }, ['dagger'], false, 'Light-footed thief who can lift anything not nailed down.'),
  j('chronomancer', 'Chronomancer', 'Chronomancy', [12, 10, 100, 100, 50], [75, 130, 100, 50, 130], 3, 3, 5, { evoker: 3 }, ['staff'], false, 'Bends the flow of turns: haste, slow, stop.'),
  j('seer', 'Seer', 'Omens', [12, 10, 100, 60, 50], [75, 110, 100, 60, 120], 3, 3, 5, { cleric: 3 }, ['staff', 'pole', 'book'], false, 'Reads and curses fate; a master of status afflictions.'),
  j('envoy', 'Envoy', 'Parley', [11, 18, 100, 55, 50], [80, 70, 100, 75, 75], 3, 3, 5, { seer: 3 }, ['dagger', 'gun'], false, 'Silver-tongued negotiator who sways hearts mid-battle.'),
  j('conjurer', 'Conjurer', 'Conjure', [13, 8, 100, 70, 50], [70, 125, 90, 50, 125], 3, 3, 5, { chronomancer: 3 }, ['rod'], false, 'Calls the old spirits of the land in sweeping areas.'),
  j('wayshaper', 'Wayshaper', 'Terrain', [10, 11, 100, 45, 50], [110, 95, 100, 110, 105], 4, 3, 10, { brawler: 4 }, ['sword', 'axe'], true, 'Draws power from the ground beneath every tile.'),
  j('skylancer', 'Skylancer', 'Leap', [10, 15, 100, 40, 50], [120, 50, 100, 120, 50], 3, 4, 15, { rogue: 4 }, ['polearm'], true, 'Leaps out of the battle and crashes down from the sky.'),
  j('bladesworn', 'Bladesworn', 'Unsheathe', [12, 14, 100, 45, 50], [75, 75, 100, 128, 90], 3, 3, 20, { vanguard: 4, brawler: 5, skylancer: 2 }, ['katana'], false, 'Draws on the spirits bound to their blades.'),
  j('shadowblade', 'Shadowblade', 'Hurl', [12, 13, 80, 43, 50], [70, 50, 120, 122, 75], 4, 3, 30, { ranger: 4, rogue: 5, wayshaper: 2 }, ['dagger', 'ninjaBlade', 'flail'], false, 'Dual-wielding assassin who hurls anything in the pack.'),
  j('numerist', 'Numerist', 'Reckoning', [14, 10, 100, 70, 50], [65, 80, 50, 50, 70], 3, 3, 5, { cleric: 5, evoker: 5, chronomancer: 4, seer: 4 }, ['pole', 'book'], false, 'Casts any known spell instantly on everyone matching a number.'),
  j('troubadour', 'Troubadour', 'Ballad', [20, 20, 100, 80, 50], [55, 50, 100, 30, 115], 3, 3, 5, { conjurer: 5, envoy: 5 }, ['harp'], false, 'Songs that bolster the whole company each turn.', 'male'),
  j('dervish', 'Dervish', 'Dance', [20, 20, 100, 50, 50], [60, 50, 100, 110, 95], 3, 3, 5, { wayshaper: 5, skylancer: 5 }, ['cloth'], false, 'Dances that sap the will of every foe on the field.', 'female'),
  j('mirror', 'Mirror', 'Echo', [6, 30, 100, 35, 40], [140, 50, 120, 120, 115], 4, 4, 5, { recruit: 8, apothecary: 8, wayshaper: 5, skylancer: 5, conjurer: 5, envoy: 5 }, [], false, 'Copies every ally\'s action the moment it happens.'),
  // Story-only job held by Sera Voss (mirrors the reference game's holy-knight role).
  { ...j('oathknight', 'Oathknight', 'Oath Arts', [10, 15, 100, 40, 50], [120, 80, 100, 120, 80], 3, 3, 15, {}, ['sword', 'knightSword'], true, 'Sworn blade of the Oathguard; her arts strike from afar and bind the will.'), unique: true },
];

/** Monster species as jobs: never in the job tree, no gear, bare-handed. */
export const MONSTER_JOBS: JobDef[] = MONSTERS.map((m) => {
  const f = FAMILY[m.family];
  return { ...j(m.id, m.name, f.command, f.growth, m.mult, f.move, f.jump, f.cev, {}, [], false, f.blurb), unique: true, monster: true };
});

export const JOB = Object.fromEntries([...JOBS, ...MONSTER_JOBS].map((x) => [x.id, x])) as Record<string, JobDef>;

/** Head/body categories each job may wear (shields via JobDef.shield). Mirror wears nothing. */
export type WearCat = 'helmet' | 'hat' | 'armor' | 'clothes' | 'robe';
export const WEAR: Record<string, WearCat[]> = {
  recruit: ['hat', 'clothes'], apothecary: ['hat', 'clothes'], vanguard: ['helmet', 'armor', 'robe'], ranger: ['hat', 'clothes'],
  brawler: ['hat', 'clothes'], cleric: ['hat', 'clothes', 'robe'], evoker: ['hat', 'clothes', 'robe'], rogue: ['hat', 'clothes'],
  chronomancer: ['hat', 'clothes', 'robe'], seer: ['hat', 'clothes', 'robe'], envoy: ['hat', 'clothes', 'robe'], conjurer: ['hat', 'clothes', 'robe'],
  wayshaper: ['hat', 'clothes', 'robe'], skylancer: ['helmet', 'armor'], bladesworn: ['helmet', 'armor', 'robe'], shadowblade: ['hat', 'clothes'],
  numerist: ['hat', 'clothes', 'robe'], oathknight: ['helmet', 'armor', 'robe'], troubadour: ['hat', 'clothes'], dervish: ['hat', 'clothes'], mirror: [],
};
