import * as THREE from 'three';
import { VILLAGE_LAYOUT } from '../../data/village.js';
import { makeToonMaterial } from '../../systems/toon.js';

const { terrain, roads, landmarks } = VILLAGE_LAYOUT;
const worldHalf = terrain.worldSize / 2;

const palette = {
  grassLow: new THREE.Color(0x6f985a),
  grassHigh: new THREE.Color(0xa4c476),
  dirtLow: new THREE.Color(0x9a7048),
  dirtHigh: new THREE.Color(0xc59a65),
  stoneLow: new THREE.Color(0x9c9385),
  stoneHigh: new THREE.Color(0xd1c4aa),
  bank: 0xa98b65,
  water: 0x79b8c2,
  hill: 0x668d54,
};

const fract = (value) => value - Math.floor(value);

function noise2(x, z) {
  return fract(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453);
}

function smoothstep(edge0, edge1, value) {
  const t = THREE.MathUtils.clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Shared by the ground and raised ribbons so later collision can reuse the same height field. */
export function getTerrainHeight(x, z) {
  const edge = smoothstep(28, worldHalf, Math.max(Math.abs(x), Math.abs(z)));
  const rolling = 0.055 * Math.sin(x * 0.19 + z * 0.07)
    + 0.045 * Math.cos(z * 0.16 - x * 0.05)
    + 0.025 * Math.sin((x + z) * 0.31);
  const northernRise = smoothstep(24, worldHalf, -z) * 0.28;
  const borderLift = edge * (0.08 + noise2(x * 0.07, z * 0.07) * 0.18);
  return rolling * (1 - edge * 0.45) + northernRise + borderLift;
}

function grassColor(x, z) {
  const variation = THREE.MathUtils.clamp(
    0.18 + noise2(x * 0.17 + 4, z * 0.17 - 9) * 0.7
      + Math.sin((x - z) * 0.08) * 0.08,
    0,
    1,
  );
  return palette.grassLow.clone().lerp(palette.grassHigh, variation);
}

function createGround() {
  const geometry = new THREE.PlaneGeometry(terrain.worldSize, terrain.worldSize, terrain.segments, terrain.segments);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const color = new THREE.Color();

  for (let index = 0; index < position.count; index++) {
    const x = position.getX(index);
    const z = -position.getY(index);
    position.setXYZ(index, x, getTerrainHeight(x, z), z);
    color.copy(grassColor(x, z));
    colors[index * 3] = color.r;
    colors[index * 3 + 1] = color.g;
    colors[index * 3 + 2] = color.b;
  }

  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  const ground = new THREE.Mesh(
    geometry,
    makeToonMaterial({ color: 0xffffff, vertexColors: true }),
  );
  ground.name = 'buena-ground';
  ground.castShadow = true;
  ground.receiveShadow = true;
  return ground;
}

function createCurve(points) {
  return new THREE.CatmullRomCurve3(
    points.map(({ x, z }) => new THREE.Vector3(x, 0, z)),
    false,
    'centripetal',
    0.35,
  );
}

function createRoadRibbon(points, width, lowColor, highColor, yOffset, name) {
  const curve = createCurve(points);
  const sampleCount = Math.max(32, points.length * 18);
  const positions = [];
  const colors = [];
  const left = new THREE.Vector3();
  const right = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const color = new THREE.Color();

  for (let index = 0; index < sampleCount; index++) {
    const t = index / (sampleCount - 1);
    const center = curve.getPointAt(t);
    tangent.copy(curve.getTangentAt(t)).setY(0).normalize();
    normal.set(-tangent.z, 0, tangent.x);
    left.copy(center).addScaledVector(normal, width / 2);
    right.copy(center).addScaledVector(normal, -width / 2);
    left.y = getTerrainHeight(left.x, left.z) + yOffset;
    right.y = getTerrainHeight(right.x, right.z) + yOffset;
    positions.push(left.x, left.y, left.z, right.x, right.y, right.z);

    const shade = 0.88 + noise2(index * 0.31, points.length * 4.7) * 0.16;
    color.copy(lowColor).lerp(highColor, (index % 7) / 6).multiplyScalar(shade);
    colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
  }

  const indices = [];
  for (let index = 0; index < sampleCount - 1; index++) {
    const next = index + 1;
    indices.push(index * 2, next * 2, index * 2 + 1, next * 2, next * 2 + 1, index * 2 + 1);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const material = makeToonMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide });
  material.polygonOffset = true;
  material.polygonOffsetFactor = -1;
  material.polygonOffsetUnits = -1;
  const road = new THREE.Mesh(geometry, material);
  road.name = name;
  road.receiveShadow = true;
  return { road, curve };
}

