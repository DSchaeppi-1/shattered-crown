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
import { hireCost, hireRecruit, partyLevel, patrolBattle, storyBattle, storyCharacter, type BattleSetup } from './data/roster';
import { BATTLE, BATTLES, CHAPTERS, LOCATION, type StoryBattle } from './data/story';
import { openWorld } from './ui/world';
import { openFormation } from './ui/formation';
import { playScene } from './ui/dialogue';
import { Rng } from './engine/rng';
import { ABILITY, type ActionAbility } from './data/abilities';
import { JOB } from './data/jobs';
import { load, save, reset, hasSave, type SaveData } from './game/save';
import { openParty } from './ui/party';
import { openShop } from './ui/shop';
import { ITEM_NAME } from './data/items';
import * as hud from './ui/hud';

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
const anims: Promise<void>[] = [];

scene.onTick(() => { for (const s of sprites.values()) s.refresh(scene.camera); });

// ------------------------------------------------------------ flow
function clearField() {
  mode = 'prep';
  hud.menu(null); hud.hideBanner(); hud.clearLog();
  hud.showActive(null); hud.showTarget(null);
  for (const s of sprites.values()) scene.scene.remove(s.obj);
  sprites = new Map();
  scene.clearHighlights();
}

function title() {
  clearField();
  const buttons = [
    ...(hasSave() ? [{ label: 'Continue', onClick: () => { hud.hideBanner(); data = load(); world(); } }] : []),
    { label: 'New game', onClick: () => { if (!hasSave() || confirm('Start a new game? Your current save will be replaced.')) { hud.hideBanner(); data = reset(); world(); } } },
  ];
  hud.banner('Shattered Crown', buttons, 'An original tactics tale of the Marrow Valley.');
}

function world() {
  clearField();
  openWorld(data, {
    story: (def) => prepare(def, false),
    patrol: (loc) => prepare(patrolDef(loc), true),
    travel,
    shop: () => openShop(data, world, () => save(data)),
    hire,
    hireLabel: () => `Hiring hall (${hireCost(partyLevel(data.company))} coin)`,
    company: () => openParty(data, world, () => save(data)),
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
    const opens = BATTLES.find((b) => b.chapter === def.chapter) === def;
    await playScene(def.intro, opens ? CHAPTERS[def.chapter] : def.title);
  }
  hud.banner(patrol ? `Patrol: ${LOCATION[def.location].name}` : def.title, [{ label: 'Begin battle', onClick: () => { hud.hideBanner(); hud.log(goal); advance(); } }], goal);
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
  if (battle.outcome === 'victory') {
    data.battlesWon++;
    const { gil, items, recruits } = battle.loot;
    const bonus = patrol ? 150 + 40 * partyLevel(data.company) : def.reward.gil;
    const gained = [...items, ...(patrol ? [] : def.reward.items)];
    data.gil += gil + bonus;
    for (const id of gained) data.pack[id] = (data.pack[id] ?? 0) + 1;
    for (const c of recruits) if (!data.company.includes(c)) { c.id = `c${Date.now().toString(36)}${data.company.length}`; data.company.push(c); }
    const joined: string[] = recruits.map((r) => r.name);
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
    const spoils = `Spoils: ${gil + bonus} coin${gained.length ? `, ${gained.map(ITEM_NAME).join(', ')}` : ''}${joined.length ? `. ${joined.join(', ')} joined the company` : ''}.`;
    hud.log(spoils);
    hud.banner('Victory', [{ label: 'Continue', onClick: async () => { hud.hideBanner(); if (!patrol) await playScene(def.outro, def.title); world(); } }], spoils);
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
    case 'move': anims.push(sprites.get(e.unit.id)!.walk(e.path)); break;
    case 'charge': hud.log(`${e.unit.name} begins ${e.ability.name} (${battle.chargeTicks(e.unit, e.ability)} ticks).`); break;
    case 'action': {
      const s = sprites.get(e.unit.id)!;
      const physical = e.ability.effects.some((x) => x.kind === 'physical');
      const anim = physical && (e.tx !== e.unit.x || e.ty !== e.unit.y) ? s.lunge(Math.sign(e.tx - e.unit.x), Math.sign(e.ty - e.unit.y)) : Promise.resolve();
      anims.push(anim.then(() => {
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
      }).then(() => sleep(350)));
      break;
    }
    case 'status': hud.log(`${e.unit.name}: ${e.text}${e.hp ? ` (${e.hp > 0 ? '+' : ''}${e.hp})` : ''}`); popupAt(e.unit, e.hp ? `${Math.abs(e.hp)}` : e.text, e.hp && e.hp > 0 ? '#7dffb0' : '#ffb86b'); break;
    case 'levelUp': hud.log(`${e.unit.name} reached level ${e.unit.level}!`); popupAt(e.unit, 'Level up', '#7dffb0', 400); break;
    case 'crystal': hud.log(`${e.unit.name} has crystallized.`); break;
    case 'turn': case 'end': break;
  }
}

async function flush() { while (anims.length) await anims.shift(); }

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
  if (u.team === 'enemy' || u.guest || uncontrollable(u)) return enemyTurn(u);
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

function hover(t: Tile | null) {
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
  if (e.key === 'q' || e.key === 'Q') scene.rotate(-1);
  if (e.key === 'e' || e.key === 'E') scene.rotate(1);
  if (e.key === 'Escape' && !battle.locked && (mode === 'move' || mode === 'target' || mode === 'facing')) playerMenu();
});
document.getElementById('rotL')!.onclick = () => scene.rotate(-1);
document.getElementById('rotR')!.onclick = () => scene.rotate(1);

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
(window as unknown as { game: unknown }).game = { get battle() { return battle; }, get mode() { return mode; }, get data() { return data; }, onClick, isActive, planTurn, advance, ABILITY, BATTLE, prepare, world, finish };
title();
