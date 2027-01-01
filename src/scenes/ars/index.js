import { decoratePalace } from './manor.js';
import { loadCourt, dress } from './cast.js';
import * as THREE from 'three';
import { createTravelMage } from '../../entities/rudeus.js';
import { createVillager } from '../../entities/villager.js';
import { messages, onLangChange, renderBilingual } from '../../i18n/index.js';
import * as cameraRig from '../../systems/cameraRig.js';
import { createInteractionSystem } from '../../systems/interaction.js';
import { createPlayerController } from '../../systems/playerController.js';
import { bindDuskLights } from '../../systems/lightingPresets.js';
import { createOutdoorScene } from '../../systems/renderer.js';
import { batchStaticParts } from '../../systems/staticParts.js';
import { makeToonMaterial, RIM_STRENGTH } from '../../systems/toon.js';
import { createWaypointPrompt } from '../../ui/waypointPrompt.js';
import { createGrandArena } from './arena.js';
import { ARENA_ANGLE, constrainArsBoundary } from './arenaLayout.js';
import { createArenaShow } from './arenaShow.js';

const WALL_RADIUS = 40;
const cube = new THREE.BoxGeometry();
const PLAYER_RADIUS = 0.55;
const PLAYABLE_RADIUS = 36.25;
const GATE_ANGLE = Math.PI;

const ARS_LAYOUT = Object.freeze({
  spawn: Object.freeze({ x: 0, y: 0, z: 27 }),
  palace: Object.freeze({ x: 0, z: -32 }),
  teaTable: Object.freeze({ x: 7, z: -22.3 }),
});

const PALACE_OBSTACLES = Object.freeze([
  Object.freeze({ minX: -14.5, maxX: 14.5, minZ: -37.5, maxZ: -28.8 }),
  Object.freeze({ minX: -14.2, maxX: -10, minZ: -36.95, maxZ: -27.45 }),
  Object.freeze({ minX: 10, maxX: 14.2, minZ: -36.95, maxZ: -27.45 }),
  Object.freeze({ minX: -15.5, maxX: -13.1, minZ: -29.6, maxZ: -15.4 }),
  Object.freeze({ minX: 13.1, maxX: 15.5, minZ: -29.6, maxZ: -15.4 }),
]);

const ROUND_OBSTACLES = Object.freeze([
  Object.freeze({ x: 0, z: 0, radius: 4.8 }),
  Object.freeze({ x: 0, z: -23.5, radius: 2.2 }),
  Object.freeze({ x: ARS_LAYOUT.teaTable.x, z: ARS_LAYOUT.teaTable.z, radius: 1.85 }),
]);

function addMesh(group, geometry, material, name, { castShadow = true, receiveShadow = true } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  group.add(mesh);
  return mesh;
}

function addBox(group, size, position, material, name, rotationY = 0) {
  const mesh = addMesh(group, cube, material, name);
  mesh.scale.set(...size);
  mesh.position.set(position.x, position.y, position.z);
  mesh.rotation.y = rotationY;
  return mesh;
}

function createMaterials() {
  return {
    plaza: makeToonMaterial({ color: 0x9d9b92 }),
    plazaLight: makeToonMaterial({ color: 0xbab5a6 }),
    pavingLine: makeToonMaterial({ color: 0x77766f }),
    wall: makeToonMaterial({ color: 0x777b7d, rim: RIM_STRENGTH.landmark }),
    wallLight: makeToonMaterial({ color: 0xa9a9a0, rim: RIM_STRENGTH.landmark }),
    wallShade: makeToonMaterial({ color: 0x565d62 }),
    towerRoof: makeToonMaterial({ color: 0x4f5966, rim: RIM_STRENGTH.landmark }),
    arch: makeToonMaterial({ color: 0xd1c9b3, rim: RIM_STRENGTH.landmark }),
    palace: makeToonMaterial({ color: 0xe9e7dc, rim: RIM_STRENGTH.landmark }),
    palaceShade: makeToonMaterial({ color: 0xbcc2c3 }),
    palaceRoof: makeToonMaterial({ color: 0x8b99a2, rim: RIM_STRENGTH.landmark }),
    marble: makeToonMaterial({ color: 0xf5f0dd }),
    water: makeToonMaterial({ color: 0x68b8c3, transparent: true, opacity: 0.78 }),
    flag: makeToonMaterial({ color: 0x9e3440, side: THREE.DoubleSide }),
    flagLight: makeToonMaterial({ color: 0xd3a34e, side: THREE.DoubleSide }),
    gardenBed: makeToonMaterial({ color: 0x536b43 }),
    hedge: makeToonMaterial({ color: 0x3f6541 }),
    flower: makeToonMaterial({ color: 0xd34c4d }),
    flowerLight: makeToonMaterial({ color: 0xe3b552 }),
    bronze: makeToonMaterial({ color: 0x8d6a43, rim: 0.12 }),
    patina: makeToonMaterial({ color: 0x668d82, rim: RIM_STRENGTH.landmark }),
    tableWood: makeToonMaterial({ color: 0x76503a }),
    tableCloth: makeToonMaterial({ color: 0xe9dfc9 }),
    tea: makeToonMaterial({ color: 0xb46b43, emissive: 0x4c2315, emissiveIntensity: 0.35 }),
    porcelain: makeToonMaterial({ color: 0xf7f1dd }),
    pastry: makeToonMaterial({ color: 0xc78a50 }),
    pastryLight: makeToonMaterial({ color: 0xe6c078 }),
    iron: makeToonMaterial({ color: 0x343c43 }),
    lamp: makeToonMaterial({ color: 0x6a4a37 }),
    lampGlow: makeToonMaterial({
      color: 0xffc56f,
      emissive: 0xff8a2c,
      emissiveIntensity: 2.2,
      transparent: true,
      opacity: 0.94,
    }),
  };
}

