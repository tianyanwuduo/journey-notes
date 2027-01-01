import * as THREE from 'three';
import { createTravelMage } from '../../entities/rudeus.js';
import { createSailboat } from '../../entities/sailboat.js';
import { messages, onLangChange, renderBilingual } from '../../i18n/index.js';
import * as cameraRig from '../../systems/cameraRig.js';
import { createInteractionSystem } from '../../systems/interaction.js';
import { bindDuskLights } from '../../systems/lightingPresets.js';
import { createBoatingController } from '../../systems/boating.js';
import { createPlayerController } from '../../systems/playerController.js';
import { createOutdoorScene } from '../../systems/renderer.js';
import { batchStaticParts } from '../../systems/staticParts.js';
import { makeToonMaterial, RIM_STRENGTH } from '../../systems/toon.js';
import { createWaypointPrompt } from '../../ui/waypointPrompt.js';
import { load, patch } from '../../systems/save.js';
import { createBeaconRun } from './beaconRun.js';
import { createFatFish } from './fatFish.js';

const SHORE_Z = -10.8;
const cube = new THREE.BoxGeometry();
const PIER_HEIGHT = 0.79; // Top of the planks (0.72 + 0.14 / 2).
const PIER_SPECS = Object.freeze([
  Object.freeze({ x: -12, length: 21, width: 3.5 }),
  Object.freeze({ x: 0, length: 17, width: 3.1 }),
  Object.freeze({ x: 12, length: 14, width: 2.9 }),
]);

const PORT_LAYOUT = Object.freeze({
  spawn: Object.freeze({ x: -2.8, y: 0, z: 8.5 }),
  lighthouse: Object.freeze({ x: 28, y: 0, z: -7.5 }),
});

const BOAT_DOCK = Object.freeze({
  boat: Object.freeze({ x: 3.55, z: -25.5, yaw: Math.PI }),
  player: Object.freeze({ x: 1.1, y: PIER_HEIGHT, z: -25.5, yaw: Math.PI }),
});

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

