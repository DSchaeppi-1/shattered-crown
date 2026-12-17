import * as THREE from 'three';

export interface MapData { name: string; width: number; depth: number; heights: number[][]; terrain?: string; terrainRows?: string[] }

const TOP: Record<string, [number, number, number]> = { g: [0.25, 0.55, 0.25], d: [0.5, 0.38, 0.22], s: [0.5, 0.5, 0.52], a: [0.78, 0.7, 0.45], w: [0.2, 0.4, 0.7], n: [0.9, 0.92, 0.95], m: [0.32, 0.4, 0.25], l: [0.85, 0.3, 0.1], t: [0.55, 0.4, 0.25] };

const STEP = 0.5; // one height unit = half a tile, like the jump scale

/** Build a tile mesh: one column per tile, top colored by height. */
export function buildTerrain(map: MapData, ground?: THREE.Texture | null): THREE.Group {
  const g = new THREE.Group();
  const side = new THREE.MeshLambertMaterial({ color: 0x6b5638 });
  for (let z = 0; z < map.depth; z++) {
    for (let x = 0; x < map.width; x++) {
      const h = map.heights[z][x];
      const height = (h + 1) * STEP;
      const geo = new THREE.BoxGeometry(1, height, 1);
      const shade = 0.45 + h * 0.08 + ((x + z) % 2) * 0.04;
      const [r, gr, b] = TOP[map.terrainRows?.[z][x] ?? 'g'] ?? TOP.g;
      const tint = new THREE.Color(r * shade * 1.4, gr * shade * 1.4, b * shade * 1.4);
      // With a painted biome texture the terrain colour becomes a light tint, and each tile shows its own crop.
      const top = new THREE.MeshLambertMaterial(ground ? { color: tint.clone().lerp(new THREE.Color(1, 1, 1), 0.5), map: ground } : { color: tint });
      if (ground) {
        const uv = geo.attributes.uv as THREE.BufferAttribute;
        const ox = ((x * 7 + z * 13) % 4) * 0.25, oz = ((x * 5 + z * 11) % 4) * 0.25;
        for (let i = 8; i < 12; i++) uv.setXY(i, ox + uv.getX(i) * 0.25, oz + uv.getY(i) * 0.25);
      }
      // BoxGeometry face order: +x, -x, +y, -y, +z, -z
      const mesh = new THREE.Mesh(geo, [side, side, top, side, side, side]);
      mesh.position.set(x, height / 2, z);
      mesh.userData = { x, z, h };
      g.add(mesh);
    }
  }
  return g;
}

export function tileTop(map: MapData, x: number, z: number): THREE.Vector3 {
  return new THREE.Vector3(x, (map.heights[z][x] + 1) * STEP, z);
}
