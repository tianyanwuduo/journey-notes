import * as THREE from 'three';
import { makeToonMaterial } from '../../systems/toon.js';
import { createSnowRoad } from './snow.js';

export const HALF_WIDTH = 7.2;
export const HALF_LENGTH = 28;
const PI = Math.PI;
const SNOW = 0xeaf4ff, TIMBER = 0x503340, OAK = 0x854737, IRON = 0x302c40;
const SLATE = 0x38436a, GOLD = 0xe6a450, STONE = 0x878399;

function haloMaterial() {
  const pixels = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < 4096; i++) {
    const r = Math.hypot(i % 64 - 31.5, Math.floor(i / 64) - 31.5) / 32;
    pixels.set([255, 255, 255, 255 * Math.max(0, 1 - r) ** 2], i * 4);
  }
  const map = new THREE.DataTexture(pixels, 64, 64);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return new THREE.MeshBasicMaterial({
    map, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    side: THREE.DoubleSide, toneMapped: false, fog: false, opacity: 0.58,
  });
}

// Build in facade coordinates (+Z faces the street), then bake the transforms
// into one instanced draw per shape/finish for the whole block.
function createBatches(group, halo) {
  const solid = makeToonMaterial();
  const frame = new THREE.Matrix4();
  const part = new THREE.Object3D();
  const batches = [];
  function batch(name, geometry, material = solid) {
    const parts = [];
    batches.push({ name, geometry, material, parts });
    return (color, x, y, z, w, h, d, roll = 0, pitch = 0, yaw = 0) => {
      part.position.set(x, y, z);
      part.scale.set(w, h, d);
      part.rotation.set(pitch, yaw, roll);
      part.updateMatrix();
      parts.push({ matrix: new THREE.Matrix4().multiplyMatrices(frame, part.matrix), color });
    };
  }
  function finish() {
    for (const { name, geometry, material, parts } of batches) {
      const mesh = new THREE.InstancedMesh(geometry, material, parts.length);
      mesh.name = `sharia-${name}`;
      mesh.castShadow = mesh.receiveShadow = material === solid;
      parts.forEach(({ matrix, color }, i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, new THREE.Color(color));
      });
      group.add(mesh);
    }
  }
  const triangle = new THREE.Shape();
  triangle.moveTo(-0.5, 0);
  triangle.lineTo(0, 1);
  triangle.lineTo(0.5, 0);
  const gable = new THREE.ExtrudeGeometry(triangle, { depth: 1, bevelEnabled: false });
  gable.translate(0, 0, -0.5);
  const warm = makeToonMaterial({ color: 0xffc173, emissive: 0xff922a, emissiveIntensity: 1.85 });
  const light = makeToonMaterial({ color: 0xffefab, emissive: 0xffc15b, emissiveIntensity: 2.4 });
  const cube = new THREE.BoxGeometry();
  return {
    face(x, z, yaw = 0) { frame.makeRotationY(yaw).setPosition(x, 0, z); },
    box: batch('timber-and-plaster', cube),
    block: batch('stone-masonry', cube),
    roof: batch('snow-roofs', cube),
    gable: batch('gables', gable),
    pane: batch('warm-windows', cube, warm),
    icicle: batch('icicles', new THREE.ConeGeometry(0.5, 1, 5)),
    lamp: batch('hanging-lanterns', new THREE.CylinderGeometry(0.5, 0.36, 1, 6), light),
    cone: batch('spires-and-firs', new THREE.ConeGeometry(0.5, 1, 9)),
    snow: batch('snowbanks', new THREE.SphereGeometry(0.5, 9, 6)),
    glow: batch('lamplight', new THREE.PlaneGeometry(), halo),
    setDusk(dusk) {
      warm.emissiveIntensity = 1.15 + 1.3 * dusk;
      light.emissiveIntensity = 1.55 + 1.25 * dusk;
      halo.opacity = 0.24 + 0.46 * dusk;
    },
    finish,
  };
}