function addSegment(group, start, end, radius, material, name) {
  const direction = new THREE.Vector3().subVectors(end, start);
  const mesh = addMesh(
    group,
    new THREE.CylinderGeometry(radius, radius * 1.08, direction.length(), 8),
    material,
    name,
  );
  mesh.position.copy(start).addScaledVector(direction, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

function createRope(group, points, material, name) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const rope = new THREE.Line(geometry, material);
  rope.name = name;
  group.add(rope);
  return rope;
}

function createMaterials() {
  return {
    sand: makeToonMaterial({ color: 0xd6b579 }),
    sandLight: makeToonMaterial({ color: 0xe8ce99 }),
    stone: makeToonMaterial({ color: 0x7e8a86, rim: 0.08 }),
    stoneLight: makeToonMaterial({ color: 0xa6a99c }),
    wood: makeToonMaterial({ color: 0x6a4028 }),
    woodLight: makeToonMaterial({ color: 0xa66a3e }),
    woodDark: makeToonMaterial({ color: 0x39251d }),
    rope: makeToonMaterial({ color: 0x9b7048 }),
    ropeLine: new THREE.LineBasicMaterial({ color: 0x60432d }),
    wall: makeToonMaterial({ color: 0xe8e0cf, rim: RIM_STRENGTH.landmark }),
    wallShade: makeToonMaterial({ color: 0xc8c0b0 }),
    roof: makeToonMaterial({ color: 0x2f5d83, rim: RIM_STRENGTH.landmark }),
    roofDark: makeToonMaterial({ color: 0x1e405e }),
    window: makeToonMaterial({
      color: 0xffc66d,
      emissive: 0xff7b2d,
      emissiveIntensity: 1.35,
      transparent: true,
      opacity: 0.9,
    }),
    glass: makeToonMaterial({ color: 0x9ed7d7, transparent: true, opacity: 0.62 }),
    white: makeToonMaterial({ color: 0xf7f4e9, rim: 0.12 }),
    gullWing: makeToonMaterial({ color: 0xfaf7eb }),
    lighthouseRed: makeToonMaterial({ color: 0xc75d4a, rim: RIM_STRENGTH.landmark }),
    lantern: makeToonMaterial({
      color: 0xffb95d,
      emissive: 0xff7327,
      emissiveIntensity: 2.4,
      transparent: true,
      opacity: 0.94,
    }),
    crate: makeToonMaterial({ color: 0x9a6138 }),
    crateDark: makeToonMaterial({ color: 0x5a3826 }),
    barrel: makeToonMaterial({ color: 0x81502f }),
    iron: makeToonMaterial({ color: 0x3d413f }),
  };
}

function createGableRoof(width, depth, height, material) {
  const halfWidth = width / 2;
  const halfDepth = depth / 2;
  const positions = [
    -halfWidth, 0, -halfDepth,
    halfWidth, 0, -halfDepth,
    0, height, -halfDepth,
    -halfWidth, 0, halfDepth,
    halfWidth, 0, halfDepth,
    0, height, halfDepth,
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex([
    0, 2, 1, 3, 4, 5,
    0, 3, 5, 0, 5, 2,
    1, 2, 5, 1, 5, 4,
  ]);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

function createHalfTimberBuilding({ name, position, width, height, depth, materials }) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(position.x, position.y, position.z);

  addBox(group, [width + 0.28, 0.45, depth + 0.28], { x: 0, y: 0.22, z: 0 }, materials.stone, `${name}-foundation`);
  addBox(group, [width, height, depth], { x: 0, y: 0.45 + height / 2, z: 0 }, materials.wall, `${name}-white-wall`);

  const roof = createGableRoof(width + 0.8, depth + 0.8, 1.65, materials.roof);
  roof.name = `${name}-blue-gable-roof`;
  roof.position.y = 0.45 + height;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);
  addBox(group, [0.18, 1.82, 0.2], { x: 0, y: 0.45 + height + 0.84, z: 0 }, materials.roofDark, `${name}-roof-ridge`);

  const beamY = [0.92, 0.45 + height - 0.28];
  for (const z of [-depth / 2 - 0.08, depth / 2 + 0.08]) {
    for (const y of beamY) addBox(group, [width + 0.28, 0.2, 0.18], { x: 0, y, z }, materials.woodDark, `${name}-horizontal-beam`);
    for (const x of [-width / 2, 0, width / 2]) {
      addBox(group, [0.2, height + 0.18, 0.18], { x, y: 0.45 + height / 2, z }, materials.woodDark, `${name}-front-post`);
    }
  }
  for (const x of [-width / 2 - 0.08, width / 2 + 0.08]) {
    for (const y of beamY) addBox(group, [0.18, 0.2, depth + 0.28], { x, y, z: 0 }, materials.woodDark, `${name}-side-beam`);
  }

  addBox(group, [1.45, 2.35, 0.12], { x: 0, y: 1.62, z: depth / 2 + 0.08 }, materials.wood, `${name}-door`);
  addBox(group, [1.12, 1.18, 0.035], { x: -width * 0.3, y: 2.15, z: depth / 2 + 0.12 }, materials.window, `${name}-front-window`);
  addBox(group, [1.12, 1.18, 0.035], { x: width * 0.28, y: 2.15, z: depth / 2 + 0.12 }, materials.glass, `${name}-front-window-blue`);
  addBox(group, [1.28, 0.12, 0.18], { x: -width * 0.3, y: 2.15, z: depth / 2 + 0.2 }, materials.woodDark, `${name}-window-sill`);

  batchStaticParts(group);
  return group;
}

function createPortBuildings(materials) {
  const group = new THREE.Group();
  group.name = 'wind-port-warehouse-and-fishing-houses';
  group.add(
    createHalfTimberBuilding({
      name: 'wind-port-main-warehouse',
      position: { x: -18, y: 0, z: 8.5 },
      width: 12,
      height: 5.2,
      depth: 8.2,
      materials,
    }),
    createHalfTimberBuilding({
      name: 'wind-port-fisher-house-west',
      position: { x: 9, y: 0, z: 10.5 },
      width: 7.2,
      height: 3.7,
      depth: 5.8,
      materials,
    }),
    createHalfTimberBuilding({
      name: 'wind-port-fisher-house-east',
      position: { x: 21, y: 0, z: 15 },
      width: 6.3,
      height: 3.35,
      depth: 5.1,
      materials,
    }),
  );

  const sign = addBox(group, [4.5, 1.25, 0.12], { x: -18, y: 4.25, z: 12.75 }, materials.wood, 'wind-port-warehouse-sign');
  sign.rotation.y = 0;
  addBox(group, [3.8, 0.78, 0.035], { x: -18, y: 4.25, z: 12.84 }, materials.roof, 'wind-port-warehouse-sign-face');
  return group;
}

function createBollard(group, x, z, materials, name) {
  addMesh(group, new THREE.CylinderGeometry(0.18, 0.25, 0.78, 10), materials.woodDark, `${name}-post`).position.set(x, 0.88, z);
  addMesh(group, new THREE.TorusGeometry(0.22, 0.045, 6, 12), materials.iron, `${name}-iron-ring`).position.set(x, 1.12, z);
}

function createPier(spec, index, materials) {
  const group = new THREE.Group();
  const endZ = SHORE_Z - spec.length;
  const centerZ = SHORE_Z - spec.length / 2;
  group.name = `wind-port-pier-${index + 1}`;

  addBox(group, [spec.width, 0.26, spec.length], { x: spec.x, y: 0.52, z: centerZ }, materials.wood, `pier-${index + 1}-deck-base`);
  const plankCount = Math.ceil(spec.length / 0.82);
  for (let plankIndex = 0; plankIndex < plankCount; plankIndex++) {
    const z = SHORE_Z - 0.35 - plankIndex * 0.8;
    addBox(group, [spec.width - 0.1, 0.14, 0.64], { x: spec.x, y: 0.72, z }, materials.woodLight, `pier-${index + 1}-plank-${plankIndex}`);
  }

  for (const x of [spec.x - spec.width * 0.35, spec.x + spec.width * 0.35]) {
    addBox(group, [0.18, 0.18, spec.length + 0.3], { x, y: 0.29, z: centerZ }, materials.woodDark, `pier-${index + 1}-underbeam`);
    for (let z = SHORE_Z - 1.2; z >= endZ + 0.7; z -= 4.2) {
      addMesh(
        group,
        new THREE.CylinderGeometry(0.16, 0.23, 1.55, 8),
        materials.woodDark,
        `pier-${index + 1}-pile`,
      ).position.set(x, -0.08, z);
    }
  }

  createBollard(group, spec.x - spec.width * 0.58, SHORE_Z - 0.1, materials, `pier-${index + 1}-shore-bollard-left`);
  createBollard(group, spec.x + spec.width * 0.58, SHORE_Z - 0.1, materials, `pier-${index + 1}-shore-bollard-right`);
  createBollard(group, spec.x - spec.width * 0.43, endZ + 0.9, materials, `pier-${index + 1}-end-bollard-left`);
  createBollard(group, spec.x + spec.width * 0.43, endZ + 0.9, materials, `pier-${index + 1}-end-bollard-right`);

  createRope(group, [
    new THREE.Vector3(spec.x - spec.width * 0.58, 1.16, SHORE_Z - 0.1),
    new THREE.Vector3(spec.x - spec.width * 0.46, 0.45, centerZ),
    new THREE.Vector3(spec.x - spec.width * 0.43, 1.16, endZ + 0.9),
  ], materials.ropeLine, `pier-${index + 1}-left-mooring-rope`);
  createRope(group, [
    new THREE.Vector3(spec.x + spec.width * 0.58, 1.16, SHORE_Z - 0.1),
    new THREE.Vector3(spec.x + spec.width * 0.46, 0.45, centerZ),
    new THREE.Vector3(spec.x + spec.width * 0.43, 1.16, endZ + 0.9),
  ], materials.ropeLine, `pier-${index + 1}-right-mooring-rope`);
  batchStaticParts(group);
  return group;
}

function createShore(materials) {
  const group = new THREE.Group();
  group.name = 'wind-port-sand-and-stone-shore';
  addBox(group, [72, 0.32, 55], { x: 0, y: -0.17, z: 16.5 }, materials.sand, 'wind-port-land');
  addBox(group, [72, 0.05, 3.7], { x: 0, y: 0.015, z: -9.45 }, materials.sandLight, 'wind-port-beach-strip');

  const stoneGeometry = new THREE.DodecahedronGeometry(0.85, 0);
  for (let index = 0; index < 29; index++) {
    const x = -35 + index * 2.5;
    const rock = addMesh(group, stoneGeometry, index % 3 ? materials.stone : materials.stoneLight, `wind-port-shore-rock-${index}`);
    rock.position.set(x, 0.18 + (index % 2) * 0.05, SHORE_Z - 0.15 + Math.sin(index * 1.7) * 0.22);
    rock.scale.set(1.25, 0.48 + (index % 4) * 0.12, 0.68 + (index % 3) * 0.11);
    rock.rotation.y = index * 0.72;
  }
  batchStaticParts(group);
  return group;
}

function createWater(sunColor) {
  const geometry = new THREE.PlaneGeometry(84, 70, 72, 56);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(0x125a72) },
      uLightColor: { value: new THREE.Color(0x54aeb3) },
      uFoamColor: { value: new THREE.Color(0xb7e3d4) },
      uSunColor: { value: sunColor },
      uDusk: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      #include <fog_pars_vertex>

      void main() {
        vUv = uv;
        vec3 transformed = position;
        float wave = sin(position.x * 0.23 + uTime * 0.78) * 0.11
          + cos(position.y * 0.34 - uTime * 0.52) * 0.07
          + sin((position.x + position.y) * 0.12 + uTime * 0.34) * 0.045;
        transformed.z += wave;
        vWave = wave;
        vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uLightColor;
      uniform vec3 uFoamColor;
      uniform vec3 uSunColor;
      uniform float uDusk;
      varying vec2 vUv;
      varying float vWave;
      #include <fog_pars_fragment>

      void main() {
        float current = sin(vUv.x * 45.0 + uTime * 0.9) * 0.5
          + sin(vUv.y * 58.0 - uTime * 0.63) * 0.5;
        float ripples = smoothstep(0.55, 0.92, current * 0.5 + 0.5);
        vec3 color = mix(uDeepColor, uLightColor, clamp(vUv.y * 0.75 + 0.2 + vWave, 0.0, 1.0));
        color = mix(color, uFoamColor, ripples * 0.16);
        float glint = pow(max(0.0, sin(vUv.x * 8.0 + vUv.y * 3.0 + uTime * 0.18)), 9.0);
        color += uSunColor * (glint * 0.18 + max(vWave, 0.0) * 0.28);
        // A broken path of reflected sunlight beside the central pier. Keep
        // the streaks short across the waves and broader towards the viewer.
        float across = (vUv.x - 0.59 + current * 0.032) / mix(0.115, 0.042, vUv.y);
        float crests = sin(310.0 * vUv.y + current * 5.0 + uTime * 1.7);
        float path = exp(-across * across) * (0.23 + smoothstep(0.32, 0.97, crests));
        color += uSunColor * path * uDusk * 1.65;
        gl_FragColor = vec4(color, 0.9);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
  const water = new THREE.Mesh(geometry, material);
  water.name = 'wind-port-dynamic-sea';
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0.07, -45.8);
  water.renderOrder = 0;
  water.receiveShadow = false;
  return {
    water,
    update(dt) {
      material.uniforms.uTime.value += Math.max(0, dt);
    },
  };
}

function createFoamLine() {
  const points = [];
  for (let index = 0; index <= 48; index++) {
    const x = -36 + index * 1.5;
    points.push(new THREE.Vector3(x, 0.12, SHORE_Z + 0.05 + Math.sin(index * 1.43) * 0.08));
  }
  const group = new THREE.Group();
  group.name = 'wind-port-shore-foam-group';
  createRope(group, points, new THREE.LineBasicMaterial({
    color: 0xffe5be,
    transparent: true,
    opacity: 0.68,
  }), 'wind-port-shore-foam');
  return group;
}

function createBarrel(group, position, materials, name) {
  addMesh(group, new THREE.CylinderGeometry(0.48, 0.54, 0.92, 12), materials.barrel, `${name}-body`).position.set(position.x, 0.5, position.z);
  for (const y of [0.2, 0.78]) {
    const ring = addMesh(group, new THREE.TorusGeometry(0.5, 0.035, 6, 14), materials.iron, `${name}-ring`);
    ring.position.set(position.x, y, position.z);
    ring.rotation.x = Math.PI / 2;
  }
}

function createCrate(group, position, rotationY, materials, name) {
  addBox(group, [1.1, 0.82, 1.05], { x: position.x, y: 0.46, z: position.z }, materials.crate, `${name}-body`, rotationY);
  for (const x of [-0.43, 0.43]) {
    addBox(group, [0.1, 0.88, 1.13], { x: position.x + x, y: 0.46, z: position.z }, materials.crateDark, `${name}-side-slat`, rotationY);
  }
  addBox(group, [1.13, 0.1, 0.1], { x: position.x, y: 0.86, z: position.z }, materials.crateDark, `${name}-top-slat`, rotationY);
}

function createFishingNet(group, position, materials, name) {
  const frameLeft = new THREE.Vector3(position.x - 1.15, 0, position.z);
  const frameRight = new THREE.Vector3(position.x + 1.15, 0, position.z);
  addSegment(group, frameLeft, new THREE.Vector3(frameLeft.x, 2.35, position.z), 0.07, materials.wood, `${name}-left-pole`);
  addSegment(group, frameRight, new THREE.Vector3(frameRight.x, 2.35, position.z), 0.07, materials.wood, `${name}-right-pole`);
  const lines = [];
  for (let row = 0; row <= 5; row++) {
    const y = 0.42 + row * 0.33;
    lines.push(position.x - 1.15, y, position.z + 0.02, position.x + 1.15, y, position.z + 0.02);
  }
  for (let column = 0; column <= 6; column++) {
    const x = position.x - 1.15 + column * 0.38;
    lines.push(x, 0.42, position.z + 0.02, x, 2.07, position.z + 0.02);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  const net = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    color: 0xd0ad7b,
    transparent: true,
    opacity: 0.72,
  }));
  net.name = `${name}-mesh`;
  group.add(net);
}

