import * as THREE from 'three';
import { makeToonMaterial } from '../../systems/toon.js';
import { createBatches, stoneTexture, wedge } from './stonework.js';

const PI = Math.PI, TAU = 2 * PI;
const bays = 12, bay = TAU / bays, colonnade = 11.6, spring = 4.85;
export const WALL_RADIUS = 16.6;
export const PIT_RADIUS = 3.75;
export const RIM_RADIUS = PIT_RADIUS + 0.46;
export const SEAL_RADIUS = 6.8;

const slate = [0x677682, 0x77818a, 0x848a8b, 0x6a7883, 0x899292, 0x78848c];
const dark = 0x394454, trim = 0xa39c85, bronze = 0xc68e43;

function buildFloor({ group, batch, stone, metal }) {
  // Dark mortar under the staggered joints where paving courses change size.
  const grout = new THREE.Mesh(new THREE.RingGeometry(PIT_RADIUS + 0.05, WALL_RADIUS, 128),
    new THREE.MeshBasicMaterial({ color: 0x151b28 }));
  grout.name = 'ruins-grout';
  grout.rotation.x = -PI / 2;
  grout.position.y = -0.03;
  group.add(grout);
  // Use a narrower, raised coping so the rotating seal never intersects it.
  const edges = [PIT_RADIUS, RIM_RADIUS, SEAL_RADIUS, 8.85, 10.72, 12.65, 14.78, WALL_RADIUS + 0.3];
  for (let i = 1; i < edges.length; i++) {
    const count = i <= 3 ? 24 : i <= 5 ? 36 : 48;
    const tile = batch(i === 1 ? 'pit-rim' : `paving-${i}`, wedge(edges[i - 1], edges[i] + 0.006, TAU / count), stone);
    for (let j = 0; j < count; j++) {
      const color = i === 1 ? trim : i === 2 ? dark : slate[(j * 7 + i * 3 + Math.floor(j / 5)) % slate.length];
      tile(color, 0, i === 1 ? -0.09 : -0.21, 0, 1, 1, 0.42, (j + (i % 2) / 2) * TAU / count, -PI / 2);
    }
  }
  const lining = batch('shaft', wedge(PIT_RADIUS, RIM_RADIUS, TAU / 24), stone);
  for (let row = 0; row < 8; row++) {
    for (let j = 0; j < 24; j++) {
      lining(row < 3 ? 0x794350 : 0x271d30, 0, -0.65 - row * 0.75, 0, 1, 1, 0.75,
        (j + (row % 2) / 2) * TAU / 24, -PI / 2);
    }
  }
  for (let i = 0; i < 24; i++) {
    const a = i * TAU / 24;
    const r = PIT_RADIUS + 0.23;
    metal(bronze, -Math.sin(a) * r, 0.04, -Math.cos(a) * r, 0.086, 0.18, 0.5, a);
  }
}