function addWindow({ box, pane, glow }, x, y, z, width, height, shutters = false) {
  box(TIMBER, x, y, z, width + 0.22, height + 0.24, 0.15);
  pane(0xffffff, x, y, z + 0.09, width, height, 0.06);
  for (const side of [-1, 1]) {
    box(OAK, x + side * width * 0.26, y, z + 0.14, 0.045, height, 0.05);
    if (shutters) {
      const sx = x + side * (width / 2 + 0.31);
      box(0x43636c, sx, y, z, 0.36, height, 0.12);
      for (const dy of [-0.4, 0.4]) box(IRON, sx, y + dy, z + 0.07, 0.34, 0.06, 0.06);
    }
  }
  box(TIMBER, x, y, z + 0.15, 0.085, height, 0.07);
  box(TIMBER, x, y + height * 0.13, z + 0.15, width, 0.085, 0.07);
  box(OAK, x, y - height / 2 - 0.12, z + 0.06, width + 0.46, 0.16, 0.42);
  box(SNOW, x, y - height / 2 - 0.015, z + 0.13, width + 0.48, 0.08, 0.32);
  glow(0xff872c, x, y, z + 0.24, width + 2.4, height + 2.4, 1);
  if (y < 3) glow(0xff9d43, x, 0.018, z + 0.7, width + 2.9, 5.7, 1, 0, -PI / 2);
}

function addLantern({ box, cone, lamp, glow }, x, y, z, drop) {
  box(IRON, x, y + 0.32 + drop / 2, z, 0.043, drop, 0.043);
  lamp(0xffffff, x, y, z, 0.43, 0.53, 0.43);
  cone(IRON, x, y + 0.35, z, 0.67, 0.26, 0.67);
  cone(SNOW, x, y + 0.405, z, 0.59, 0.23, 0.59);
  box(IRON, x, y - 0.29, z, 0.38, 0.09, 0.38);
  box(GOLD, x, y - 0.38, z, 0.1, 0.14, 0.1, PI / 4);
  for (const dx of [-1, 1]) {
    for (const dz of [-1, 1]) box(IRON, x + dx * 0.126, y, z + dz * 0.126, 0.035, 0.55, 0.035);
  }
  glow(0xffa23a, x, y, z + 0.12, 2.6, 2.6, 1);
  glow(0xffa23a, x, y, z, 2.6, 2.6, 1, 0, 0, PI / 2);
  glow(0xffad52, x, 0.02, z, 5.4, 5.4, 1, 0, -PI / 2);
}

function addDoor(b, x, z) {
  const { box, pane } = b;
  box(TIMBER, x, 1.31, z, 1.65, 2.62, 0.24);
  for (let i = -3; i <= 3; i++) box(OAK, x + i * 0.19, 1.25, z + 0.14, 0.18, 2.34, 0.1);
  for (const y of [0.42, 1.73]) box(IRON, x, y, z + 0.21, 1.31, 0.11, 0.06);
  pane(0xffffff, x, 2.1, z + 0.21, 0.4, 0.4, 0.05, PI / 4);
  box(GOLD, x + 0.44, 1.15, z + 0.24, 0.13, 0.13, 0.16, PI / 4);
  box(STONE, x, 0.07, z + 0.22, 1.98, 0.14, 0.72);
  box(IRON, x - 1.08, 3.18, z + 0.55, 0.09, 0.09, 1.2);
  box(IRON, x - 1.08, 2.95, z + 0.34, 0.07, 0.07, 0.82, 0, -0.63);
  addLantern(b, x - 1.08, 2.49, z + 1.04, 0.37);
}

