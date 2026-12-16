import * as THREE from 'three';
import { buildTerrain, tileTop, type MapData } from './terrain';

export type Highlight = 'move' | 'attack' | 'cursor' | 'active';
const HL_COLORS: Record<Highlight, number> = { move: 0x4f8cff, attack: 0xff5a4a, cursor: 0xffe066, active: 0x7dffb0 };

/** Owns the Three.js renderer, isometric camera (4-way rotation), terrain picking and tile highlights. */
export class BattleScene {
  readonly renderer = new THREE.WebGLRenderer({ antialias: true });
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  terrain: THREE.Group;
  private center: THREE.Vector3;
  private angle = Math.PI / 4;
  private targetAngle = Math.PI / 4;
  private zoom = 7;
  private hl = new THREE.Group();
  private raycaster = new THREE.Raycaster();
  private tickers: ((dt: number) => void)[] = [];

  constructor(public map: MapData, host: HTMLElement) {
    this.renderer.setPixelRatio(window.devicePixelRatio);
    host.appendChild(this.renderer.domElement);
    this.scene.background = new THREE.Color(0x1a2030);
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.65));
    const sun = new THREE.DirectionalLight(0xfff1d6, 1.1);
    sun.position.set(5, 10, 3);
    this.scene.add(sun);
    this.terrain = buildTerrain(map);
    this.scene.add(this.terrain, this.hl);
    this.center = new THREE.Vector3((map.width - 1) / 2, 0, (map.depth - 1) / 2);
    window.addEventListener('resize', () => this.resize());
    this.resize();
    let last = performance.now();
    this.renderer.setAnimationLoop((now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      this.angle += (this.targetAngle - this.angle) * Math.min(1, dt * 10);
      const r = 20;
      this.camera.position.set(this.center.x + r * Math.cos(this.angle), 15, this.center.z + r * Math.sin(this.angle));
      this.camera.lookAt(this.center);
      for (const t of this.tickers) t(dt);
      this.renderer.render(this.scene, this.camera);
    });
  }

  onTick(fn: (dt: number) => void) { this.tickers.push(fn); }

  /** Swap in another battle map. */
  setMap(map: MapData) {
    this.scene.remove(this.terrain);
    this.terrain.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.map = map;
    this.terrain = buildTerrain(map);
    this.scene.add(this.terrain);
    this.center = new THREE.Vector3((map.width - 1) / 2, 0, (map.depth - 1) / 2);
    this.clearHighlights();
  }
  rotate(dir: 1 | -1) { this.targetAngle += (dir * Math.PI) / 2; }
  zoomBy(f: number) { this.zoom = Math.min(12, Math.max(4, this.zoom * f)); this.resize(); }

  /** Index (0..3) of the current 90-degree view, used to map arrow keys to world directions. */
  viewQuadrant(): number { return ((Math.round((this.targetAngle - Math.PI / 4) / (Math.PI / 2)) % 4) + 4) % 4; }

  resize() {
    const w = window.innerWidth, h = window.innerHeight, s = this.zoom;
    this.renderer.setSize(w, h);
    Object.assign(this.camera, { left: (-s * w) / h, right: (s * w) / h, top: s, bottom: -s });
    this.camera.updateProjectionMatrix();
  }

  /** Tile under a screen point, or null. */
  pick(clientX: number, clientY: number): { x: number; y: number } | null {
    const ndc = new THREE.Vector2((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = this.raycaster.intersectObjects(this.terrain.children, false)[0];
    if (!hit) return null;
    const { x, z } = hit.object.userData as { x: number; z: number };
    return { x, y: z };
  }

  clearHighlights() { this.hl.clear(); }

  highlight(tiles: { x: number; y: number }[], kind: Highlight) {
    const mat = new THREE.MeshBasicMaterial({ color: HL_COLORS[kind], transparent: true, opacity: kind === 'cursor' ? 0.55 : 0.4, depthWrite: false });
    const geo = new THREE.PlaneGeometry(0.94, 0.94).rotateX(-Math.PI / 2);
    for (const t of tiles) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(tileTop(this.map, t.x, t.y)).add(new THREE.Vector3(0, 0.01 + (kind === 'cursor' ? 0.005 : 0), 0));
      this.hl.add(m);
    }
  }

  /** Screen position of a world point (for DOM damage popups). */
  toScreen(v: THREE.Vector3): { x: number; y: number } {
    const p = v.clone().project(this.camera);
    return { x: ((p.x + 1) / 2) * window.innerWidth, y: ((1 - p.y) / 2) * window.innerHeight };
  }
}
