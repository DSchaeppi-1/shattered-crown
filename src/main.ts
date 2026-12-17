import * as THREE from 'three';
import provingJson from './data/maps/proving-grounds.json';
import { CAMPAIGN_MAPS } from './data/maps/campaign';
import { type MapData } from './render/terrain';
import { BattleScene } from './render/scene';
import { UnitSprite } from './render/sprites';
import { Battle, FACTORS, GAUGES, getAction, type BattleEvent, type Command, type Outcome } from './engine/battle';
import { planTurn } from './engine/ai';
import { key, type Tile } from './engine/grid';
import { has, isActive, uncontrollable, type Unit } from './engine/unit';
import { hireCost, hireRecruit, layEgg, partyLevel, patrolBattle, storyBattle, storyCharacter, type BattleSetup } from './data/roster';
import { BATTLE, BATTLES, CHAPTERS, LOCATION, OPENING, type StoryBattle } from './data/story';
import { openWorld } from './ui/world';
import { openFormation } from './ui/formation';
import { playScene } from './ui/dialogue';
import { initArt, artUrl, loadArt } from './art/assets';
import { Rng } from './engine/rng';
import { ABILITY, type ActionAbility } from './data/abilities';
import { JOB } from './data/jobs';
import { load, save, reset, hasSave, type SaveData } from './game/save';
import { openParty } from './ui/party';
import { openShop } from './ui/shop';
import { openInventory } from './ui/inventory';
import { initTips } from './ui/itemview';
import { openDev } from './ui/dev';
import { ITEM_NAME } from './data/items';
import * as hud from './ui/hud';
import { Effects } from './render/fx';
import { fxFor, type FxKind } from './render/fxkind';
import { tileTop } from './render/terrain';
import { sfx, playMusic, unlockAudio, musicPlaying, audioReady } from './audio/audio';
import { settings, scaled, onSettings } from './game/settings';
import { openSettings, toggleMute } from './ui/settings';

type Mode = 'busy' | 'menu' | 'move' | 'target' | 'facing' | 'over' | 'prep';

const MAPS: Record<string, MapData> = { proving: provingJson as MapData, ...CAMPAIGN_MAPS };
let map: MapData = MAPS.proving;
const scene = new BattleScene(map, document.getElementById('view')!);
let data: SaveData = load();
let battle: Battle;
let sprites = new Map<number, UnitSprite>();
let mode: Mode = 'prep';
/** The battle being fought: its story definition, and whether it is a patrol (random battle). */
let current: { def: StoryBattle; patrol: boolean } | null = null;
let selectable = new Set<string>();
let targeting: ActionAbility | null = null;
/** Auto-battle: the AI plays the player's units too, until switched off. */
let auto = false;
const anims: Promise<void>[] = [];

scene.onTick(() => { for (const s of sprites.values()) s.refresh(scene.camera); });
const fx = new Effects(scene);

// ------------------------------------------------------------ flow
function clearField() {
  mode = 'prep';
  hud.menu(null); hud.hideBanner(); hud.clearLog();
  hud.showActive(null); hud.showTarget(null);
  for (const s of sprites.values()) scene.scene.remove(s.obj);
  sprites = new Map();
  scene.clearHighlights();
  fx.clear();
  gearTop.style.display = 'none';
}

function title() {
  clearField();
  setAuto(false);
  const saved = hasSave();
  hud.banner('Shattered Crown', [
    { label: 'Continue', disabled: !saved, title: saved ? '' : 'No saved game yet', onClick: () => { hud.hideBanner(); data = load(); world(); } },
    { label: 'Start new game', onClick: () => { if (!saved || confirm('Start a new game? Your current save will be replaced.')) { hud.hideBanner(); data = reset(); void newGame(); } } },
    { label: 'Dev mode', title: 'Jump around the story and map, set levels, create items', onClick: () => { hud.hideBanner(); data = load(); openDev(data, { world, battle: (def) => prepare(def, false), title }); } },
  ], 'An original tactics tale of the Marrow Valley.');
  playMusic('title');
}

/** A new game opens on a short cold open that sets the world and the mood, then goes straight into the first fight. */
async function newGame() {
  playMusic('title');
  await playScene(OPENING, 'Calder', artUrl('backdrops', 'ashfall') ?? undefined);
  prepare(BATTLES[0], false);
}

