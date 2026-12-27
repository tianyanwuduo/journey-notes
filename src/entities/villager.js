import * as THREE from 'three';
import { RIM_STRENGTH, makeToonMaterial } from '../systems/toon.js';

const BASE_HEIGHT = 1.72;
const materialCache = new Map();

const geometry = {
  body: new THREE.CylinderGeometry(0.28, 0.37, 0.62, 10),
  vest: new THREE.BoxGeometry(0.43, 0.45, 0.09),
  skirt: new THREE.ConeGeometry(0.38, 0.5, 10),
  trouser: new THREE.CylinderGeometry(0.105, 0.12, 0.34, 8),
  boot: new THREE.BoxGeometry(0.2, 0.12, 0.32),
  head: new THREE.SphereGeometry(0.24, 12, 9),
  hair: new THREE.SphereGeometry(0.255, 12, 8),
  eye: new THREE.SphereGeometry(0.028, 8, 6),
  arm: new THREE.CylinderGeometry(0.065, 0.08, 0.34, 8),
  hand: new THREE.SphereGeometry(0.07, 8, 6),
  apron: new THREE.BoxGeometry(0.34, 0.42, 0.025),
  hatBrim: new THREE.CylinderGeometry(0.34, 0.34, 0.045, 16),
  hatCrown: new THREE.CylinderGeometry(0.19, 0.24, 0.2, 12),
  basket: new THREE.BoxGeometry(0.2, 0.18, 0.16),
  basketHandle: new THREE.TorusGeometry(0.1, 0.016, 6, 12, Math.PI),
  scarf: new THREE.BoxGeometry(0.38, 0.055, 0.34),
};

const defaults = Object.freeze({
  skin: 0xffc394,
  hair: 0x5a3828,
  shirt: 0xe7d6b5,
  vest: 0x6d4634,
  bottom: 0x6e8290,
  apron: 0xf3e7ce,
  hat: 0xc9954b,
  shoes: 0x463027,
  accent: 0xa84f3d,
  bodyScale: 1,
  bottomStyle: 'trousers',
});

function colorHex(value) {
  return new THREE.Color(value).getHex();
}

function getMaterial(color, rim = true) {
  const hex = colorHex(color);
  const key = `${hex}:${rim ? 'rim' : 'flat'}`;
  let material = materialCache.get(key);
  if (!material) {
    material = makeToonMaterial({ color: hex, rim: rim ? RIM_STRENGTH.character * 0.72 : false });
    materialCache.set(key, material);
  }
  return material;
}

function pivot(parent, name, x = 0, y = 0, z = 0) {
  const joint = new THREE.Group();
  joint.name = name;
  joint.position.set(x, y, z);
  parent?.add(joint);
  return joint;
}

