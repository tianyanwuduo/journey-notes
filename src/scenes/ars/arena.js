import * as THREE from 'three';
import { HINT_LAYER } from '../../systems/cleanView.js';
import { makeToonMaterial, RIM_STRENGTH } from '../../systems/toon.js';
import {
  ARENA_ANGLE, ARENA_DISTANCE, FLOOR_Y, GATE_HALF_WIDTH, SAND_X, SAND_Z, avenueDistance,
} from './arenaLayout.js';

const BAYS = 40;
const GALLERY = 12;
const STONE = 0xc7ae8b;
const LIGHT = 0xe9d7ad;
const SHADE = 0x8c715e;
const RED = 0xa51f32;
const CREAM = 0xffedc1;
const GOLD = 0xe7ac43;
const WOOD = 0x56302a;
const PI = Math.PI;

function mesh(parent, name, geometry, material) {
  const object = new THREE.Mesh(geometry, material);
  object.name = name;
  object.castShadow = object.receiveShadow = true;
  parent.add(object);
  return object;
}

// One draw per surface, with hard folds at the edges of the stone and cloth.
function surface(parent, name, material) {
  const positions = [], colors = [], indices = [];
  const tint = new THREE.Color();
  function quad(a, b, c, d, color) {
    const i = positions.length / 3;
    positions.push(...a, ...b, ...c, ...d);
    tint.set(color);
    for (let j = 0; j < 4; j++) colors.push(tint.r, tint.g, tint.b);
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  function buildGeometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }
  return { quad, buildGeometry, finish: () => mesh(parent, name, buildGeometry(), material) };
}

function instances(parent, name, material, geometry = new THREE.BoxGeometry()) {
  const parts = [];
  function place(color, x, y, z, width, height, depth, yaw = 0) {
    const matrix = new THREE.Matrix4().makeRotationY(yaw);
    matrix.scale(new THREE.Vector3(width, height, depth));
    matrix.setPosition(x, y, z);
    parts.push({ matrix, color });
  }
  function finish() {
    const batch = new THREE.InstancedMesh(geometry, material, parts.length);
    batch.name = name;
    batch.castShadow = batch.receiveShadow = true;
    parts.forEach(({ matrix, color }, index) => {
      batch.setMatrixAt(index, matrix);
      batch.setColorAt(index, new THREE.Color(color));
    });
    parent.add(batch);
    return batch;
  }
  return { place, finish };
}

// Recompute the end angles for every tier: both ends of every ellipse land
// exactly on the straight passage walls, even at the very top of the bowl.
function oval(bay, offset, height) {
  const angle = (2 * bay / BAYS - 1) * (PI - Math.asin(GATE_HALF_WIDTH / (SAND_X + offset)));
  return [(SAND_X + offset) * Math.sin(angle), height, (SAND_Z + offset) * Math.cos(angle)];
}

function band(sheet, inner, bottom, outer, top, color) {
  for (let i = 0; i < BAYS; i += 0.25) {
    sheet.quad(oval(i, inner, bottom), oval(i + 0.25, inner, bottom),
      oval(i + 0.25, outer, top), oval(i, outer, top), color);
  }
}