// A mug and an open book can both be read from either approach to the shops.
function addShop(b, inn) {
  const { box, roof } = b;
  const paint = inn ? 0xa13242 : 0x226373;
  for (let i = -3; i <= 3; i++) {
    const x = 2.23 + i * 0.42;
    const stripe = i % 2 ? paint : 0xf1c68a;
    box(stripe, x, 2.95, 0.88, 0.424, 0.1, 1.6, 0, 0.33);
    box(stripe, x, 2.58, 1.62, 0.424, 0.26, 0.09);
    roof(SNOW, x, 3.08, 0.76, 0.424, 0.13, 1.34, 0, 0.33);
  }
  box(IRON, -2.74, 3.99, 1.24, 0.09, 0.11, 2.5);
  for (const z of [1.24, 2.1]) box(GOLD, -2.74, 3.81, z, 0.05, 0.48, 0.05);
  const trim = inn ? b.pane : box;
  trim(GOLD, -2.74, 3.09, 1.67, 0.17, 1.08, 1.43);
  box(paint, -2.74, 3.09, 1.67, 0.2, 0.97, 1.32);
  box(SNOW, -2.74, 3.67, 1.67, 0.28, 0.11, 1.5);
  if (inn) {
    b.pane(GOLD, -2.74, 3.05, 1.59, 0.23, 0.52, 0.46);
    b.pane(0xffeed2, -2.74, 3.33, 1.59, 0.23, 0.1, 0.53);
    b.pane(GOLD, -2.74, 3.07, 1.94, 0.22, 0.33, 0.25);
    box(paint, -2.74, 3.07, 1.94, 0.24, 0.19, 0.14);
    for (const side of [-1, 1]) b.glow(0xff922c, -2.74 + side * 0.14, 3.09, 1.67, 3.1, 2.8, 1, 0, 0, PI / 2);
  } else {
    for (const s of [-1, 1]) box(0xffe7a3, -2.74, 3.09, 1.67 + s * 0.22, 0.23, 0.49, 0.39, 0, -s * 0.18);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const h = 0.2 + (i * 7 % 5) * 0.055;
        const x = side * (1.46 + i * 0.14);
        box([OAK, SLATE, paint][i % 3], x, 0.79 + h / 2, 0.31, 0.125, h, 0.09);
        box(GOLD, x, 0.87, 0.36, 0.12, 0.028, 0.025);
      }
    }
  }
}

function addHouse(b, index, shop) {
  const { box, block, roof, gable, snow } = b;
  const plaster = [0xe2bf9f, 0xcfc6c9, 0xad8893, 0xd5a678, 0xa2b1c1][index % 5];
  const eaves = 5.65 + (index % 3) * 0.54;
  const rise = 2.25 + (index % 4) * 0.53;
  const slope = Math.atan(rise / 4);
  box(0x59556a, 0, 1.6, -3, 8, 3.2, 6);
  const stone = [0xafa4a2, STONE, 0xa29aa1, 0xb3a6a3, 0x989197];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 9; col++) {
      const x = col - 4 + (row % 2) * 0.5;
      if (x > 4) continue;
      const half = Math.abs(x) === 4;
      block(stone[(row * 3 + col * 7 + index) % 5], half ? x * 0.94 : x,
        row * 0.4 + 0.2, 0, half ? 0.46 : 0.964, 0.372, 0.15);
    }
  }
  box(plaster, 0, (eaves + 3.2) / 2, -2.87, 7.97, eaves - 3.2, 6.26);
  gable(plaster, 0, eaves, -2.87, 8, rise, 6.26);
  for (const y of [3.21, eaves]) box(TIMBER, 0, y, 0.29, 8, 0.24, 0.32);
  for (let i = -2; i <= 2; i++) {
    const x = i * 1.94;
    const top = eaves + rise * (1 - Math.abs(x) / 4);
    box(TIMBER, x, (top + 3.2) / 2, 0.31, 0.18, top - 3.2, 0.2);
    box(OAK, x, 3.01, 0.2, 0.23, 0.33, 0.66, 0, -0.36);
  }
  for (const side of [-1, 1]) {
    box(TIMBER, side * 2.92, (eaves + 3.2) / 2, 0.32, 0.17,
      Math.hypot(eaves - 3.2, 1.85), 0.21, side * Math.atan(1.85 / (eaves - 3.2)));
    const run = 4.31 / Math.cos(slope);
    const angle = -slope * side;
    box(SLATE, side * 2.13, eaves + rise * 0.47, -2.6, run, 0.28, 6.94, angle);
    box(TIMBER, side * 2.13, eaves + rise * 0.47, 0.86, run, 0.32, 0.19, angle);
    roof(SNOW, side * 2.13, eaves + rise * 0.47 + 0.25, -2.6, run + 0.12, 0.27, 7.2, angle);
    // Broken, uneven lips of packed snow over the lower ends of the rafters.
    for (let i = 0; i < 5; i++) {
      const x = 3.86 - i * 0.29;
      const y = eaves + rise * (1 - x / 4);
      const size = 0.22 + 0.12 * Math.sin(index + i * 7 + side);
      snow(SNOW, side * x, y + 0.19, 0.97, 0.56, size + 0.21, 0.25);
      if (i % 2 === 0) b.icicle(0xbadfff, side * x, y - size / 2, 1.01, 0.12, size + 0.26, 0.12, PI);
    }
    addWindow(b, side * 2.25, 1.53, 0.15, shop ? 1.95 : 1.47, 1.55, !shop);
    addWindow(b, side, (eaves + 3.2) / 2, 0.4, 1.08, 1.39);
    snow(SNOW, side * 2.7, -0.08, 0.34, 3.4, 0.91 + 0.22 * Math.sin(index * side), 1.48);
  }
  if (rise > 3) addWindow(b, 0, eaves + 1, 0.43, 0.77, 0.83);
  const chimneyX = index % 2 ? -2.7 : 2.7;
  box(STONE, chimneyX, eaves + 1.54, -1.36, 0.8, 3.35, 0.8);
  box(TIMBER, chimneyX, eaves + 3.23, -1.36, 1, 0.18, 1);
  roof(SNOW, chimneyX, eaves + 3.39, -1.36, 1.04, 0.19, 1.04);
  addDoor(b, 0, 0.1);
  if (shop) addShop(b, shop === 'inn');
}

