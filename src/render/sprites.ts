import * as THREE from 'three';
import { tileTop, type MapData } from './terrain';
import type { Unit } from '../engine/unit';
import { scaled } from '../game/settings';
import { MONSTER, type FamilyId } from '../data/monsters';
import { loadArt, spriteName } from '../art/assets';

/** Sheet cell for a facing: columns idle/walk A/walk B, rows toward-right, toward-left, away-right, away-left (on screen). */
export function sheetRow(fx: number, fy: number, camera: THREE.Camera): number {
  const f = new THREE.Vector3(); camera.getWorldDirection(f);
  const depth = fx * f.x + fy * f.z;           // > 0: facing away from the camera
  const right = fx * -f.z + fy * f.x;          // > 0: facing screen-right
  return (depth > 0 ? 2 : 0) + (right > 0 ? 0 : 1);
}

/** Body colors per family, by tier (1..3). */
const MONSTER_HUE: Record<FamilyId, string[]> = {
  strider: ['#e8c64a', '#3a3550', '#c8402e'], gremlin: ['#6f9a4a', '#3d4a3a', '#8a6a2a'], cinder: ['#ff8a3a', '#d0452a', '#ffd04a'],
  prowler: ['#b0502e', '#5a4a7a', '#7a1f2a'], ossuar: ['#e4dccb', '#b8b0a0', '#d8c890'], gazer: ['#8a6ab0', '#4a3a6a', '#6a8a3a'],
  bloatroot: ['#6a8a3a', '#7a5a8a', '#4a6a2a'], wyrm: ['#b0503a', '#6ab0d8', '#d8c040'],
};

