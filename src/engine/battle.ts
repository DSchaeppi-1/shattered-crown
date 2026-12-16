import { Rng } from './rng';
import { endTurn, nextActor, predictTurns } from './clock';
import { attackFacing, expGain, jpGain, jobLevel, physicalHit, weaponDamage, type Facing } from './formulas';
import { zodiacMultiplier } from './zodiac';
import { attackTiles, pathTo, reachable, type Grid, type Reach, type Tile } from './grid';
import { faceToward, isActive, type Unit } from './unit';

export type BattleEvent =
  | { type: 'turn'; unit: Unit }
  | { type: 'move'; unit: Unit; path: Tile[] }
  | { type: 'attack'; unit: Unit; target: Unit; hit: boolean; damage: number; critical: boolean; ko: boolean }
  | { type: 'levelUp'; unit: Unit }
  | { type: 'crystal'; unit: Unit }
  | { type: 'end'; outcome: 'victory' | 'defeat' };

export interface AttackPreview { hit: number; damage: number; facing: Facing }

export class Battle {
  active: Unit | null = null;
  moved = false;
  acted = false;
  outcome: 'victory' | 'defeat' | null = null;
  private listeners: ((e: BattleEvent) => void)[] = [];
  readonly rng: Rng;

  constructor(readonly grid: Grid, readonly units: Unit[], seed = Date.now()) {
    this.rng = new Rng(seed);
  }

  on(fn: (e: BattleEvent) => void) { this.listeners.push(fn); }
  private emit(e: BattleEvent) { for (const l of this.listeners) l(e); }

  /** Advance the CT clock to the next living unit's turn. KO'd units tick their death count instead. */
  nextTurn(): Unit | null {
    for (;;) {
      if (this.checkOutcome()) return null;
      const pool = this.units.filter((u) => !u.crystal);
      const u = nextActor(pool);
      if (!u) return null;
      if (u.deathCount !== null) {
        u.deathCount--;
        endTurn(u, true, true);
        if (u.deathCount <= 0) { u.crystal = true; this.emit({ type: 'crystal', unit: u }); }
        continue;
      }
      this.active = u; this.moved = false; this.acted = false;
      this.emit({ type: 'turn', unit: u });
      return u;
    }
  }

  turnOrder(n: number): Unit[] {
    const pool = this.units.filter(isActive);
    return predictTurns(pool, n).map((id) => this.units.find((u) => u.id === id)!);
  }

  moveOptions(): Reach { return reachable(this.grid, this.active!, this.units); }

  move(x: number, y: number): boolean {
    const u = this.active!;
    if (this.moved) return false;
    const r = this.moveOptions();
    const path = pathTo(r, x, y);
    if (!path.length) return false;
    const prev = path.length > 1 ? path[path.length - 2] : null;
    u.x = x; u.y = y;
    if (prev) { u.fx = Math.sign(x - prev.x); u.fy = Math.sign(y - prev.y); }
    this.moved = true;
    this.emit({ type: 'move', unit: u, path });
    return true;
  }

  attackOptions(u = this.active!, fromX = u.x, fromY = u.y): Tile[] { return attackTiles(this.grid, u, fromX, fromY); }

  unitAt(x: number, y: number): Unit | undefined {
    return this.units.find((o) => o.x === x && o.y === y && !o.crystal);
  }

  preview(a: Unit, t: Unit, fromX = a.x, fromY = a.y): AttackPreview {
    const facing = attackFacing({ x: fromX, y: fromY }, t);
    const hit = physicalHit(facing, t);
    const z = zodiacMultiplier(a.sign, a.gender, t.sign, t.gender);
    const avg = Math.floor(weaponDamage(a, a.weapon, new Rng(0)) * z);
    return { hit, damage: avg, facing };
  }

  attack(target: Unit): BattleEvent | null {
    const a = this.active!;
    if (this.acted || !isActive(target)) return null;
    if (!this.attackOptions().some((t) => t.x === target.x && t.y === target.y)) return null;
    faceToward(a, target.x, target.y);
    const { hit: hitPct } = this.preview(a, target);
    const hit = this.rng.chance(hitPct);
    let damage = 0, critical = false, ko = false;
    if (hit) {
      damage = weaponDamage(a, a.weapon, this.rng);
      critical = this.rng.chance(5);
      if (critical) damage += Math.floor((damage * this.rng.int(1, Math.max(1, a.pa - 1))) / a.pa);
      damage = Math.max(1, Math.floor(damage * zodiacMultiplier(a.sign, a.gender, target.sign, target.gender)));
      target.hp = Math.max(0, target.hp - damage);
      if (target.hp === 0) { target.deathCount = 3; ko = true; }
    }
    this.acted = true;
    const ev: BattleEvent = { type: 'attack', unit: a, target, hit, damage, critical, ko };
    this.emit(ev);
    this.award(a, target, ko);
    this.checkOutcome();
    return ev;
  }

  /** EXP and JP for acting (awarded on hit or miss, like the classic system). */
  private award(a: Unit, t: Unit, ko: boolean) {
    a.jp += jpGain(a.level, jobLevel(a.jp));
    a.exp += expGain(a.level, t.level, ko);
    while (a.exp >= 100 && a.level < 99) {
      a.exp -= 100; a.level++;
      a.maxHp += this.rng.int(3, 6); a.hp = Math.min(a.maxHp, a.hp + 0);
      if (a.level % 2 === 0) a.pa++;
      this.emit({ type: 'levelUp', unit: a });
    }
  }

  wait(fx: number, fy: number) {
    const u = this.active!;
    u.fx = fx; u.fy = fy;
    endTurn(u, this.moved, this.acted);
    this.active = null;
  }

  private checkOutcome(): boolean {
    if (this.outcome) return true;
    const alive = (team: string) => this.units.some((u) => u.team === team && isActive(u));
    if (!alive('enemy')) this.outcome = 'victory';
    else if (!alive('player')) this.outcome = 'defeat';
    if (this.outcome) this.emit({ type: 'end', outcome: this.outcome });
    return !!this.outcome;
  }
}
