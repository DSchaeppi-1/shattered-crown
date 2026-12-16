import { FAMILY, type FamilyId } from '../src/data/monsters';
import { describe, it, expect } from 'vitest';
import { newCharacter, isUnlocked, addJp, learn, changeJob, derived, jobLevelOf, levelUp, stat } from '../src/engine/character';
import { JOBS, JOB } from '../src/data/jobs';
import { ABILITIES } from '../src/data/abilities';
import { Rng } from '../src/engine/rng';

describe('job system', () => {
  const rng = new Rng(11);
  it('every job requirement names a real job and the tree is reachable', () => {
    for (const j of JOBS) for (const r of Object.keys(j.requires)) expect(JOB[r], `${j.id} -> ${r}`).toBeDefined();
    const c = newCharacter(rng, { name: 'T', gender: 'male' });
    for (const j of JOBS) addJp(c, j.id, 3000);
    expect(JOBS.filter((j) => !isUnlocked(c, j.id)).map((j) => j.id)).toEqual(['dervish']); // female-only
  });
  it('unlock chain: Vanguard needs Recruit 2, Brawler needs Vanguard 3', () => {
    const c = newCharacter(rng, { name: 'T', gender: 'female' });
    expect(isUnlocked(c, 'vanguard')).toBe(false);
    addJp(c, 'recruit', 200);
    expect(jobLevelOf(c, 'recruit')).toBe(2);
    expect(isUnlocked(c, 'vanguard')).toBe(true);
    expect(changeJob(c, 'brawler')).toBe(false);
    addJp(c, 'vanguard', 400);
    expect(changeJob(c, 'brawler')).toBe(true);
    expect(c.job).toBe('brawler');
  });
  it('learning spends the job\'s JP, not total', () => {
    const c = newCharacter(rng, { name: 'T', gender: 'male' });
    addJp(c, 'recruit', 100);
    expect(learn(c, 'shoulderRush')).toBe(true);
    expect(c.jobs.recruit.jp).toBe(25);
    expect(c.jobs.recruit.total).toBe(100);
    expect(learn(c, 'focus')).toBe(false);
  });
  it('raw stats follow the classic ranges and job multipliers', () => {
    const m = newCharacter(rng, { name: 'M', gender: 'male' });
    expect(derived(m).pa).toBe(stat(81920, 90)); // Recruit PA 90%
    expect(derived(m).speed).toBe(6);
    changeJob(m, 'apothecary');
    expect(derived(m).pa).toBe(stat(81920, 75));
  });
  it('growth depends on the job held at level-up', () => {
    const a = newCharacter(new Rng(1), { name: 'A', gender: 'male' });
    const b = newCharacter(new Rng(1), { name: 'B', gender: 'male' });
    b.jobs.brawler = { jp: 0, total: 0 }; b.job = 'brawler';
    for (let i = 0; i < 20; i++) { levelUp(a); levelUp(b); }
    expect(b.raw.hp).toBeGreaterThan(a.raw.hp); // Brawler HP growth C=9 vs Recruit 11
  });
  it('every ability belongs to a defined job and ids are unique', () => {
    const ids = new Set<string>();
    for (const a of ABILITIES) { expect(JOB[a.job] ?? FAMILY[a.job as FamilyId]).toBeDefined(); expect(ids.has(a.id)).toBe(false); ids.add(a.id); }
  });
});
