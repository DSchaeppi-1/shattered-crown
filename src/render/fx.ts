/**
 * Battle visual effects: particles, slashes, rings, pillars, lightning,
 * shards and projectiles, all procedural (no image assets). Lifetimes run
 * on scene ticks scaled by the battle speed setting.
 */
import * as THREE from 'three';
import type { BattleScene } from './scene';
import type { FxKind } from './fxkind';
import { settings } from '../game/settings';

interface Live { update(dt: number): boolean; dispose(): void }

let glowTex: THREE.Texture | null = null;
function glow(): THREE.Texture {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.25, 'rgba(255,255,255,0.8)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return (glowTex = new THREE.CanvasTexture(c));
}
let arcTex: THREE.Texture | null = null;
function arc(): THREE.Texture {
  if (arcTex) return arcTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.strokeStyle = 'white'; g.lineCap = 'round';
  for (let i = 0; i < 6; i++) { g.globalAlpha = 1 - i * 0.15; g.lineWidth = 10 - i * 1.5; g.beginPath(); g.arc(64, 64, 44 - i * 2, -2.4, 0.5); g.stroke(); }
  return (arcTex = new THREE.CanvasTexture(c));
}

const additive = (color: number, map?: THREE.Texture, opacity = 1) =>
  new THREE.SpriteMaterial({ map: map ?? glow(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export class Effects {
  private live: Live[] = [];
  readonly group = new THREE.Group();

  constructor(private scene: BattleScene) {
    scene.scene.add(this.group);
    scene.onTick((dt) => this.update(dt * settings.speed));
  }

  private update(dt: number) {
    this.live = this.live.filter((l) => { const alive = l.update(dt); if (!alive) l.dispose(); return alive; });
  }

  clear() { for (const l of this.live) l.dispose(); this.live = []; }
  get busy() { return this.live.length > 0; }

  private add(obj: THREE.Object3D, update: (t: number, dt: number) => void, life: number) {
    let age = 0;
    this.group.add(obj);
    this.live.push({
      update: (dt) => { age += dt; update(Math.min(1, age / life), dt); return age < life; },
      dispose: () => {
        this.group.remove(obj);
        obj.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); const mat = m.material as THREE.Material | undefined; mat?.dispose(); });
      },
    });
  }

  // ---------------------------------------------------------- primitives
  /** Glowing particles flying out from a point. */
  burst(pos: THREE.Vector3, color: number, o: { n?: number; speed?: number; life?: number; gravity?: number; size?: number; up?: number; spread?: number } = {}) {
    const n = o.n ?? 16;
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(additive(color));
      const size = (o.size ?? 0.18) * rand(0.6, 1.3);
      s.scale.setScalar(size);
      s.position.copy(pos).add(new THREE.Vector3(rand(-1, 1), rand(0, 1), rand(-1, 1)).multiplyScalar(o.spread ?? 0.15));
      const v = new THREE.Vector3(rand(-1, 1), rand(0.2, 1) + (o.up ?? 0), rand(-1, 1)).normalize().multiplyScalar((o.speed ?? 1.6) * rand(0.5, 1.2));
      const life = (o.life ?? 0.6) * rand(0.7, 1.2);
      this.add(s, (t, dt) => {
        s.position.addScaledVector(v, dt);
        v.y -= (o.gravity ?? 2) * dt;
        s.material.opacity = 1 - t;
        s.scale.setScalar(size * (1 - t * 0.5));
      }, life);
    }
  }

  /** A single flash of light. */
  flash(pos: THREE.Vector3, color: number, size = 1.4, life = 0.3) {
    const s = new THREE.Sprite(additive(color));
    s.position.copy(pos);
    this.add(s, (t) => { s.scale.setScalar(size * (0.5 + t)); s.material.opacity = 1 - t; }, life);
  }

  /** A crescent sweep (sword slash). */
  slash(pos: THREE.Vector3, color: number) {
    const s = new THREE.Sprite(additive(color, arc()));
    s.position.copy(pos);
    s.material.rotation = rand(0, Math.PI * 2);
    this.add(s, (t) => { s.scale.setScalar(0.7 + t * 0.6); s.material.opacity = 1 - t * t; s.material.rotation += 0.15; }, 0.28);
  }

  /** An expanding ring on the ground. */
  ring(pos: THREE.Vector3, color: number, o: { from?: number; to?: number; life?: number } = {}) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.48, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.copy(pos).add(new THREE.Vector3(0, 0.03, 0));
    const from = o.from ?? 0.3, to = o.to ?? 1.4;
    this.add(m, (t) => { m.scale.setScalar(from + (to - from) * t); (m.material as THREE.MeshBasicMaterial).opacity = 1 - t; }, o.life ?? 0.5);
  }

  /** A column of light. */
  pillar(pos: THREE.Vector3, color: number, life = 0.7, radius = 0.3) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.2, 1, 20, 1, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.copy(pos);
    this.add(m, (t) => {
      const h = 0.2 + Math.min(1, t * 3) * 3.5;
      m.scale.set(1 - t * 0.5, h, 1 - t * 0.5);
      m.position.y = pos.y + h / 2;
      (m.material as THREE.MeshBasicMaterial).opacity = (t < 0.3 ? 0.32 : 0.32 * (1 - (t - 0.3) / 0.7));
    }, life);
  }

  /** A jagged bolt from the sky. */
  lightning(pos: THREE.Vector3, color: number) {
    const geo = new THREE.BufferGeometry();
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true }));
    const jag = () => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 10; i++) pts.push(new THREE.Vector3(pos.x + (i && i < 10 ? rand(-0.25, 0.25) : 0), pos.y + 6 - i * 0.6, pos.z + (i && i < 10 ? rand(-0.25, 0.25) : 0)));
      geo.setFromPoints(pts);
    };
    jag();
    let next = 0.08;
    this.add(line, (t) => { if (t > next) { jag(); next += 0.25; } (line.material as THREE.LineBasicMaterial).opacity = 1 - t; }, 0.35);
    this.flash(pos.clone().add(new THREE.Vector3(0, 0.4, 0)), color, 2, 0.35);
  }

  /** Small solid pieces thrown up (ice shards, rocks). */
  chunks(pos: THREE.Vector3, color: number, kind: 'shard' | 'rock', n = 7) {
    for (let i = 0; i < n; i++) {
      const geo = kind === 'shard' ? new THREE.OctahedronGeometry(0.09).scale(0.6, 1.8, 0.6) : new THREE.DodecahedronGeometry(0.1);
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, emissive: kind === 'shard' ? color : 0x000000, emissiveIntensity: 0.4, transparent: true }));
      m.position.copy(pos).add(new THREE.Vector3(rand(-0.3, 0.3), 0.05, rand(-0.3, 0.3)));
      const v = new THREE.Vector3(rand(-0.8, 0.8), rand(2.2, 3.6), rand(-0.8, 0.8));
      const spin = new THREE.Vector3(rand(-8, 8), rand(-8, 8), rand(-8, 8));
      this.add(m, (t, dt) => {
        m.position.addScaledVector(v, dt); v.y -= 9 * dt;
        m.rotation.x += spin.x * dt; m.rotation.y += spin.y * dt; m.rotation.z += spin.z * dt;
        if (m.position.y < pos.y) { m.position.y = pos.y; v.multiplyScalar(0.3); v.y = Math.abs(v.y); }
        (m.material as THREE.MeshLambertMaterial).opacity = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
      }, 0.9);
    }
  }

  /** Move something from a to b; resolves on arrival. */
  projectile(from: THREE.Vector3, to: THREE.Vector3, kind: 'arrow' | 'bullet' | 'orb' | 'rock' | 'wave', color: number): Promise<void> {
    const dist = from.distanceTo(to);
    const life = Math.max(0.15, dist * (kind === 'bullet' ? 0.03 : kind === 'orb' ? 0.09 : 0.07));
    const arcH = kind === 'arrow' || kind === 'rock' ? Math.min(1.6, dist * 0.25) : 0;
    let obj: THREE.Object3D;
    if (kind === 'arrow') {
      obj = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 4).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe8dcc0 }));
    } else if (kind === 'rock') {
      obj = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1), new THREE.MeshLambertMaterial({ color }));
    } else if (kind === 'wave') {
      const s = new THREE.Sprite(additive(color, arc())); s.scale.setScalar(0.8); obj = s;
    } else {
      const s = new THREE.Sprite(additive(color)); s.scale.setScalar(kind === 'bullet' ? 0.2 : 0.45); obj = s;
    }
    obj.position.copy(from);
    const prev = from.clone();
    return new Promise((res) => {
      this.add(obj, (t) => {
        prev.copy(obj.position);
        obj.position.lerpVectors(from, to, t);
        obj.position.y += Math.sin(t * Math.PI) * arcH;
        if (kind === 'arrow') { const d = obj.position.clone().sub(prev); if (d.lengthSq() > 1e-6) obj.lookAt(obj.position.clone().add(d)); obj.rotateY(Math.PI / 2); }
        if (kind === 'orb' && Math.random() < 0.6) this.burst(obj.position, color, { n: 1, speed: 0.3, life: 0.3, gravity: 0, size: 0.14 });
        if (t >= 1) res();
      }, life);
    });
  }

  // ---------------------------------------------------------- composed effects
  /** Wind-up at the caster for spells, songs and support. */
  cast(kind: FxKind, at: THREE.Vector3) {
    this.ring(at, kind.color, { from: 1.2, to: 0.2, life: 0.45 });
    this.burst(at.clone().add(new THREE.Vector3(0, 0.3, 0)), kind.color, { n: 10, speed: 0.8, life: 0.6, gravity: -1.5, size: 0.14, spread: 0.35 });
  }

  /** The hit itself, by style and element. `at` is a tile top. */
  impact(kind: FxKind, at: THREE.Vector3) {
    const body = at.clone().add(new THREE.Vector3(0, 0.6, 0));
    const c = kind.color;
    switch (kind.style) {
      case 'melee': this.slash(body, kind.element === 'none' ? 0xffffff : c); this.burst(body, 0xfff0c0, { n: 8, speed: 2.2, life: 0.3, size: 0.1 }); break;
      case 'punch': this.flash(body, 0xffffff, 1, 0.18); this.burst(body, 0xffe0a0, { n: 8, speed: 2, life: 0.25, size: 0.1 }); break;
      case 'arrow': case 'gun': case 'throw': this.flash(body, kind.element === 'none' ? 0xfff0c0 : c, 0.9, 0.2); this.burst(body, 0xfff0c0, { n: 6, speed: 1.6, life: 0.25, size: 0.08 }); break;
      case 'strike': case 'spell': this.element(kind, at, body); break;
      case 'heal': this.burst(at.clone().add(new THREE.Vector3(0, 0.1, 0)), 0x7dffb0, { n: 18, speed: 0.6, life: 0.9, gravity: -1.2, size: 0.15, spread: 0.35 }); this.ring(at, 0x7dffb0); break;
      case 'revive': this.pillar(at, 0xfff6d0, 0.9); this.burst(body, 0xfff6d0, { n: 20, speed: 1, life: 1, gravity: -1, size: 0.16 }); break;
      case 'buff': this.ring(at, c, { from: 1.4, to: 0.4 }); this.burst(body, c, { n: 12, speed: 0.7, life: 0.8, gravity: -1.5, size: 0.13, spread: 0.3 }); break;
      case 'curse': this.ring(at, c); this.burst(body, c, { n: 12, speed: 0.5, life: 0.8, gravity: 0.6, size: 0.15, spread: 0.3 }); break;
      case 'drain': this.burst(body, 0x9a5cff, { n: 16, speed: 1.2, life: 0.7, gravity: -0.5, size: 0.15 }); break;
      case 'steal': this.flash(body, 0xffe066, 0.7, 0.2); this.burst(body, 0xffe066, { n: 6, speed: 1.4, life: 0.4, size: 0.09 }); break;
      case 'song': this.burst(body, 0xffd27a, { n: 8, speed: 0.6, life: 1, gravity: -0.8, size: 0.13, spread: 0.3 }); break;
      case 'leap': this.ring(at, 0xffffff, { from: 0.2, to: 2 }); this.chunks(at, 0x8a7a5a, 'rock', 5); this.flash(body, 0xffffff, 1.2, 0.2); break;
    }
  }

  private element(kind: FxKind, at: THREE.Vector3, body: THREE.Vector3) {
    const c = kind.color;
    switch (kind.element) {
      case 'fire':
        this.burst(at.clone().add(new THREE.Vector3(0, 0.15, 0)), 0xff6a2a, { n: 22, speed: 1, life: 0.8, gravity: -2.5, size: 0.22, spread: 0.35 });
        this.burst(body, 0xffd04a, { n: 10, speed: 1.6, life: 0.45, size: 0.14 }); this.flash(body, 0xff8a3a, 1.6, 0.35); break;
      case 'ice': this.chunks(at, 0xbff2ff, 'shard', 8); this.flash(body, 0xbff2ff, 1.2, 0.3); break;
      case 'lightning': this.lightning(at, 0xfff36a); this.burst(body, 0xfff36a, { n: 10, speed: 2.5, life: 0.3, size: 0.1 }); break;
      case 'holy': this.pillar(at, 0xfff6d0, 0.8); this.burst(body, 0xffffff, { n: 14, speed: 1.2, life: 0.8, gravity: -0.6, size: 0.14 }); break;
      case 'dark': this.burst(body, 0x6a2cff, { n: 18, speed: 0.6, life: 0.9, gravity: 0.4, size: 0.24, spread: 0.4 }); this.ring(at, 0x9a5cff, { from: 1.4, to: 0.2, life: 0.6 }); break;
      case 'earth': this.chunks(at, 0x9a7a4a, 'rock', 9); this.ring(at, 0xc89a5a, { from: 0.3, to: 1.8 }); break;
      case 'water': this.burst(at.clone().add(new THREE.Vector3(0, 0.1, 0)), 0x4aa8ff, { n: 22, speed: 2.4, life: 0.7, gravity: 5, size: 0.14, up: 1.5 }); break;
      case 'wind': for (let i = 0; i < 3; i++) this.ring(at.clone().add(new THREE.Vector3(0, i * 0.35, 0)), 0x9effa8, { from: 0.4, to: 1.2 + i * 0.3, life: 0.5 + i * 0.1 }); this.burst(body, 0xd8ffe0, { n: 10, speed: 1.5, life: 0.5, gravity: 0, size: 0.1 }); break;
      default: this.flash(body, c, 1.4, 0.35); this.burst(body, c, { n: 14, speed: 1.4, life: 0.6, gravity: 0, size: 0.14 });
    }
  }

  levelUp(at: THREE.Vector3) {
    this.ring(at, 0xffd27a, { from: 0.4, to: 1.2, life: 0.8 });
    this.burst(at.clone().add(new THREE.Vector3(0, 0.2, 0)), 0xffd27a, { n: 20, speed: 0.5, life: 1.2, gravity: -1.6, size: 0.13, spread: 0.4 });
  }

  ko(at: THREE.Vector3) {
    this.burst(at.clone().add(new THREE.Vector3(0, 0.3, 0)), 0xcfc6ae, { n: 10, speed: 0.8, life: 0.6, gravity: 1, size: 0.18, spread: 0.3 });
  }
}
