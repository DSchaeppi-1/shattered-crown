import * as THREE from 'three';
import mapJson from './data/maps/proving-grounds.json';
import { type MapData } from './render/terrain';
import { BattleScene } from './render/scene';
import { UnitSprite } from './render/sprites';
import { Battle, FACTORS, GAUGES, getAction, type BattleEvent, type Command, type Outcome } from './engine/battle';
import { planTurn } from './engine/ai';
import { key, type Tile } from './engine/grid';
import { has, isActive, uncontrollable, type Unit } from './engine/unit';
import { battleUnits } from './data/roster';
import { ABILITY, type ActionAbility } from './data/abilities';
import { JOB } from './data/jobs';
import { load, save, reset, type SaveData } from './game/save';
import { openParty } from './ui/party';
import { openShop } from './ui/shop';
import { ITEM_NAME } from './data/items';
import * as hud from './ui/hud';

type Mode = 'busy' | 'menu' | 'move' | 'target' | 'facing' | 'over' | 'prep';

const map = mapJson as MapData;
const scene = new BattleScene(map, document.getElementById('view')!);
let data: SaveData = load();
let battle: Battle;
let sprites = new Map<number, UnitSprite>();
let mode: Mode = 'prep';
let selectable = new Set<string>();
let targeting: ActionAbility | null = null;
const anims: Promise<void>[] = [];

scene.onTick(() => { for (const s of sprites.values()) s.refresh(scene.camera); });

// ------------------------------------------------------------ flow
function prep() {
  mode = 'prep';
  hud.menu(null);
  hud.showActive(null); hud.showTarget(null);
  setupBattle();
  hud.banner('Ashfall Proving Grounds', [
    { label: 'Begin battle', onClick: () => { hud.hideBanner(); hud.log('Rout the brigands!'); advance(); } },
    { label: 'Company', onClick: () => { hud.hideBanner(); openParty(data, prep, () => save(data)); } },
    { label: 'Outfitter', onClick: () => { hud.hideBanner(); openShop(data, prep, () => save(data)); } },
    { label: 'New game', onClick: () => { if (confirm('Start over with a new company?')) { data = reset(); prep(); } } },
  ]);
}

function setupBattle() {
  for (const s of sprites.values()) scene.scene.remove(s.obj);
  sprites = new Map();
  battle = new Battle(map, battleUnits(data.company, Date.now()), data.pack, Date.now());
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
  if (battle.outcome === 'victory') {
    data.battlesWon++;
    const { gil, items, recruits } = battle.loot;
    data.gil += gil;
    for (const id of items) data.pack[id] = (data.pack[id] ?? 0) + 1;
    for (const c of recruits) if (!data.company.includes(c)) { c.id = `c${Date.now().toString(36)}${data.company.length}`; data.company.push(c); }
    hud.log(`Spoils: ${gil} coin${items.length ? `, ${items.map(ITEM_NAME).join(', ')}` : ''}${recruits.length ? `; ${recruits.map((r) => r.name).join(', ')} joined the company` : ''}.`);
  }
  save(data);
  hud.banner(battle.outcome === 'victory' ? 'Victory' : 'Defeat', [
    { label: 'Company', onClick: () => { hud.hideBanner(); openParty(data, prep, () => save(data)); } },
    { label: 'Fight again', onClick: prep },
  ]);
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
  if (u.team === 'enemy' || uncontrollable(u)) return enemyTurn(u);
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
(window as unknown as { game: unknown }).game = { get battle() { return battle; }, get mode() { return mode; }, get data() { return data; }, onClick, isActive, planTurn, advance, ABILITY };
prep();