function createPlaza(materials) {
  const group = new THREE.Group();
  group.name = 'ars-grand-stone-plaza';
  addMesh(
    group,
    new THREE.CylinderGeometry(WALL_RADIUS + 1.5, WALL_RADIUS + 2.1, 0.34, 96),
    materials.wallShade,
    'ars-plaza-foundation',
  ).position.y = -0.22;
  addMesh(
    group,
    new THREE.CylinderGeometry(WALL_RADIUS - 0.45, WALL_RADIUS - 0.1, 0.28, 96),
    materials.plaza,
    'ars-plaza-paving',
  ).position.y = -0.02;

  for (const [radius, tube] of [[7, 0.07], [13, 0.055], [20, 0.045], [28, 0.035], [35, 0.03]]) {
    const ring = addMesh(
      group,
      new THREE.TorusGeometry(radius, tube, 6, 96),
      materials.pavingLine,
      `ars-plaza-ring-${radius}`,
      { castShadow: false },
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.14;
  }

  const spokes = [];
  for (let index = 0; index < 16; index++) {
    const angle = index * Math.PI / 8;
    spokes.push(
      new THREE.Vector3(Math.sin(angle) * 5, 0.145, Math.cos(angle) * 5),
      new THREE.Vector3(Math.sin(angle) * 35, 0.145, Math.cos(angle) * 35),
    );
  }
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(spokes),
    new THREE.LineBasicMaterial({ color: 0x77766f }));
  lines.name = 'ars-plaza-radial-paving';
  group.add(lines);
  batchStaticParts(group);
  return group;
}

function createTower(group, position, materials, name) {
  addMesh(group, new THREE.CylinderGeometry(3.35, 3.8, 11.8, 12), materials.wallLight, `${name}-body`).position.set(
    position.x,
    5.9,
    position.z,
  );
  addMesh(group, new THREE.CylinderGeometry(3.95, 3.95, 0.5, 12), materials.wall, `${name}-base`).position.set(
    position.x,
    0.28,
    position.z,
  );
  addMesh(group, new THREE.ConeGeometry(4.3, 3.8, 12), materials.towerRoof, `${name}-roof`).position.set(
    position.x,
    13.7,
    position.z,
  );
  const windows = new THREE.Group();
  windows.position.set(position.x, 0, position.z);
  group.add(windows);
  for (let i = 0; i < 12; i++) {
    const angle = (i + .5) * Math.PI / 6;
    const bay = new THREE.Group();
    bay.rotation.y = angle;
    windows.add(bay);
    addBox(bay, [1.04, 1.79, .18], { x: 0, y: 9.75, z: 3.33 }, materials.wallShade, 'tower-recess');
    addBox(bay, [.66, 1.52, .13], { x: 0, y: 9.75, z: 3.4 }, materials.lampGlow, 'tower-window');
    addBox(bay, [.09, 1.52, .14], { x: 0, y: 9.75, z: 3.43 }, materials.iron, 'tower-mullion');
    addBox(bay, [1.35, .19, .58], { x: 0, y: 8.8, z: 3.4 }, materials.arch, 'tower-sill');
  }
  for (const y of [4.3, 11.44]) {
    addMesh(windows, new THREE.CylinderGeometry(3.88, 3.72, .32, 12), materials.wallShade, 'tower-cornice').position.y = y;
  }
  const band = addMesh(group, new THREE.TorusGeometry(3.5, 0.13, 6, 16), materials.wallShade, `${name}-band`);
  band.rotation.x = Math.PI / 2;
  band.position.set(position.x, 8.2, position.z);
}