function world() {
  clearField();
  playMusic('world');
  gearTop.style.display = 'block';
  openWorld(data, {
    story: (def) => prepare(def, false),
    patrol: (loc) => prepare(patrolDef(loc), true),
    travel,
    shop: () => openShop(data, world, () => save(data)),
    hire,
    hireLabel: () => `Hiring hall (${hireCost(partyLevel(data.company))} coin)`,
    company: () => openParty(data, world, () => save(data)),
    inventory: () => openInventory(data, world, () => save(data)),
    title,
  });
}

const patrolDef = (loc: string) => BATTLES.find((b) => b.location === loc)!;

/** Walking onto a cleared field can start a random battle, as in the reference game. */
function travel(loc: string) {
  data.story.at = loc;
  save(data);
  const cleared = BATTLES.some((b) => b.location === loc && data.story.done.includes(b.id));
  if (cleared && LOCATION[loc].patrol && new Rng(Date.now()).chance(30)) {
    hud.banner('Ambush!', [{ label: 'To arms', onClick: () => { hud.hideBanner(); prepare(patrolDef(loc), true); } }], `A ${LOCATION[loc].patrol!.label.toLowerCase()} band falls on the company at ${LOCATION[loc].name}.`);
    return;
  }
  world();
}

function hire(): string {
  const party = partyLevel(data.company);
  const cost = hireCost(party);
  if (data.company.length >= 16) return 'The company is full (16).';
  if (data.gil < cost) return `Hiring costs ${cost} coin.`;
  const c = hireRecruit(Date.now(), party);
  data.gil -= cost;
  data.company.push(c);
  if (data.deploy.length < 5) data.deploy.push(c.id);
  save(data);
  return `${c.name} (${c.gender === 'male' ? '♂' : '♀'} ${c.sign}, Brave ${c.brave}, Faith ${c.faith}) joins the company.`;
}

function prepare(def: StoryBattle, patrol: boolean) {
  clearField();
  map = MAPS[def.map];
  scene.setMap(map);
  void loadArt('maps', `tiles-${def.location}`).then((im) => scene.setBiome(im));
  const captain = data.company.find((c) => c.story && c.name === 'Rowan')?.id;
  const label = patrol ? `Patrol: ${LOCATION[def.location].name}` : def.title;
  openFormation(data, def.start.length, { title: label, goal: patrol ? 'Rout the patrol.' : def.goal, required: patrol ? undefined : captain }, () => begin(def, patrol), world);
}

async function begin(def: StoryBattle, patrol: boolean) {
  const byId = new Map(data.company.map((c) => [c.id, c]));
  const deployed = data.deploy.map((id) => byId.get(id)!).filter(Boolean);
  const seed = Date.now();
  const setup = patrol ? patrolBattle(def.location, deployed, seed) : storyBattle(def, deployed, seed);
  current = { def, patrol };
  setupBattle(setup, seed);
  const goal = patrol ? 'Rout the patrol.' : def.goal;
  if (!patrol) {
    playMusic('title');
    const opens = BATTLES.find((b) => b.chapter === def.chapter) === def;
    await playScene(def.intro, opens ? CHAPTERS[def.chapter] : def.title, artUrl('backdrops', def.location) ?? undefined);
  }
  hud.banner(patrol ? `Patrol: ${LOCATION[def.location].name}` : def.title, [{ label: 'Begin battle', onClick: () => { hud.hideBanner(); hud.log(goal); playMusic(battle.objective.kind === 'leader' ? 'boss' : 'battle'); advance(); } }], goal);
}

function setupBattle(setup: BattleSetup, seed: number) {
  for (const s of sprites.values()) scene.scene.remove(s.obj);
  sprites = new Map();
  battle = new Battle(map, setup.units, data.pack, seed);
  battle.objective = setup.objective;
  for (const u of battle.units) {
    const s = new UnitSprite(u, map);
    sprites.set(u.id, s);
    scene.scene.add(s.obj);
  }
  battle.on(onEvent);
  scene.clearHighlights();
  hud.showTurns(battle.turnOrder(10), []);
}