function addClockGate(b) {
  const { box, block, cone, roof, pane, glow } = b;
  b.face(0, -HALF_LENGTH);
  block(STONE, 0, 3.15, -2.7, 16, 6.3, 5);
  roof(SNOW, 0, 6.35, -2.7, 16, 0.26, 5.7);
  block(0xb6acaa, 0, 5.62, -2.6, 5.2, 11.24, 5.2);
  for (const side of [-1, 1]) {
    const x = side * 5.67;
    block(0x918ca0, x, 4.06, -2.2, 3.1, 8.12, 3.9);
    cone(SLATE, x, 10.02, -2.2, 5.5, 4.8, 5.5);
    cone(SNOW, x, 10.32, -2.2, 5.36, 4.62, 5.36);
    for (const y of [2.25, 5.34]) addWindow(b, x, y, -0.14, 1.3, 1.8);
    block(0x6c6479, side * 2.43, 5.5, 0.07, 0.44, 11, 0.4);
    addLantern(b, side * 2.43, 2.84, 0.45, 0.64);
    box(TIMBER, side * 2.43, 3.82, 0.25, 0.13, 0.12, 0.73);
  }
  for (const y of [5.72, 10.53, 11.12]) {
    block(SLATE, 0, y, -2.6, 5.8, 0.36, 5.9);
    roof(SNOW, 0, y + 0.24, -2.6, 5.9, 0.16, 6.04);
  }
  cone(SLATE, 0, 14.2, -2.6, 8.6, 7.35, 8.6);
  cone(SNOW, 0, 14.69, -2.6, 8.3, 7.2, 8.3);
  box(GOLD, 0, 18.45, -2.6, 0.11, 1.66, 0.11);
  pane(0xffffff, 0, 19.28, -2.6, 0.51, 0.51, 0.18, PI / 4);
  // Arched oak gates, with individually rotated voussoirs and brass studs.
  for (let i = -8; i <= 8; i++) {
    const x = i * 0.202;
    const h = 2.6 + Math.sqrt(1.76 ** 2 - x ** 2);
    box(i % 2 ? OAK : 0x763d36, x, h / 2, 0.08, 0.192, h, 0.16);
    if (i % 2) for (const y of [0.72, 2.32]) box(GOLD, x, y, 0.24, 0.07, 0.07, 0.09);
    const a = i * PI / 17;
    block(i % 2 ? STONE : 0xe1c7b5, 1.94 * Math.sin(a), 2.6 + 1.94 * Math.cos(a), 0.16, 0.35, 0.42, 0.38, -a);
  }
  for (const side of [-1, 1]) {
    block(STONE, side * 1.94, 1.3, 0.16, 0.42, 2.6, 0.38);
    for (const y of [0.72, 2.32]) box(IRON, side * 0.88, y, 0.18, 1.62, 0.13, 0.07);
  }
  const clock = new THREE.Mesh(new THREE.CircleGeometry(1.63, 36), makeToonMaterial({ emissive: 0xffa632, emissiveIntensity: 1.4 }));
  clock.name = 'sharia-clock-face';
  clock.position.set(0, 8.24, -HALF_LENGTH + 0.11);
  for (let i = 0; i < 12; i++) {
    const a = i * PI / 6;
    box(TIMBER, 1.34 * Math.sin(a), 8.24 + 1.34 * Math.cos(a), 0.16, 0.105, 0.35, 0.1, -a);
    box(SLATE, 1.69 * Math.sin(a), 8.24 + 1.69 * Math.cos(a), 0.14, 0.93, 0.18, 0.2, -a);
  }
  box(IRON, 0, 8.79, 0.23, 0.086, 1.29, 0.09);
  box(IRON, -0.36, 8.24, 0.23, 0.91, 0.13, 0.09);
  glow(0xffac42, 0, 8.24, 0.32, 6.8, 6.8, 1);
  return clock;
}