function createCityWalls(materials) {
  const group = new THREE.Group();
  group.name = 'ars-circular-city-walls';
  const segmentCount = 48;
  for (let index = 0; index < segmentCount; index++) {
    const angle = index * Math.PI * 2 / segmentCount;
    const gateDistance = Math.abs(Math.atan2(Math.sin(angle - GATE_ANGLE), Math.cos(angle - GATE_ANGLE)));
    if (gateDistance < 0.24 || Math.abs(angle - ARENA_ANGLE) < 0.19) continue;
    const x = Math.sin(angle) * WALL_RADIUS;
    const z = Math.cos(angle) * WALL_RADIUS;
    addBox(group, [5.35, 9.5, 1.35], { x, y: 4.75, z }, materials.wall, `ars-wall-segment-${index}`, angle);

    const merlon = addBox(group, [1.55, 1.55, 1.55], { x, y: 10.2, z }, materials.wallLight, `ars-wall-merlon-${index}`, angle);
    merlon.castShadow = true;
  }

  const towerAngles = [0, Math.PI / 4, Math.PI / 2, Math.PI * 3 / 4, Math.PI * 5 / 4, Math.PI * 3 / 2, Math.PI * 7 / 4];
  for (const [index, angle] of towerAngles.entries()) {
    createTower(group, {
      x: Math.sin(angle) * (WALL_RADIUS + 0.35),
      z: Math.cos(angle) * (WALL_RADIUS + 0.35),
    }, materials, `ars-wall-tower-${index}`);
  }

  createTower(group, { x: -6.4, z: -WALL_RADIUS - 0.35 }, materials, 'ars-south-gate-tower-west');
  createTower(group, { x: 6.4, z: -WALL_RADIUS - 0.35 }, materials, 'ars-south-gate-tower-east');

  const gateArch = addMesh(
    group,
    new THREE.TorusGeometry(6.4, 0.75, 8, 28, Math.PI),
    materials.arch,
    'ars-south-gate-arch',
  );
  gateArch.position.set(0, 6.1, -WALL_RADIUS - 1.05);
  addBox(group, [12.6, 0.8, 1.4], { x: 0, y: 0.45, z: -WALL_RADIUS - 0.5 }, materials.arch, 'ars-south-gate-threshold');
  batchStaticParts(group);
  return group;
}

function createFlag(group, position, materials, name, material = materials.flag) {
  const pole = addMesh(group, new THREE.CylinderGeometry(0.055, 0.08, 5.4, 8), materials.iron, `${name}-pole`);
  pole.position.set(position.x, position.y + 2.7, position.z);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 2.5, 0,
    2.4, 2.05, 0,
    1.75, 0.95, 0,
    0, 0.95, 0,
  ], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  const flag = new THREE.Mesh(geometry, material);
  flag.name = `${name}-cloth`;
  flag.position.set(position.x + 0.05, position.y, position.z);
  flag.userData.phase = position.x * 0.17 + position.z * 0.11;
  group.add(flag);
  return flag;
}

function createHeraldryFlag(group, position, materials, name) {
  const flag = createFlag(group, position, materials, name);
  const emblem = addMesh(group, new THREE.CircleGeometry(0.25, 8), materials.flagLight, `${name}-emblem`, {
    castShadow: false,
    receiveShadow: false,
  });
  emblem.position.set(position.x + 1.18, position.y + 1.62, position.z - 0.035);
  return flag;
}

function createColumn(group, position, materials, name) {
  addMesh(group, new THREE.CylinderGeometry(0.47, 0.62, 3.9, 12), materials.marble, `${name}-shaft`).position.set(
    position.x,
    2.05,
    position.z,
  );
  addMesh(group, new THREE.CylinderGeometry(0.8, 0.72, 0.22, 12), materials.palaceShade, `${name}-base`).position.set(
    position.x,
    0.18,
    position.z,
  );
  addMesh(group, new THREE.CylinderGeometry(0.72, 0.58, 0.24, 12), materials.palaceShade, `${name}-capital`).position.set(
    position.x,
    4.08,
    position.z,
  );
}

function createFlowerBed(group, position, materials, name, roses) {
  addBox(group, [4.8, 0.18, 2.25], { x: position.x, y: 0.19, z: position.z }, materials.gardenBed, `${name}-soil`);
  addBox(group, [5.05, 0.24, 0.16], { x: position.x, y: 0.27, z: position.z - 1.12 }, materials.marble, `${name}-front-border`);
  addBox(group, [5.05, 0.24, 0.16], { x: position.x, y: 0.27, z: position.z + 1.12 }, materials.marble, `${name}-back-border`);
  for (let index = 0; index < 3; index++) {
    const x = position.x - 1.55 + index * 1.55;
    if (roses) {
      const bush = roses.clone();
      const bounds = new THREE.Box3().setFromObject(bush);
      const scale = 1.17 / (bounds.max.x - bounds.min.x);
      bush.scale.multiplyScalar(scale);
      bush.position.set(x, .25 - bounds.min.y * scale, position.z);
      bush.rotation.y = index * 2;
      group.add(bush);
      continue;
    }
    const shrub = addMesh(group, new THREE.SphereGeometry(0.5, 10, 7), materials.hedge, `${name}-shrub-${index}`);
    shrub.position.set(x, 0.63, position.z + (index % 2 ? 0.25 : -0.25));
    shrub.scale.set(1.15, 0.72, 0.82);
    const flower = addMesh(group, new THREE.ConeGeometry(0.12, 0.34, 7), index % 2 ? materials.flowerLight : materials.flower, `${name}-flower-${index}`);
    flower.position.set(x, 1.05, position.z + (index % 2 ? -0.22 : 0.28));
  }
}