/** Original placeholder silhouettes for each monster family; a collar in team colors tells sides apart. */
function drawMonster(g: CanvasRenderingContext2D, u: Unit, team: string[]) {
  const m = MONSTER[u.job];
  const body = MONSTER_HUE[m.family][m.tier - 1];
  const eye = (x: number, y: number, r = 3) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(x + 0.8, y, r / 2, 0, Math.PI * 2); g.fill(); };
  const blob = (x: number, y: number, rx: number, ry: number) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
  g.fillStyle = body;
  switch (m.family) {
    case 'strider': // tall running bird
      g.strokeStyle = '#c89a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(26, 88); g.lineTo(28, 66); g.moveTo(38, 88); g.lineTo(36, 66); g.stroke();
      blob(32, 58, 16, 12); g.fillRect(36, 26, 8, 30); blob(42, 24, 9, 8);
      g.fillStyle = '#f0a020'; g.beginPath(); g.moveTo(49, 22); g.lineTo(60, 26); g.lineTo(49, 28); g.fill(); eye(43, 21); break;
    case 'gremlin': // squat, long arms
      blob(32, 68, 15, 16); blob(32, 44, 12, 11); g.fillRect(14, 60, 6, 22); g.fillRect(44, 60, 6, 22);
      g.beginPath(); g.moveTo(21, 40); g.lineTo(12, 30); g.lineTo(24, 36); g.moveTo(43, 40); g.lineTo(52, 30); g.lineTo(40, 36); g.fill(); eye(28, 44, 2.5); eye(36, 44, 2.5); break;
    case 'cinder': // floating ember with a mouth
      g.globalAlpha = 0.35; g.fillStyle = '#ffe08a'; blob(32, 50, 22, 22); g.globalAlpha = 1; g.fillStyle = body; blob(32, 50, 17, 17);
      eye(26, 45); eye(38, 45); g.fillStyle = '#3a1205'; g.beginPath(); g.arc(32, 55, 7, 0, Math.PI); g.fill(); break;
    case 'prowler': // low four-legged cat
      blob(32, 66, 20, 10); g.fillRect(16, 68, 5, 20); g.fillRect(42, 68, 5, 20); blob(50, 56, 9, 8);
      g.beginPath(); g.moveTo(45, 50); g.lineTo(47, 42); g.lineTo(51, 49); g.moveTo(52, 49); g.lineTo(56, 42); g.lineTo(57, 51); g.fill();
      g.strokeStyle = body; g.lineWidth = 4; g.beginPath(); g.moveTo(12, 64); g.quadraticCurveTo(4, 48, 12, 40); g.stroke(); eye(53, 55, 2.5); break;
    case 'ossuar': // skeleton
      g.strokeStyle = body; g.lineWidth = 4; g.beginPath(); g.moveTo(32, 40); g.lineTo(32, 66); g.moveTo(32, 66); g.lineTo(24, 88); g.moveTo(32, 66); g.lineTo(40, 88);
      g.moveTo(20, 48); g.lineTo(44, 48); g.moveTo(22, 55); g.lineTo(42, 55); g.moveTo(20, 48); g.lineTo(16, 66); g.moveTo(44, 48); g.lineTo(50, 66); g.stroke();
      blob(32, 28, 10, 11); g.fillStyle = '#111'; blob(28, 28, 3, 3.5); blob(36, 28, 3, 3.5); break;
    case 'gazer': // winged eye
      g.beginPath(); g.moveTo(32, 48); g.lineTo(6, 30); g.lineTo(12, 54); g.closePath(); g.moveTo(32, 48); g.lineTo(58, 30); g.lineTo(52, 54); g.closePath(); g.fill();
      blob(32, 48, 14, 14); eye(32, 46, 7); break;
    case 'bloatroot': // bulbous plant with tendrils
      g.strokeStyle = body; g.lineWidth = 4; g.beginPath();
      for (const dx of [-14, -6, 6, 14]) { g.moveTo(32 + dx / 2, 74); g.quadraticCurveTo(32 + dx * 1.6, 80, 32 + dx * 1.3, 90); } g.stroke();
      blob(32, 58, 20, 18); g.fillStyle = '#e0607a'; blob(32, 62, 9, 5); eye(24, 50, 2.5); eye(40, 50, 2.5); break;
    case 'wyrm': // dragon
      blob(30, 66, 18, 13); g.fillRect(16, 70, 6, 18); g.fillRect(38, 70, 6, 18); g.fillRect(40, 36, 8, 28); blob(48, 34, 11, 8);
      g.beginPath(); g.moveTo(22, 58); g.lineTo(6, 36); g.lineTo(30, 52); g.fill();
      g.strokeStyle = body; g.lineWidth = 5; g.beginPath(); g.moveTo(14, 70); g.quadraticCurveTo(2, 76, 6, 88); g.stroke(); eye(50, 32, 2.5); break;
  }
  // collar in team colors
  g.fillStyle = team[0]; g.fillRect(4, 4, 14, 6); g.fillStyle = team[1]; g.fillRect(4, 10, 14, 2);
}

/** Draw an original placeholder figure onto a canvas: cloak, head, and a weapon glyph per weapon type. */
function drawFigure(u: Unit): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 96;
  const g = c.getContext('2d')!;
  const team = u.guest ? ['#2f8a5a', '#9ff0c0'] : u.team === 'player' ? ['#2f5fb3', '#8fb6ff'] : u.leader ? ['#6e1f5c', '#ffd27a'] : ['#9e2f27', '#ff9d8a'];
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.beginPath(); g.ellipse(32, 90, 18, 5, 0, 0, Math.PI * 2); g.fill();
  if (MONSTER[u.job]) { drawMonster(g, u, team); return c; }
  // cloak
  g.fillStyle = team[0];
  g.beginPath(); g.moveTo(14, 88); g.lineTo(20, 40); g.lineTo(44, 40); g.lineTo(50, 88); g.closePath(); g.fill();
  g.fillStyle = team[1]; g.fillRect(22, 44, 20, 6);
  // head
  g.fillStyle = '#f1d2b0'; g.beginPath(); g.arc(32, 30, 11, 0, Math.PI * 2); g.fill();
  g.fillStyle = u.gender === 'female' ? '#7a3e1d' : '#3b2a1e';
  g.beginPath(); g.arc(32, 26, 11, Math.PI, 0); g.fill();
  // weapon glyph
  g.strokeStyle = '#d9d9e0'; g.lineWidth = 3;
  const t = u.weapon.type;
  g.beginPath();
  if (t === 'bow' || t === 'crossbow') { g.arc(52, 56, 16, -1.2, 1.2); g.moveTo(58, 41); g.lineTo(58, 71); }
  else if (t === 'knuckle' || t === 'unarmed') { g.fillStyle = '#d9d9e0'; g.fillRect(48, 54, 8, 8); }
  else if (t === 'staff' || t === 'rod') { g.moveTo(54, 30); g.lineTo(54, 86); }
  else { g.moveTo(50, 70); g.lineTo(60, 32); }
  g.stroke();
  return c;
}