function createHarborProps(materials) {
  const group = new THREE.Group();
  group.name = 'wind-port-harbor-props';
  createCrate(group, { x: -9.2, z: 4.4 }, 0.12, materials, 'wind-port-crate-one');
  createCrate(group, { x: -7.9, z: 5.1 }, -0.2, materials, 'wind-port-crate-two');
  createCrate(group, { x: 4.9, z: 6.8 }, 0.4, materials, 'wind-port-crate-three');
  createBarrel(group, { x: -5.8, z: 3.7 }, materials, 'wind-port-barrel-one');
  createBarrel(group, { x: 7.1, z: 5.1 }, materials, 'wind-port-barrel-two');
  createBarrel(group, { x: 14.6, z: 8.1 }, materials, 'wind-port-barrel-three');
  createFishingNet(group, { x: 5.5, z: 8.1 }, materials, 'wind-port-fishing-net');
  createFishingNet(group, { x: 16.8, z: 11.2 }, materials, 'wind-port-fishing-net-east');
  batchStaticParts(group);
  return group;
}

function createLighthouse(materials) {
  const group = new THREE.Group();
  const { x, y, z } = PORT_LAYOUT.lighthouse;
  group.name = 'wind-port-distant-lighthouse';
  group.position.set(x, y, z);
  addMesh(group, new THREE.CylinderGeometry(3.2, 3.8, 0.55, 12), materials.stone, 'lighthouse-rock-base').position.y = 0.28;
  addMesh(group, new THREE.CylinderGeometry(1.38, 1.9, 10.8, 12), materials.wallShade, 'lighthouse-tower').position.y = 5.9;
  for (const yBand of [3.3, 7.4]) {
    const band = addMesh(group, new THREE.TorusGeometry(1.58, 0.11, 6, 16), materials.roofDark, 'lighthouse-tower-band');
    band.position.y = yBand;
    band.rotation.x = Math.PI / 2;
  }
  addMesh(group, new THREE.CylinderGeometry(1.52, 1.52, 0.8, 12), materials.lantern, 'lighthouse-lantern').position.y = 11.45;
  addMesh(group, new THREE.ConeGeometry(1.78, 1.35, 12), materials.lighthouseRed, 'lighthouse-red-roof').position.y = 12.52;
  const beacon = new THREE.PointLight(0xff9b4a, 1.35, 15, 2);
  beacon.position.set(0, 11.55, 0);
  group.add(beacon);
  return group;
}

