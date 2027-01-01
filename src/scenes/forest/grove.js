import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeToonMaterial } from '../../systems/toon.js';
import { createUnderstory, instances } from './understory.js';

export const CLEARING_RADIUS = 15.5;
const TAU = Math.PI * 2;
const elder = { x: -3.2, z: -6.6 };

// Sweep a fluted profile along the grain. A fourth coordinate controls the
// taper; the buttresses use the fifth to rise into fins against the trunk.
function limb(points, sides, bark, moss = false, rootObstacles) {
  const path = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const segments = (points.length - 1) * (sides >= 12 ? 4 : 2);
  path.arcLengthDivisions = segments * 3;
  const tube = new THREE.TubeGeometry(path, segments, 1, sides);
  const { position, normal } = tube.attributes;
  const colors = new Float32Array(position.count * 3);
  const wood = new THREE.Color(bark), green = new THREE.Color(0x8eae44);
  const color = new THREE.Color(), center = new THREE.Vector3();
  for (let row = 0; row <= segments; row++) {
    const t = path.getUtoTmapping(row / segments);
    path.getPoint(t, center);
    const u = t * (points.length - 1), i = Math.min(Math.floor(u), points.length - 2);
    const radius = THREE.MathUtils.lerp(points[i][3], points[i + 1][3], u - i);
    const height = THREE.MathUtils.lerp(points[i][4] ?? radius, points[i + 1][4] ?? radius, u - i);
    // Follow the actual curve, including the smaller forks between the fins.
    if (rootObstacles && center.y + height > 0.29 && center.y < 3) {
      rootObstacles.push({ x: elder.x + center.x, z: elder.z + center.z, radius, height: center.y + height });
    }
    for (let col = 0; col <= sides; col++) {
      const k = row * (sides + 1) + col, angle = TAU * col / sides;
      const fold = Math.sin(angle * Math.floor(sides / 3) + 4 * t) + 0.58 * Math.sin(angle * 5 - 8 * t);
      const width = radius * (1 + 0.086 * fold);
      const ny = normal.getY(k);
      position.setXYZ(k, center.x + normal.getX(k) * width, center.y + ny * height,
        center.z + normal.getZ(k) * width);
      color.copy(wood);
      if (moss) color.lerp(green, THREE.MathUtils.smoothstep(ny + fold * 0.16, 0.4, 0.88));
      color.multiplyScalar((0.88 + fold * 0.23) * THREE.MathUtils.clamp(0.52 + position.getY(k) * 0.32, 0.45, 1));
      color.toArray(colors, k * 3);
    }
  }
  tube.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  tube.computeVertexNormals();
  return tube;
}

function addWood(group, name, parts, material) {
  const mesh = new THREE.Mesh(mergeGeometries(parts), material);
  mesh.name = `forest-${name}`;
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
}

function createElder(group, wood, obstacles, crown, drape, random) {
  const tree = new THREE.Group();
  tree.name = 'forest-ancient-tree';
  tree.position.set(elder.x, 0, elder.z);
  group.add(tree);
  const trunk = [[0,-1,0,4.1], [0,1.3,0,3.4], [-0.4,4,0,2.75], [0.3,7,-0.35,2.48],
    [-0.8,10.4,0,2.18], [-1,14,-0.8,1.65], [1.5,18,-1,1.25], [0,23,-2,0.42]];
  const branches = [
    [[0,5,0,1.85], [2.6,8.1,0.4,1.32], [6.1,9.6,0.2,0.88], [9,12.7,-1.4,0.65], [13,14,-2,0.2]],
    [[5.7,9.7,0.2,0.78], [7.8,10,0.8,0.52], [11,10.45,0.3,0.31], [13,12.1,0,0.1]],
    [[0,5,-0.3,1.95], [-3.4,7,0.8,1.4], [-7.8,8,1,0.88], [-11.6,11,2,0.27]],
    [[-4.2,7.2,0.8,1.1], [-6,11,0,0.72], [-5,14,3.1,0.54], [-7,16,5,0.22]],
    [[-1,10,0,1.6], [0,13,3.5,1.14], [-1,14,6.9,0.7], [1.3,17,9.5,0.22]],
    [[-1,12,0,1.6], [-5,15,-2,1.1], [-8,19,-4,0.32]],
    [[0,14,0,1.4], [5,17,0,1], [7.3,21,2.4,0.35]],
    [[0,7,-0.5,1.65], [2,10,-4,1.2], [5,11,-7,0.6], [7,15,-9,0.3]],
  ];
  addWood(tree, 'elder-trunk', [limb(trunk, 48, 0x865139), ...branches.map(b => limb(b, 16, 0x784933, true))], wood);
  obstacles.push({ ...elder, radius: 3.64, height: 9 });
  const roots = [];
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10 + 0.075, bend = i % 2 ? 1 : -1;
    const length = (i === 0 || i === 2 ? 10.4 : 7.2 + random() * 2.4);
    const point = (t, side, y, width, h) => [
      Math.sin(a) * length * t + Math.cos(a) * side, y,
      Math.cos(a) * length * t - Math.sin(a) * side, width, h,
    ];
    const spine = [point(0.13, 0, 3.8 + random() * 1.7, 1.12, 2.55), point(0.32, -0.23 * bend, 1.8, 1.13, 2.05),
      point(0.49, 0.4 * bend, 0.83, 0.92, 1.25), point(0.68, 0.93 * bend, 0.46, 0.68, 0.76),
      point(0.88, -0.26 * bend, 0.17, 0.36, 0.46), point(1, -0.4 * bend, -0.15, 0.09, 0.1)];
    roots.push(limb(spine, 20, 0x885638, true, obstacles));
    const fork = [[...spine[2].slice(0, 3), 0.57], point(0.59, -0.8 * bend, 0.32, 0.46, 0.58),
      point(0.77, -1.82 * bend, 0.18, 0.3, 0.31), point(0.92, -1.52 * bend, -0.12, 0.07, 0.09)];
    roots.push(limb(fork, 12, 0x704630, true, obstacles));
  }
  addWood(tree, 'buttress-roots', roots, wood);
  for (const branch of [trunk, ...branches]) {
    const [x, y, z] = branch.at(-1);
    crown(elder.x + x, y, elder.z + z, y > 16 ? 7.8 : 5.1);
  }
  for (const [x, y, z, length] of [[-7,8.4,1,5.8], [-5.5,7.9,0.95,3.2], [-9.2,9,1.4,4],
    [4.8,9.2,0.34,4.8], [6.2,9.7,0.3,6.1], [8.8,10.1,0.7,3.4], [10.7,10.55,0.4,6.8], [-1,14,6.9,6]]) {
    drape(elder.x + x, y, elder.z + z, length);
  }
}