function buildArcade({ batch, group, stone, box, metal, drum, jewel, obstacles, random }) {
  const span = colonnade * Math.sin(bay / 2);
  const front = colonnade * Math.cos(bay / 2);
  const depth = WALL_RADIUS - front;
  const arch = batch('arches', wedge(span - 0.49, span + 0.09, PI / 17), stone);
  const vault = batch('vaults', wedge(span, span + 0.39, PI / 17, depth * Math.tan(bay / 2)), stone);
  const wall = batch('walls', wedge(WALL_RADIUS, WALL_RADIUS + 0.5, bay / 4), stone);
  const ledge = batch('cornices', wedge(WALL_RADIUS - 0.2, WALL_RADIUS + 0.1, bay / 2), stone);
  const ring = batch('clerestory', wedge(front - 0.36, front + 0.55, bay / 3), stone);
  const gilding = batch('arch-inlays', wedge(span - 0.39, span - 0.34, PI), makeToonMaterial());
  const disk = batch('medallions', new THREE.TorusGeometry(1, 0.045, 6, 48), makeToonMaterial({ emissive: 0x47230a }));
  const gem = batch('archive-seals', new THREE.OctahedronGeometry(), jewel);
  for (let i = 0; i < bays; i++) {
    const a = i * bay, p = a + bay / 2;
    const x = -Math.sin(p) * colonnade, z = -Math.cos(p) * colonnade;
    const dx = -Math.sin(a), dz = -Math.cos(a);
    for (let row = 0; row < 11; row++) {
      for (let j = 0; j < 4; j++) {
        wall(slate[Math.floor(random() * slate.length)], 0, row + 0.5, 0, 1, 1, 1,
          a + (j - 1.5 + (row % 2) / 2) * bay / 4, -PI / 2);
      }
    }
    for (const side of [-1, 1]) {
      for (const y of [0.28, spring, 9]) ledge(dark, 0, y, 0, 1, 1, y < 1 ? 0.56 : 0.28, a + side * bay / 4, -PI / 2);
    }
    // Each aisle widens into the circular gallery. The arch faces are made
    // of individual keystones with a continuous strip of inlaid brass.
    for (let j = -8; j <= 8; j++) {
      const angle = j * PI / 17;
      arch(j === 0 ? trim : slate[(j + 8) % slate.length], dx * front, spring, dz * front, 1, 1, j ? 0.89 : 1.1, a, 0, angle);
      vault(dark, dx * (front + depth / 2), spring, dz * (front + depth / 2), 1, 1, depth, a, 0, angle);
    }
    gilding(bronze, dx * (front - 0.45), spring, dz * (front - 0.45), 1, 1, 0.03, a);
    for (let j = -1; j <= 1; j++) {
      ring(slate[(j + i + 1) % slate.length], 0, 8.52, 0, 1, 1, 1.55, a + j * bay / 3, -PI / 2);
      ring(trim, 0, 7.94, 0, 1.02, 1.02, 0.14, a + j * bay / 3, -PI / 2);
    }
    obstacles.push({ x, z, radius: 0.85, height: spring });
    drum(dark, x, 0.25, z, 0.9, 0.5, 0.9, p);
    drum(trim, x, 0.58, z, 0.76, 0.16, 0.76, p);
    for (let j = 0; j < 5; j++) drum(slate[(j + i) % slate.length], x, 1.03 + j * 0.74, z, 0.58, 0.74, 0.58, p);
    for (const y of [0.76, 4.22]) drum(bronze, x, y, z, 0.62, 0.08, 0.62, p);
    drum(trim, x, 4.52, z, 0.73, 0.29, 0.73, p);
    drum(dark, x, 4.76, z, 0.92, 0.2, 0.92, p);
    // The recessed end bays carry a compass relief, visible across the well.
    const r = WALL_RADIUS - 0.27;
    if (i % 3 === 0) {
      box(dark, dx * r, 3.24, dz * r, 3.35, 6.48, 0.35, a);
      for (const side of [-1, 1]) {
        const offset = side * 1.64;
        box(trim, dx * r - dz * offset, 3.28, dz * r + dx * offset, 0.28, 6.56, 0.58, a);
      }
      for (const size of [0.88, 1.23]) disk(bronze, dx * (r - 0.21), 3.44, dz * (r - 0.21), size, size, 1, a);
      for (const roll of [0, PI / 4, -PI / 4, PI / 2]) {
        metal(bronze, dx * (r - 0.22), 3.44, dz * (r - 0.22), 0.055, roll ? 2.98 : 5.98, 0.08, a, 0, roll);
      }
    } else {
      box(dark, dx * r, 3.44, dz * r, 0.83, 0.83, 0.56, a, 0, PI / 4);
      disk(bronze, dx * (r - 0.28), 3.44, dz * (r - 0.28), 0.41, 0.84, 0.64, a);
    }
    gem(0xb6faff, dx * (r - 0.3), 3.44, dz * (r - 0.3), 0.22, 0.69, 0.22, a);
  }
  const ceiling = new THREE.Mesh(new THREE.SphereGeometry(11.8, 48, 14, 0, TAU, 0, PI / 2),
    makeToonMaterial({ color: 0x26374e, side: THREE.BackSide }));
  ceiling.name = 'ruins-dome';
  ceiling.scale.y = 0.57;
  ceiling.position.y = 8.5;
  group.add(ceiling);
  const rib = batch('vault-ribs', new THREE.TorusGeometry(11.54, 0.16, 6, 36, PI), stone);
  for (let i = 0; i < bays / 2; i++) rib(trim, 0, 8.5, 0, 1, 0.56, 1, (i + 0.5) * bay);
}