function createPalaceCourtyard(materials, { roses, manor }) {
  const group = new THREE.Group();
  group.name = 'ars-silver-palace-courtyard';
  addBox(group, [29, 0.22, 15], { x: 0, y: 0.18, z: -22.3 }, materials.marble, 'ars-palace-courtyard-floor');
  addBox(group, [1, 2.2, 15], { x: -15, y: 1.1, z: -22.3 }, materials.palaceShade, 'ars-courtyard-wall-west');
  addBox(group, [1, 2.2, 15], { x: 15, y: 1.1, z: -22.3 }, materials.palaceShade, 'ars-courtyard-wall-east');
  addBox(group, [29, 1.6, 1], { x: 0, y: 0.8, z: -29.3 }, materials.palaceShade, 'ars-courtyard-wall-north');

  for (const side of [-1, 1]) {
    for (const [index, z] of [-17.3, -20.3, -23.3, -26.3, -28.2].entries()) {
      createColumn(group, { x: side * 13.15, z }, materials, `ars-courtyard-colonnade-${side}-${index}`);
    }
  }

  addBox(group, [24, 8.4, 4.8], { x: 0, y: 4.2, z: -34.1 }, materials.palace, 'ars-silver-palace-main-hall');
  addBox(group, [4.2, 6.4, 9.5], { x: -12.1, y: 3.2, z: -32.2 }, materials.palaceShade, 'ars-silver-palace-west-wing');
  addBox(group, [4.2, 6.4, 9.5], { x: 12.1, y: 3.2, z: -32.2 }, materials.palaceShade, 'ars-silver-palace-east-wing');
  addBox(group, [8.8, 12.5, 5.8], { x: 0, y: 6.25, z: -36.1 }, materials.palace, 'ars-silver-palace-central-tower');
  addMesh(group, new THREE.ConeGeometry(5.5, 3.8, 4), materials.palaceRoof, 'ars-silver-palace-central-roof').position.set(0, 14.4, -36.1);
  addMesh(group, new THREE.ConeGeometry(0.75, 3.6, 8), materials.flagLight, 'ars-silver-palace-spire').position.set(0, 18.1, -36.1);
  addBox(group, [5.2, 3.5, 0.3], { x: 0, y: 2.05, z: -31.6 }, materials.palaceShade, 'ars-silver-palace-entrance');

  const gateArch = addMesh(
    group,
    new THREE.TorusGeometry(4.8, 0.35, 8, 24, Math.PI),
    materials.palace,
    'ars-courtyard-entrance-arch',
  );
  gateArch.position.set(0, 3.4, -15.05);
  addBox(group, [1.1, 3.1, 1.1], { x: -4.8, y: 1.55, z: -15.05 }, materials.palace, 'ars-courtyard-gate-pillar-west');
  addBox(group, [1.1, 3.1, 1.1], { x: 4.8, y: 1.55, z: -15.05 }, materials.palace, 'ars-courtyard-gate-pillar-east');

  addMesh(group, new THREE.CylinderGeometry(1.7, 1.95, 0.7, 16), materials.marble, 'ars-courtyard-statue-base').position.set(0, 0.55, -23.5);
  addMesh(group, new THREE.CylinderGeometry(0.48, 0.75, 2.8, 10), materials.patina, 'ars-courtyard-statue-pedestal').position.set(0, 2.3, -23.5);
  addMesh(group, new THREE.ConeGeometry(0.68, 1.55, 10), materials.patina, 'ars-courtyard-statue-torso').position.set(0, 4.35, -23.5);
  addMesh(group, new THREE.SphereGeometry(0.46, 10, 8), materials.patina, 'ars-courtyard-statue-head').position.set(0, 5.38, -23.5);
  addMesh(group, new THREE.SphereGeometry(0.62, 10, 7), materials.patina, 'ars-courtyard-statue-orb').position.set(0, 6.02, -23.5);

  const flags = [
    createFlag(group, { x: -10.6, y: 8.1, z: -35.2 }, materials, 'ars-palace-flag-west'),
    createFlag(group, { x: 10.6, y: 8.1, z: -35.2 }, materials, 'ars-palace-flag-east'),
    createFlag(group, { x: 0, y: 15.4, z: -36.1 }, materials, 'ars-palace-flag-center', materials.flagLight),
    createHeraldryFlag(group, { x: -4.8, y: 3.3, z: -15.35 }, materials, 'ars-courtyard-banner-west'),
    createHeraldryFlag(group, { x: 4.8, y: 3.3, z: -15.35 }, materials, 'ars-courtyard-banner-east'),
  ];
  for (const [index, position] of [
    { x: -8.5, z: -18.5 },
    { x: 8.5, z: -18.5 },
    { x: -8.5, z: -26.1 },
    { x: 8.5, z: -26.1 },
  ].entries()) createFlowerBed(group, position, materials, `ars-courtyard-flower-bed-${index}`, roses);
  decoratePalace(group, manor, materials);
  batchStaticParts(group, part => !flags.includes(part));
  return {
    group,
    update(elapsed) {
      flags.forEach((flag, index) => {
        flag.rotation.z = Math.sin(elapsed * 2.1 + flag.userData.phase + index) * 0.045;
      });
    },
  };
}