function finish() {
  mode = 'over';
  hud.menu(null);
  const { def, patrol } = current!;
  playMusic(battle.outcome === 'victory' ? 'victory' : 'defeat');
  if (battle.outcome === 'victory') {
    data.battlesWon++;
    const { gil, items, recruits, poached } = battle.loot;
    data.den ??= {};
    for (const id of poached) data.den[id] = (data.den[id] ?? 0) + 1;
    const bonus = patrol ? 150 + 40 * partyLevel(data.company) : def.reward.gil;
    const gained = [...items, ...(patrol ? [] : def.reward.items)];
    data.gil += gil + bonus;
    for (const id of gained) data.pack[id] = (data.pack[id] ?? 0) + 1;
    for (const c of recruits) if (!data.company.includes(c)) { c.id = `c${Date.now().toString(36)}${data.company.length}`; data.company.push(c); }
    const joined: string[] = recruits.map((r) => r.name);
    const egg = layEgg(data.company, Date.now(), partyLevel(data.company));
    if (egg) { egg.id = `c${Date.now().toString(36)}egg`; data.company.push(egg); joined.push(`a hatchling ${egg.name}`); }
    if (!patrol && !data.story.done.includes(def.id)) {
      data.story.done.push(def.id);
      if (def.joins && !data.company.some((c) => c.story && c.name.toLowerCase() === def.joins)) {
        const c = storyCharacter(def.joins, partyLevel(data.company), Date.now());
        c.id = `c${Date.now().toString(36)}${def.joins}`;
        data.company.push(c); joined.push(c.name);
        if (data.deploy.length < 5) data.deploy.push(c.id);
      }
    }
    save(data);
    const spoils = `Spoils: ${gil + bonus} coin${gained.length ? `, ${gained.map(ITEM_NAME).join(', ')}` : ''}${joined.length ? `. ${joined.join(', ')} joined the company` : ''}${poached.length ? `. Poached for the Den: ${poached.map(ITEM_NAME).join(', ')}` : ''}.`;
    hud.log(spoils);
    hud.banner('Victory', [{ label: 'Continue', onClick: async () => { hud.hideBanner(); if (!patrol) await playScene(def.outro, def.title, artUrl('backdrops', def.location) ?? undefined); world(); } }], spoils);
  } else {
    save(data);
    const o = battle.objective;
    const why = o.kind === 'protect' ? `${battle.units.find((u) => u.id === o.unitId)?.name} has fallen.` : 'The company has fallen.';
    hud.banner('Defeat', [
      { label: 'Retry', onClick: () => prepare(def, patrol) },
      { label: 'World map', onClick: world },
    ], why);
  }
}

// ------------------------------------------------------------ events -> animation
function popupAt(u: Unit, text: string, color: string, delay = 0) {
  setTimeout(() => {
    const s = sprites.get(u.id)!;
    const p = scene.toScreen(s.obj.position.clone().add(new THREE.Vector3(0, 1.5, 0)));
    hud.popup(text, p.x, p.y, color);
  }, delay);
}

function describe(r: Outcome): string {
  if (r.miss) return `${r.target.name}: ${r.text ?? 'miss'}`;
  const parts: string[] = [];
  if (r.hp) parts.push(r.hp < 0 ? `${-r.hp} dmg` : `+${r.hp} HP`);
  if (r.mp) parts.push(`${r.mp > 0 ? '+' : ''}${r.mp} MP`);
  if (r.added?.length) parts.push(r.added.join(', '));
  if (r.removed?.length) parts.push(`cured ${r.removed.join(', ')}`);
  if (r.text) parts.push(r.text);
  if (r.revived) parts.push('revived');
  if (r.ko) parts.push('falls!');
  return `${r.target.name}: ${parts.join(' · ') || 'no effect'}`;
}

