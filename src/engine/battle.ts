import { Rng } from './rng';
import { effectiveSpeed, endTurn } from './clock';
import { attackFacing, expGain, jpGain, type Facing } from './formulas';
import { attackTiles, height, inBounds, pathTo, reachable, terrainAt, type Grid, type Reach, type Tile } from './grid';
import { faceToward, has, isActive, refreshGear, side, type Unit } from './unit';
import { ABILITY, ABILITIES, actionsOf, type ActionAbility, type Effect, type StatusId } from '../data/abilities';
import { addJp, derived, jobLevelOf, levelUp, type Character, type GearSlot } from './character';
import { ITEM } from '../data/items';
import { STATUS_TICKS, BAD, GOOD, effPa, elementMod, evadeHit, hitChance, magicDamage, magicHeal, physicalBase, physicalDamage } from './effects';
import { JOB } from '../data/jobs';
import { MONSTER, FAMILY_CHAFF, HUMAN_CHAFF, isUndead, skillsOf } from '../data/monsters';

/** The basic Attack command, expressed as an ability so it shares the resolution path. */
export const ATTACK: ActionAbility = { id: 'attack', name: 'Attack', job: '', kind: 'action', jp: 0, desc: 'Strike with the equipped weapon.', range: 'weapon', aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'physical', formula: 'weapon' }] };
export const getAction = (id: string): ActionAbility => (id === 'attack' ? ATTACK : (ABILITY[id] as ActionAbility));
export const commandName = (job: string) => JOB[job]?.command ?? job;

export interface Outcome {
  target: Unit;
  miss?: boolean;
  hp?: number;        // negative = damage, positive = healing
  mp?: number;
  added?: StatusId[];
  removed?: StatusId[];
  ko?: boolean;
  revived?: boolean;
  text?: string;
}

export type BattleEvent =
  | { type: 'turn'; unit: Unit }
  | { type: 'move'; unit: Unit; path: Tile[] }
  | { type: 'charge'; unit: Unit; ability: ActionAbility; tx: number; ty: number }
  | { type: 'action'; unit: Unit; ability: ActionAbility; tx: number; ty: number; results: Outcome[]; reaction?: string }
  | { type: 'status'; unit: Unit; text: string; hp?: number }
  | { type: 'levelUp'; unit: Unit }
  | { type: 'crystal'; unit: Unit }
  | { type: 'poached'; unit: Unit; item: string }
  | { type: 'end'; outcome: 'victory' | 'defeat' };

export interface Preview { hit: number; amount: number; facing?: Facing; kind: 'damage' | 'heal' | 'status' | 'other' }
export interface Command { label: string; job: string; abilities: ActionAbility[]; reckoning?: boolean }
/** `poached` holds goods taken from monsters, bound for the Poachers' Den. */
export interface Loot { gil: number; items: string[]; recruits: Character[]; poached: string[] }

export const GAUGES = { gaugeCt: 'CT', gaugeLevel: 'Level', gaugeExp: 'EXP', gaugeHeight: 'Height' } as const;
export const FACTORS = { factorPrime: 'Prime', factor5: '5', factor4: '4', factor3: '3' } as const;
const isPrime = (n: number) => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };

/** Win/lose condition, as story battles set them. Routing every foe always wins. */
export type Objective = { kind: 'rout' } | { kind: 'leader'; unitId: number } | { kind: 'protect'; unitId: number };

export class Battle {
  objective: Objective = { kind: 'rout' };
  active: Unit | null = null;
  moved = false;
  acted = false;
  /** Set after starting a charged ability: the unit may only pick a facing. */
  locked = false;
  outcome: 'victory' | 'defeat' | null = null;
  clock = 0;
  loot: Loot = { gil: 0, items: [], recruits: [], poached: [] };
  /** The unit whose action is resolving (credited for Poach). */
  private striker: Unit | null = null;
  private listeners: ((e: BattleEvent) => void)[] = [];
  private echoing = false;
  readonly rng: Rng;

  constructor(readonly grid: Grid, readonly units: Unit[], readonly pack: Record<string, number> = {}, seed = Date.now()) {
    this.rng = new Rng(seed);
  }

  on(fn: (e: BattleEvent) => void) { this.listeners.push(fn); }
  private emit(e: BattleEvent) { for (const l of this.listeners) l(e); }

  // ------------------------------------------------------------ clock
  /** One clock tick: status timers, charged abilities, then CT gain. */
  private tick() {
    this.clock++;
    for (const u of this.units) {
      if (u.crystal || u.deathCount !== null) continue;
      for (const s of Object.keys(u.statuses) as StatusId[]) {
        if (s === 'doom') continue;
        const left = u.statuses[s]!;
        if (left !== Infinity) { u.statuses[s] = left - 1; if (left - 1 <= 0) delete u.statuses[s]; }
      }
      u.haste = has(u, 'haste'); u.slow = has(u, 'slow'); u.stopped = has(u, 'stop') || has(u, 'sleep') || has(u, 'petrify');
    }
    const casters = this.units.filter((u) => u.charge && isActive(u) && !has(u, 'stop')).sort((a, b) => a.id - b.id);
    for (const c of casters) {
      if (!c.charge) continue;
      c.charge.ticks--;
      if (c.charge.ticks <= 0 && !this.outcome) this.release(c);
    }
    for (const u of this.units) if (!u.crystal) u.ct += u.deathCount !== null ? u.speed : effectiveSpeed(u);
  }

  /** A charged ability goes off. Performances queue their next verse. */
  private release(c: Unit) {
    const { ability, tx, ty } = c.charge!;
    const a = this.concrete(this.leapAbility(c, ability) ?? getAction(ability));
    c.charge = null; delete c.statuses.charging;
    if (a.leap) { delete c.statuses.airborne; this.land(c, tx, ty); }
    this.resolve(c, a, tx, ty);
    if (a.repeat && isActive(c) && has(c, 'performing') && !this.outcome) c.charge = { ability, tx, ty, ticks: this.chargeTicks(c, a) };
  }