function createGulls(materials) {
  const group = new THREE.Group();
  const gulls = [];
  const placements = [
    [-20, 8.5, -24, 3.6, 4.5, 0.2],
    [-5, 11.2, -34, 5.2, 3.2, 1.4],
    [12, 9.4, -27, 4.1, 5.2, 2.5],
    [25, 13.5, -38, 5.7, 4.3, 3.4],
    [3, 15.2, -48, 7.4, 3.7, 4.2],
    [-27, 12.7, -43, 4.8, 4.9, 5.3],
  ];
  for (const [x, y, z, radiusX, radiusZ, phase] of placements) {
    const bird = new THREE.Group();
    bird.name = 'wind-port-seagull';
    addMesh(bird, new THREE.SphereGeometry(0.13, 8, 6), materials.white, 'seagull-body', {
      castShadow: false,
      receiveShadow: false,
    }).scale.set(1.15, 0.48, 1.85);
    const leftWing = addMesh(bird, new THREE.BoxGeometry(0.72, 0.035, 0.16), materials.gullWing, 'seagull-left-wing', {
      castShadow: false,
      receiveShadow: false,
    });
    leftWing.position.x = -0.36;
    const rightWing = addMesh(bird, new THREE.BoxGeometry(0.72, 0.035, 0.16), materials.gullWing, 'seagull-right-wing', {
      castShadow: false,
      receiveShadow: false,
    });
    rightWing.position.x = 0.36;
    bird.position.set(x, y, z);
    bird.userData.flight = { x, y, z, radiusX, radiusZ, phase, leftWing, rightWing };
    group.add(bird);
    gulls.push(bird);
  }

  let elapsed = 0;
  return {
    group,
    update(dt) {
      elapsed += Math.max(0, dt);
      for (const bird of gulls) {
        const flight = bird.userData.flight;
        const angle = elapsed * 0.16 + flight.phase;
        bird.position.x = flight.x + Math.cos(angle) * flight.radiusX;
        bird.position.y = flight.y + Math.sin(angle * 1.7) * 0.42;
        bird.position.z = flight.z + Math.sin(angle) * flight.radiusZ;
        bird.rotation.y = Math.atan2(Math.cos(angle) * flight.radiusX, Math.sin(angle) * flight.radiusZ);
        const flap = Math.sin(elapsed * 5.2 + flight.phase) * 0.32;
        flight.leftWing.rotation.z = 0.18 + flap;
        flight.rightWing.rotation.z = -0.18 - flap;
      }
    },
  };
}

