/** Twelve signs plus the rare thirteenth sign; compatibility scales damage, healing and hit rates. */
export const SIGNS = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'] as const;
export type Sign = (typeof SIGNS)[number] | 'Serpentarius';
export type Gender = 'male' | 'female' | 'monster';

/** Compatibility multiplier between actor and target. */
export function zodiacMultiplier(a: Sign, ag: Gender, b: Sign, bg: Gender): number {
  if (a === 'Serpentarius' || b === 'Serpentarius') return 1;
  const ia = SIGNS.indexOf(a), ib = SIGNS.indexOf(b);
  const d = Math.abs(ia - ib) % 12;
  const dist = Math.min(d, 12 - d);
  if (dist === 4) return 1.25; // trine, same element: good
  if (dist === 3) return 0.75; // square: bad
  if (dist === 6) {
    // opposite sign: worst, except opposite-gender humans who are best
    const humans = ag !== 'monster' && bg !== 'monster';
    return humans && ag !== bg ? 1.5 : 0.5;
  }
  return 1;
}