function addFestoon(b, z) {
  b.face(0, z);
  const height = x => 5.85 + 0.025 * x * x;
  for (const side of [-1, 1]) {
    b.box(TIMBER, side * 6.7, 5.2, 0, 0.16, 4.05, 0.16);
    b.box(GOLD, side * 6.7, 7.24, 0, 0.25, 0.13, 0.25);
  }
  for (let i = -8; i < 8; i++) {
    const x = i * 0.9;
    const a = height(x), d = height(x + 0.9) - a;
    b.box(IRON, x + 0.45, a + d / 2, 0, Math.hypot(0.9, d) + 0.01, 0.034, 0.034, Math.atan(d / 0.9));
    if (Math.abs(i) % 4 === 2) addLantern(b, x, a - 0.65, 0, 0.33);
    else if (Math.abs(i) < 8) b.pane(0xffffff, x, a - 0.12, 0, 0.14, 0.14, 0.14, PI / 4);
  }
}

export function createStreet() {
  const group = new THREE.Group();
  group.name = 'sharia-snow-street';
  const halo = haloMaterial();
  const b = createBatches(group, halo);
  const obstacles = [];
  const shopCanopies = [];
  group.add(createSnowRoad(HALF_WIDTH * 2 + 1, HALF_LENGTH * 2 + 1));
  for (const side of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      const z = i * 8;
      b.face(side * HALF_WIDTH, z, -side * PI / 2);
      const shop = side < 0 && i === 1 ? 'inn' : side > 0 && i === 0 ? 'books' : null;
      addHouse(b, i + (side < 0 ? 3 : 7), shop);
      if (shop) {
        const light = new THREE.PointLight(0xff9e48, 7, 5.7, 2);
        light.name = `sharia-${shop}-light`;
        light.position.set(side * (HALF_WIDTH - 1.55), 2.31, z + side * 1.5);
        group.add(light);
        shopCanopies.push(new THREE.Box3(
          new THREE.Vector3(side * 6 - 1.4, 2.25, z - 4), new THREE.Vector3(side * 6 + 1.4, 4.3, z + 4),
        ));
      }
    }
    b.face(side * 4, HALF_LENGTH, PI);
    addHouse(b, side + 3);
    for (const z of (side < 0 ? [-20, -4, 20] : [-12, 12, 20])) {
      const x = side * 5.76;
      b.face(x, z);
      b.box(TIMBER, 0, 0.64, 0, 0.31, 1.28, 0.31);
      b.snow(SNOW, 0, 0, 0, 2.6, 0.73, 2.3);
      const scale = z < 0 ? 1.2 : 1;
      for (let j = 0; j < 4; j++) {
        const d = 2.52 - j * 0.44, y = (1.53 + j * 0.71) * scale;
        b.cone(0x214e53, 0, y, 0, d, 1.92 * scale, d);
        b.cone(SNOW, 0, y + 0.3 * scale, 0, d * 0.89, 1.78 * scale, d * 0.89);
      }
      obstacles.push(new THREE.Box3(new THREE.Vector3(x - 1.04, 0, z - 1.04), new THREE.Vector3(x + 1.04, 5.5, z + 1.04)));
    }
  }
  group.add(addClockGate(b));
  for (const z of [-16, -2, 12]) addFestoon(b, z);
  b.finish();
  return { group, obstacles, shopCanopies, glowTexture: halo.map, setDusk: b.setDusk };
}