function part(parent, shape, material, x, y, z, sx = 1, sy = 1, sz = 1) {
  const mesh = new THREE.Mesh(shape, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function accessorySet(accessories) {
  if (typeof accessories === 'string') return new Set([accessories]);
  if (Array.isArray(accessories)) return new Set(accessories);
  return new Set(Object.entries(accessories ?? {}).filter(([, enabled]) => enabled).map(([name]) => name));
}

function addHead(head, palette, accessories) {
  const face = part(head, geometry.head, getMaterial(palette.skin), 0, 0.19, 0.02, 1, 1, 0.94);
  face.name = 'villager-face';
  const hair = part(head, geometry.hair, getMaterial(palette.hair), 0, 0.24, -0.065, 1.02, 0.72, 0.9);
  hair.name = 'villager-hair';
  for (const side of [-1, 1]) {
    const eye = part(head, geometry.eye, getMaterial(0x241923, false), side * 0.09, 0.2, 0.225);
    eye.name = `villager-eye-${side}`;
  }

  if (accessories.has('hat') || accessories.has('strawHat')) {
    part(head, geometry.hatBrim, getMaterial(palette.hat), 0, 0.43, -0.005, 1.12, 1, 1.05);
    part(head, geometry.hatCrown, getMaterial(palette.hat), 0, 0.53, -0.005, 1, 1, 0.92);
    const band = part(head, geometry.scarf, getMaterial(palette.accent, false), 0, 0.5, -0.005, 0.62, 0.45, 0.7);
    band.name = 'villager-hat-band';
  }
  if (accessories.has('headscarf')) {
    part(head, geometry.scarf, getMaterial(palette.accent, false), 0, 0.38, -0.02, 0.95, 0.72, 0.9);
  }
}

function addBasket(hand, palette) {
  const basket = pivot(hand, 'villager-basket', 0, -0.07, 0.04);
  part(basket, geometry.basket, getMaterial(palette.basket ?? 0xb8783d), 0, 0, 0);
  const handle = part(basket, geometry.basketHandle, getMaterial(palette.basket ?? 0xb8783d), 0, 0.1, 0);
  handle.rotation.x = Math.PI / 2;
}

/** Origin at the soles, +Y up, +Z forward. The caller owns the root transform. */
export function createVillager({ palette = {}, height = BASE_HEIGHT, accessories = [] } = {}) {
  const colors = { ...defaults, ...palette };
  const accessoryNames = accessorySet(accessories);
  const group = new THREE.Group();
  const hips = pivot(group, 'villager-hips', 0, 0.67, 0);
  const torso = pivot(hips, 'villager-torso', 0, 0.11, 0);
  const head = pivot(torso, 'villager-head', 0, 0.53, 0);
  const legs = [];
  const arms = [];
  let elapsed = 0;
  let phase = 0;
  let walkBlend = 0;

  group.name = 'buena-villager';
  group.scale.setScalar(Math.max(0.7, height) / BASE_HEIGHT);
  group.userData.height = height;

  part(torso, geometry.body, getMaterial(colors.shirt), 0, 0.23, 0, colors.bodyScale, 1, colors.bodyScale);
  part(torso, geometry.vest, getMaterial(colors.vest), 0, 0.23, 0.305, colors.bodyScale, 1, 1);

  if (colors.bottomStyle === 'skirt' || accessoryNames.has('longSkirt')) {
    part(hips, geometry.skirt, getMaterial(colors.bottom), 0, 0.01, 0, colors.bodyScale, 1, colors.bodyScale);
  }

  for (const side of [-1, 1]) {
    const leg = pivot(hips, `villager-leg-${side}`, side * 0.14 * colors.bodyScale, 0, 0);
    const knee = pivot(leg, `villager-knee-${side}`, 0, -0.34, 0);
    part(leg, geometry.trouser, getMaterial(colors.bottom), 0, -0.17, 0, colors.bodyScale, 1, colors.bodyScale);
    part(knee, geometry.trouser, getMaterial(colors.bottom), 0, -0.15, 0, colors.bodyScale, 1, colors.bodyScale);
    part(knee, geometry.boot, getMaterial(colors.shoes, false), 0, -0.27, 0.05, 1, 1, 1.05);
    legs.push({ side, leg, knee });
  }

  for (const side of [-1, 1]) {
    const arm = pivot(torso, `villager-arm-${side}`, side * 0.31 * colors.bodyScale, 0.35, 0);
    const forearm = pivot(arm, `villager-forearm-${side}`, 0, -0.33, 0);
    const hand = pivot(forearm, `villager-hand-${side}`, 0, -0.32, 0);
    part(arm, geometry.arm, getMaterial(colors.shirt), 0, -0.17, 0, 1, 1, 1);
    part(forearm, geometry.arm, getMaterial(colors.shirt), 0, -0.17, 0, 1, 1, 1);
    part(hand, geometry.hand, getMaterial(colors.skin), 0, -0.04, 0);
    arms.push({ side, arm, forearm, hand });
    if (side < 0 && accessoryNames.has('basket')) addBasket(hand, colors);
  }

  if (accessoryNames.has('apron')) {
    const apron = part(torso, geometry.apron, getMaterial(colors.apron), 0, 0.04, 0.345, colors.bodyScale, 1, 1);
    apron.name = 'villager-apron';
  }
  if (accessoryNames.has('scarf')) {
    part(torso, geometry.scarf, getMaterial(colors.accent, false), 0, 0.48, 0, colors.bodyScale, 0.85, 0.9);
  }
  addHead(head, colors, accessoryNames);

  function update(dt, state = 'idle') {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    const mode = typeof state === 'string' ? state : state?.mode ?? 'idle';
    const walking = mode === 'walk' || mode === 'moving';
    const blend = 1 - Math.exp(-10 * safeDt);
    walkBlend += ((walking ? 1 : 0) - walkBlend) * blend;
    elapsed += safeDt;
    phase = (phase + safeDt * (6.2 + walkBlend * 1.4)) % (Math.PI * 2);

    const stride = Math.sin(phase) * walkBlend;
    const passing = Math.max(0, Math.cos(phase)) * walkBlend;
    hips.position.y = 0.67 + Math.sin(elapsed * 2.15) * 0.008 + Math.abs(stride) * 0.012;
    torso.rotation.set(stride * 0.04, Math.sin(elapsed * 1.3) * 0.025 * (1 - walkBlend), passing * 0.035);
    head.rotation.set(0, Math.sin(elapsed * 0.47) * 0.16 + Math.sin(elapsed * 0.91) * 0.035,
      Math.sin(elapsed * 0.61) * 0.035);

    for (const limb of legs) {
      const swing = stride * limb.side;
      limb.leg.rotation.x = swing * 0.6;
      limb.knee.rotation.x = -Math.max(0, swing) * 0.46;
    }
    for (const limb of arms) {
      const swing = stride * limb.side;
      limb.arm.rotation.x = -swing * 0.48;
      limb.forearm.rotation.x = -0.08 + swing * 0.18;
      limb.hand.rotation.x = swing * 0.12;
    }
  }

  update(0, 'idle');
  return { group, update };
}