function onEvent(e: BattleEvent) {
  switch (e.type) {
    case 'move': anims.push(sprites.get(e.unit.id)!.walk(e.path, () => sfx('step'))); break;
    case 'charge': {
      hud.log(`${e.unit.name} begins ${e.ability.name} (${battle.chargeTicks(e.unit, e.ability)} ticks).`);
      const k = fxFor(e.ability, e.unit.weapon.type, e.unit.weapon.element);
      anims.push(Promise.resolve().then(() => { sfx(e.ability.leap ? 'leap' : 'charge'); fx.cast(k, tileAt(e.unit.x, e.unit.y)); }).then(() => sleep(300)));
      break;
    }
    case 'action': anims.push(playAction(e).then(() => sleep(300))); break;
    case 'status': {
      hud.log(`${e.unit.name}: ${e.text}${e.hp ? ` (${e.hp > 0 ? '+' : ''}${e.hp})` : ''}`);
      popupAt(e.unit, e.hp ? `${Math.abs(e.hp)}` : e.text, e.hp && e.hp > 0 ? '#7dffb0' : '#ffb86b');
      const at = tileAt(e.unit.x, e.unit.y);
      if (e.text === 'Reraise') { sfx('revive'); fx.impact(fxKind('revive'), at); }
      else if (e.hp && e.hp > 0) { sfx('heal'); fx.impact(fxKind('heal'), at); }
      else if (e.hp && e.hp < 0) { sfx('poison'); sprites.get(e.unit.id)?.flash(0x8bd650); }
      break;
    }
    case 'levelUp': hud.log(`${e.unit.name} reached level ${e.unit.level}!`); popupAt(e.unit, 'Level up', '#7dffb0', 400); setTimeout(() => { sfx('levelUp'); fx.levelUp(tileAt(e.unit.x, e.unit.y)); }, 400); break;
    case 'crystal': hud.log(`${e.unit.name} has crystallized.`); sfx('crystal'); fx.impact(fxKind('buff', 0x8fe8ff), tileAt(e.unit.x, e.unit.y)); break;
    case 'poached': hud.log(`${e.unit.name} was poached: ${ITEM_NAME(e.item)} goes to the Poachers' Den.`); sfx('steal'); popupAt(e.unit, 'Poached', '#ffd27a'); fx.impact(fxKind('steal', 0xffd27a), tileAt(e.unit.x, e.unit.y)); break;
    case 'turn': case 'end': break;
  }
}

async function flush() { while (anims.length) await anims.shift(); }

const tileAt = (x: number, y: number) => tileTop(map, x, y);
const fxKind = (style: FxKind['style'], color = 0xfff6d0): FxKind => ({ style, element: 'none', color, sound: 'heal', projectile: false });