function createAfternoonTeaTable(materials) {
  const group = new THREE.Group();
  group.name = 'ars-afternoon-tea-table';
  group.position.set(ARS_LAYOUT.teaTable.x, 0, ARS_LAYOUT.teaTable.z);
  addMesh(group, new THREE.CylinderGeometry(1.65, 1.8, 0.18, 24), materials.tableWood, 'ars-tea-tabletop').position.y = 1.18;
  addMesh(group, new THREE.CylinderGeometry(0.22, 0.42, 1.08, 12), materials.tableWood, 'ars-tea-table-pedestal').position.y = 0.56;
  addMesh(group, new THREE.CylinderGeometry(1.48, 1.52, 0.035, 24), materials.tableCloth, 'ars-tea-tablecloth').position.y = 1.285;

  for (const [index, x] of [-1.05, 0, 1.05].entries()) {
    const saucer = addMesh(group, new THREE.CylinderGeometry(0.27, 0.3, 0.045, 12), materials.porcelain, `ars-tea-saucer-${index}`);
    saucer.position.set(x, 1.36, 0.25);
    const cup = addMesh(group, new THREE.CylinderGeometry(0.16, 0.13, 0.16, 12), materials.porcelain, `ars-tea-cup-${index}`);
    cup.position.set(x, 1.46, 0.25);
    const tea = addMesh(group, new THREE.CylinderGeometry(0.105, 0.105, 0.012, 12), materials.tea, `ars-tea-cup-fill-${index}`);
    tea.position.set(x, 1.545, 0.25);
  }

  const pot = new THREE.Group();
  pot.name = 'ars-tea-pot';
  addMesh(pot, new THREE.SphereGeometry(0.42, 12, 9), materials.porcelain, 'tea-pot-body').scale.set(1.15, 0.82, 1);
  addMesh(pot, new THREE.CylinderGeometry(0.18, 0.22, 0.08, 12), materials.tea, 'tea-pot-tea').position.y = 0.33;
  const lid = addMesh(pot, new THREE.TorusGeometry(0.2, 0.035, 6, 12), materials.bronze, 'tea-pot-lid');
  lid.rotation.x = Math.PI / 2;
  lid.position.y = 0.39;
  const handle = addMesh(pot, new THREE.TorusGeometry(0.31, 0.045, 6, 14, Math.PI), materials.bronze, 'tea-pot-handle');
  handle.rotation.z = Math.PI / 2;
  handle.position.set(-0.35, 0.03, 0);
  pot.position.set(-0.38, 1.68, -0.25);
  group.add(pot);

  const stand = new THREE.Group();
  stand.name = 'ars-pastry-stand';
  addMesh(stand, new THREE.CylinderGeometry(0.06, 0.09, 1.25, 8), materials.bronze, 'pastry-stand-post').position.y = 0.64;
  for (const [index, y] of [0.24, 0.86].entries()) {
    addMesh(stand, new THREE.CylinderGeometry(index ? 0.62 : 0.72, index ? 0.66 : 0.76, 0.08, 16), materials.porcelain, `pastry-stand-plate-${index}`).position.y = y;
    for (let pastryIndex = 0; pastryIndex < 3; pastryIndex++) {
      const pastry = addMesh(stand, new THREE.SphereGeometry(0.14, 8, 6), pastryIndex % 2 ? materials.pastryLight : materials.pastry, `pastry-${index}-${pastryIndex}`);
      const angle = pastryIndex * Math.PI * 2 / 3;
      pastry.position.set(Math.cos(angle) * 0.3, y + 0.12, Math.sin(angle) * 0.3);
      pastry.scale.set(1.15, 0.62, 1);
    }
  }
  stand.position.set(0.72, 1.3, -0.18);
  group.add(stand);

  for (const [index, x] of [-1.65, 1.65].entries()) {
    const chair = new THREE.Group();
    chair.name = `ars-tea-chair-${index}`;
    chair.position.set(x, 0, 0.1);
    addBox(chair, [0.85, 0.18, 0.85], { x: 0, y: 0.55, z: 0 }, materials.tableWood, 'tea-chair-seat');
    for (const dx of [-.33, .33]) {
      for (const dz of [-.33, .33]) {
        addBox(chair, [.075,.52,.075], { x: dx, y: .26, z: dz }, materials.tableWood, 'chair-leg');
      }
    }
    for (let i = -2; i <= 2; i++) {
      addBox(chair, [.06,.78,.065], { x: i*.166, y: 1, z: .36 }, materials.tableWood, 'chair-spindle');
    }
    addBox(chair, [.82,.15,.09], { x: 0, y: 1.38, z: .36 }, materials.tableWood, 'chair-rail');
    chair.rotation.y = Math.sign(x)*Math.PI/2;
    group.add(chair);
  }
  group.position.y = .29;
  group.scale.setScalar(.71);
  return group;
}