export class UnitSprite {
  readonly obj = new THREE.Group();
  private sprite: THREE.Sprite;
  private arrow: THREE.Mesh;
  private bar: THREE.Mesh;
  private barBg: THREE.Mesh;
  private aura: THREE.Mesh;
  private crystalMesh: THREE.Mesh | null = null;
  private fall = 0;
  private flashColor = 0;
  private flashUntil = 0;
  /** Generated sprite sheet (3 columns x 4 rows), when one exists for this unit. */
  private sheet: THREE.Texture | null = null;
  private frame = 0;

  constructor(readonly unit: Unit, private map: MapData) {
    const tex = new THREE.CanvasTexture(drawFigure(unit));
    tex.magFilter = THREE.NearestFilter;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex }));
    this.sprite.scale.set(0.85, 1.275, 1);
    this.sprite.position.y = 0.62;
    const arrowGeo = new THREE.ConeGeometry(0.14, 0.32, 3).rotateX(Math.PI / 2);
    this.arrow = new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({ color: unit.guest ? 0x9ff0c0 : unit.team === 'player' ? 0x8fb6ff : 0xff9d8a }));
    this.arrow.position.y = 0.04;
    this.barBg = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.08), new THREE.MeshBasicMaterial({ color: 0x222222, depthTest: false }));
    this.bar = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.08), new THREE.MeshBasicMaterial({ color: 0x5ee07a, depthTest: false }));
    this.barBg.renderOrder = 10; this.bar.renderOrder = 11;
    // Charging aura: a glowing ring under units readying a spell or performance.
    this.aura = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.44, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xd8a8ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.aura.position.y = 0.03;
    // A team-colored ring under the feet tells sides apart on generated art (the procedural figure colors its cloak).
    const teamColor = unit.guest ? 0x9ff0c0 : unit.team === 'player' ? 0x6fa0ff : unit.leader ? 0xd9a8ff : 0xff7a66;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.4, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: teamColor, transparent: true, opacity: 0.8, depthWrite: false }));
    ring.position.y = 0.025;
    this.obj.add(ring);
    this.obj.add(this.sprite, this.arrow, this.barBg, this.bar, this.aura);
    this.place(unit.x, unit.y);
    this.refresh();
    const name = spriteName(unit);
    if (name) void loadArt('sprites', name).then((img) => {
      if (!img) return;
      const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
      t.magFilter = THREE.LinearFilter; t.repeat.set(1 / 3, 1 / 4);
      this.sheet = t;
      this.sprite.material.map = t; this.sprite.material.needsUpdate = true;
      const cellAspect = (img.width / 3) / (img.height / 4);
      this.sprite.scale.set(1.3 * cellAspect, 1.3, 1);
    });
  }

  place(x: number, y: number) { this.obj.position.copy(tileTop(this.map, x, y)); }

  refresh(camera?: THREE.Camera) {
    const u = this.unit;
    if (this.sheet && camera) {
      const row = sheetRow(u.fx, u.fy, camera);
      this.sheet.offset.set(this.frame / 3, 1 - (row + 1) / 4);
    }
    this.arrow.position.x = u.fx * 0.38; this.arrow.position.z = u.fy * 0.38;
    this.arrow.rotation.y = Math.atan2(u.fx, u.fy);
    const ratio = u.hp / u.maxHp;
    this.bar.scale.x = Math.max(0.001, ratio);
    (this.bar.material as THREE.MeshBasicMaterial).color.set(ratio > 0.5 ? 0x5ee07a : ratio > 0.2 ? 0xffd34d : 0xff5a4a);
    for (const m of [this.bar, this.barBg]) {
      m.position.y = 1.4;
      if (camera) m.quaternion.copy(camera.quaternion);
    }
    this.bar.position.x = 0;
    const down = u.deathCount !== null;
    // Fall over (and get back up) smoothly rather than snapping.
    this.fall += ((down ? 1 : 0) - this.fall) * 0.18;
    this.sprite.material.rotation = this.fall * Math.PI / 2;
    this.sprite.position.y = 0.62 - this.fall * 0.32;
    this.sprite.material.transparent = true;
    this.sprite.material.opacity = 1;
    const st = u.statuses;
    const now = performance.now();
    const tint = now < this.flashUntil ? this.flashColor : st.petrify ? 0x8a8a8a : st.frog ? 0x7fd67f : st.stop ? 0x9db7ff : st.charm ? 0xff9de0 : st.sleep ? 0xb0b0d0 : 0xffffff;
    this.sprite.material.color.set(tint);
    this.sprite.position.y += st.float ? 0.25 + Math.sin(now / 400) * 0.05 : 0;
    this.obj.visible = !st.airborne && !u.poached;
    this.arrow.visible = !down && !u.crystal;
    this.bar.visible = this.barBg.visible = !u.crystal;
    this.sprite.visible = !u.crystal;
    this.aura.visible = !!u.charge && !down;
    if (this.aura.visible) {
      const k = 0.85 + 0.15 * Math.sin(now / 150);
      this.aura.scale.setScalar(k);
      (this.aura.material as THREE.MeshBasicMaterial).color.set(st.performing ? 0xffd27a : 0xd8a8ff);
      (this.aura.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.3 * Math.sin(now / 150);
    }
    if (u.crystal && !this.crystalMesh) {
      // KO'd too long: a crystal remains on the tile.
      this.crystalMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.25).scale(1, 1.7, 1),
        new THREE.MeshLambertMaterial({ color: 0x8fe8ff, emissive: 0x3a8aa8, transparent: true, opacity: 0.85 }));
      this.crystalMesh.position.y = 0.5;
      this.obj.add(this.crystalMesh);
    }
    if (this.crystalMesh) { this.crystalMesh.rotation.y = now / 900; this.crystalMesh.position.y = 0.5 + Math.sin(now / 500) * 0.05; }
  }

  /** Tint the figure briefly (red when hurt, green when healed). */
  flash(color: number, seconds = 0.22) { this.flashColor = color; this.flashUntil = performance.now() + scaled(seconds) * 1000; }

  /** Walk along a path of tiles, hopping between heights. */
  async walk(path: { x: number; y: number }[], onStep?: () => void) {
    for (let i = 1; i < path.length; i++) {
      onStep?.();
      this.frame = i % 2 ? 1 : 2;
      const a = tileTop(this.map, path[i - 1].x, path[i - 1].y), b = tileTop(this.map, path[i].x, path[i].y);
      await tween(0.16, (t) => {
        this.obj.position.lerpVectors(a, b, t);
        this.obj.position.y += Math.sin(t * Math.PI) * (0.15 + Math.abs(b.y - a.y) * 0.5);
      });
    }
    this.frame = 0;
  }

  async lunge(dx: number, dy: number) {
    const base = this.obj.position.clone();
    await tween(0.18, (t) => { const k = Math.sin(t * Math.PI) * 0.3; this.obj.position.set(base.x + dx * k, base.y, base.z + dy * k); });
    this.obj.position.copy(base);
  }
}

export function tween(seconds: number, fn: (t: number) => void): Promise<void> {
  const ms = scaled(seconds) * 1000;
  return new Promise((res) => {
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      fn(t);
      if (t < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  });
}