/** Animate one resolved action: wind-up, projectile or lunge, impacts, then numbers. */
async function playAction(e: Extract<BattleEvent, { type: 'action' }>) {
  const s = sprites.get(e.unit.id)!;
  const k = fxFor(e.ability, e.unit.weapon.type, e.unit.weapon.element);
  const from = tileAt(e.unit.x, e.unit.y).add(new THREE.Vector3(0, 0.7, 0));
  const targets = e.results.length ? e.results.map((r) => r.target) : [];
  const center = tileAt(e.tx, e.ty);
  const dx = Math.sign(e.tx - e.unit.x), dy = Math.sign(e.ty - e.unit.y);
  const self = e.tx === e.unit.x && e.ty === e.unit.y;

  if (k.style === 'melee' || k.style === 'punch' || (k.style === 'strike' && !k.projectile)) {
    if (!self) await s.lunge(dx, dy);
  } else if (k.projectile) {
    if (!self) void s.lunge(-dx * 0.3, -dy * 0.3);
    sfx(k.sound === 'slash' ? 'throw' : k.style === 'arrow' || k.style === 'gun' || k.style === 'throw' ? k.sound : 'arcane');
    const kind = k.style === 'arrow' ? 'arrow' : k.style === 'gun' ? 'bullet' : k.style === 'throw' ? 'rock' : 'wave';
    const ends = (targets.length ? targets.map((t) => tileAt(t.x, t.y)) : [center]).slice(0, 4);
    await Promise.all(ends.map((to) => fx.projectile(from, to.clone().add(new THREE.Vector3(0, 0.6, 0)), kind, k.color)));
  } else {
    fx.cast(k, tileAt(e.unit.x, e.unit.y));
    await sleep(200);
  }

  // Impact sound once, effects on every affected unit (and the area's center for spells).
  const hits = e.results.filter((r) => !r.miss);
  if (hits.length || k.style === 'spell') sfx(e.results.some((r) => r.text === 'Critical') ? 'crit' : k.style === 'arrow' || k.style === 'gun' ? 'hit' : k.sound);
  else if (e.results.length) sfx('miss');
  if (k.style === 'spell' && !targets.some((t) => t.x === e.tx && t.y === e.ty)) fx.impact(k, center);
  for (const r of e.results) {
    const at = tileAt(r.target.x, r.target.y);
    if (r.miss) continue;
    fx.impact(r.hp && r.hp > 0 && k.style !== 'drain' ? fxKind('heal') : k, at);
    const sp = sprites.get(r.target.id);
    if (r.hp && r.hp < 0) sp?.flash(0xff6a5a);
    else if (r.hp && r.hp > 0) sp?.flash(0x9fffc0);
    if (r.ko) { setTimeout(() => { sfx('ko'); fx.ko(at); }, 250); }
    if (r.text === 'Critical' || (r.hp && r.hp < 0 && -r.hp >= r.target.maxHp * 0.3)) scene.shake(r.text === 'Critical' ? 0.22 : 0.12);
  }

  const label = e.reaction ? `${e.reaction}! ` : '';
  hud.log(`${label}${e.unit.name} — ${e.ability.name}: ${e.results.map(describe).join('; ') || 'no targets'}`);
  e.results.forEach((r, i) => {
    const d = i * 120;
    if (r.miss) return popupAt(r.target, r.text ?? 'Miss', '#cfd8ff', d);
    if (r.hp) popupAt(r.target, `${Math.abs(r.hp)}`, r.hp < 0 ? (r.text === 'Critical' ? '#ffd34d' : '#ffffff') : '#7dffb0', d);
    else if (r.added?.length) popupAt(r.target, r.added.join(' '), '#ffb86b', d);
    else if (r.text) popupAt(r.target, r.text, '#ffe066', d);
    else if (r.removed?.length) popupAt(r.target, 'Cured', '#7dffb0', d);
    else if (r.mp) popupAt(r.target, `${r.mp} MP`, '#8fb6ff', d);
  });
}

async function advance() {
  mode = 'busy';
  hud.menu(null);
  await flush();
  scene.clearHighlights();
  const u = battle.nextTurn();
  await flush();
  if (!u) return finish();
  hud.showActive(u);
  hud.showTurns(battle.turnOrder(10), battle.units.filter((x) => x.charge));
  if (u.team === 'enemy' || u.guest || uncontrollable(u) || auto) return enemyTurn(u);
  sfx('turn');
  playerMenu();
}

async function enemyTurn(u: Unit) {
  scene.highlight([{ x: u.x, y: u.y }], 'active');
  await sleep(350);
  const plan = planTurn(battle);
  if (plan.move) { battle.move(plan.move.x, plan.move.y); await flush(); }
  if (plan.ability && !battle.outcome) {
    const ab = getAction(plan.ability);
    scene.clearHighlights(); scene.highlight(battle.areaTiles(ab, plan.tx!, plan.ty!), 'attack');
    await sleep(300);
    battle.use(plan.ability, plan.tx!, plan.ty!); await flush();
  }
  if (battle.outcome) return finish();
  battle.wait(plan.face.fx, plan.face.fy);
  await flush();
  if (battle.outcome) return finish();
  advance();
}

// ------------------------------------------------------------ player input
function playerMenu() {
  mode = 'menu';
  targeting = null;
  const u = battle.active!;
  scene.clearHighlights();
  scene.highlight([{ x: u.x, y: u.y }], 'active');
  hud.showActive(u);
  if (battle.locked) return enter('facing');
  const items: hud.MenuItem[] = [
    { label: 'Move', disabled: battle.moved || has(u, 'immobilize'), onClick: () => enter('move') },
    { label: 'Attack', disabled: battle.acted || !!battle.blocked(u, getAction('attack')), onClick: () => startTarget(getAction('attack')) },
  ];
  for (const cmd of battle.commands(u)) items.push({ label: cmd.label, disabled: battle.acted || has(u, 'disable'), onClick: () => (cmd.reckoning ? reckonMenu(cmd) : commandMenu(cmd.label, cmd.abilities)) });
  items.push({ label: 'Wait', onClick: () => enter('facing') });
  hud.menu(items, `${u.name} · ${JOB[u.job].name}`);
}