function createArsNobles(court) {
  const definitions = [
    {
      id: 'ars-noble-lady',
      height: 1.67,
      palette: { skin: 0xffc7a5, hair: 0x6b3827, shirt: 0xf8eee2, vest: 0x8f2d43, bottom: 0xb890a4, shoes: 0x4a2d35, accent: 0xd6a64d, hat: 0xd8b570, bodyScale: 0.94, bottomStyle: 'skirt' },
      accessories: ['hat', 'scarf'],
      route: [{ x: -10.5, z: -17.5 }, { x: -9.2, z: -26.7 }, { x: -4.1, z: -27.2 }, { x: -5.2, z: -18.1 }],
      phase: 0.06,
    },
    {
      id: 'ars-noble-gentleman',
      height: 1.84,
      palette: { skin: 0xf0b88f, hair: 0x30251e, shirt: 0xf4ead7, vest: 0x293d5b, bottom: 0x26334a, shoes: 0x30251e, accent: 0xb69246, hat: 0x2e3c50, bodyScale: 1.04 },
      accessories: ['hat'],
      route: [{ x: 10.6, z: -17.4 }, { x: 9.6, z: -25.8 }, { x: 5.4, z: -27.3 }, { x: 4.6, z: -18.5 }],
      phase: 0.31,
    },
    {
      id: 'ars-noble-young-lady',
      height: 1.61,
      palette: { skin: 0xffc59d, hair: 0x9a5e37, shirt: 0xfff4e9, vest: 0x4e7778, bottom: 0xd1b05d, shoes: 0x553b32, accent: 0xa93545, hat: 0xe4c982, bodyScale: 0.9, bottomStyle: 'skirt' },
      accessories: ['hat'],
      route: [{ x: -5.4, z: -18.4 }, { x: -2.7, z: -20.4 }, { x: -3.2, z: -27.2 }, { x: -7.2, z: -26.2 }],
      phase: 0.54,
    },
    {
      id: 'ars-noble-page',
      height: 1.76,
      palette: { skin: 0xe9b18d, hair: 0x463229, shirt: 0xece5d5, vest: 0x7b2639, bottom: 0x34384b, shoes: 0x33271f, accent: 0xd6a64d, hat: 0x7d2738, bodyScale: 0.98 },
      accessories: ['scarf'],
      route: [{ x: 4.4, z: -18.2 }, { x: 2.7, z: -20.2 }, { x: 3.1, z: -26.7 }, { x: 7.5, z: -26.1 }],
      phase: 0.78,
    },
  ];
  const group = new THREE.Group();
  group.name = 'ars-palace-courtyard-nobles';
  const records = definitions.map((definition) => {
    const outfit = definition.palette.bottomStyle === 'skirt' ? court.lady : court.lord;
    const character = outfit ? dress(outfit, definition) : createVillager(definition);
    const curve = new THREE.CatmullRomCurve3(
      definition.route.map(({ x, z }) => new THREE.Vector3(x, 0, z)),
      true,
      'centripetal',
      0.38,
    );
    const record = { definition, character, curve, length: curve.getLength(), progress: definition.phase };
    const start = curve.getPointAt(record.progress);
    character.group.name = `ars-noble-${definition.id}`;
    character.group.position.copy(start);
    character.group.rotation.y = Math.atan2(curve.getTangentAt(record.progress).x, curve.getTangentAt(record.progress).z);
    return record;
  });
  group.add(...records.map(record => record.character.group));
  let active = true;
  return {
    group,
    update(dt, playerPosition) {
      if (!active) return;
      const safeDt = Math.min(Math.max(dt, 0), 0.1);
      for (const record of records) {
        const distance = playerPosition
          ? Math.hypot(record.character.group.position.x - playerPosition.x, record.character.group.position.z - playerPosition.z)
          : Infinity;
        const factor = distance < 1.5 ? 0 : 1;
        record.progress = (record.progress + (record.definition.speed ?? 0.72) * factor * safeDt / record.length) % 1;
        const point = record.curve.getPointAt(record.progress);
        const tangent = record.curve.getTangentAt(record.progress);
        record.character.group.position.copy(point);
        record.character.group.rotation.y = Math.atan2(tangent.x, tangent.z);
        record.character.update(safeDt, factor > 0.08 ? 'walk' : 'idle');
      }
    },
    dispose() {
      active = false;
    },
  };
}

function createFountain(materials) {
  const group = new THREE.Group();
  group.name = 'ars-plaza-fountain';
  addMesh(group, new THREE.CylinderGeometry(4.6, 5.1, 0.55, 24), materials.wallLight, 'ars-fountain-basin').position.y = 0.4;
  addMesh(group, new THREE.CylinderGeometry(3.8, 4.1, 0.16, 24), materials.water, 'ars-fountain-water').position.y = 0.71;
  addMesh(group, new THREE.CylinderGeometry(1.25, 1.5, 2.3, 16), materials.marble, 'ars-fountain-column').position.y = 1.82;
  addMesh(group, new THREE.CylinderGeometry(2.25, 2.45, 0.28, 20), materials.marble, 'ars-fountain-upper-bowl').position.y = 2.92;
  const waterJet = addMesh(group, new THREE.CylinderGeometry(0.11, 0.2, 2.2, 10), materials.water, 'ars-fountain-water-jet');
  waterJet.position.y = 4.1;
  const droplets = [];
  for (let index = 0; index < 6; index++) {
    const droplet = addMesh(group, new THREE.SphereGeometry(0.13, 8, 6), materials.water, `ars-fountain-droplet-${index}`);
    droplet.userData.phase = index / 6;
    droplets.push(droplet);
  }
  return {
    group,
    update(elapsed) {
      droplets.forEach((droplet) => {
        const phase = (elapsed * 0.55 + droplet.userData.phase) % 1;
        const angle = droplet.userData.phase * Math.PI * 12 + elapsed * 0.7;
        const radius = 0.45 + phase * 2.55;
        droplet.position.set(Math.cos(angle) * radius, 4.15 - phase * 3.15, Math.sin(angle) * radius);
        droplet.scale.setScalar(0.7 + (1 - phase) * 0.45);
      });
    },
  };
}

