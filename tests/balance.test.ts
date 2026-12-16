/**
 * Campaign balance report (opt-in, slow): BALANCE=1 npx vitest run tests/balance.test.ts
 * Plays every story battle AI vs AI with the party at the level it should have by then.
 */
import { it } from 'vitest';
import proving from '../src/data/maps/proving-grounds.json';
import { CAMPAIGN_MAPS } from '../src/data/maps/campaign';
import { BATTLES } from '../src/data/story';
import { newCompany, storyBattle, storyCharacter, autoKit } from '../src/data/roster';
import { Battle } from '../src/engine/battle';
import { planTurn } from '../src/engine/ai';
import { STARTING_PACK } from '../src/data/abilities';
import { levelUp } from '../src/engine/character';
import { outfit } from '../src/engine/outfit';
import { Rng } from '../src/engine/rng';
const MAPS: any = { proving, ...CAMPAIGN_MAPS };
it.skipIf(!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.BALANCE)('balance', () => {
  BATTLES.forEach((def, i) => {
    const lv = 4 + i; let wins = 0; const N = 40; let turns = 0;
    for (let seed = 1; seed <= N; seed++) {
      const company = newCompany(seed);
      if (i >= 4) company.push(storyCharacter('oriel', lv, seed));
      if (i >= 6) company.push(storyCharacter('sera', lv, seed));
      const JOBS = ['vanguard', 'ranger', 'brawler', 'cleric', 'numerist', 'oathknight', 'evoker'];
      company.forEach((c, k) => { if (i >= 2 && !c.story || (i >= 2 && k < 4)) { c.job = JOBS[k]; c.jobs[c.job] ??= { jp: 0, total: 0 }; } });
      for (const c of company) { while (c.level < lv) levelUp(c); autoKit(c, new Rng(seed)); if (i > 0) outfit(c, new Rng(seed), { fixed: c.job === 'oathknight' ? { rh: 'oathblade' } : undefined }); }
      const { units, objective } = storyBattle(def, company, seed);
      const b = new Battle(MAPS[def.map], units, { ...STARTING_PACK }, seed); b.objective = objective;
      let t = 0;
      while (b.nextTurn() && t++ < 600) { const p = planTurn(b); if (p.move) b.move(p.move.x, p.move.y); if (p.ability && !b.outcome) b.use(p.ability, p.tx!, p.ty!); if (b.outcome) break; b.wait(p.face.fx, p.face.fy); }
      turns += t;
      if (b.outcome === 'victory') wins++;
    }
    console.log(def.id.padEnd(10), 'party lv', lv, 'win', (wins / N).toFixed(2), 'avg turns', Math.round(turns / N));
  });
}, 300000);