function commandMenu(label: string, list: ActionAbility[]) {
  const u = battle.active!;
  hud.menu([
    ...list.map((a) => {
      const why = battle.blocked(u, a);
      const sub = [a.mp ? `${battle.mpCost(u, a)}MP` : '', battle.chargeTicks(u, a) ? `CT${battle.chargeTicks(u, a)}` : '', a.item ? `×${battle.pack[a.item] ?? 0}` : ''].filter(Boolean).join(' ');
      return { label: a.name, sub, disabled: !!why, title: why ?? a.desc, onClick: () => startTarget(a) };
    }),
    { label: 'Back', onClick: playerMenu },
  ], label);
}

/** Reckoning: gauge -> factor -> spell, then it resolves at once on every matching unit. */
function reckonMenu(cmd: Command) {
  const u = battle.active!;
  const gauges = Object.keys(GAUGES).filter((g) => u.char.learned.includes(g)) as (keyof typeof GAUGES)[];
  const factors = Object.keys(FACTORS).filter((f) => u.char.learned.includes(f)) as (keyof typeof FACTORS)[];
  hud.menu([...gauges.map((g) => ({ label: GAUGES[g], onClick: () => hud.menu([
    ...factors.map((f) => ({ label: FACTORS[f], onClick: () => hud.menu([
      ...cmd.abilities.map((sp) => ({ label: sp.name, title: sp.desc, onClick: async () => {
        mode = 'busy'; battle.reckon(sp.id, g, f); await flush();
        if (battle.outcome) return finish();
        return battle.moved ? enter('facing') : playerMenu();
      } })),
      { label: 'Back', onClick: () => reckonMenu(cmd) }], `${GAUGES[g]} ÷ ${FACTORS[f]}: choose a spell`) })),
    { label: 'Back', onClick: () => reckonMenu(cmd) }], `${GAUGES[g]}: choose a factor`) })),
    { label: 'Back', onClick: playerMenu }], 'Reckoning: choose a gauge');
}

function startTarget(a: ActionAbility) {
  targeting = a;
  enter('target');
}

function enter(m: Mode) {
  const u = battle.active!;
  mode = m;
  scene.clearHighlights();
  let tiles: Tile[] = [];
  if (m === 'move') tiles = [...battle.moveOptions().dest.values()].filter((t) => t.x !== u.x || t.y !== u.y);
  if (m === 'target') tiles = battle.rangeTiles(u, targeting!);
  if (m === 'facing') tiles = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: u.x + dx, y: u.y + dy }))
    .filter((t) => t.x >= 0 && t.y >= 0 && t.x < map.width && t.y < map.depth);
  selectable = new Set(tiles.map((t) => key(t.x, t.y)));
  scene.highlight(tiles, m === 'move' ? 'move' : m === 'target' ? 'attack' : 'cursor');
  scene.highlight([{ x: u.x, y: u.y }], 'active');
  const title = m === 'facing' ? 'Choose facing (click an adjacent tile)' : m === 'move' ? 'Choose destination' : `${targeting!.name}: choose target`;
  hud.menu(battle.locked ? [] : [{ label: 'Cancel', onClick: playerMenu }], title);
}

async function onClick(t: Tile) {
  const u = battle.active;
  if (!u || !selectable.has(key(t.x, t.y))) return;
  if (mode === 'move') {
    mode = 'busy'; battle.move(t.x, t.y); await flush();
    return battle.acted ? enter('facing') : playerMenu();
  }
  if (mode === 'target') {
    const a = targeting!;
    mode = 'busy';
    if (!battle.use(a.id, t.x, t.y)) return playerMenu();
    await flush();
    if (battle.outcome) return finish();
    hud.showActive(u);
    return battle.moved || battle.locked ? enter('facing') : playerMenu();
  }
  if (mode === 'facing') {
    battle.wait(Math.sign(t.x - u.x), Math.sign(t.y - u.y));
    await flush();
    if (battle.outcome) return finish();
    advance();
  }
}