function createPortMovement() {
  const clamp = THREE.MathUtils.clamp;
  const shoreLimit = SHORE_Z + 0.55;
  const margin = 0.3;
  const lanes = PIER_SPECS.map(({ x, width, length }) => ({
    minX: x - width / 2 + margin,
    maxX: x + width / 2 - margin,
    endZ: SHORE_Z - length + margin,
  }));

  return (position, velocity, dt) => {
    const nextX = position.x + velocity.x * dt;
    const nextZ = position.z + velocity.z * dt;
    let x = clamp(nextX, -34, 34);
    // Choose a lane at the shore. Once on a pier, slide along its sides instead of
    // falling back to the shore clamp when a step crosses the edge.
    const onDeck = position.z < shoreLimit;
    const laneX = onDeck ? position.x : x;
    const pier = lanes.find(p => laneX >= p.minX && laneX <= p.maxX);
    if (onDeck && pier) x = clamp(x, pier.minX, pier.maxX);
    const z = clamp(nextZ, pier?.endZ ?? shoreLimit, 39);
    if (x !== nextX) velocity.x = 0;
    if (z !== nextZ) velocity.z = 0;
    const height = pier ? PIER_HEIGHT * (1 - THREE.MathUtils.smoothstep(z, SHORE_Z, shoreLimit)) : 0;
    position.set(x, height, z);
  };
}

