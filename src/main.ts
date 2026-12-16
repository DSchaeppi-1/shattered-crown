import * as THREE from 'three';
import mapJson from './data/maps/proving-grounds.json';
import { buildTerrain, tileTop, type MapData } from './render/terrain';
import { predictTurns, type ClockUnit } from './engine/clock';

const map = mapJson as MapData;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a2030);
scene.add(new THREE.AmbientLight(0xffffff, 0.6));
const sun = new THREE.DirectionalLight(0xfff1d6, 1.2);
sun.position.set(5, 10, 3);
scene.add(sun);
scene.add(buildTerrain(map));

// Orthographic isometric camera with 90-degree rotation steps
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
const center = new THREE.Vector3((map.width - 1) / 2, 0, (map.depth - 1) / 2);
let angle = Math.PI / 4;
let targetAngle = angle;
function placeCamera() {
  const r = 20;
  camera.position.set(center.x + r * Math.cos(angle), 14, center.z + r * Math.sin(angle));
  camera.lookAt(center);
}
function resize() {
  const w = window.innerWidth, h = window.innerHeight, s = 7;
  renderer.setSize(w, h);
  camera.left = (-s * w) / h; camera.right = (s * w) / h; camera.top = s; camera.bottom = -s;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
window.addEventListener('keydown', (e) => {
  if (e.key === 'q') targetAngle -= Math.PI / 2;
  if (e.key === 'e') targetAngle += Math.PI / 2;
});

// Placeholder units (original colored markers until sprite art lands)
const units: (ClockUnit & { name: string; x: number; z: number; color: number })[] = [
  { id: 0, name: 'Rowan', speed: 8, ct: 0, x: 1, z: 1, color: 0x3d7bd9 },
  { id: 1, name: 'Ilse', speed: 7, ct: 0, x: 2, z: 1, color: 0x3d7bd9 },
  { id: 2, name: 'Brigand', speed: 6, ct: 0, x: 7, z: 8, color: 0xc9483c },
  { id: 3, name: 'Hexer', speed: 7, ct: 0, x: 8, z: 7, color: 0xc9483c },
];
for (const u of units) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.9, 12), new THREE.MeshLambertMaterial({ color: u.color }));
  m.position.copy(tileTop(map, u.x, u.z)).add(new THREE.Vector3(0, 0.45, 0));
  scene.add(m);
}
const order = predictTurns(units, 8).map((id) => units[id].name);
document.getElementById('turns')!.innerHTML = '<b>Turn order</b><br>' + order.join('<br>');

resize();
renderer.setAnimationLoop(() => {
  angle += (targetAngle - angle) * 0.15;
  placeCamera();
  renderer.render(scene, camera);
});
