import { Rng } from './rng';
import { effectiveSpeed, endTurn } from './clock';
import { attackFacing, expGain, jpGain, type Facing } from './formulas';
import { attackTiles, height, inBounds, pathTo, reachable, type Grid, type Reach, type Tile } from './grid';
import { faceToward, has, isActive, type Unit } from './unit';
import { ABILITY, actionsOf, ticksFor, type ActionAbility, type Effect, type StatusId } from '../data/abilities';
import { addJp, derived, jobLevelOf, levelUp } from './character';
import { STATUS_TICKS, BAD, effPa, evadeHit, hitChance, magicDamage, magicHeal, physicalBase, physicalDamage } from './effects';

/** The basic Attack command, expressed as an ability so it shares the resolution path. */
export const ATTACK: ActionAbility = { id: 'attack', name: 'Attack', job: '', kind: 'action', jp: 0, desc: 'Strike with the equipped weapon.', range: 'weapon', aoe: 0, vert: 3, target: 'enemy', evadable: true, effects: [{ kind: 'physical', formula: 'weapon' }] };
export const getAction = (id: string): ActionAbility => (id === 'attack' ? ATTACK : (ABILITY[id] as ActionAbility));

export interface Outcome {
  target: Unit;
  miss?: boolean;
  hp?: number;        // negative = damage, positive = healing
  mp?: number;
  added?: StatusId[];
  removed?: StatusId[];
  ko?: boolean;
  revived?: boolean;
  text?: string;      // e.g. "PA -3"
}

export type BattleEvent =
  | { type: 'turn'; unit: Unit }
  | { type: 'move'; unit: Unit; path: Tile[] }
  | { type: 'charge'; unit: Unit; ability: ActionAbility; tx: number; ty: number }
  | { type: 'action'; unit: Unit; ability: ActionAbility; tx: number; ty: number; results: Outcome[]; reaction?: string }
  | { type: 'status'; unit: Unit; text: string; hp?: number }
  | { type: 'levelUp'; unit: Unit }
  | { type: 'crystal'; unit: Unit }
  | { type: 'end'; outcome: 'victory' | 'defeat' };

export interface Preview { hit: number; amount: number; facing?: Facing; kind: 'damage' | 'heal' | 'status' | 'other' }