function createSand(parent) {
  // Tileable fine grains over wider, slightly uneven rake marks around the track.
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  let seed = 3947;
  for (let i = 0; i < pixels.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const grain = (seed >>> 26) - 32;
    pixels.set([216 + grain, 165 + grain, 99 + grain, 255], i);
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(10, 6.5);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  const floor = mesh(parent, 'ars-arena-sand', new THREE.CircleGeometry(1, 160), makeToonMaterial({ map: texture }));
  floor.castShadow = false;
  floor.rotation.x = -PI / 2;
  floor.scale.set(SAND_X + 0.1, SAND_Z + 0.1, 1);
  floor.position.y = FLOOR_Y;
  const tracks = surface(parent, 'ars-arena-raked-tracks', makeToonMaterial({
    vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.23, depthWrite: false,
  }));
  for (const inset of [2.2, 2.42, 5.4, 5.62]) {
    const point = (i, width) => {
      const a = i * PI / 80;
      const r = inset + width + 0.035 * Math.sin(15 * a + inset);
      return [(SAND_X - r) * Math.sin(a), FLOOR_Y + 0.012, (SAND_Z - r) * Math.cos(a)];
    };
    for (let i = 0; i < 160; i++) {
      tracks.quad(point(i, 0), point(i + 1, 0), point(i + 1, 0.09), point(i, 0.09), 0x945627);
    }
  }
  tracks.finish().castShadow = false;
}

function createStands(parent, stone, masonry) {
  const wall = surface(parent, 'ars-arena-ring-wall', stone);
  const piers = instances(parent, 'ars-arena-aisle-piers', masonry);
  band(wall, 0, 0, 0, 1.76, SHADE);
  for (let row = 0; row < 2; row++) {
    const y = 0.56 + row * 0.5;
    for (let i = 0; i < BAYS * 2; i++) {
      const a = Math.max(0, (i - row * 0.5) / 2) + 0.005;
      const b = (i + 1 - row * 0.5) / 2 - 0.005;
      wall.quad(oval(a, -0.05, y), oval(b, -0.05, y), oval(b, -0.05, y + 0.48),
        oval(a, -0.05, y + 0.48), i % 3 === row ? 0xbfa17f : STONE);
    }
  }
  band(wall, -0.09, 0.2, -0.09, 0.55, SHADE);
  band(wall, -0.1, 1.55, -0.1, 1.8, LIGHT);
  band(wall, -0.1, 1.8, 0.8, 1.8, LIGHT);
  for (let i = 2; i < BAYS; i += 4) {
    const [x, , z] = oval(i, 0.15, 0);
    const yaw = Math.atan2(x / SAND_X ** 2, z / SAND_Z ** 2);
    piers.place(STONE, x, 1.15, z, 0.7, 1.96, 0.7, yaw);
    piers.place(LIGHT, x, 2.14, z, 0.88, 0.26, 0.88, yaw);
    piers.place(RED, x, 1.82, z, 0.75, 0.36, 0.75, yaw);
    piers.place(GOLD, x, 1.6, z, 0.77, 0.1, 0.77, yaw);
  }
  piers.finish();
  wall.finish();

  const stands = surface(parent, 'ars-arena-stepped-stands', stone);
  const treads = [0xc1a580, 0xd2ba96, 0xdac3a1, 0xcdb18a];
  const rows = 14;
  const tierWidth = 0.68, tierRise = 0.54;
  let radius = 0.8, height = 1.8;
  for (let row = 0; row < rows; row++) {
    if (row === rows / 2) {
      band(stands, radius, height, radius + 1.3, height, STONE);
      for (const end of [0, BAYS]) {
        stands.quad(oval(end, radius, 0), oval(end, radius + 1.3, 0),
          oval(end, radius + 1.3, height), oval(end, radius, height), STONE);
      }
      radius += 1.3;
    }
    const outer = radius + tierWidth;
    const top = height + tierRise;
    for (const end of [0, BAYS]) {
      stands.quad(oval(end, radius, 0), oval(end, outer, 0), oval(end, outer, top), oval(end, radius, top), STONE);
    }
    for (let i = 0; i < BAYS * 4; i++) {
      const a = i / 4, b = (i + 1) / 4;
      const aisle = i % 16 === 7 || i % 16 === 8;
      const steps = aisle ? 2 : 1;
      if (aisle) {
        const edge = i % 16 === 7 ? a : b;
        const mid = radius + tierWidth / 2;
        stands.quad(oval(edge, radius, top), oval(edge, mid, top),
          oval(edge, mid, top - tierRise / 2), oval(edge, radius, top - tierRise / 2), SHADE);
      }
      for (let s = 0; s < steps; s++) {
        const r = radius + s * tierWidth / steps;
        const y = height + s * tierRise / steps;
        const next = r + tierWidth / steps;
        const level = y + tierRise / steps;
        const tint = aisle ? LIGHT : treads[(row * 7 + i * 3 + Math.floor(i / 3)) % 4];
        stands.quad(oval(a, r, y), oval(b, r, y), oval(b, r, level), oval(a, r, level), aisle ? STONE : SHADE);
        stands.quad(oval(a, r, level), oval(b, r, level), oval(b, next, level), oval(a, next, level), tint);
        if (!aisle) {
          stands.quad(oval(a, r - 0.02, level - 0.14), oval(b, r - 0.02, level - 0.14),
            oval(b, r - 0.02, level), oval(a, r - 0.02, level), tint);
        }
      }
    }
    radius = outer;
    height = top;
  }
  band(stands, radius, height, GALLERY + 0.6, height, STONE);
  stands.finish();
}

function archGeometry(width, height, radius, spring, depth) {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(-radius, 0);
  shape.lineTo(-radius, spring);
  shape.absarc(0, spring, radius, PI, 0, true);
  shape.lineTo(radius, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(width / 2, height);
  shape.lineTo(-width / 2, height);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -depth / 2);
}

function createArcades(parent, stone, masonry) {
  const arcade = instances(parent, 'ars-arena-stone-arcades', masonry, archGeometry(5.2, 4.6, 1.88, 2.22, 0.92));
  const details = instances(parent, 'ars-arena-arcade-mouldings', masonry);
  const back = surface(parent, 'ars-arena-outer-drum', stone);
  band(back, GALLERY - 0.85, 0, GALLERY - 0.85, 9.35, SHADE);
  for (let i = 0; i < BAYS; i++) {
    const [x, , z] = oval(i, GALLERY, 0);
    const [endX, , endZ] = oval(i + 1, GALLERY, 0);
    const yaw = Math.atan2(z - endZ, endX - x);
    const w = Math.hypot(endX - x, endZ - z) + 0.12;
    const cx = (x + endX) / 2, cz = (z + endZ) / 2;
    for (const y of [0, 4.68, 9.36]) {
      arcade.place(STONE, cx, y, cz, w / 5.2, 1, 1, yaw);
      details.place(LIGHT, cx, y + 4.59, cz, w + 0.15, 0.3, 1.42, yaw);
      details.place(SHADE, cx, y + 4.32, cz, w, 0.16, 1.04, yaw);
      details.place(LIGHT, cx, y + 4.12, cz, 0.46, 0.56, 1.18, yaw);
      details.place(STONE, x, y + 1.18, z, 1, 2.36, 1.24, yaw);
      details.place(LIGHT, x, y + 2.22, z, 1.36, 0.26, 1.5, yaw);
      details.place(LIGHT, x, y + 0.25, z, 1.26, 0.5, 1.45, yaw);
    }
  }
  back.finish();
  arcade.finish();
  details.finish();
}

function createAwnings(parent, fabric, masonry) {
  const sails = surface(parent, 'ars-arena-striped-awnings', fabric);
  const poles = instances(parent, 'ars-arena-canopy-masts', masonry);
  // The centre of each span sags between the masts. A hanging scallop and
  // gold binding at each stripe stay visible from down on the sand.
  const covered = bay => bay >= 2 && bay < BAYS - 2 && Math.abs(bay + 0.5 - BAYS / 2) >= 2;
  for (let bay = 0; bay < BAYS; bay++) {
    if (!covered(bay)) continue;
    const point = (u, v, drop = 0) => {
      const y = 12.15 + 2.8 * v - 0.68 * Math.sin(v * PI) - 0.43 * Math.sin(u * PI);
      return oval(bay + u, 4.2 + v * 7.95, y - drop);
    };
    for (let j = 0; j < 16; j++) {
      const a = j / 16, b = (j + 1) / 16;
      const color = j % 8 < 4 ? RED : CREAM;
      for (let k = 0; k < 4; k++) {
        const v = k / 4;
        sails.quad(point(a, v), point(b, v), point(b, v + 0.25), point(a, v + 0.25), color);
      }
      const left = 0.56 + 0.33 * Math.abs(Math.sin(a * PI * 4));
      const right = 0.56 + 0.33 * Math.abs(Math.sin(b * PI * 4));
      sails.quad(point(a, 0), point(b, 0), point(b, 0, right), point(a, 0, left), color);
      sails.quad(point(a, 0, left), point(b, 0, right), point(b, 0, right + 0.08), point(a, 0, left + 0.08), GOLD);
    }
    for (const edge of [bay, bay + 1]) {
      if (edge === bay + 1 && covered(edge)) continue;
      const [x, , z] = oval(edge, 4.2, 0);
      const [ox, , oz] = oval(edge, 12.15, 0);
      poles.place(WOOD, x, 8.3, z, 0.115, 8.3, 0.115);
      poles.place(GOLD, x, 12.5, z, 0.2, 0.32, 0.2);
      poles.place(WOOD, ox, 14.5, oz, 0.18, 1.9, 0.18);
    }
  }
  sails.finish();
  poles.finish();
}

// The same eight-point sun marks the way in and the royal balcony opposite.
function banner(sheet, x, top, z, width, height) {
  const p = (u, v, layer = 0) => [x + width * u, top - height * v, z - layer * 0.012];
  sheet.quad(p(-0.5, 0), p(0.5, 0), p(0.5, 0.8), p(-0.5, 0.8), RED);
  sheet.quad(p(-0.5, 0.8), p(0.5, 0.8), p(0, 1), p(-0.5, 0.8), RED);
  for (const side of [-1, 1]) {
    const u = 0.45 * side, v = 0.41 * side;
    sheet.quad(p(u, 0, 1), p(v, 0, 1), p(v, 0.78, 1), p(u, 0.8, 1), GOLD);
    sheet.quad(p(u, 0.8, 1), p(v, 0.78, 1), p(0, 0.94, 1), p(0, 0.98, 1), GOLD);
  }
  const ray = (i, r) => p(Math.sin(i * PI / 8) * r, 0.43 + Math.cos(i * PI / 8) * r * width / height, 1);
  for (let i = 0; i < 16; i += 2) {
    sheet.quad(ray(i, 0), ray(i - 1, 0.135), ray(i, i % 4 ? 0.255 : 0.37), ray(i + 1, 0.135), GOLD);
  }
}

function createEntrance(parent, stone, masonry, fabric) {
  const gate = new THREE.Group();
  gate.name = 'ars-arena-entrance';
  parent.add(gate);
  const facade = mesh(gate, 'ars-arena-triumphal-arch', archGeometry(19, 11.25, GATE_HALF_WIDTH, 4.7, 2.4), masonry.clone());
  facade.material.color.set(STONE);
  facade.position.z = -31.1;
  const blocks = instances(gate, 'ars-arena-gate-stonework', masonry);
  const trim = surface(gate, 'ars-arena-gate-voussoirs', stone);
  const banners = surface(gate, 'ars-arena-gate-banners', fabric);
  const spring = (a, radius) => [radius * Math.cos(a), 4.7 + radius * Math.sin(a), -32.36];
  for (let i = 0; i < 21; i++) {
    const a = i * PI / 21, b = (i + 1) * PI / 21;
    const outer = i === 10 ? 6.2 : 5.86;
    trim.quad(spring(a, 5), spring(b, 5), spring(b, outer), spring(a, outer), i === 10 ? GOLD : i % 2 ? LIGHT : 0xd4bc94);
  }
  for (const side of [-1, 1]) {
    // Close the cut ends of the seating with a pair of gallery walls.
    blocks.place(STONE, side * 5.55, 3.05, -23.98, 1.1, 6.1, 12.66);
    blocks.place(SHADE, side * 5.55, 0.61, -23.98, 1.16, 1.22, 12.68);
    blocks.place(LIGHT, side * 5.55, 6.13, -23.98, 1.36, 0.34, 12.82);
    for (const z of [-28.7, -23.6, -18.5]) {
      blocks.place(LIGHT, side * 5.43, 3.05, z, 1, 6.1, 0.92);
      blocks.place(STONE, side * 5.43, 5.75, z, 1.42, 0.47, 1.4);
    }
    for (const x of [5.54, 8.85]) {
      const h = x < 6 ? 4.7 : 10.85;
      blocks.place(LIGHT, side * x, h / 2, -32.27, 1.03, h, 1.03);
      blocks.place(STONE, side * x, 0.58, -32.27, 1.4, 1.16, 1.38);
      blocks.place(LIGHT, side * x, h - 0.12, -32.27, 1.46, 0.38, 1.46);
    }
    blocks.place(GOLD, side * 7.24, 10.25, -32.66, 2.5, 0.14, 0.18);
    banner(banners, side * 7.24, 10.22, -32.65, 2, 7.72);
  }
  blocks.place(SHADE, 0, 11.1, -31.1, 19.4, 0.35, 2.85);
  blocks.place(LIGHT, 0, 11.56, -31.1, 20, 0.62, 3.3);
  blocks.place(RED, 0, 12, -31.1, 18.6, 0.42, 2.6);
  blocks.place(GOLD, 0, 12.28, -31.1, 18.95, 0.16, 2.9);
  blocks.place(STONE, 0, -0.02, -26, 10.1, 0.375, 18);
  blocks.finish();
  trim.finish();
  banners.finish();

  const approach = instances(gate, 'ars-arena-processional-way', masonry);
  approach.place(RED, 0, 0.184, -38, 4.4, 0.02, 39);
  for (const side of [-1, 1]) {
    for (const edge of [1.84, 2.04]) approach.place(GOLD, side * edge, 0.199, -38, 0.075, 0.01, 39);
    for (let i = 0; i < 26; i++) {
      approach.place(i % 2 ? LIGHT : STONE, side * 2.54, 0.165, -56.75 + i * 1.5, 0.68, 0.06, 1.45);
    }
  }
  approach.finish().castShadow = false;
  return gate;
}

function createViewingMark(parent, fabric) {
  const seal = surface(parent, 'ars-arena-viewing-medallion', fabric);
  const point = (i, r) => [Math.sin(i * PI / 8) * r, FLOOR_Y + 0.02, Math.cos(i * PI / 8) * r];
  for (let i = 0; i < 16; i++) {
    seal.quad(point(i, 1.66), point(i + 1, 1.66), point(i + 1, 1.55), point(i, 1.55), RED);
    seal.quad(point(i, 1.49), point(i + 1, 1.49), point(i + 1, 1.42), point(i, 1.42), GOLD);
    if (i % 2 === 0) seal.quad(point(i, 0), point(i - 1, 0.48), point(i, 1.21), point(i + 1, 0.48), RED);
  }
  const mark = seal.finish();
  mark.castShadow = false;
  mark.layers.set(HINT_LAYER);
  return mark;
}

function createRoyalBox(parent, masonry, fabric) {
  const box = new THREE.Group();
  box.name = 'ars-arena-royal-box';
  box.position.z = 0.66;
  parent.add(box);
  const balcony = instances(box, 'ars-arena-royal-balcony', masonry);
  const cloth = surface(box, 'ars-arena-royal-canopy', fabric);
  balcony.place(STONE, 0, 2.82, 20.8, 12.1, 5.64, 6.2);
  balcony.place(SHADE, 0, 4.97, 20.8, 12.4, 0.32, 6.5);
  balcony.place(LIGHT, 0, 5.54, 20.8, 12.9, 0.72, 6.8);
  balcony.place(RED, 0, 5.92, 20.8, 11.9, 0.06, 6.8);
  balcony.place(GOLD, 0, 6.88, 17.62, 12.9, 0.15, 0.15);
  for (let i = -10; i <= 10; i++) balcony.place(GOLD, i * 0.6, 6.41, 17.62, 0.075, 1, 0.075);
  for (const x of [-5.9, -3.85, 3.85, 5.9]) {
    balcony.place(LIGHT, x, 8.7, 18.27, 0.46, 5.6, 0.46);
    for (const y of [6.35, 10.95]) {
      balcony.place(STONE, x, y, 18.27, 0.78, 0.78, 0.78);
      balcony.place(GOLD, x, y + 0.43, 18.27, 0.86, 0.16, 0.86);
    }
  }
  const seats = instances(box, 'ars-arena-vip-seats', masonry);
  for (const x of [-2.5, 0, 2.5]) {
    const h = x === 0 ? 2.85 : 2.06;
    seats.place(WOOD, x, 6.26, 21, 1.55, 0.6, 1.34);
    seats.place(GOLD, x, 6 + h / 2, 21.56, 1.5, h, 0.32);
    seats.place(RED, x, 6.65, 20.9, 1.25, 0.26, 1.1);
    seats.place(RED, x, 6 + h / 2, 21.32, 1.19, h - 0.27, 0.19);
    for (const side of [-1, 1]) seats.place(GOLD, x + side * 0.7, 6.87, 21, 0.19, 0.53, 1.36);
  }
  for (const side of [-1, 1]) {
    balcony.place(RED, 5.64 * side, 8.72, 23.6, 1.4, 5.55, 0.25);
    banner(cloth, 4.36 * side, 5.84, 17.25, 1.96, 3.6);
    cloth.quad([0, 14.7, 20.65], [side * 6.86, 11.6, 16.62], [side * 6.86, 11.6, 24.7], [0, 14.7, 20.65], 0x852338);
    for (const z of [16.62, 24.7]) {
      cloth.quad([0, 14.7, 20.65], [0, 11.6, z], [side * 6.86, 11.6, z], [0, 14.7, 20.65], RED);
    }
  }
  banner(cloth, 0, 6.82, 17.18, 3.65, 4.8);
  balcony.place(WOOD, 0, 11.23, 20.65, 13.66, 0.64, 8.12);
  balcony.place(GOLD, 0, 11.59, 20.65, 13.9, 0.19, 8.34);
  balcony.place(GOLD, 0, 10.94, 20.65, 13.75, 0.13, 8.23);
  balcony.finish();
  seats.finish();
  cloth.finish();
}

function createFlags(parent, masonry, fabric) {
  const origins = [];
  const poles = instances(parent, 'ars-arena-flagpoles', masonry);
  const cloth = surface(parent, 'ars-arena-pennant', fabric);
  for (let i = 0; i < 12; i++) {
    const edge = (u, lower) => [u * 3.35, Math.sin(u * 7) * 0.12 - lower * (1.78 - u * 1.45) - u * 0.57,
      Math.sin(u * 9) * 0.33];
    const a = i / 12, b = (i + 1) / 12;
    cloth.quad(edge(a, 0), edge(b, 0), edge(b, 1), edge(a, 1), i === 1 || i === 9 ? GOLD : RED);
  }
  function addFlag(x, y, z) {
    poles.place(WOOD, x, y + 1.85, z, 0.13, 4.3, 0.13);
    poles.place(GOLD, x, y + 4.06, z, 0.22, 0.31, 0.22);
    origins.push(new THREE.Vector3(x, y + 3.84, z));
  }
  for (let i = 2; i < BAYS; i += 3) addFlag(...oval(i, GALLERY, 14));
  for (const side of [-1, 1]) {
    addFlag(side * 7.9, 12.35, -31.1);
    addFlag(side * 6.55, 11.68, 17.61);
  }
  addFlag(0, 14.74, 21.31);
  poles.finish();
  const flags = new THREE.InstancedMesh(cloth.buildGeometry(), fabric, origins.length);
  flags.name = 'ars-arena-pennants';
  flags.castShadow = flags.receiveShadow = true;
  flags.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Euler();
  origins.forEach((origin, i) => flags.setMatrixAt(i, matrix.setPosition(origin)));
  // Include every orientation of the cloth, even before the first animation tick.
  flags.geometry.computeBoundingSphere();
  const clothBounds = flags.geometry.boundingSphere;
  flags.boundingSphere = new THREE.Sphere().setFromPoints(origins);
  flags.boundingSphere.radius += clothBounds.center.length() + clothBounds.radius;
  parent.add(flags);
  return elapsed => {
    for (let i = 0; i < origins.length; i++) {
      rotation.y = 0.38 + 0.23 * Math.sin(elapsed * 2.35 + i);
      rotation.z = Math.sin(elapsed * 3.7 + i * 1.4) * 0.075;
      flags.setMatrixAt(i, matrix.makeRotationFromEuler(rotation).setPosition(origins[i]));
    }
    flags.instanceMatrix.needsUpdate = true;
  };
}

export function createGrandArena(camera) {
  const group = new THREE.Group();
  group.name = 'ars-grand-arena';
  group.rotation.y = ARENA_ANGLE;
  group.position.set(Math.sin(ARENA_ANGLE) * ARENA_DISTANCE, 0, Math.cos(ARENA_ANGLE) * ARENA_DISTANCE);
  const stone = makeToonMaterial({ vertexColors: true, side: THREE.DoubleSide, rim: 0.07 });
  const masonry = makeToonMaterial({ rim: RIM_STRENGTH.landmark });
  const fabric = makeToonMaterial({ vertexColors: true, side: THREE.DoubleSide });
  createSand(group);
  const viewingMark = createViewingMark(group, fabric);
  createStands(group, stone, masonry);
  createArcades(group, stone, masonry);
  createAwnings(group, fabric, masonry);
  const entrance = createEntrance(group, stone, masonry, fabric);
  createRoyalBox(group, masonry, fabric);
  const updateFlags = createFlags(group, masonry, fabric);

  // Keep the normal orbit, only shortening its boom where it crosses the
  // gate or seating. Test from the player's eyes towards the desired camera.
  const blockers = [entrance, group.getObjectByName('ars-arena-ring-wall'), group.getObjectByName('ars-arena-aisle-piers'),
    group.getObjectByName('ars-arena-stepped-stands'), group.getObjectByName('ars-arena-royal-box')];
  const ray = new THREE.Raycaster();
  const hits = [];
  const normalZoom = camera.zoom;
  function setZoom(zoom) {
    if (camera.zoom === zoom) return;
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
  }
  let clearance = Infinity;
  function adjustCamera(dt, player, cinematic = 0) {
    const depth = avenueDistance(player);
    const wide = THREE.MathUtils.smoothstep(depth, 10, 34);
    setZoom(normalZoom * (1 - 0.22 * wide));
    // Only tilt the regular follow view up towards the stands.
    if (wide > 0) camera.rotateX(wide * 0.115 * (1 - cinematic));
    if (depth < 26) {
      clearance = Infinity;
      return true;
    }
    ray.ray.origin.copy(player).y += 1.6;
    ray.ray.direction.subVectors(camera.position, ray.ray.origin);
    const length = ray.ray.direction.length();
    ray.ray.direction.normalize();
    ray.far = length + 0.35;
    hits.length = 0;
    // From the middle of the sand even a fully extended boom cannot reach
    // the stands. Avoid triangle tests until the player approaches the rim.
    const lateral = player.x * Math.cos(ARENA_ANGLE) - player.z * Math.sin(ARENA_ANGLE);
    if (Math.hypot(lateral, depth - ARENA_DISTANCE) + ray.far > SAND_Z - 1) {
      ray.intersectObjects(blockers, true, hits);
    }
    const limit = hits.length ? Math.max(0.15, hits[0].distance - 0.35) : length;
    clearance = Math.min(limit, clearance + dt * 9);
    if (clearance < length) ray.ray.at(clearance, camera.position);
    else clearance = Infinity; // Limit recovery from an obstruction, not a free camera lift.
    return clearance > 2.1;
  }
  return { group, viewingMark, update: updateFlags, adjustCamera, dispose: () => setZoom(normalZoom) };
}
