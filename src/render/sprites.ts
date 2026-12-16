import * as THREE from 'three';
import { tileTop, type MapData } from './terrain';
import type { Unit } from '../engine/unit';
import { scaled } from '../game/settings';

/** Draw an original placeholder figure onto a canvas: cloak, head, and a weapon glyph per weapon type. */
function drawFigure(u: Unit): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 96;
  const g = c.getContext('2d')!;
  const team = u.guest ? ['#2f8a5a', '#9ff0c0'] : u.team === 'player' ? ['#2f5fb3', '#8fb6ff'] : u.leader ? ['#6e1f5c', '#ffd27a'] : ['#9e2f27', '#ff9d8a'];
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.beginPath(); g.ellipse(32, 90, 18, 5, 0, 0, Math.PI * 2); g.fill();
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
    this.obj.add(this.sprite, this.arrow, this.barBg, this.bar, this.aura);
    this.place(unit.x, unit.y);
    this.refresh();
  }

  place(x: number, y: number) { this.obj.position.copy(tileTop(this.map, x, y)); }

  refresh(camera?: THREE.Camera) {
    const u = this.unit;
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
    this.obj.visible = !st.airborne;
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
      const a = tileTop(this.map, path[i - 1].x, path[i - 1].y), b = tileTop(this.map, path[i].x, path[i].y);
      await tween(0.16, (t) => {
        this.obj.position.lerpVectors(a, b, t);
        this.obj.position.y += Math.sin(t * Math.PI) * (0.15 + Math.abs(b.y - a.y) * 0.5);
      });
    }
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