function mountPortTitle(app) {
  if (!app) return () => {};
  const title = document.createElement('h1');
  title.className = 'village-title';
  app.appendChild(title);
  const renderTitle = () => renderBilingual(title, messages.ui.windPortName);
  renderTitle();
  const unsubscribe = onLangChange(renderTitle);
  return () => {
    unsubscribe();
    title.remove();
  };
}

export function createWindPort({ app, camera, canvas, keyboard, returnPoint } = {}) {
  const scene = createOutdoorScene('sunset', { sun: 0xffba55 });
  scene.name = 'wind-port';
  const materials = createMaterials();
  const shore = createShore(materials);
  const piers = new THREE.Group();
  piers.name = 'wind-port-piers';
  for (let index = 0; index < PIER_SPECS.length; index++) piers.add(createPier(PIER_SPECS[index], index, materials));
  const water = createWater(scene.getObjectByName('sun').color);
  const gates = createBeaconRun();
  const fish = createFatFish();
  scene.add(gates.group, fish.group);
  let duskFactor = 0;
  bindDuskLights(scene, dusk => {
    duskFactor = dusk;
    water.water.material.uniforms.uDusk.value = dusk;
    materials.window.emissiveIntensity = 1.35 + 1.1 * dusk;
    materials.lantern.emissiveIntensity = 2.4 + 1.2 * dusk;
  });
  const foam = createFoamLine();
  const buildings = createPortBuildings(materials);
  const props = createHarborProps(materials);
  const lighthouse = createLighthouse(materials);
  const gulls = createGulls(materials);
  const mage = createTravelMage();
  const sailboat = createSailboat({
    position: BOAT_DOCK.boat,
    yaw: BOAT_DOCK.boat.yaw,
    waterHeight: 0.07,
    boardingPoint: BOAT_DOCK.player,
  });
  const startPosition = returnPoint?.player?.position ?? PORT_LAYOUT.spawn;
  const walkingController = createPlayerController({
    position: startPosition,
    yaw: returnPoint?.player?.yaw ?? 0,
    radius: 36,
    move: createPortMovement(),
  });
  const boating = createBoatingController({
    playerController: walkingController,
    boat: sailboat,
    cameraRig,
    dockBoat: BOAT_DOCK.boat,
    dockPlayer: BOAT_DOCK.player,
    shoreZ: SHORE_Z,
    piers: PIER_SPECS,
  });
  const playerController = boating;

  scene.add(
    shore,
    water.water,
    foam,
    piers,
    buildings,
    props,
    lighthouse,
    gulls.group,
    sailboat.group,
    sailboat.wake,
    mage.group,
  );
  const removeTitle = mountPortTitle(app);
  const interaction = app && keyboard ? createInteractionSystem({
    riding: boating,
    playerController,
    cameraRig,
    keyboard,
    prompt: createWaypointPrompt(app),
  }) : null;
  const orbit = returnPoint?.orbit;
  cameraRig.initCameraRig(camera, canvas, orbit?.yaw ?? 0, orbit ? { pitch: orbit.pitch, distance: orbit.distance } : {});
  const initial = playerController.getState();
  mage.group.position.copy(initial.position);
  mage.group.rotation.y = initial.yaw;
  cameraRig.update(0, mage.group.position);

  const gateLines = { start: 'seaStart', first: 'seaFirst', second: 'seaSecond', finish: 'seaFinish' };
  let metFish = load().discovered.includes('wind-port-fat-fish');
  let fishCaptionPending = false;
  let finishCaptionPending = false;
  let wasAboard = false;

  function remember(id) {
    const { discovered } = load();
    if (!discovered.includes(id)) patch({ discovered: [...discovered, id] });
  }

  function update(dt, player = playerController.getState()) {
    mage.group.position.copy(player.position);
    if (boating.isBoarded()) mage.group.quaternion.copy(sailboat.group.quaternion);
    else mage.group.rotation.set(0, player.yaw, 0);
    mage.update(dt, player.mode);
    water.update(dt);
    gulls.update(dt);
    const aboard = boating.isBoarded();
    const position = sailboat.group.position;
    if (wasAboard && !aboard) cameraRig.cancelEase();
    wasAboard = aboard;
    const event = gates.update(dt, position, aboard);
    if (event === 'finish') {
      remember('wind-port-beacons');
      finishCaptionPending = true;
    }
    if (finishCaptionPending) {
      if (interaction?.showAmbientCaption(gateLines.finish, 3)) finishCaptionPending = false;
    } else if (event) {
      interaction?.showAmbientCaption(gateLines[event], 1.7);
    }
    const visible = fish.update(dt, position, aboard, duskFactor);
    if (aboard && visible && !metFish) {
      metFish = true;
      remember('wind-port-fat-fish');
      fishCaptionPending = true;
    }
    if (fishCaptionPending && !finishCaptionPending && interaction?.showAmbientCaption('seaFriend', 3.2)) {
      fishCaptionPending = false;
      if (aboard) {
        const anchor = fish.group.position;
        fish.greet(3.2);
        cameraRig.easeTo({
          position: new THREE.Vector3(anchor.x + 2, 2.3, anchor.z + 11),
          target: new THREE.Vector3(anchor.x + 0.5, 1.9, anchor.z + 1.2),
          duration: 3.2,
        });
      }
    }
  }

  function dispose() {
    interaction?.dispose();
    if (!interaction) boating.dispose();
    cameraRig.dispose();
    removeTitle();
  }

  return { scene, playerController, cameraRig, interaction, update, dispose };
}
