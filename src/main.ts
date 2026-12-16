import * as THREE from 'three';
import mapJson from './data/maps/proving-grounds.json';
import { type MapData } from './render/terrain';
import { BattleScene } from './render/scene';
import { UnitSprite } from './render/sprites';
import { Battle, type BattleEvent } from './engine/battle';
import { planTurn } from './engine/ai';
import { key, type Tile } from './engine/grid';
import { isActive, type Unit } from './engine/unit';
import { prologueUnits } from './data/roster';
import * as hud from './ui/hud';

type Mode = 'busy' | 'menu' | 'move' | 'attack' | 'facing' | 'over';

const map = mapJson as MapData;
const scene = new BattleScene(map, document.getElementById('view')!);
let battle: Battle;
let sprites = new Map<number, UnitSprite>();
let mode: Mode = 'busy';
let selectable = new Set<string>();
const anims: Promise<void>[] = [];

scene.onTick(() => { for (const s of sprites.values()) s.refresh(scene.camera); });

function start() {
  for (const s of sprites.values()) scene.scene.remove(s.obj);
  sprites = new Map();
  battle = new Battle(map, prologueUnits());
  for (const u of battle.units) {
    const s = new UnitSprite(u, map);
    sprites.set(u.id, s);
    scene.scene.add(s.obj);
  }
  battle.on(onEvent);
  hud.hideBanner();
  hud.log('Ashfall Proving Grounds — rout the brigands!');
  advance();
}

function popupAt(u: Unit, text: string, color: string) {
  const s = sprites.get(u.id)!;
  const p = scene.toScreen(s.obj.position.clone().add(new THREE.Vector3(0, 1.5, 0)));
  hud.popup(text, p.x, p.y, color);
}

function onEvent(e: BattleEvent) {
  switch (e.type) {
    case 'move': anims.push(sprites.get(e.unit.id)!.walk(e.path)); break;
    case 'attack': {
      const s = sprites.get(e.unit.id)!;
      anims.push(s.lunge(e.target.x - e.unit.x, e.target.y - e.unit.y).then(() => {
        if (!e.hit) { popupAt(e.target, 'Miss', '#cfd8ff'); hud.log(`${e.unit.name} attacks ${e.target.name} — miss.`); return; }
        popupAt(e.target, `${e.damage}${e.critical ? '!' : ''}`, e.critical ? '#ffd34d' : '#ffffff');
        hud.log(`${e.unit.name} hits ${e.target.name} for ${e.damage}${e.critical ? ' (critical)' : ''}.${e.ko ? ` ${e.target.name} falls!` : ''}`);
      }));
      break;
    }
    case 'levelUp': hud.log(`${e.unit.name} reached level ${e.unit.level}!`); popupAt(e.unit, 'Level up', '#7dffb0'); break;
    case 'crystal': hud.log(`${e.unit.name} has crystallized.`); break;
    case 'end': break;
  }
}

async function flush() { while (anims.length) await anims.shift(); }

async function advance() {
  mode = 'busy';
  hud.menu(null);
  await flush();
  scene.clearHighlights();
  const u = battle.nextTurn();
  if (!u) return finish();
  hud.showActive(u);
  hud.showTurns(battle.turnOrder(10));
  if (u.team === 'enemy') return enemyTurn(u);
  playerMenu();
}

function finish() {
  mode = 'over';
  hud.menu(null);
  hud.banner(battle.outcome === 'victory' ? 'Victory' : 'Defeat', { label: 'Fight again', onClick: start });
}

async function enemyTurn(u: Unit) {
  scene.highlight([{ x: u.x, y: u.y }], 'active');
  await sleep(400);
  const plan = planTurn(battle);
  if (plan.move) { battle.move(plan.move.x, plan.move.y); await flush(); }
  if (plan.target && !battle.outcome) { battle.attack(plan.target); await flush(); await sleep(250); }
  if (battle.outcome) return finish();
  battle.wait(plan.face.fx, plan.face.fy);
  advance();
}

function playerMenu() {
  mode = 'menu';
  const u = battle.active!;
  scene.clearHighlights();
  scene.highlight([{ x: u.x, y: u.y }], 'active');
  hud.showActive(u);
  hud.menu([
    { label: 'Move', disabled: battle.moved, onClick: () => enter('move') },
    { label: 'Attack', disabled: battle.acted, onClick: () => enter('attack') },
    { label: 'Wait', onClick: () => enter('facing') },
  ], u.name);
}

function enter(m: Mode) {
  const u = battle.active!;
  mode = m;
  scene.clearHighlights();
  let tiles: Tile[] = [];
  if (m === 'move') tiles = [...battle.moveOptions().dest.values()].filter((t) => t.x !== u.x || t.y !== u.y);
  if (m === 'attack') tiles = battle.attackOptions();
  if (m === 'facing') tiles = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: u.x + dx, y: u.y + dy }))
    .filter((t) => t.x >= 0 && t.y >= 0 && t.x < map.width && t.y < map.depth);
  selectable = new Set(tiles.map((t) => key(t.x, t.y)));
  scene.highlight(tiles, m === 'move' ? 'move' : m === 'attack' ? 'attack' : 'cursor');
  scene.highlight([{ x: u.x, y: u.y }], 'active');
  hud.menu([{ label: 'Cancel', onClick: playerMenu }], m === 'facing' ? 'Choose facing' : m === 'move' ? 'Choose destination' : 'Choose target');
}

async function onClick(t: Tile) {
  const u = battle.active;
  if (!u || !selectable.has(key(t.x, t.y))) return;
  if (mode === 'move') {
    mode = 'busy'; battle.move(t.x, t.y); await flush();
    return battle.acted ? enter('facing') : playerMenu();
  }
  if (mode === 'attack') {
    const target = battle.unitAt(t.x, t.y);
    if (!target || !isActive(target)) return;
    mode = 'busy'; battle.attack(target); await flush();
    if (battle.outcome) return finish();
    return battle.moved ? enter('facing') : playerMenu();
  }
  if (mode === 'facing') {
    battle.wait(Math.sign(t.x - u.x), Math.sign(t.y - u.y));
    advance();
  }
}

const canvas = scene.renderer.domElement;
canvas.addEventListener('click', (e) => { const t = scene.pick(e.clientX, e.clientY); if (t) onClick(t); });
canvas.addEventListener('mousemove', (e) => {
  const t = scene.pick(e.clientX, e.clientY);
  const target = t ? battle.unitAt(t.x, t.y) : undefined;
  const a = battle.active;
  const showPreview = mode === 'attack' && target && a && selectable.has(key(t!.x, t!.y)) && isActive(target);
  hud.showTarget(target && target !== a ? target : null, showPreview ? battle.preview(a!, target!) : undefined);
  canvas.style.cursor = t && selectable.has(key(t.x, t.y)) ? 'pointer' : 'default';
});
canvas.addEventListener('wheel', (e) => scene.zoomBy(e.deltaY > 0 ? 1.1 : 0.9));
window.addEventListener('keydown', (e) => {
  if (e.key === 'q' || e.key === 'Q') scene.rotate(-1);
  if (e.key === 'e' || e.key === 'E') scene.rotate(1);
  if (e.key === 'Escape' && (mode === 'move' || mode === 'attack' || mode === 'facing')) playerMenu();
});
document.getElementById('rotL')!.onclick = () => scene.rotate(-1);
document.getElementById('rotR')!.onclick = () => scene.rotate(1);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
(window as unknown as { game: unknown }).game = { get battle() { return battle; }, get mode() { return mode; }, onClick };
start();
