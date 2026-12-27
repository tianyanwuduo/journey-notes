import * as THREE from 'three';
import { makeToonMaterial } from '../../systems/toon.js';
import { haloTexture, plasterTexture, weaveTexture, woodTexture } from './textures.js';

const cube = new THREE.BoxGeometry();
const plane = new THREE.PlaneGeometry();
const ball = new THREE.SphereGeometry(1, 14, 10);
const drum = new THREE.CylinderGeometry(1, 1, 1, 16);

export function group(parent, name, x = 0, y = 0, z = 0) {
  const node = new THREE.Group();
  node.name = name;
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

export function mesh(parent, geometry, material, x, y, z, sx = 1, sy = 1, sz = 1) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  part.scale.set(sx, sy, sz);
  part.castShadow = geometry !== plane;
  part.receiveShadow = true;
  parent.add(part);
  return part;
}

export const box = (parent, mat, ...args) => mesh(parent, cube, mat, ...args);
export const panel = (parent, mat, ...args) => mesh(parent, plane, mat, ...args);
export const oval = (parent, mat, ...args) => mesh(parent, ball, mat, ...args);
export const cylinder = (parent, mat, x, y, z, r, h) => mesh(parent, drum, mat, x, y, z, r, h, r);

export function createMaterials(kitchen, inn = false) {
  const grain = woodTexture();
  const glow = haloTexture();
  const toon = (color, map = null) => makeToonMaterial({ color, map });
  return {
    wood: toon(0xb37042, grain),
    oak: toon(0xe7a967, grain),
    beam: toon(0x80482f, grain),
    dark: toon(0x4a2923),
    floor: toon(inn ? 0xd6945f : kitchen ? 0xe5e7f7 : 0xffffff, woodTexture(true)),
    wall: toon(inn ? 0xffd19b : kitchen ? 0xb5d1c6 : 0xffe0b1, plasterTexture()),
    woven: toon(inn ? 0xffe2a5 : 0xffffff, weaveTexture(kitchen)),
    stone: [0xad8a71, 0x877168, 0xc8aa8c, 0x977b6b].map(color => toon(color)),
    iron: toon(0x3b3841),
    brass: toon(0xf6b64e),
    linen: toon(0xffe7be),
    terracotta: toon(0xce603a),
    glaze: toon(0x428d87),
    leaf: toon(0x73944a),
    stew: toon(0xa94f25),
    carrot: toon(0xe58d35),
    potato: toon(0xe6c78c),
    meat: toon(0x743b2c),
    bread: toon(0xd99a54),
    drink: toon(0x6d3430),
    glow,
    shade: new THREE.MeshBasicMaterial({
      map: glow, color: 0x2b1420, transparent: true, depthWrite: false, opacity: 0.68,
    }),
  };
}

export function contactShadow(parent, mats, x, z, width, depth) {
  const shade = panel(parent, mats.shade, x, 0.027, z, width, depth);
  shade.rotation.x = -Math.PI / 2;
}