  /** Put a leaping unit down on the target tile, or the nearest free tile beside it. */
  private land(u: Unit, tx: number, ty: number) {
    const free = (x: number, y: number) => inBounds(this.grid, x, y) && !this.units.some((o) => o !== u && !o.crystal && o.x === x && o.y === y);
    const spots = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([dx, dy]) => ({ x: tx + dx, y: ty + dy })).filter((t) => free(t.x, t.y));
    const spot = spots[0] ?? { x: u.x, y: u.y };
    u.x = spot.x; u.y = spot.y;
    this.emit({ type: 'move', unit: u, path: [spot] });
  }

  /** Advance to the next living unit's turn. KO'd units tick their death count instead. */
  nextTurn(): Unit | null {
    for (let guard = 0; guard < 100000; guard++) {
      if (this.checkOutcome()) return null;
      const ready = this.units.filter((u) => !u.crystal && u.ct >= 100 && (u.deathCount !== null || !u.stopped)).sort((a, b) => a.id - b.id)[0];
      if (!ready) { this.tick(); continue; }
      const u = ready;
      if (u.deathCount !== null) {
        if (has(u, 'reraise')) {
          delete u.statuses.reraise; u.deathCount = null; u.hp = Math.max(1, Math.floor(u.maxHp / 10));
          this.emit({ type: 'status', unit: u, text: 'Reraise', hp: u.hp });
        } else {
          u.deathCount--; endTurn(u, true, true);
          if (u.deathCount <= 0) {
            // The undead may rise again instead of crystallizing.
            if (isUndead(u.job) && this.rng.chance(50)) { u.deathCount = null; u.hp = u.maxHp; this.emit({ type: 'status', unit: u, text: 'Rises again', hp: u.hp }); }
            else { u.crystal = true; this.emit({ type: 'crystal', unit: u }); }
          }
          continue;
        }
      }
      if (u.charge) {
        const a = getAction(u.charge.ability) ?? null;
        if (has(u, 'airborne')) this.release(u);
        else {
          if (!a?.repeat) this.emit({ type: 'status', unit: u, text: `${a?.name ?? 'Charge'} fizzles` });
          u.charge = null; delete u.statuses.charging;
        }
      }
      delete u.statuses.performing;
      if (has(u, 'doom')) {
        u.statuses.doom! -= 1;
        this.emit({ type: 'status', unit: u, text: `Doom ${u.statuses.doom}` });
        if (u.statuses.doom! <= 0) { delete u.statuses.doom; this.knockOut(u); endTurn(u, true, true); continue; }
      }
      this.active = u; this.moved = false; this.acted = false; this.locked = false;
      this.emit({ type: 'turn', unit: u });
      return u;
    }
    return null;
  }

  turnOrder(n: number): Unit[] {
    const sim = this.units.filter((u) => isActive(u) && !u.stopped).map((u) => ({ u, ct: u.ct, sp: effectiveSpeed(u) || 0 }));
    const out: Unit[] = [];
    if (!sim.some((s) => s.sp > 0)) return out;
    while (out.length < n) {
      const r = sim.filter((s) => s.ct >= 100).sort((a, b) => a.u.id - b.u.id)[0];
      if (r) { out.push(r.u); r.ct = Math.min(60, r.ct - 100); continue; }
      for (const s of sim) s.ct += s.sp;
    }
    return out;
  }

  // ------------------------------------------------------------ movement
  moveOptions(): Reach { return reachable(this.grid, this.active!, this.units); }

  move(x: number, y: number): boolean {
    const u = this.active!;
    if (this.moved || this.locked) return false;
    const path = pathTo(this.moveOptions(), x, y);
    if (!path.length) return false;
    const prev = path.length > 1 ? path[path.length - 2] : null;
    u.x = x; u.y = y;
    if (prev) { u.fx = Math.sign(x - prev.x); u.fy = Math.sign(y - prev.y); }
    this.moved = true;
    this.emit({ type: 'move', unit: u, path });
    if (path.length > 1) {
      if (u.char.movement === 'moveHpUp') this.heal(u, Math.floor(u.maxHp / 10));
      if (u.char.movement === 'moveMpUp') u.mp = Math.min(u.maxMp, u.mp + Math.floor(u.maxMp / 10));
    }
    return true;
  }

  // ------------------------------------------------------------ abilities
  unitAt(x: number, y: number): Unit | undefined { return this.units.find((o) => o.x === x && o.y === y && !o.crystal && !has(o, 'airborne')); }

  /** Leap's range and height come from the best Reach/Height the unit has learned. */
  leapAbility(u: Unit, id = 'leap'): ActionAbility | null {
    if (id !== 'leap') return null;
    const reach = Math.max(1, ...u.char.learned.filter((x) => x.startsWith('leapReach')).map((x) => (ABILITY[x] as ActionAbility).range as number));
    const vert = Math.max(1, ...u.char.learned.filter((x) => x.startsWith('leapHeight')).map((x) => (ABILITY[x] as ActionAbility).vert));
    return { ...(ABILITY.leap as ActionAbility), range: reach, vert };
  }

  /** Action commands a unit can choose from, grouped by job command. */
  commands(u: Unit): Command[] {
    const out: Command[] = [];
    if (MONSTER[u.job]) {
      // Innate skills; the beast skill needs an adjacent ally with Beastmaster.
      const tamer = this.units.some((o) => o !== u && side(o) === side(u) && isActive(o) && o.char.support === 'beastmaster' && Math.abs(o.x - u.x) + Math.abs(o.y - u.y) === 1);
      const list = skillsOf(u.job).filter((id) => id !== MONSTER[u.job].beast || tamer).map((id) => ABILITY[id] as ActionAbility);
      return [{ label: commandName(u.job), job: u.job, abilities: list }];
    }
    for (const job of [u.job, u.char.secondary]) {
      if (!job) continue;
      if (job === 'numerist') {
        if (u.char.learned.some((x) => x in GAUGES) && u.char.learned.some((x) => x in FACTORS)) out.push({ label: commandName(job), job, abilities: this.reckonSpells(u), reckoning: true });
        continue;
      }
      const list = actionsOf(job).filter((a) => u.char.learned.includes(a.id) && !a.hidden);
      if (job === 'skylancer' && u.char.learned.some((x) => x.startsWith('leapReach'))) list.unshift(this.leapAbility(u)!);
      if (list.length) out.push({ label: commandName(job), job, abilities: list });
    }
    return out;
  }

  /** Spells Reckoning can cast: any learned spell from the four magic schools. */
  reckonSpells(u: Unit): ActionAbility[] {
    return ABILITIES.filter((a): a is ActionAbility => a.kind === 'action' && !!a.magic && ['cleric', 'evoker', 'chronomancer', 'seer'].includes(a.job) && u.char.learned.includes(a.id));
  }

  mpCost(u: Unit, a: ActionAbility) { return a.mp ? (u.char.support === 'halfMp' ? Math.ceil(a.mp / 2) : a.mp) : 0; }
  chargeTicks(u: Unit, a: ActionAbility) {
    let t = a.leap ? Math.ceil(50 / Math.max(1, u.speed)) : a.speed ? Math.ceil(100 / a.speed) : 0;
    if (u.char.support === 'shortCharge' && !a.leap) t = Math.ceil(t / 2);
    return t;
  }

  /** Why an ability can't be used right now, or null if it can. */
  blocked(u: Unit, a: ActionAbility): string | null {
    if (has(u, 'disable')) return 'Disabled';
    if (has(u, 'berserk') && a.id !== 'attack') return 'Berserk';
    if (a.mp && u.mp < this.mpCost(u, a)) return 'Not enough MP';
    if (a.magic && has(u, 'silence')) return 'Silenced';
    if ((a.repeat || a.job === 'troubadour') && has(u, 'silence')) return 'Silenced';
    if (has(u, 'frog') && a.id !== 'attack') return 'Frog';
    if (a.item && !(this.pack[a.item] > 0)) return 'None left';
    if (a.throwCat && !this.bestThrowable(a.throwCat)) return 'Nothing to throw';
    if (a.needs && !(this.pack[a.needs] > 0)) return `Needs ${ITEM[a.needs]?.name ?? a.needs}`;
    return null;
  }

  /** Strongest item of a weapon category in the shared inventory. */
  bestThrowable(cat: string): string | null {
    let best: string | null = null;
    for (const [id, n] of Object.entries(this.pack)) {
      const it = ITEM[id];
      if (n > 0 && it?.slot === 'weapon' && it.cat === cat && (!best || (it.wp ?? 0) > (ITEM[best].wp ?? 0))) best = id;
    }
    return best;
  }

  /** Concrete version of an ability for this use (thrown weapon's WP filled in). */
  private concrete(a: ActionAbility): ActionAbility {
    if (!a.throwCat) return a;
    const id = this.bestThrowable(a.throwCat);
    const wp = id ? ITEM[id].wp ?? 0 : 0;
    return { ...a, item: id ?? undefined, effects: [{ kind: 'physical', formula: 'throw', wp, element: id ? ITEM[id].element : undefined }] };
  }

  rangeTiles(u: Unit, a: ActionAbility, fromX = u.x, fromY = u.y): Tile[] {
    if (a.range === 0 || a.mapWide) return [{ x: fromX, y: fromY }];
    if (a.range === 'weapon') return attackTiles(this.grid, u, fromX, fromY);
    let r = a.range === 'move' ? u.move : a.range;
    if (a.item && u.char.support === 'longThrow') r = Math.max(r, u.move);
    const h0 = height(this.grid, fromX, fromY);
    const out: Tile[] = [];
    for (let y = 0; y < this.grid.depth; y++) for (let x = 0; x < this.grid.width; x++) {
      const d = Math.abs(x - fromX) + Math.abs(y - fromY);
      if (d > r || (a.leap && d === 0)) continue;
      if (a.terrain && !a.terrain.includes(terrainAt(this.grid, x, y))) continue;
      if (a.leap && Math.abs(height(this.grid, x, y) - h0) > a.vert) continue;
      out.push({ x, y });
    }
    return out;
  }

  /** Tiles in the ability's area around a center tile (vertical tolerance from the center height). */
  areaTiles(a: ActionAbility, tx: number, ty: number): Tile[] {
    if (a.mapWide) { const all: Tile[] = []; for (let y = 0; y < this.grid.depth; y++) for (let x = 0; x < this.grid.width; x++) all.push({ x, y }); return all; }
    if (a.aoe === 0) return [{ x: tx, y: ty }];
    const h0 = height(this.grid, tx, ty);
    const out: Tile[] = [];
    for (let dy = -a.aoe; dy <= a.aoe; dy++) for (let dx = -a.aoe; dx <= a.aoe; dx++) {
      const x = tx + dx, y = ty + dy;
      if (Math.abs(dx) + Math.abs(dy) > a.aoe || !inBounds(this.grid, x, y)) continue;
      if (Math.abs(height(this.grid, x, y) - h0) <= a.vert) out.push({ x, y });
    }
    return out;
  }

  affected(caster: Unit, a: ActionAbility, tx: number, ty: number): Unit[] {
    const tiles = new Set(this.areaTiles(a, tx, ty).map((t) => `${t.x},${t.y}`));
    const revive = a.effects.some((e) => e.kind === 'revive');
    return this.units.filter((u) => !u.crystal && tiles.has(`${u.x},${u.y}`) && !has(u, 'airborne')
      && (revive ? u.deathCount !== null : isActive(u))
      && !(a.excludeSelf && u === caster)
      && !(a.smart === 'foes' && side(u) === side(caster))
      && !(a.smart === 'allies' && side(u) !== side(caster)));
  }

  /** Expected outcome on one target, for the UI and AI. */
  preview(a: Unit, t: Unit, ab: ActionAbility = ATTACK, fromX = a.x, fromY = a.y): Preview {
    ab = this.concrete(ab);
    const facing = attackFacing({ x: fromX, y: fromY }, t);
    let hit = ab.evadable ? evadeHit(a, t, facing) : 100;
    let amount = 0; let kind: Preview['kind'] = 'other';
    for (const e of ab.effects) {
      switch (e.kind) {
        case 'physical': if (!amount) { amount = this.physAmount(a, t, e, null); kind = 'damage'; } break;
        case 'magicDamage': if (!amount) { amount = has(t, 'float') && e.element === 'earth' ? 0 : Math.floor(magicDamage(a, t, e.q, e.nofaith) * elementMod(a, t, e.element)); kind = 'damage'; } break;
        case 'magicHeal': amount = magicHeal(a, t, e.q, e.nofaith); kind = isUndead(t.job) ? 'damage' : 'heal'; break;
        case 'item': amount = e.full ? t.maxHp : e.hp ?? 0; kind = isUndead(t.job) && amount ? 'damage' : 'heal'; break;
        case 'chakra': amount = effPa(a, true) * 5; kind = isUndead(t.job) ? 'damage' : 'heal'; break;
        case 'hpGap': amount = Math.max(1, a.maxHp - a.hp); kind = 'damage'; break;
        case 'selfDestruct': amount = a.hp; kind = 'damage'; break;
        case 'drain': if (e.stat === 'hp') { amount = Math.floor((t.maxHp * Math.abs(e.pct)) / 100); kind = 'damage'; } hit = Math.floor((hit * hitChance(a, t, e.hit)) / 100); break;
        default:
          if ('hit' in e && e.hit && kind !== 'damage') { hit = Math.floor((hit * hitChance(a, t, e.hit)) / 100); kind = kind === 'other' ? 'status' : kind; }
      }
    }
    if (ab.id === 'attack' && a.char.support === 'twoSwords' && a.offhand) amount *= 2;
    if (ab.magic && kind === 'status' && side(t) !== side(a)) hit = Math.floor(hit * (1 - t.shieldMev / 100) * (1 - t.accessoryMev / 100));
    return { hit, amount, facing, kind };
  }

  private physAmount(a: Unit, t: Unit, e: Extract<Effect, { kind: 'physical' }>, rng: Rng | null): number {
    if (has(t, 'float') && e.element === 'earth') return 0;
    const el = e.element ?? (e.formula === 'weapon' || e.formula === 'leap' ? a.weapon.element : undefined);
    return Math.floor(physicalDamage(a, t, physicalBase(a, e.formula, rng, e.bonusPa, e.wp)) * elementMod(a, t, el));
  }

  /** Use an action ability (or Attack) on a target tile. Charged abilities start charging. */
  use(id: string, tx: number, ty: number): boolean {
    const u = this.active!;
    const base = this.leapAbility(u, id) ?? getAction(id);
    if (this.acted || this.blocked(u, base)) return false;
    const a = this.concrete(base);
    if (!this.rangeTiles(u, a).some((t) => t.x === tx && t.y === ty)) return false;
    u.mp -= this.mpCost(u, a);
    if (a.item) this.pack[a.item]--;
    if (a.needs && this.rng.chance(12)) { this.pack[a.needs]--; this.emit({ type: 'status', unit: u, text: `${ITEM[a.needs].name} shatters!` }); }
    if (tx !== u.x || ty !== u.y) faceToward(u, tx, ty);
    this.acted = true;
    const ticks = this.chargeTicks(u, a);
    if (ticks > 0) {
      u.charge = { ability: id, tx, ty, ticks };
      u.statuses.charging = Infinity;
      if (a.leap) u.statuses.airborne = Infinity;
      if (a.repeat) u.statuses.performing = Infinity;
      this.locked = true;
      this.emit({ type: 'charge', unit: u, ability: a, tx, ty });
      return true;
    }
    this.resolve(u, a, tx, ty);
    const second = this.unitAt(tx, ty);
    if (id === 'attack' && u.char.support === 'twoSwords' && u.offhand && !this.outcome && second && isActive(second)) {
      const main = u.weapon; u.weapon = u.offhand;
      this.resolve(u, a, tx, ty, 'Twin Fangs');
      u.weapon = main;
    }
    return true;
  }

  /** Reckoning: cast a learned spell instantly, free, on every unit whose gauge is divisible by the factor. */
  reckon(spellId: string, gauge: keyof typeof GAUGES, factor: keyof typeof FACTORS): boolean {
    const u = this.active!;
    if (this.acted || has(u, 'disable') || has(u, 'silence')) return false;
    const spell = getAction(spellId);
    const val = (t: Unit) => gauge === 'gaugeCt' ? t.ct : gauge === 'gaugeLevel' ? t.level : gauge === 'gaugeExp' ? t.char.exp : height(this.grid, t.x, t.y);
    const ok = (n: number) => factor === 'factorPrime' ? isPrime(n) : n % Number(FACTORS[factor]) === 0;
    const revive = spell.effects.some((e) => e.kind === 'revive');
    const targets = this.units.filter((t) => !t.crystal && (revive ? t.deathCount !== null : isActive(t)) && ok(val(t)));
    this.acted = true;
    const results = targets.map((t) => this.applyEffects(u, t, spell));
    this.striker = null;
    this.emit({ type: 'action', unit: u, ability: { ...spell, name: `Reckoning: ${spell.name}` }, tx: u.x, ty: u.y, results });
    this.award(u, results.find((r) => !r.miss)?.target, results.some((r) => r.ko));
    this.checkOutcome();
    return true;
  }

  /** Back-compat helper. */
  attack(target: Unit) { return this.use('attack', target.x, target.y); }

  private resolve(caster: Unit, a: ActionAbility, tx: number, ty: number, reaction?: string) {
    let targets = this.affected(caster, a, tx, ty);
    // Reflect bounces single-target spells to the tile mirrored past the target.
    if (a.magic && a.aoe === 0 && !a.smart && !a.mapWide && targets.length === 1 && has(targets[0], 'reflect')) {
      const t = targets[0];
      const rx = t.x + (t.x - caster.x), ry = t.y + (t.y - caster.y);
      const bounced = this.unitAt(rx, ry);
      this.emit({ type: 'status', unit: t, text: 'Reflect' });
      targets = bounced && isActive(bounced) ? [bounced] : [];
    }
    const results: Outcome[] = [];
    const burst = a.effects.some((e) => e.kind === 'selfDestruct') ? caster.hp : 0;
    for (const t of targets) results.push(this.applyEffects(caster, t, a, burst));
    if (burst && isActive(caster)) { const o: Outcome = { target: caster, hp: -caster.hp, ko: true }; caster.hp = 0; this.knockOut(caster); results.push(o); }
    this.striker = null;
    this.emit({ type: 'action', unit: caster, ability: a, tx, ty, results, reaction });
    if (!reaction) {
      const hitOne = results.find((r) => !r.miss) ?? results[0];
      this.award(caster, hitOne?.target, results.some((r) => r.ko));
      for (const r of results) if (!r.miss && side(r.target) !== side(caster)) this.react(r.target, caster, a, -(r.hp ?? 0), -(r.mp ?? 0));
      this.echo(caster, a, tx, ty);
    }
    this.checkOutcome();
  }

  /** Mirror units copy an ally's action at once, from their own position. */
  private echo(actor: Unit, a: ActionAbility, tx: number, ty: number) {
    if (this.echoing || this.outcome) return;
    const mirrors = this.units.filter((m) => m !== actor && m.job === 'mirror' && side(m) === side(actor) && isActive(m) && !m.charge && !has(m, 'disable') && !has(m, 'stop') && !has(m, 'sleep'));
    if (!mirrors.length || actor.job === 'mirror') return;
    this.echoing = true;
    for (const m of mirrors) {
      const mx = Math.max(0, Math.min(this.grid.width - 1, tx + (m.x - actor.x)));
      const my = Math.max(0, Math.min(this.grid.depth - 1, ty + (m.y - actor.y)));
      const copy = a.mapWide || a.range === 0 ? { x: m.x, y: m.y } : { x: mx, y: my };
      faceToward(m, copy.x, copy.y);
      this.resolve(m, { ...a, item: undefined, mp: 0 }, copy.x, copy.y, 'Echo');
      if (this.outcome) break;
    }
    this.echoing = false;
  }

  private applyEffects(a: Unit, t: Unit, ab: ActionAbility, burst = 0): Outcome {
    const o: Outcome = { target: t };
    this.striker = a;
    // Parley needs the beast's tongue to reach a monster; Invite needs Tame.
    if (ab.job === 'envoy' && MONSTER[t.job] && t !== a) {
      const invite = ab.effects.some((e) => e.kind === 'invite');
      if (a.char.support !== (invite ? 'tame' : 'beastTongue')) { o.miss = true; o.text = 'Not understood'; return o; }
    }
    if (t !== a && side(t) !== side(a) && this.rng.chance(t.brave)) {
      const r = t.char.reaction;
      const melee = ab.evadable && ab.range !== 'move' && !['bow', 'crossbow', 'gun'].includes(a.weapon.type);
      if (r === 'arrowGuard' && ab.range === 'weapon' && ['bow', 'crossbow'].includes(a.weapon.type)) { o.miss = true; o.text = 'Caught'; return o; }
      if (r === 'catchBlade' && melee) { o.miss = true; o.text = 'Caught'; return o; }
      if (r === 'quickHands' && ab.effects.some((e) => e.kind === 'physical' && e.formula === 'throw')) { o.miss = true; o.text = 'Caught'; return o; }
      if (r === 'fingerGuard' && ab.effects.some((e) => e.kind === 'steal' || e.kind === 'invite')) { o.miss = true; o.text = 'Firm Grip'; return o; }
    }
    if (ab.evadable && t !== a) {
      const facing = attackFacing(a, t);
      if (!this.rng.chance(evadeHit(a, t, facing))) { o.miss = true; return o; }
    }
    const statusMagic = ab.magic && !ab.effects.some((e) => e.kind === 'magicDamage' || e.kind === 'magicHeal');
    if (statusMagic && side(t) !== side(a) && !this.rng.chance(100 * (1 - t.shieldMev / 100) * (1 - t.accessoryMev / 100))) { o.miss = true; o.text = 'Evaded'; return o; }
    for (const e of ab.effects) { this.applyEffect(a, t, e, o, burst); if (o.miss && e === ab.effects[0]) break; }
    if ((o.hp ?? 0) < 0) { delete t.statuses.sleep; delete t.statuses.confuse; delete t.statuses.charm; }
    return o;
  }

  private applyEffect(a: Unit, t: Unit, e: Effect, o: Outcome, burst = 0) {
    const rng = this.rng;
    const roll = (h?: { base: 'ma' | 'pa' | 'speed' | 'flat'; y: number; faith?: boolean }) => !h || rng.chance(hitChance(a, t, h));
    switch (e.kind) {
      case 'physical': {
        if (has(t, 'float') && e.element === 'earth') { o.text = 'Float'; break; }
        let base = physicalBase(a, e.formula, rng, e.bonusPa, e.wp);
        if (e.formula === 'weapon' && rng.chance(5)) { base += Math.floor((base * rng.int(1, Math.max(1, a.pa - 1))) / Math.max(1, a.pa)); o.text = 'Critical'; }
        const weaponHit = e.formula === 'weapon' || e.formula === 'leap';
        this.elemental(a, t, physicalDamage(a, t, base), e.element ?? (weaponHit ? a.weapon.element : undefined), o);
        if (weaponHit && a.weapon.onHit && isActive(t) && rng.chance(a.weapon.onHit.pct) && this.addStatus(t, a.weapon.onHit.status)) o.added = [...(o.added ?? []), a.weapon.onHit.status];
        break;
      }
      case 'magicDamage':
        if (has(t, 'float') && e.element === 'earth') { o.text = 'Float'; break; }
        this.elemental(a, t, magicDamage(a, t, e.q, e.nofaith), e.element, o); break;
      case 'magicHeal': this.mend(t, magicHeal(a, t, e.q, e.nofaith), o); break;
      case 'hpGap': this.damage(t, Math.max(1, a.maxHp - a.hp), o); break;
      case 'selfDestruct': this.damage(t, Math.max(1, burst), o); break;
      case 'pctDamage': this.damage(t, Math.max(1, Math.floor((t.maxHp * e.pct) / 100)), o); break;
      case 'item': {
        if (e.hp || e.full) this.mend(t, e.full ? t.maxHp : e.hp!, o);
        if (e.mp || e.full) { const before = t.mp; t.mp = Math.min(t.maxMp, t.mp + (e.full ? t.maxMp : e.mp!)); o.mp = t.mp - before; }
        break;
      }
      case 'chakra': {
        const pa = effPa(a, true);
        this.mend(t, pa * 5, o);
        const before = t.mp; t.mp = Math.min(t.maxMp, t.mp + Math.floor((pa * 5) / 2)); o.mp = t.mp - before;
        break;
      }
      case 'cure': {
        const removed = e.status.filter((s) => has(t, s));
        for (const s of removed) delete t.statuses[s];
        o.removed = removed;
        break;
      }
      case 'addStatus': {
        if (!roll(e.hit)) { o.miss = !o.hp; break; }
        o.added = [...(o.added ?? [])];
        for (const s of e.status) if (this.addStatus(t, s)) o.added.push(s); else o.text = 'Immune';
        break;
      }
      case 'randomStatus': {
        if (!roll(e.hit)) break;
        const s = e.pool[rng.int(0, e.pool.length - 1)];
        if (this.addStatus(t, s)) o.added = [...(o.added ?? []), s];
        break;
      }
      case 'buff': {
        if (!roll(e.hit)) { o.miss = true; break; }
        const k = e.stat;
        const min = k === 'brave' || k === 'faith' ? 0 : 1;
        const max = k === 'brave' || k === 'faith' ? 100 : 99;
        t[k] = Math.max(min, Math.min(max, t[k] + e.amount));
        o.text = `${k === 'speed' ? 'Speed' : k[0].toUpperCase() + k.slice(1)} ${e.amount > 0 ? '+' : ''}${e.amount}`;
        break;
      }
      case 'mpDamage': {
        if (!roll(e.hit)) { o.miss = true; break; }
        const loss = Math.floor((t.mp * e.pct) / 100); t.mp -= loss; o.mp = -loss;
        break;
      }
      case 'drain': {
        if (!roll(e.hit)) { o.miss = true; break; }
        const absorb = e.pct > 0;
        if (e.stat === 'hp') {
          const amt = Math.max(1, Math.floor((t.maxHp * Math.abs(e.pct)) / 100));
          const dealt = Math.min(t.hp, amt);
          this.damage(t, amt, o);
          if (absorb) this.heal(a, dealt);
        } else {
          const amt = Math.min(t.mp, Math.floor((t.maxMp * Math.abs(e.pct)) / 100));
          t.mp -= amt; o.mp = -amt;
          if (absorb) a.mp = Math.min(a.maxMp, a.mp + amt);
        }
        break;
      }
      case 'setCt': {
        if (!roll(e.hit)) { o.miss = true; break; }
        t.ct = e.value; o.text = `CT ${e.value}`;
        break;
      }
      case 'steal': {
        if (!roll(e.hit)) { o.miss = true; break; }
        if (e.what === 'gil') { const g = t.level * a.speed * 10; this.loot.gil += g; o.text = `${g} coin`; }
        if (e.what === 'exp') { const x = Math.min(t.char.exp, 30); t.char.exp -= x; a.char.exp += x; o.text = `${x} EXP`; }
        if (e.what !== 'gil' && e.what !== 'exp') {
          const slot: GearSlot = e.what === 'weapon' ? 'rh' : e.what === 'shield' ? 'lh' : e.what;
          const id = this.removeGear(t, slot, e.what === 'shield');
          if (!id) { o.miss = true; o.text = 'Nothing to take'; break; }
          if (side(a) === 'player') this.loot.items.push(id);
          o.text = `${ITEM[id].name} stolen`;
        }
        break;
      }
      case 'rend': {
        if (!roll(e.hit)) { o.miss = true; break; }
        const id = this.removeGear(t, e.slot, e.slot === 'lh');
        if (!id) { o.miss = true; o.text = 'Nothing to break'; break; }
        o.text = `${ITEM[id].name} destroyed`;
        break;
      }
      case 'invite': {
        if (!roll(e.hit) || t.team === a.team) { o.miss = true; break; }
        t.team = a.team; delete t.statuses.charm;
        if (a.team === 'player') this.loot.recruits.push(t.char);
        o.text = 'Joins!';
        break;
      }
      case 'kill': {
        if (!roll(e.hit)) { o.miss = true; break; }
        o.hp = -t.hp; t.hp = 0; this.knockOut(t); o.ko = true;
        break;
      }
      case 'revive': {
        if (t.deathCount === null || !roll(e.hit)) { o.miss = true; break; }
        const hp = e.random ? rng.int(1, 20) : Math.max(1, Math.floor((t.maxHp * e.pct) / 100));
        t.deathCount = null; t.hp = Math.min(t.maxHp, hp); o.hp = t.hp; o.revived = true;
        break;
      }
    }
  }

  /** Take a piece of gear off a unit (persistent for the company). Maintenance protects it. */
  private removeGear(t: Unit, slot: GearSlot, shieldOnly = false): string | null {
    if (t.char.support === 'maintenance') return null;
    const id = t.char.equip[slot];
    if (!id || (shieldOnly && ITEM[id].slot !== 'shield') || (slot === 'lh' && !shieldOnly && ITEM[id].slot !== 'weapon')) return null;
    const before = derived(t.char);
    delete t.char.equip[slot];
    refreshGear(t, before);
    return id;
  }

  /** Apply damage after elemental resistances: absorb heals, null blocks. */
  private elemental(a: Unit, t: Unit, amount: number, el: string | undefined, o: Outcome) {
    const m = elementMod(a, t, el);
    if (m < 0) { o.hp = (o.hp ?? 0) + this.heal(t, Math.floor(amount * -m)); o.text = 'Absorbed'; return; }
    if (m === 0) { o.text = 'Nullified'; return; }
    this.damage(t, Math.max(1, Math.floor(amount * m)), o);
  }

  private damage(t: Unit, amount: number, o: Outcome) {
    if (t.char.reaction === 'mpSwitch' && t.mp > 0 && this.rng.chance(t.brave)) {
      const m = Math.min(t.mp, amount); t.mp -= m; o.mp = (o.mp ?? 0) - m; o.text = 'Mana Shield'; amount -= m;
      if (amount <= 0) return;
    }
    const dealt = Math.min(t.hp, amount);
    t.hp -= dealt;
    o.hp = (o.hp ?? 0) - amount;
    if (t.hp <= 0) { this.knockOut(t); o.ko = true; }
  }
  /** Restore HP, except that the undead are wounded by it. */
  private mend(t: Unit, amount: number, o: Outcome) {
    if (isUndead(t.job)) this.damage(t, amount, o);
    else o.hp = (o.hp ?? 0) + this.heal(t, amount);
  }
  private heal(t: Unit, amount: number): number {
    const before = t.hp; t.hp = Math.min(t.maxHp, t.hp + amount); return t.hp - before;
  }
  private knockOut(t: Unit) {
    const keep = has(t, 'reraise');
    t.hp = 0; t.deathCount = 3; t.charge = null; t.statuses = keep ? { reraise: Infinity } : {};
    if (t.team === 'enemy' && t.char) this.loot.gil += t.level * (this.units.some((u) => u.team === 'player' && u.char.support === 'treasureSense') ? 40 : 20);
    // Poach: a monster felled by a poacher leaves no body, only goods.
    const p = this.striker;
    const mon = MONSTER[t.job];
    if (mon && t.team === 'enemy' && p && p !== t && p.team === 'player' && p.char.support === 'poach') {
      const item = this.rng.int(1, 8) === 1 ? mon.poach.rare : mon.poach.common;
      t.statuses = {}; t.crystal = true; t.poached = true;
      this.loot.poached.push(item);
      this.emit({ type: 'poached', unit: t, item });
    }
    if (t.team === 'enemy' && t.char && !t.poached && !t.guest) this.dropChaff(t);
  }
  /** Trophies and scrap: a seeded roll that never touches the battle's own rng, so fights stay reproducible. */
  private dropChaff(t: Unit) {
    const r = new Rng((t.id * 7919 + t.level * 104729 + this.units.length * 31) >>> 0);
    const mon = MONSTER[t.job];
    if (mon) { if (r.chance(55)) this.loot.items.push(FAMILY_CHAFF[mon.family]); }
    else if (r.chance(30)) this.loot.items.push(HUMAN_CHAFF[r.int(0, HUMAN_CHAFF.length - 1)]);
  }
  addStatus(t: Unit, s: StatusId): boolean {
    if (t.immune.includes(s)) return false;
    if (s === 'haste') delete t.statuses.slow;
    if (s === 'slow') delete t.statuses.haste;
    if (s === 'devout') delete t.statuses.atheist;
    if (s === 'atheist') delete t.statuses.devout;
    if (s === 'petrify' || s === 'stop') { t.charge = null; delete t.statuses.charging; delete t.statuses.performing; }
    t.statuses[s] = STATUS_TICKS[s];
    return true;
  }

  // ------------------------------------------------------------ reactions (Brave% unless noted)
  private react(t: Unit, attacker: Unit, a: ActionAbility, dmg: number, mpLost: number) {
    const r = t.char.reaction;
    if (!r || !isActive(t) || has(t, 'sleep') || has(t, 'stop') || has(t, 'frog') || has(t, 'disable')) return;
    if (r === 'absorbMp' && a.magic && a.mp) { t.mp = Math.min(t.maxMp, t.mp + a.mp); this.emit({ type: 'status', unit: t, text: `Mana Siphon +${a.mp} MP` }); return; }
    if (dmg <= 0 && mpLost <= 0) return;
    if (!this.rng.chance(t.brave)) return;
    const adjacent = Math.abs(t.x - attacker.x) + Math.abs(t.y - attacker.y) === 1;
    const melee = !!a.evadable || a.effects.some((e) => e.kind === 'physical');
    const emitSelf = (text: string, hp?: number) => this.emit({ type: 'status', unit: t, text, hp });
    const strike = (ab: ActionAbility, name: string) => { if (!isActive(attacker)) return; faceToward(t, attacker.x, attacker.y); this.resolve(t, ab, attacker.x, attacker.y, name); };
    switch (r) {
      case 'counter': if (adjacent && melee) strike(ATTACK, 'Riposte'); break;
      case 'counterRush': if (adjacent && melee) strike(getAction('shoulderRush'), 'Counter Rush'); break;
      case 'counterFlood': {
        const terr = terrainAt(this.grid, attacker.x, attacker.y);
        const ab = ABILITIES.find((x): x is ActionAbility => x.kind === 'action' && x.job === 'wayshaper' && !!x.terrain?.includes(terr));
        if (ab) strike({ ...ab, aoe: 0 }, 'Earthen Reply');
        break;
      }
      case 'autoTonic': {
        const item = ['tonic', 'strongTonic', 'grandTonic'].find((i) => this.pack[i] > 0);
        if (item) { this.pack[item]--; const amt = { tonic: 30, strongTonic: 70, grandTonic: 150 }[item]!; emitSelf('Auto-Tonic', this.heal(t, amt)); }
        break;
      }
      case 'speedSave': t.speed += 1; emitSelf('Quickening: Speed +1'); break;
      case 'maSave': t.ma += 1; emitSelf('Muse\'s Spark: MA +1'); break;
      case 'paSave': t.pa += 1; emitSelf('Adrenaline: PA +1'); break;
      case 'regenerator': this.addStatus(t, 'regen'); emitSelf('Second Wind: Regen'); break;
      case 'dragonSpirit': this.addStatus(t, 'reraise'); emitSelf('Wyrm Spirit: Reraise'); break;
      case 'hpRestore': if (t.hp <= Math.floor(t.maxHp / 5)) emitSelf('Last Breath', this.heal(t, t.maxHp)); break;
      case 'criticalQuick': if (t.hp <= Math.floor(t.maxHp / 5)) { t.ct = 100; emitSelf('Last Instant'); } break;
      case 'spellEcho': { const before = t.mp; t.mp = Math.min(t.maxMp, t.mp + dmg); emitSelf(`Spell Echo: MP +${t.mp - before}`); break; }
      case 'coinSnatch': { const g = attacker.level * 15; this.loot.gil += g; emitSelf(`Coin Snatch: ${g}`); break; }
      case 'damageSplit': {
        const back = Math.floor(dmg / 2);
        this.heal(t, back);
        if (isActive(attacker)) { const o: Outcome = { target: attacker }; this.damage(attacker, back, o); }
        emitSelf(`Even Split: ${back} returned`, back);
        break;
      }
    }
  }

  // ------------------------------------------------------------ end of turn, rewards
  wait(fx: number, fy: number) {
    const u = this.active!;
    if (fx || fy) { u.fx = fx; u.fy = fy; }
    if (has(u, 'poison') && isActive(u)) { const d = Math.max(1, Math.floor(u.maxHp / 8)); const o: Outcome = { target: u }; this.damage(u, d, o); this.emit({ type: 'status', unit: u, text: 'Poison', hp: -d }); }
    if (has(u, 'regen') && isActive(u)) {
      const o: Outcome = { target: u };
      this.mend(u, Math.floor(u.maxHp / 8), o);
      this.emit({ type: 'status', unit: u, text: 'Regen', hp: o.hp });
    }
    endTurn(u, this.moved, this.acted);
    this.active = null;
    this.checkOutcome();
  }

  /** EXP and JP for acting. JP spills over: allies earn 1/4 in the actor's current job. */
  private award(a: Unit, t: Unit | undefined, ko: boolean) {
    const c = a.char;
    const jl = jobLevelOf(c, a.job);
    const jp = jpGain(a.level, jl, c.support === 'jpBoost');
    addJp(c, a.job, jp);
    // Monsters neither share nor receive spillover JP.
    if (!MONSTER[a.job]) for (const ally of this.units) if (ally !== a && ally.team === a.team && !ally.crystal && !MONSTER[ally.job]) addJp(ally.char, a.job, Math.floor(jp / 4));
    let exp = expGain(a.level, t?.level ?? a.level, ko);
    if (c.support === 'expBoost') exp = Math.floor((exp * 3) / 2);
    c.exp += exp;
    while (c.exp >= 100 && c.level < 99) {
      c.exp -= 100;
      const before = derived(c);
      levelUp(c);
      const after = derived(c);
      a.level = c.level;
      a.maxHp += after.maxHp - before.maxHp; a.hp += after.maxHp - before.maxHp;
      a.maxMp += after.maxMp - before.maxMp; a.mp += after.maxMp - before.maxMp;
      a.pa += after.pa - before.pa; a.ma += after.ma - before.ma; a.speed += after.speed - before.speed;
      this.emit({ type: 'levelUp', unit: a });
    }
  }

  private checkOutcome(): boolean {
    if (this.outcome) return true;
    const alive = (team: string) => this.units.some((u) => u.team === team && !u.guest && isActive(u));
    const down = (id: number) => { const u = this.units.find((x) => x.id === id); return !u || !isActive(u); };
    const o = this.objective;
    // A fallen guest loses the battle at once; the company falling always loses.
    if (o.kind === 'protect' && down(o.unitId)) this.outcome = 'defeat';
    else if (!alive('player')) this.outcome = 'defeat';
    else if (!alive('enemy') || (o.kind === 'leader' && down(o.unitId))) this.outcome = 'victory';
    if (this.outcome) this.emit({ type: 'end', outcome: this.outcome });
    return !!this.outcome;
  }
}

export { BAD, GOOD };