function addDecay({ batch, stone, drum, obstacles, random }) {
  const fractured = new THREE.CylinderGeometry(0.53, 0.54, 1, 10, 1, false);
  const pos = fractured.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0) pos.setY(i, 0.5 + pos.getX(i) * 0.51 + Math.sin(pos.getZ(i) * 13) * 0.15);
  }
  fractured.computeVertexNormals();
  const stub = batch('broken-columns', fractured, stone, true);
  const rubble = batch('rubble', new THREE.DodecahedronGeometry(), makeToonMaterial(), true);
  const moss = batch('moss', new THREE.IcosahedronGeometry(), makeToonMaterial());
  const greens = [0x4c733f, 0x829949, 0x508351, 0x365843];
  function patch(x, y, z, size, hanging) {
    for (let k = 0; k < 23; k++) {
      const a = TAU * random(), r = random() * size;
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      const s = 0.15 + 0.32 * random();
      const sy = hanging ? 0.12 + random() ** 3 * 1.45 : s * 0.24;
      moss(greens[k % 4], px, hanging ? y - sy * 0.74 : y, pz, s, sy, s * 0.84, a);
    }
  }
  for (const [x, z, h] of [[-8.3, 1.2, 1.36], [8.48, -1.4, 2.2], [-3.65, -8.65, 2.8],
    [4.7, -8.3, 1.06], [5.3, 9.76, 2.35], [-5.68, 9.98, 1.72], [10.5, 9.6, 2.34], [-13.88, -2.1, 1.14]]) {
    obstacles.push({ x, z, radius: 0.77, height: h * 1.35 + 0.36 });
    drum(dark, x, 0.13, z, 0.81, 0.26, 0.81);
    drum(trim, x, 0.32, z, 0.68, 0.12, 0.68);
    stub(slate[3], x, 0.38 + h / 2, z, 1, h, 1, x);
    patch(x, 0.013, z, 1.45, false);
    for (let j = 0; j < 21; j++) {
      const r = 0.73 + random() ** 2 * 1.32, a = random() * TAU;
      const s = 0.045 + random() ** 2 * 0.24;
      rubble(slate[j % slate.length], x + Math.cos(a) * r, s * 0.28, z + Math.sin(a) * r, s, s * 0.68, s * 1.32, a, r);
    }
  }
  for (let i = 0; i < bays; i++) {
    const a = (i + 0.5) * bay;
    const x = -Math.sin(a), z = -Math.cos(a);
    patch(x * colonnade, 0.01, z * colonnade, 1.66, false);
    if (i % 3 !== 1 && z < 0.95) patch(x * colonnade, spring, z * colonnade, 0.94, true);
    patch(x * 16, 0.01, z * 16, 1.68, false);
  }
}

export function createChamber() {
  const group = new THREE.Group();
  group.name = 'ruins-chamber';
  let seed = 294;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const { batch, finish } = createBatches(group);
  const stone = makeToonMaterial({ map: stoneTexture(random) });
  const cube = new THREE.BoxGeometry();
  const obstacles = [];
  const pieces = {
    group, batch, stone, random, obstacles,
    box: batch('reliefs', cube, stone),
    metal: batch('brass', cube, makeToonMaterial({ emissive: 0x381a06 })),
    drum: batch('pillars', new THREE.CylinderGeometry(1, 1, 1, 12), stone, true),
    jewel: makeToonMaterial({ emissive: 0x32e7ff, emissiveIntensity: 1.2 }),
  };
  buildFloor(pieces);
  buildArcade(pieces);
  addDecay(pieces);
  finish();
  return { group, obstacles };
}