export class Battle {
  active: Unit | null = null;
  moved = false;
  acted = false;
  /** Set after starting a charged ability: the unit may only pick a facing. */
  locked = false;
  outcome: 'victory' | 'defeat' | null = null;
  clock = 0;
  private listeners: ((e: BattleEvent) => void)[] = [];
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
        if (s === 'doom' || s === 'charging') continue;
        const left = u.statuses[s]!;
        if (left !== Infinity) { u.statuses[s] = left - 1; if (left - 1 <= 0) delete u.statuses[s]; }
      }
      u.haste = has(u, 'haste'); u.slow = has(u, 'slow'); u.stopped = has(u, 'stop') || has(u, 'sleep');
    }
    const casters = this.units.filter((u) => u.charge && isActive(u) && !has(u, 'stop')).sort((a, b) => a.id - b.id);
    for (const c of casters) {
      c.charge!.ticks--;
      if (c.charge!.ticks <= 0 && !this.outcome) {
        const { ability, tx, ty } = c.charge!;
        c.charge = null; delete c.statuses.charging;
        this.resolve(c, getAction(ability), tx, ty);
      }
    }
    for (const u of this.units) if (!u.crystal) u.ct += u.deathCount !== null ? u.speed : effectiveSpeed(u);
  }

  /** Advance to the next living unit's turn. KO'd units tick their death count instead. */
  nextTurn(): Unit | null {
    for (let guard = 0; guard < 100000; guard++) {
      if (this.checkOutcome()) return null;
      const ready = this.units.filter((u) => !u.crystal && u.ct >= 100 && (u.deathCount !== null || !u.stopped)).sort((a, b) => a.id - b.id)[0];
      if (!ready) { this.tick(); continue; }
      const u = ready;
      if (u.deathCount !== null) {
        u.deathCount--; endTurn(u, true, true);
        if (u.deathCount <= 0) { u.crystal = true; this.emit({ type: 'crystal', unit: u }); }
        continue;
      }
      if (u.charge) { this.emit({ type: 'status', unit: u, text: `${ABILITY[u.charge.ability]?.name ?? 'Charge'} fizzles` }); u.charge = null; delete u.statuses.charging; }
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
    const sim = this.units.filter(isActive).map((u) => ({ u, ct: u.ct, sp: effectiveSpeed(u) || 0 }));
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
      if (u.char.movement === 'moveHpUp') this.heal(u, Math.floor(u.maxHp / 10), 'Stride Mending');
      if (u.char.movement === 'moveMpUp') { u.mp = Math.min(u.maxMp, u.mp + Math.floor(u.maxMp / 10)); }
    }
    return true;
  }

  // ------------------------------------------------------------ abilities
  unitAt(x: number, y: number): Unit | undefined { return this.units.find((o) => o.x === x && o.y === y && !o.crystal); }

  /** Action abilities a unit can choose from, grouped by command. */
  commands(u: Unit): { label: string; job: string; abilities: ActionAbility[] }[] {
    const out = [];
    for (const job of [u.job, u.char.secondary]) {
      if (!job) continue;
      const list = actionsOf(job).filter((a) => u.char.learned.includes(a.id));
      if (list.length) out.push({ label: commandName(job), job, abilities: list });
    }
    return out;
  }

  /** Why an ability can't be used right now, or null if it can. */
  blocked(u: Unit, a: ActionAbility): string | null {
    if (a.mp && u.mp < a.mp) return 'Not enough MP';
    if (a.magic && has(u, 'silence')) return 'Silenced';
    if (has(u, 'frog') && a.id !== 'attack') return 'Frog';
    if (a.item && !(this.pack[a.item] > 0)) return 'None left';
    return null;
  }

  rangeTiles(u: Unit, a: ActionAbility, fromX = u.x, fromY = u.y): Tile[] {
    if (a.range === 0) return [{ x: fromX, y: fromY }];
    if (a.range === 'weapon') return attackTiles(this.grid, u, fromX, fromY);
    let r = a.range;
    if (a.item && u.char.support === 'longThrow') r = Math.max(r, u.move);
    const out: Tile[] = [];
    for (let y = 0; y < this.grid.depth; y++) for (let x = 0; x < this.grid.width; x++)
      if (Math.abs(x - fromX) + Math.abs(y - fromY) <= r) out.push({ x, y });
    return out;
  }

  /** Tiles in the ability's area around a center tile (vertical tolerance from the center height). */
  areaTiles(a: ActionAbility, tx: number, ty: number): Tile[] {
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
    return this.units.filter((u) => !u.crystal && tiles.has(`${u.x},${u.y}`)
      && (revive ? u.deathCount !== null : isActive(u))
      && !(a.excludeSelf && u === caster));
  }

  /** Expected outcome on one target, for the UI and AI. */
  preview(a: Unit, t: Unit, ab: ActionAbility = ATTACK, fromX = a.x, fromY = a.y): Preview {
    const facing = attackFacing({ x: fromX, y: fromY }, t);
    let hit = ab.evadable ? evadeHit(a, t, facing) : 100;
    let amount = 0; let kind: Preview['kind'] = 'other';
    for (const e of ab.effects) {
      switch (e.kind) {
        case 'physical': amount = physicalDamage(a, t, physicalBase(a, e.formula, null, e.bonusPa)); kind = 'damage'; break;
        case 'magicDamage': amount = magicDamage(a, t, e.q); kind = 'damage'; break;
        case 'magicHeal': amount = magicHeal(a, t, e.q); kind = 'heal'; break;
        case 'item': amount = e.full ? t.maxHp : e.hp ?? 0; kind = 'heal'; break;
        case 'chakra': amount = effPaSimple(a) * 5; kind = 'heal'; break;
        case 'addStatus': case 'buff': case 'mpDamage': case 'kill': case 'revive':
          if ('hit' in e && e.hit) hit = Math.floor((hit * hitChance(a, t, e.hit)) / 100);
          kind = 'status'; break;
      }
    }
    return { hit, amount, facing, kind };
  }

  /** Use an action ability (or Attack) on a target tile. Charged abilities start charging. */
  use(id: string, tx: number, ty: number): boolean {
    const u = this.active!;
    const a = getAction(id);
    if (this.acted || this.blocked(u, a)) return false;
    if (!this.rangeTiles(u, a).some((t) => t.x === tx && t.y === ty)) return false;
    if (a.mp) u.mp -= a.mp;
    if (a.item) this.pack[a.item]--;
    if (tx !== u.x || ty !== u.y) faceToward(u, tx, ty);
    this.acted = true;
    if (a.speed) {
      u.charge = { ability: id, tx, ty, ticks: ticksFor(a) };
      u.statuses.charging = Infinity;
      this.locked = true;
      this.emit({ type: 'charge', unit: u, ability: a, tx, ty });
      return true;
    }
    this.resolve(u, a, tx, ty);
    return true;
  }

  /** Back-compat helper used by older callers/tests. */
  attack(target: Unit) { return this.use('attack', target.x, target.y); }

  private resolve(caster: Unit, a: ActionAbility, tx: number, ty: number, reaction?: string) {
    const targets = this.affected(caster, a, tx, ty);
    const results: Outcome[] = [];
    for (const t of targets) results.push(this.applyEffects(caster, t, a));
    this.emit({ type: 'action', unit: caster, ability: a, tx, ty, results, reaction });
    if (!reaction) {
      const hitOne = results.find((r) => !r.miss) ?? results[0];
      this.award(caster, hitOne?.target, results.some((r) => r.ko));
      for (const r of results) if (!r.miss && (r.hp ?? 0) < 0 && r.target.team !== caster.team) this.react(r.target, caster, a, -(r.hp ?? 0));
    }
    this.checkOutcome();
  }

  private applyEffects(a: Unit, t: Unit, ab: ActionAbility): Outcome {
    const o: Outcome = { target: t };
    if (ab.evadable && t !== a) {
      if (t.char.reaction === 'arrowGuard' && ['bow', 'crossbow'].includes(a.weapon.type) && ab.range === 'weapon' && this.rng.chance(t.brave)) {
        o.miss = true; o.text = 'Caught'; return o;
      }
      const facing = attackFacing(a, t);
      if (!this.rng.chance(evadeHit(a, t, facing))) { o.miss = true; return o; }
    }
    for (const e of ab.effects) this.applyEffect(a, t, e, o);
    if ((o.hp ?? 0) < 0 && has(t, 'sleep')) { delete t.statuses.sleep; }
    return o;
  }

  private applyEffect(a: Unit, t: Unit, e: Effect, o: Outcome) {
    const rng = this.rng;
    const roll = (h?: { base: 'ma' | 'pa'; y: number; faith?: boolean }) => !h || rng.chance(hitChance(a, t, h));
    switch (e.kind) {
      case 'physical': {
        let base = physicalBase(a, e.formula, rng, e.bonusPa);
        if (e.formula === 'weapon' && rng.chance(5)) { base += Math.floor((base * rng.int(1, Math.max(1, a.pa - 1))) / Math.max(1, a.pa)); o.text = 'Critical'; }
        this.damage(t, physicalDamage(a, t, base), o);
        break;
      }
      case 'magicDamage': this.damage(t, magicDamage(a, t, e.q), o); break;
      case 'magicHeal': o.hp = (o.hp ?? 0) + this.heal(t, magicHeal(a, t, e.q)); break;
      case 'item': {
        if (e.hp || e.full) o.hp = (o.hp ?? 0) + this.heal(t, e.full ? t.maxHp : e.hp!);
        if (e.mp || e.full) { const before = t.mp; t.mp = Math.min(t.maxMp, t.mp + (e.full ? t.maxMp : e.mp!)); o.mp = t.mp - before; }
        break;
      }
      case 'chakra': {
        const pa = effPaSimple(a);
        o.hp = (o.hp ?? 0) + this.heal(t, pa * 5);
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
        if (!roll(e.hit)) { o.miss = true; break; }
        o.added = [];
        for (const s of e.status) { this.addStatus(t, s); o.added.push(s); }
        break;
      }
      case 'buff': {
        if (!roll(e.hit)) { o.miss = true; break; }
        const k = e.stat;
        const min = k === 'brave' || k === 'faith' ? 0 : 1;
        const max = k === 'brave' || k === 'faith' ? 100 : 99;
        t[k] = Math.max(min, Math.min(max, t[k] + e.amount));
        o.text = `${k === 'speed' ? 'Speed' : k.toUpperCase()} ${e.amount > 0 ? '+' : ''}${e.amount}`;
        break;
      }
      case 'mpDamage': {
        if (!roll(e.hit)) { o.miss = true; break; }
        const loss = Math.floor((t.mp * e.pct) / 100); t.mp -= loss; o.mp = -loss;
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

  private damage(t: Unit, amount: number, o: Outcome) {
    const dealt = Math.min(t.hp, amount);
    t.hp -= dealt;
    o.hp = (o.hp ?? 0) - amount;
    if (t.hp <= 0) { this.knockOut(t); o.ko = true; }
  }
  private heal(t: Unit, amount: number, _src?: string): number {
    const before = t.hp; t.hp = Math.min(t.maxHp, t.hp + amount); return t.hp - before;
  }
  private knockOut(t: Unit) {
    t.hp = 0; t.deathCount = 3; t.charge = null; t.statuses = {};
  }
  addStatus(t: Unit, s: StatusId) {
    if (s === 'haste') delete t.statuses.slow;
    if (s === 'slow') delete t.statuses.haste;
    t.statuses[s] = STATUS_TICKS[s];
  }

  // ------------------------------------------------------------ reactions
  private react(t: Unit, attacker: Unit, a: ActionAbility, dmg: number) {
    const r = t.char.reaction;
    if (!r || !isActive(t) || has(t, 'sleep') || has(t, 'stop') || has(t, 'frog')) {
      // KO'd units can't react, but Last Breath needs the unit alive too.
      return;
    }
    if (!this.rng.chance(t.brave)) return;
    const adjacent = Math.abs(t.x - attacker.x) + Math.abs(t.y - attacker.y) === 1;
    const melee = a.evadable || a.effects.some((e) => e.kind === 'physical');
    const emitSelf = (text: string, hp?: number) => this.emit({ type: 'status', unit: t, text, hp });
    switch (r) {
      case 'counter': if (adjacent && melee && isActive(attacker)) { faceToward(t, attacker.x, attacker.y); this.resolve(t, ATTACK, attacker.x, attacker.y, 'Riposte'); } break;
      case 'counterRush': if (adjacent && melee && isActive(attacker)) { faceToward(t, attacker.x, attacker.y); this.resolve(t, getAction('shoulderRush'), attacker.x, attacker.y, 'Counter Rush'); } break;
      case 'autoTonic': {
        const item = ['tonic', 'strongTonic', 'grandTonic'].find((i) => this.pack[i] > 0);
        if (item) { this.pack[item]--; const amt = { tonic: 30, strongTonic: 70, grandTonic: 150 }[item]!; emitSelf('Auto-Tonic', this.heal(t, amt)); }
        break;
      }
      case 'speedSave': t.speed += 1; emitSelf('Quickening: Speed +1'); break;
      case 'regenerator': this.addStatus(t, 'regen'); emitSelf('Second Wind: Regen'); break;
      case 'hpRestore': if (t.hp <= Math.floor(t.maxHp / 5)) emitSelf('Last Breath', this.heal(t, t.maxHp)); break;
      case 'spellEcho': { const before = t.mp; t.mp = Math.min(t.maxMp, t.mp + dmg); emitSelf(`Spell Echo: MP +${t.mp - before}`); break; }
    }
  }

  // ------------------------------------------------------------ end of turn, rewards
  wait(fx: number, fy: number) {
    const u = this.active!;
    if (fx || fy) { u.fx = fx; u.fy = fy; }
    if (has(u, 'poison')) { const d = Math.max(1, Math.floor(u.maxHp / 8)); const o: Outcome = { target: u }; this.damage(u, d, o); this.emit({ type: 'status', unit: u, text: 'Poison', hp: -d }); }
    if (has(u, 'regen') && isActive(u)) { const h = this.heal(u, Math.floor(u.maxHp / 8)); this.emit({ type: 'status', unit: u, text: 'Regen', hp: h }); }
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
    for (const ally of this.units) if (ally !== a && ally.team === a.team && !ally.crystal) addJp(ally.char, a.job, Math.floor(jp / 4));
    c.exp += expGain(a.level, t?.level ?? a.level, ko);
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
    const alive = (team: string) => this.units.some((u) => u.team === team && isActive(u));
    if (!alive('enemy')) this.outcome = 'victory';
    else if (!alive('player')) this.outcome = 'defeat';
    if (this.outcome) this.emit({ type: 'end', outcome: this.outcome });
    return !!this.outcome;
  }
}

const effPaSimple = (u: Unit) => effPa(u, true);
import { JOB } from '../data/jobs';
export const commandName = (job: string) => JOB[job]?.command ?? job;
export { BAD };