let lastHover = '';
function hover(t: Tile | null) {
  const hk = t ? key(t.x, t.y) : '';
  if (hk !== lastHover) { lastHover = hk; if (t && selectable.has(hk)) sfx('cursor'); }
  const a = battle?.active;
  const unit = t ? battle.unitAt(t.x, t.y) : undefined;
  if (mode === 'target' && a && targeting && t && selectable.has(key(t.x, t.y))) {
    const hits = battle.affected(a, targeting, t.x, t.y);
    scene.clearHighlights();
    scene.highlight([...selectable].map((k) => { const [x, y] = k.split(',').map(Number); return { x, y }; }), 'attack');
    scene.highlight(battle.areaTiles(targeting, t.x, t.y), 'cursor');
    const shown = unit && hits.includes(unit) ? unit : hits[0];
    const extra = hits.length > 1 ? `<div class="small">${hits.length} units in area${battle.chargeTicks(a, targeting) ? ` · resolves in ${battle.chargeTicks(a, targeting)} ticks` : ''}</div>` : '';
    hud.showTarget(shown ?? null, shown ? battle.preview(a, shown, targeting) : undefined, extra);
    return;
  }
  hud.showTarget(unit && unit !== a ? unit : null);
}

const canvas = scene.renderer.domElement;
canvas.addEventListener('click', (e) => { const t = scene.pick(e.clientX, e.clientY); if (t) onClick(t); });
canvas.addEventListener('mousemove', (e) => {
  const t = scene.pick(e.clientX, e.clientY);
  hover(t);
  canvas.style.cursor = t && selectable.has(key(t.x, t.y)) ? 'pointer' : 'default';
});
canvas.addEventListener('wheel', (e) => scene.zoomBy(e.deltaY > 0 ? 1.1 : 0.9));
window.addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') toggleMute();
  if ((e.key === 'a' || e.key === 'A') && !e.ctrlKey && !e.metaKey && gearTop.style.display === 'none' && battle && !battle.outcome && mode !== 'prep' && mode !== 'over') setAuto(!auto);
  if (e.key === 'q' || e.key === 'Q') scene.rotate(-1);
  if (e.key === 'e' || e.key === 'E') scene.rotate(1);
  if (e.key === 'Escape' && !battle.locked && (mode === 'move' || mode === 'target' || mode === 'facing')) playerMenu();
});
const gearTop = document.getElementById('gearTop')!;
const autoBtn = document.getElementById('auto')!;
function setAuto(on: boolean) {
  auto = on;
  autoBtn.classList.toggle('on', on);
  autoBtn.textContent = on ? 'Auto: on' : 'Auto';
  // Switching on during the player's own turn hands that turn to the AI at once.
  const u = battle?.active;
  if (on && u && u.team === 'player' && !u.guest && !battle.outcome && (mode === 'menu' || mode === 'move' || mode === 'target' || mode === 'facing')) {
    mode = 'busy'; hud.menu(null); scene.clearHighlights();
    void enemyTurn(u);
  }
}
autoBtn.onclick = () => setAuto(!auto);
const muteBtn = document.getElementById('mute')!;
const syncMute = () => muteBtn.classList.toggle('off', settings.muted);
onSettings(syncMute); syncMute();
document.getElementById('gear')!.onclick = openSettings;
document.getElementById('gear2')!.onclick = openSettings;
muteBtn.onclick = toggleMute;
// Browsers allow audio only after a gesture: unlock on the first one.
for (const ev of ['pointerdown', 'keydown'] as const) window.addEventListener(ev, unlockAudio, { capture: true });
// Interface clicks.
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (!b || b.disabled) return;
  sfx(/^(Back|Cancel|Close|Skip|Done)/.test(b.textContent?.trim() ?? '') ? 'cancel' : 'confirm');
}, true);
document.getElementById('rotL')!.onclick = () => scene.rotate(-1);
document.getElementById('rotR')!.onclick = () => scene.rotate(1);

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, scaled(ms / 1000) * 1000));
(window as unknown as { game: unknown }).game = { get battle() { return battle; }, get mode() { return mode; }, get data() { return data; }, get sprites() { return sprites; }, onClick, isActive, planTurn, advance, ABILITY, BATTLE, prepare, world, finish, fx, settings, tileAt: (x: number, y: number) => tileTop(map, x, y), audio: { musicPlaying, audioReady } };
initTips();
void initArt().then(() => title());