function createCobbleDetails(curve) {
  const geometry = new THREE.DodecahedronGeometry(0.19, 0);
  const material = makeToonMaterial({ color: 0xb9ad98 });
  const cobbles = new THREE.InstancedMesh(geometry, material, 82);
  const placement = new THREE.Object3D();
  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let index = 0; index < cobbles.count; index++) {
    const t = (index + 0.5) / cobbles.count;
    const center = curve.getPointAt(t);
    tangent.copy(curve.getTangentAt(t)).setY(0).normalize();
    normal.set(-tangent.z, 0, tangent.x);
    const offset = (noise2(index * 1.7, 3.2) - 0.5) * 2.15;
    placement.position.copy(center).addScaledVector(normal, offset);
    placement.position.y = getTerrainHeight(placement.position.x, placement.position.z) + 0.15;
    placement.rotation.set(
      noise2(index, 12) * 0.35,
      noise2(index, 29) * Math.PI,
      noise2(index, 47) * 0.35,
    );
    const scale = 0.65 + noise2(index, 61) * 0.65;
    placement.scale.set(scale, 0.42 + noise2(index, 71) * 0.25, scale * 0.82);
    placement.updateMatrix();
    cobbles.setMatrixAt(index, placement.matrix);
  }

  cobbles.name = 'central-cobbles';
  cobbles.castShadow = true;
  cobbles.receiveShadow = true;
  return cobbles;
}

function createRoads() {
  const group = new THREE.Group();
  group.name = 'village-roads';

  const dirtRoads = [
    createRoadRibbon(roads.main, 4.4, palette.dirtLow, palette.dirtHigh, 0.045, 'main-dirt-road'),
    createRoadRibbon(roads.eastBranch, 3.4, palette.dirtLow, palette.dirtHigh, 0.047, 'east-dirt-road'),
    createRoadRibbon(roads.cottageLane, 3.1, palette.dirtLow, palette.dirtHigh, 0.049, 'cottage-dirt-lane'),
  ];
  for (const { road } of dirtRoads) group.add(road);

  const stone = createRoadRibbon(
    roads.stoneSection,
    3.45,
    palette.stoneLow,
    palette.stoneHigh,
    0.072,
    'central-stone-road',
  );
  group.add(stone.road, createCobbleDetails(stone.curve));
  return group;
}

function createPond() {
  const group = new THREE.Group();
  group.name = 'future-pond';
  const { x, z } = landmarks.pond;
  const y = getTerrainHeight(x, z) + 0.025;

  const bank = new THREE.Mesh(
    new THREE.RingGeometry(5.7, 7.1, 40),
    makeToonMaterial({ color: palette.bank, side: THREE.DoubleSide }),
  );
  bank.rotation.x = -Math.PI / 2;
  bank.position.set(x, y - 0.01, z);
  bank.receiveShadow = true;

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(5.7, 40),
    makeToonMaterial({
      color: palette.water,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(x, y, z);
  water.receiveShadow = true;
  water.userData.futurePond = true;
  const ripples = [];
  const rippleGeometry = new THREE.RingGeometry(0.16, 0.22, 32);
  const ripplePositions = [[-0.92, 4.56], [0.62, 4.26], [1.68, 3.92], [-1.86, 4.02]];
  for (const [offsetX, offsetZ] of ripplePositions) {
    const ripple = new THREE.Mesh(
      rippleGeometry,
      new THREE.MeshBasicMaterial({
        color: 0xdaf5ed,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    ripple.name = 'pond-water-ripple';
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.set(x + offsetX, y + 0.012, z + offsetZ);
    ripple.userData.phase = (ripples.length / ripplePositions.length) * Math.PI * 2;
    ripple.renderOrder = 1;
    ripples.push(ripple);
    group.add(ripple);
  }
  let elapsed = 0;
  group.userData.update = (dt) => {
    elapsed += Math.max(0, dt);
    for (const ripple of ripples) {
      const pulse = (elapsed * 0.72 + ripple.userData.phase) % (Math.PI * 2);
      const progress = pulse / (Math.PI * 2);
      ripple.scale.setScalar(0.7 + progress * 1.7);
      ripple.material.opacity = 0.24 * (1 - progress) ** 1.4;
    }
  };
  group.add(bank, water);
  return group;
}

function createHill(x, z, scaleX, scaleY, scaleZ, material) {
  const hill = new THREE.Mesh(
    new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    material,
  );
  hill.position.set(x, getTerrainHeight(x, z) - 0.03, z);
  hill.scale.set(scaleX, scaleY, scaleZ);
  hill.castShadow = true;
  hill.receiveShadow = true;
  return hill;
}

function createHills() {
  const group = new THREE.Group();
  group.name = 'village-hill-ring';
  const material = makeToonMaterial({ color: palette.hill, rim: 0.1 });
  const hills = [
    [-48, -35, 14, 3.8, 9], [-34, -50, 15, 3.2, 9], [-2, -51, 16, 3.5, 10],
    [31, -48, 14, 3.7, 9], [50, -27, 10, 3.2, 14], [51, 7, 11, 3.4, 13],
    [43, 37, 15, 3.1, 9], [13, 51, 16, 3.5, 9], [-21, 50, 14, 3.1, 10],
    [-49, 29, 11, 3.6, 14], [-52, -1, 10, 3.1, 12],
  ];
  for (const [x, z, scaleX, scaleY, scaleZ] of hills) {
    group.add(createHill(x, z, scaleX, scaleY, scaleZ, material));
  }
  return group;
}

export function createBuenaTerrain() {
  const terrainGroup = new THREE.Group();
  terrainGroup.name = 'buena-village-terrain';
  const pond = createPond();
  terrainGroup.add(createGround(), createHills(), createRoads(), pond);
  terrainGroup.userData.update = (dt) => pond.userData.update?.(dt);
  return terrainGroup;
}