function createStreetLights(materials) {
  const group = new THREE.Group();
  group.name = 'ars-plaza-street-lights';
  const lights = [];
  for (let index = 0; index < 8; index++) {
    let angle = index * Math.PI / 4 + Math.PI / 8;
    if (Math.abs(angle - ARENA_ANGLE) < 0.01) angle -= 0.25;
    const x = Math.sin(angle) * 25;
    const z = Math.cos(angle) * 25;
    const lamp = new THREE.Group();
    lamp.name = `ars-street-lamp-${index}`;
    lamp.position.set(x, 0, z);
    addMesh(lamp, new THREE.CylinderGeometry(0.11, 0.18, 4.1, 8), materials.lamp, 'lamp-post').position.y = 2.05;
    addMesh(lamp, new THREE.SphereGeometry(0.34, 10, 8), materials.lampGlow, 'lamp-glow').position.y = 4.25;
    addMesh(lamp, new THREE.ConeGeometry(0.52, 0.28, 8), materials.iron, 'lamp-cap').position.y = 4.58;
    const pointLight = new THREE.PointLight(0xffbd73, 0.5, 9, 2);
    pointLight.position.y = 4.1;
    lamp.add(pointLight);
    group.add(lamp);
    lights.push({ pointLight, phase: index * 0.7 });
  }
  batchStaticParts(group);
  let time = 0, strength = 0.42;
  function update(elapsed) {
    time = elapsed;
    for (const { pointLight, phase } of lights) {
      pointLight.intensity = strength + Math.sin(time * 1.7 + phase) * 0.06;
    }
  }
  function setDusk(dusk) {
    materials.lampGlow.emissiveIntensity = 1.45 + 1.35 * dusk;
    strength = 0.42 + 1.8 * dusk;
    update(time);
  }
  return { group, update, setDusk };
}

function createArsMovement() {
  function resolveAxis(position, velocity, dt, axis) {
    const next = position[axis] + velocity[axis] * dt;
    let limit = next;
    const otherAxis = axis === 'x' ? 'z' : 'x';
    for (const obstacle of PALACE_OBSTACLES) {
      const min = axis === 'x' ? obstacle.minX - PLAYER_RADIUS : obstacle.minZ - PLAYER_RADIUS;
      const max = axis === 'x' ? obstacle.maxX + PLAYER_RADIUS : obstacle.maxZ + PLAYER_RADIUS;
      const otherMin = axis === 'x' ? obstacle.minZ - PLAYER_RADIUS : obstacle.minX - PLAYER_RADIUS;
      const otherMax = axis === 'x' ? obstacle.maxZ + PLAYER_RADIUS : obstacle.maxX + PLAYER_RADIUS;
      if (position[otherAxis] <= otherMin || position[otherAxis] >= otherMax) continue;
      if (position[axis] <= min) limit = Math.min(limit, min);
      if (position[axis] >= max) limit = Math.max(limit, max);
    }
    if (limit !== next) velocity[axis] = 0;
    position[axis] = limit;
  }

  return (position, velocity, dt) => {
    resolveAxis(position, velocity, dt, 'x');
    resolveAxis(position, velocity, dt, 'z');

    for (const obstacle of ROUND_OBSTACLES) {
      const dx = position.x - obstacle.x;
      const dz = position.z - obstacle.z;
      const distance = Math.hypot(dx, dz);
      const minimum = obstacle.radius + PLAYER_RADIUS;
      if (distance < minimum) {
        const normalX = distance > 0.0001 ? dx / distance : 0;
        const normalZ = distance > 0.0001 ? dz / distance : 1;
        position.x = obstacle.x + normalX * minimum;
        position.z = obstacle.z + normalZ * minimum;
        const inward = velocity.x * normalX + velocity.z * normalZ;
        if (inward < 0) {
          velocity.x -= normalX * inward;
          velocity.z -= normalZ * inward;
        }
      }
    }

    constrainArsBoundary(position, velocity, PLAYABLE_RADIUS, PLAYER_RADIUS);
  };
}

function mountArsTitle(app) {
  if (!app) return () => {};
  const title = document.createElement('h1');
  title.className = 'village-title';
  app.appendChild(title);
  const renderTitle = () => renderBilingual(title, messages.ui.arsName);
  renderTitle();
  const unsubscribe = onLangChange(renderTitle);
  return () => {
    unsubscribe();
    title.remove();
  };
}

