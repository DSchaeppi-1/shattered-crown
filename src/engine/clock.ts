/**
 * Charge Time (CT) clock. Each tick every active unit gains CT equal to its
 * Speed (Haste x1.5, Slow x0.5, Stop/dead = 0). A unit with CT >= 100 takes a
 * turn; ties go to the lowest unit index. After the turn CT is reduced by
 * 100 (moved and acted), 80 (only one), or 60 (neither), then capped at 60.
 */
export interface ClockUnit {
  id: number;
  speed: number;
  ct: number;
  haste?: boolean;
  slow?: boolean;
  stopped?: boolean;
}

export function effectiveSpeed(u: ClockUnit): number {
  if (u.stopped) return 0;
  let sp = u.speed;
  if (u.haste) sp = Math.floor((sp * 3) / 2);
  if (u.slow) sp = Math.floor(sp / 2);
  return sp;
}

/** Advance the clock until some unit has CT >= 100; return that unit. */
export function nextActor<T extends ClockUnit>(units: T[]): T | undefined {
  if (!units.some((u) => effectiveSpeed(u) > 0 || u.ct >= 100)) return undefined;
  for (;;) {
    const ready = units.filter((u) => u.ct >= 100 && !u.stopped);
    if (ready.length) return ready.sort((a, b) => a.id - b.id)[0];
    for (const u of units) u.ct += effectiveSpeed(u);
  }
}

export function endTurn(u: ClockUnit, moved: boolean, acted: boolean): void {
  const cost = moved && acted ? 100 : moved || acted ? 80 : 60;
  u.ct = Math.min(60, u.ct - cost);
}

/** Predict the next `n` turns without mutating the real units (for the turn list UI). */
export function predictTurns<T extends ClockUnit>(units: T[], n: number): number[] {
  const sim = units.map((u) => ({ ...u }));
  const out: number[] = [];
  while (out.length < n) {
    const a = nextActor(sim);
    if (!a) break;
    out.push(a.id);
    endTurn(a, true, true);
  }
  return out;
}
