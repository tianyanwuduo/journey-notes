import * as THREE from 'three';
import { VILLAGE_LAYOUT } from '../../data/village.js';
import { makeToonMaterial } from '../../systems/toon.js';
import { getTerrainHeight } from './terrain.js';

const { roads, cottages, landmarks, buildings } = VILLAGE_LAYOUT;
const TREE_TARGET = 30;
const GRASS_TARGET = 900;

const colors = {
  trunk: [0x61422d, 0x765039, 0x845a3a].map((value) => new THREE.Color(value)),
  canopy: [0x4f7e4c, 0x659452, 0x80a85c].map((value) => new THREE.Color(value)),
};

function noise2(x, z) {
  const value = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

function distanceToSegment(x, z, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq ? THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / lengthSq, 0, 1) : 0;
  return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
}

function nearRoad(x, z, margin) {
  for (const points of Object.values(roads)) {
    for (let index = 0; index < points.length - 1; index++) {
      const a = points[index];
      const b = points[index + 1];
      if (distanceToSegment(x, z, a.x, a.z, b.x, b.z) < margin) return true;
    }
  }
  return false;
}

function nearBuilding(x, z, margin) {
  for (const cottage of cottages) {
    const radius = Math.hypot(cottage.size.width, cottage.size.depth) * 0.55 + margin;
    if (Math.hypot(x - cottage.position.x, z - cottage.position.z) < radius) return true;
  }
  const pond = landmarks.pond;
  if (Math.hypot(x - pond.x, z - pond.z) < 8 + margin) return true;
  const windmill = buildings.windmill;
  return Math.hypot(x - windmill.x, z - windmill.z) < 6 + margin;
}

function isOpen(x, z, margin) {
  return !nearRoad(x, z, margin) && !nearBuilding(x, z, margin);
}

function collectTreeLocations() {
  const locations = [];
  for (let index = 0; index < 42 && locations.length < TREE_TARGET; index++) {
    const angle = (index / 42) * Math.PI * 2;
    const radius = 46 + (noise2(index * 2.4, 5.8) - 0.5) * 5;
    const x = Math.sin(angle) * radius;
    const z = Math.cos(angle) * radius;
    if (z > 35 && Math.abs(x) < 13) continue;
    if (isOpen(x, z, 2.5)) locations.push({ x, z });
  }

  const orchard = [
    [-35, -9], [-36, -19], [-28, -29], [-19, 31], [23, 34], [34, 22],
    [38, 14], [23, -10], [-36, -31], [8, 35], [-34, 25], [36, -29],
  ];
  for (const [x, z] of orchard) {
    if (locations.length >= TREE_TARGET || !isOpen(x, z, 2.5)) continue;
    locations.push({ x, z });
  }
  return locations;
}

function makeInstance(geometry, material, count, name) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  return mesh;
}

function fillTreeBatch(locations) {
  const trunkGeometry = new THREE.CylinderGeometry(0.22, 0.31, 1.9, 7);
  trunkGeometry.translate(0, 0.95, 0);
  const lowerGeometry = new THREE.ConeGeometry(1.5, 2.85, 8);
  lowerGeometry.translate(0, 2.25, 0);
  const upperGeometry = new THREE.ConeGeometry(1.05, 2.25, 8);
  upperGeometry.translate(0, 3.8, 0);
  const trunkMaterial = makeToonMaterial({ color: 0xffffff, vertexColors: true });
  const canopyMaterial = makeToonMaterial({ color: 0xffffff, vertexColors: true });
  const trunk = makeInstance(trunkGeometry, trunkMaterial, locations.length, 'instanced-tree-trunks');
  const lower = makeInstance(lowerGeometry, canopyMaterial, locations.length, 'instanced-tree-canopy-lower');
  const upper = makeInstance(upperGeometry, canopyMaterial, locations.length, 'instanced-tree-canopy-upper');
  const placement = new THREE.Object3D();
  const trunkColor = new THREE.Color();
  const canopyColor = new THREE.Color();

  locations.forEach(({ x, z }, index) => {
    const scale = 0.78 + noise2(index * 3.7, 9.2) * 0.62;
    placement.position.set(x, getTerrainHeight(x, z), z);
    placement.rotation.y = noise2(index * 1.9, 27) * Math.PI;
    placement.scale.setScalar(scale);
    placement.updateMatrix();
    trunk.setMatrixAt(index, placement.matrix);
    lower.setMatrixAt(index, placement.matrix);
    upper.setMatrixAt(index, placement.matrix);
    trunkColor.copy(colors.trunk[index % colors.trunk.length]);
    canopyColor.copy(colors.canopy[(index + Math.floor(index / 3)) % colors.canopy.length]);
    trunk.setColorAt(index, trunkColor);
    lower.setColorAt(index, canopyColor);
    upper.setColorAt(index, canopyColor);
  });
  trunk.instanceColor.needsUpdate = true;
  lower.instanceColor.needsUpdate = true;
  upper.instanceColor.needsUpdate = true;
  return { count: locations.length, meshes: [trunk, lower, upper] };
}

function nextRandom(seed) {
  seed.value = (seed.value * 1664525 + 1013904223) >>> 0;
  return seed.value / 4294967296;
}

function collectGrassLocations() {
  const locations = [];
  const seed = { value: 0x4a6f };
  let attempts = 0;
  while (locations.length < GRASS_TARGET && attempts < GRASS_TARGET * 10) {
    attempts += 1;
    const x = nextRandom(seed) * 100 - 50;
    const z = nextRandom(seed) * 100 - 50;
    if (!isOpen(x, z, 2.15)) continue;
    locations.push({ x, z });
  }
  return locations;
}

function createGrassBatch(locations) {
  const geometry = new THREE.PlaneGeometry(0.2, 0.46, 1, 1);
  geometry.translate(0, 0.23, 0);
  const material = makeToonMaterial({ color: 0x659756, side: THREE.DoubleSide });
  const grass = makeInstance(geometry, material, locations.length, 'instanced-grass-tufts');
  const placement = new THREE.Object3D();
  locations.forEach(({ x, z }, index) => {
    placement.position.set(x, getTerrainHeight(x, z) + 0.015, z);
    placement.rotation.y = noise2(index * 2.1, 17) * Math.PI;
    placement.scale.setScalar(0.7 + noise2(index * 4.8, 31) * 0.8);
    placement.updateMatrix();
    grass.setMatrixAt(index, placement.matrix);
  });
  return grass;
}

export function createBuenaVegetation() {
  const group = new THREE.Group();
  group.name = 'buena-instanced-vegetation';
  const treeBatch = fillTreeBatch(collectTreeLocations());
  const grassLocations = collectGrassLocations();
  group.add(...treeBatch.meshes, createGrassBatch(grassLocations));
  return {
    group,
    stats: Object.freeze({
      treeInstances: treeBatch.count,
      grassInstances: grassLocations.length,
      treeDrawCalls: 3,
      grassDrawCalls: 1,
    }),
  };
}