export async function createArs({ app, camera, canvas, keyboard, returnPoint } = {}) {
  const court = await loadCourt();
  const scene = createOutdoorScene('sunset', {
    fogColor: 0xc78673, fogDensity: 0.009, fill: 0xffb478, fillIntensity: 1.3,
  });
  scene.name = 'ars-royal-capital';
  // The arena projects lower in the shadow map while arriving from the forest.
  const shadowCamera = scene.getObjectByName('sun').shadow.camera;
  shadowCamera.left = -96;
  shadowCamera.right = 48;
  shadowCamera.bottom = -80;
  shadowCamera.updateProjectionMatrix();

  const materials = createMaterials();
  const plaza = createPlaza(materials);
  const walls = createCityWalls(materials);
  const fountain = createFountain(materials);
  const palace = createPalaceCourtyard(materials, court);
  const teaTable = createAfternoonTeaTable(materials);
  batchStaticParts(teaTable);
  const nobles = createArsNobles(court);
  const streetLights = createStreetLights(materials);
  bindDuskLights(scene, streetLights.setDusk);
  const arena = createGrandArena(camera);
  const mage = court.ranger ? dress(court.ranger) : createTravelMage();
  const startPosition = returnPoint?.player?.position ?? ARS_LAYOUT.spawn;
  const playerController = createPlayerController({
    position: startPosition,
    yaw: returnPoint?.player?.yaw ?? Math.PI,
    radius: PLAYABLE_RADIUS,
    move: createArsMovement(),
  });

  scene.add(plaza, walls, fountain.group, palace.group, teaTable, nobles.group, streetLights.group, arena.group, mage.group);
  const arenaShow = createArenaShow(arena.group, playerController, camera, watching => {
    app?.classList.toggle('is-watching-arena', watching);
    arena.viewingMark.visible = !watching;
    mage.group.visible = !watching;
  });
  arena.group.updateMatrixWorld(true);
  const removeTitle = mountArsTitle(app);
  const teaTarget = {
    id: 'ars-afternoon-tea',
    position: { x: ARS_LAYOUT.teaTable.x, y: 1.35, z: ARS_LAYOUT.teaTable.z },
    radius: 2.9,
    promptKey: 'arsTea',
    promptKeyPosition: 'after',
    captionKey: 'arsTea',
    captionDuration: 3.8,
    postCooldown: 0.8,
    holdCamera: true,
    distance: Infinity,
    camera: null,
  };
  function getTeaTarget(playerPosition) {
    const distance = Math.hypot(playerPosition.x - ARS_LAYOUT.teaTable.x, playerPosition.z - ARS_LAYOUT.teaTable.z);
    if (distance > teaTarget.radius) return null;
    const length = Math.max(0.001, distance);
    const sideX = (playerPosition.x - ARS_LAYOUT.teaTable.x) / length;
    const sideZ = (playerPosition.z - ARS_LAYOUT.teaTable.z) / length;
    teaTarget.distance = distance;
    teaTarget.camera = {
      position: {
        x: ARS_LAYOUT.teaTable.x + sideX * 4.6,
        y: 3.15,
        z: ARS_LAYOUT.teaTable.z + sideZ * 4.6,
      },
      target: { x: ARS_LAYOUT.teaTable.x, y: 1.35, z: ARS_LAYOUT.teaTable.z },
      duration: 1.15,
    };
    return teaTarget;
  }
  const interaction = app && keyboard ? createInteractionSystem({
    playerController,
    cameraRig,
    keyboard,
    prompt: createWaypointPrompt(app),
    getDoor: arenaShow.getTarget,
    getTarget: getTeaTarget,
  }) : null;
  const orbit = returnPoint?.orbit;
  cameraRig.initCameraRig(camera, canvas, orbit?.yaw ?? 0, orbit ? { pitch: orbit.pitch, distance: orbit.distance } : {});
  const arsCamera = {
    ...cameraRig,
    update(dt, position, elapsed) {
      cameraRig.update(dt, position, elapsed);
      mage.group.visible = arena.adjustCamera(dt, position, cameraRig.getCinematicWeight()) && !arenaShow.isPlaying();
    },
  };
  const initial = playerController.getState();
  mage.group.position.copy(initial.position);
  mage.group.rotation.y = initial.yaw;
  arsCamera.update(0, mage.group.position);

  let elapsed = 0;
  function update(dt, player = playerController.getState()) {
    elapsed += Math.max(0, dt);
    mage.group.position.copy(player.position);
    mage.group.rotation.y = player.yaw;
    mage.update(dt, player.mode);
    fountain.update(elapsed);
    palace.update(elapsed);
    nobles.update(dt, player.position);
    streetLights.update(elapsed);
    arena.update(elapsed);
    arenaShow.update(dt);
  }

  function dispose() {
    interaction?.dispose();
    nobles.dispose();
    scene.traverse(node => node.skeleton?.dispose());
    arenaShow.dispose();
    arena.dispose();
    cameraRig.dispose();
    removeTitle();
  }

  const cityMapAnchors = { palace: ARS_LAYOUT.palace, arena: arena.group.position };
  return { scene, playerController, cameraRig: arsCamera, cityMapAnchors, interaction, update, dispose };
}