export function createGrove() {
  const group = new THREE.Group();
  group.name = 'forest-grove';
  const obstacles = [];
  let seed = 1789;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const wood = makeToonMaterial({ vertexColors: true });
  const foliage = makeToonMaterial();
  const cloud = instances(group, 'canopy', new THREE.DodecahedronGeometry(1, 0), foliage);
  const leaves = instances(group, 'vine-leaves', new THREE.OctahedronGeometry(), foliage);
  const vines = [];
  function crown(x, y, z, size) {
    cloud.add(0x235843, x, y, z, size, size * 0.43, size * 0.88);
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4, r = size * (0.45 + random() * 0.51);
      const w = size * (0.25 + random() * 0.32);
      cloud.add([0x3e7744, 0x619538, 0x315e35, 0x76a740, 0x295a36][i % 5],
        x + Math.cos(a) * r, y + (random() - 0.34) * size * 0.65, z + Math.sin(a) * r,
        w, w * 0.62, w * 0.87, a, (random() - 0.5) * 0.6);
    }
  }
  function drape(x, y, z, length) {
    for (let j = 0; j < 3; j++) {
      const h = length * (1 - j * 0.24), phase = random() * TAU;
      const line = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const vx = x + (j - 1) * 0.35 + 0.17 * Math.sin(phase + t * 6);
        const vy = y + 0.26 - h * t, vz = z + 0.2 * Math.sin(phase + t * 8);
        line.push([vx, vy, vz, 0.055 - 0.04 * t]);
        if (i === 0) continue;
        for (const side of [-1, 1]) {
          const w = 0.09 + random() * 0.09;
          leaves.add(i % 3 ? 0x769e37 : 0xa5bf47, vx + side * w, vy - w, vz,
            w * 0.82, w * 1.9, w * 0.45, phase * 0.24, side * 0.67);
        }
      }
      vines.push(limb(line, 5, 0x49662c));
    }
  }
  createElder(group, wood, obstacles, crown, drape, random);
  const trees = [];
  for (let i = 0; i < 84; i++) {
    const near = i < 19;
    const a = near ? (i + 0.5 + 0.27 * (random() - 0.5)) * TAU / 19 : i * 2.4;
    const distance = near ? 18.4 + random() * 2.9 : 24 + random() * 21;
    const x = Math.sin(a) * distance, z = Math.cos(a) * distance;
    const r = near ? 0.85 + random() * 0.85 : 0.48 + random() * 0.9;
    const h = 11 + random() * 12, lean = (random() - 0.5) * 4;
    const bark = near ? 0x5c4130 : 0x353731;
    trees.push(limb([[x,-0.5,z,r * 1.8], [x,2,z,r], [x - lean * 0.28,h * 0.46,z,r * 0.9],
      [x + lean,h,z + 1,r * 0.48]], near ? 14 : 8, bark));
    if (near) {
      obstacles.push({ x, z, radius: r * 1.28, height: h });
      const bx = x - Math.sin(a) * 4, bz = z - Math.cos(a) * 4;
      trees.push(limb([[x,h * 0.34,z,r * 0.65], [(x + bx) / 2,h * 0.48,(z + bz) / 2,r * 0.49],
        [bx,h * 0.56,bz,0.22]], 9, bark));
      crown(bx, h * 0.56, bz, 3.5 + random() * 2);
      if (i % 2) drape(bx, h * 0.56, bz, 3.5 + random() * 3);
      for (let j = -1; j <= 1; j++) {
        const dx = Math.sin(a + j * 1.34), dz = Math.cos(a + j * 1.34);
        trees.push(limb([[x,3.2,z,r * 0.7], [x - dx * r,0.9,z - dz * r,r * 0.59],
          [x - dx * 3.4,-0.3,z - dz * 3.4,0.23]], 9, bark, true));
        obstacles.push({ x: x - dx * 1.8, z: z - dz * 1.8, radius: r * 0.58 + 0.2, height: 1.5 });
      }
    }
    if (i < 35) crown(x + lean, h, z + 1, 6.5);
    else cloud.add(0x284f40, x, h, z, 7, 4.5, 7);
  }
  addWood(group, 'surrounding-trees', trees, wood);
  addWood(group, 'hanging-vines', vines, wood);
  cloud.finish(false);
  leaves.finish(false);
  createUnderstory(group, random, obstacles);
  return { group, obstacles };
}
