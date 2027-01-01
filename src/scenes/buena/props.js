import * as THREE from 'three';
import { batchStaticParts } from '../../systems/staticParts.js';
import { makeToonMaterial } from '../../systems/toon.js';
import { getTerrainHeight } from './terrain.js';

const fenceBlock = new THREE.BoxGeometry();
const fenceSegments = [
  [[-18, 11], [-18, -1]],
  [[-18, -1], [-10, -1]],
  [[18, 12], [27, 12]],
  [[27, 12], [29, 5]],
  [[-31, 11], [-27, 5]],
  [[-24, 18], [-31, 18]],
  [[-22, -17], [-29, -20]],
];

const propLocations = {
  stones: [[-9, 16], [7, 15], [18, -5], [-20, -5], [34, 12], [-33, -5], [8, -28], [30, -18], [-7, -28]],
  barrels: [[-16, 8], [-8, 7], [18, 12], [-23, 17], [17, -18]],
  hay: [[-23, 10], [-30, 17], [20, 3], [6, -19]],
  lamps: [[-2, 17], [7, 3], [4, -12], [-20, 2], [25, 1], [9, -31]],
};

function addMesh(group, geometry, material, name) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function makeInstance(geometry, material, count, name) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  return mesh;
}

function createFenceSegment(group, start, end, materials, index) {
  const [ax, az] = start;
  const [bx, bz] = end;
  const dx = bx - ax;
  const dz = bz - az;
  const length = Math.hypot(dx, dz);
  const angle = Math.atan2(-dz, dx);
  const count = Math.max(2, Math.ceil(length / 2.3) + 1);

  for (let postIndex = 0; postIndex < count; postIndex++) {
    const t = postIndex / (count - 1);
    const x = ax + dx * t;
    const z = az + dz * t;
    const post = addMesh(group, fenceBlock, materials.wood, `fence-${index}-post`);
    post.scale.set(0.18, 1.18, 0.18);
    post.position.set(x, getTerrainHeight(x, z) + 0.59, z);
    post.rotation.y = angle;
  }
  for (const y of [0.52, 0.88]) {
    const rail = addMesh(group, fenceBlock, materials.wood, `fence-${index}-rail`);
    rail.scale.set(length, 0.13, 0.13);
    rail.position.set((ax + bx) / 2, getTerrainHeight((ax + bx) / 2, (az + bz) / 2) + y, (az + bz) / 2);
    rail.rotation.y = angle;
  }
}

function createFences(materials) {
  const group = new THREE.Group();
  group.name = 'village-fence-sections';
  fenceSegments.forEach(([start, end], index) => createFenceSegment(group, start, end, materials, index));
  batchStaticParts(group);
  return group;
}

function createStoneBatch(materials) {
  const stones = makeInstance(new THREE.DodecahedronGeometry(0.3, 0), materials.stone, propLocations.stones.length, 'instanced-yard-stones');
  const placement = new THREE.Object3D();
  propLocations.stones.forEach(([x, z], index) => {
    placement.position.set(x, getTerrainHeight(x, z) + 0.25, z);
    placement.rotation.set(index * 0.13, index * 0.47, index * 0.21);
    const scale = 0.65 + (index % 4) * 0.16;
    placement.scale.set(scale * 1.2, scale * 0.75, scale);
    placement.updateMatrix();
    stones.setMatrixAt(index, placement.matrix);
  });
  return stones;
}

function createBarrelBatch(materials) {
  const barrelGeometry = new THREE.CylinderGeometry(0.42, 0.48, 0.84, 10);
  barrelGeometry.translate(0, 0.42, 0);
  const barrels = makeInstance(barrelGeometry, materials.wood, propLocations.barrels.length, 'instanced-wood-barrels');
  const bandGeometry = new THREE.TorusGeometry(0.46, 0.045, 6, 12);
  bandGeometry.rotateX(Math.PI / 2);
  const bands = makeInstance(bandGeometry, materials.darkWood, propLocations.barrels.length * 2, 'instanced-barrel-bands');
  const placement = new THREE.Object3D();
  propLocations.barrels.forEach(([x, z], index) => {
    const y = getTerrainHeight(x, z);
    placement.position.set(x, y, z);
    placement.rotation.y = index * 0.7;
    placement.scale.setScalar(0.88 + (index % 3) * 0.1);
    placement.updateMatrix();
    barrels.setMatrixAt(index, placement.matrix);
    for (let ring = 0; ring < 2; ring++) {
      placement.position.y = y + 0.18 + ring * 0.49;
      placement.updateMatrix();
      bands.setMatrixAt(index * 2 + ring, placement.matrix);
    }
  });
  return [barrels, bands];
}

function createHayBatch(materials) {
  const hayGeometry = new THREE.CylinderGeometry(0.58, 0.58, 1.2, 10);
  hayGeometry.rotateZ(Math.PI / 2);
  hayGeometry.translate(0, 0.62, 0);
  const hay = makeInstance(hayGeometry, materials.hay, propLocations.hay.length, 'instanced-hay-bales');
  const placement = new THREE.Object3D();
  propLocations.hay.forEach(([x, z], index) => {
    placement.position.set(x, getTerrainHeight(x, z), z);
    placement.rotation.y = index * 0.9;
    placement.scale.setScalar(0.88 + (index % 2) * 0.16);
    placement.updateMatrix();
    hay.setMatrixAt(index, placement.matrix);
  });
  return hay;
}

function createLampBatch(materials) {
  const postGeometry = new THREE.CylinderGeometry(0.1, 0.14, 1.9, 7);
  postGeometry.translate(0, 0.95, 0);
  const lanternGeometry = new THREE.BoxGeometry(0.32, 0.42, 0.32);
  lanternGeometry.translate(0, 2.02, 0);
  const posts = makeInstance(postGeometry, materials.wood, propLocations.lamps.length, 'instanced-lamp-posts');
  const lanterns = makeInstance(lanternGeometry, materials.lantern, propLocations.lamps.length, 'instanced-warm-lanterns');
  const placement = new THREE.Object3D();
  propLocations.lamps.forEach(([x, z], index) => {
    placement.position.set(x, getTerrainHeight(x, z), z);
    placement.rotation.y = index * 0.5;
    placement.updateMatrix();
    posts.setMatrixAt(index, placement.matrix);
    lanterns.setMatrixAt(index, placement.matrix);
  });
  return [posts, lanterns];
}

export function createBuenaProps() {
  const group = new THREE.Group();
  const materials = {
    wood: makeToonMaterial({ color: 0x6a4329 }),
    darkWood: makeToonMaterial({ color: 0x3c281d }),
    stone: makeToonMaterial({ color: 0x81766a }),
    hay: makeToonMaterial({ color: 0xc5a052 }),
    lantern: makeToonMaterial({
      color: 0xffbd61,
      emissive: 0xff6b25,
      emissiveIntensity: 1.5,
    }),
  };
  group.name = 'buena-village-props';
  group.add(createFences(materials), createStoneBatch(materials), createHayBatch(materials));
  group.add(...createBarrelBatch(materials), ...createLampBatch(materials));
  return {
    group,
    stats: Object.freeze({
      fenceSections: fenceSegments.length,
      stones: propLocations.stones.length,
      barrels: propLocations.barrels.length,
      hayBales: propLocations.hay.length,
      lampPosts: propLocations.lamps.length,
    }),
  };
}
