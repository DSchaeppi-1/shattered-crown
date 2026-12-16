import type { Unit } from '../engine/unit';

type Base = Omit<Unit, 'id' | 'ct' | 'hp' | 'mp' | 'deathCount' | 'crystal' | 'exp' | 'jp' | 'fx' | 'fy'>;
let nextId = 0;
function mk(b: Base, face: { fx: number; fy: number }): Unit {
  return { ...b, id: nextId++, ct: 0, hp: b.maxHp, mp: b.maxMp, deathCount: null, crystal: false, exp: 0, jp: 0, ...face };
}

/** Prologue skirmish: the Ashfall levy against a brigand band. Original cast. */
export function prologueUnits(): Unit[] {
  nextId = 0;
  const east = { fx: 0, fy: 1 }, west = { fx: 0, fy: -1 };
  return [
    mk({ name: 'Rowan', team: 'player', job: 'Vanguard', level: 3, gender: 'male', sign: 'Leo', maxHp: 118, maxMp: 18, pa: 9, ma: 6, speed: 7, brave: 72, faith: 58, move: 3, jump: 3, classEv: 10, shieldEv: 15, accessoryEv: 0, weapon: { type: 'knightSword', wp: 8, range: 1, name: 'Oathblade' }, x: 1, y: 1 }, east),
    mk({ name: 'Ilse', team: 'player', job: 'Ranger', level: 3, gender: 'female', sign: 'Sagittarius', maxHp: 92, maxMp: 20, pa: 7, ma: 6, speed: 7, brave: 65, faith: 55, move: 3, jump: 3, classEv: 10, shieldEv: 0, accessoryEv: 0, weapon: { type: 'bow', wp: 4, range: 5, name: 'Ashwood Bow' }, x: 2, y: 0 }, east),
    mk({ name: 'Teodor', team: 'player', job: 'Brawler', level: 3, gender: 'male', sign: 'Taurus', maxHp: 125, maxMp: 12, pa: 9, ma: 5, speed: 7, brave: 78, faith: 45, move: 3, jump: 4, classEv: 20, shieldEv: 0, accessoryEv: 0, weapon: { type: 'unarmed', wp: 0, range: 1, name: 'Bare fists' }, x: 0, y: 2 }, east),
    mk({ name: 'Mara', team: 'player', job: 'Recruit', level: 3, gender: 'female', sign: 'Pisces', maxHp: 98, maxMp: 15, pa: 7, ma: 6, speed: 7, brave: 66, faith: 62, move: 4, jump: 3, classEv: 5, shieldEv: 10, accessoryEv: 0, weapon: { type: 'sword', wp: 6, range: 1, name: 'Levy Sword' }, x: 2, y: 2 }, east),
    mk({ name: 'Brigand', team: 'enemy', job: 'Recruit', level: 3, gender: 'male', sign: 'Scorpio', maxHp: 95, maxMp: 10, pa: 7, ma: 5, speed: 6, brave: 60, faith: 50, move: 4, jump: 3, classEv: 5, shieldEv: 0, accessoryEv: 0, weapon: { type: 'axe', wp: 9, range: 1, name: 'Hatchet' }, x: 8, y: 9 }, west),
    mk({ name: 'Brigand', team: 'enemy', job: 'Recruit', level: 2, gender: 'female', sign: 'Gemini', maxHp: 90, maxMp: 10, pa: 7, ma: 5, speed: 6, brave: 58, faith: 50, move: 4, jump: 3, classEv: 5, shieldEv: 10, accessoryEv: 0, weapon: { type: 'sword', wp: 6, range: 1, name: 'Rusty Sword' }, x: 9, y: 8 }, west),
    mk({ name: 'Cutpurse', team: 'enemy', job: 'Rogue', level: 3, gender: 'male', sign: 'Capricorn', maxHp: 84, maxMp: 10, pa: 7, ma: 5, speed: 8, brave: 55, faith: 50, move: 4, jump: 4, classEv: 25, shieldEv: 0, accessoryEv: 0, weapon: { type: 'dagger', wp: 4, range: 1, name: 'Dirk' }, x: 7, y: 8 }, west),
    mk({ name: 'Poacher', team: 'enemy', job: 'Ranger', level: 2, gender: 'female', sign: 'Aquarius', maxHp: 80, maxMp: 12, pa: 6, ma: 5, speed: 6, brave: 60, faith: 50, move: 3, jump: 3, classEv: 10, shieldEv: 0, accessoryEv: 0, weapon: { type: 'bow', wp: 4, range: 5, name: 'Short Bow' }, x: 9, y: 9 }, west),
  ];
}
