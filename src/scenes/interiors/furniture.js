import * as THREE from 'three';
import { batchStaticParts } from '../../systems/staticParts.js';
import { box, contactShadow, cylinder, group, mesh, oval, panel } from './parts.js';

const jarShape = new THREE.LatheGeometry([
  [0, 0], [0.29, 0], [0.43, 0.24], [0.46, 0.54], [0.37, 0.71], [0.22, 0.82],
  [0.22, 0.92], [0.28, 0.94], [0.28, 1], [0.18, 1], [0.16, 0.78], [0, 0.64],
].map(([x, y]) => new THREE.Vector2(x, y)), 16);

export function addJar(parent, m, x, y, z, height, finish = m.terracotta) {
  const jar = group(parent, 'clay-jar', x, y, z);
  jar.scale.setScalar(height);
  mesh(jar, jarShape, finish, 0, 0, 0);
  cylinder(jar, m.dark, 0, 0.92, 0, 0.18, 0.01);
  cylinder(jar, m.linen, 0, 0.52, 0, 0.465, 0.084);
  cylinder(jar, m.brass, 0, 0.42, 0, 0.457, 0.032);
  return jar;
}

export function addFlowers(parent, m, x, y, z) {
  addJar(parent, m, x, y, z, 0.34, m.glaze);
  for (let i = -2; i <= 2; i++) {
    const top = 0.77 - Math.abs(i) * 0.085;
    const stem = cylinder(parent, m.leaf, x + i * 0.046, y + (top + 0.31) / 2, z, 0.009, top - 0.29);
    stem.rotation.z = -Math.atan2(i * 0.092, top - 0.31);
    oval(parent, m.leaf, x + i * 0.072, y + top - 0.11, z, 0.09, 0.03, 0.042).rotation.z = i * 0.32;
    oval(parent, i % 2 ? m.linen : m.brass, x + i * 0.092, y + top, z, 0.068, 0.06, 0.056);
  }
}

export function addShelves(parent, m) {
  const shelf = group(parent, 'pottery-shelves');
  box(shelf, m.beam, 0, 1.02, 0.06, 2.17, 2.04, 0.08);
  for (const side of [-1, 1]) {
    box(shelf, m.wood, side * 1.03, 1.06, 0.27, 0.11, 2.12, 0.5);
  }
  for (const [i, y] of [0.2, 0.82, 1.44, 2.06].entries()) {
    box(shelf, m.oak, 0, y - 0.05, 0.29, 2.26, 0.1, 0.56);
    if (i === 3) break;
    for (let j = 0; j < 4; j++) {
      const height = [0.36, 0.47, 0.29, 0.42][(i + j) % 4];
      addJar(shelf, m, (j - 1.5) * 0.48, y, 0.32, height, [m.glaze, m.terracotta, m.linen][(i + j) % 3]);
    }
  }
  addFlowers(shelf, m, -0.62, 2.06, 0.28);
  addJar(shelf, m, 0.6, 2.06, 0.27, 0.52);
  batchStaticParts(shelf);
  return shelf;
}

export function addRug(parent, m, x, z, width, depth) {
  const rug = group(parent, 'woven-rug', x, 0.016, z);
  panel(rug, m.woven, 0, 0, 0, width, depth).rotation.x = -Math.PI / 2;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 32; i++) {
      const fringe = box(rug, m.linen, side * (width / 2 + 0.038), -0.005, (i - 15.5) * depth / 32,
        0.085 + (i % 3) * 0.01, 0.008, depth / 52);
      fringe.castShadow = false;
    }
  }
  batchStaticParts(rug);
}

function plankTable(parent, m, name, x, z, width, height, depth, planks) {
  const table = group(parent, name, x, 0, z);
  for (let i = 0; i < planks; i++) {
    box(table, m.oak, 0, height - 0.052, depth * ((i + 0.5) / planks - 0.5), width, 0.104, depth / planks - 0.009);
  }
  for (const side of [-1, 1]) {
    const legX = side * (width / 2 - 0.2);
    box(table, m.wood, legX, height - 0.14, 0, 0.16, 0.1, depth * 0.92);
    for (const sign of [-1, 1]) {
      box(table, m.beam, legX, (height - 0.14) / 2, sign * depth * 0.29, 0.115, height - 0.12, 0.115)
        .rotation.x = -sign * 0.12;
    }
    box(table, m.wood, 0, height - 0.163, side * depth * 0.31, width - 0.28, 0.13, 0.08);
  }
  return table;
}

export function addDiningSet(parent, m, x, z, small) {
  const height = small ? 0.51 : 0.82;
  const table = plankTable(parent, m, small ? 'low-table' : 'farm-table', x, z,
    small ? 1.38 : 2.42, height, small ? 0.78 : 1.08, 4);
  if (!small) {
    for (const side of [-1, 1]) {
      const bench = plankTable(parent, m, 'bench', x, z + side * 0.9, 2.14, 0.45, 0.38, 2);
      batchStaticParts(bench);
    }
    addFlowers(table, m, 0.76, height, -0.19);
    cylinder(table, m.linen, -0.6, height + 0.028, 0.04, 0.3, 0.056);
    oval(table, m.oak, -0.6, height + 0.13, 0.04, 0.245, 0.126, 0.166);
    for (const dx of [-0.09, 0, 0.09]) {
      oval(table, m.linen, -0.6 + dx, height + 0.24, 0.04, 0.021, 0.016, 0.073).rotation.y = 0.4;
    }
  }
  cylinder(table, m.glaze, 0.13, height + 0.043, 0.04, 0.225, 0.086);
  for (const [a, b] of [[0, 0.09], [0.1, -0.06], [-0.09, -0.07]]) {
    oval(table, a > 0 ? m.brass : m.terracotta, a + 0.13, height + 0.15, b + 0.04, 0.093, 0.09, 0.093);
    cylinder(table, m.dark, a + 0.13, height + 0.25, b + 0.04, 0.011, 0.05);
  }
  if (small) addJar(table, m, -0.42, height, -0.1, 0.31);
  batchStaticParts(table);
  contactShadow(parent, m, x, z, small ? 2 : 3.45, small ? 1.26 : 3.1);
  return table;
}

export function addStewTable(parent, m, x, z) {
  const table = addDiningSet(parent, m, x, z, false);
  const height = 0.82;
  const tray = group(table, 'stew-serving-tray', 0, height + 0.075, 0.02);
  box(tray, m.wood, 0, 0, 0, 1.78, 0.08, 1.28);
  for (const side of [-1, 1]) {
    box(tray, m.beam, side * 0.86, 0.08, 0, 0.07, 0.16, 1.32);
    box(tray, m.beam, 0, 0.08, side * 0.61, 1.78, 0.16, 0.07);
  }

  const bowl = group(tray, 'local-stew-bowl', -0.18, 0.09, 0.05);
  cylinder(bowl, m.terracotta, 0, 0, 0, 0.31, 0.11);
  cylinder(bowl, m.stew, 0, 0.065, 0, 0.245, 0.025);
  for (const [xOffset, zOffset, material, sx, sz] of [
    [-0.1, 0.02, m.carrot, 0.055, 0.035],
    [0.04, 0.08, m.potato, 0.052, 0.045],
    [0.1, -0.06, m.meat, 0.058, 0.043],
    [-0.02, -0.09, m.carrot, 0.048, 0.032],
  ]) {
    oval(bowl, material, xOffset, 0.095, zOffset, sx, 0.028, sz);
  }

  const roll = (rollX, rollZ, rotation) => {
    const bread = group(tray, 'bread-roll', rollX, 0.19, rollZ);
    oval(bread, m.bread, 0, 0, 0, 0.24, 0.14, 0.34);
    for (const offset of [-0.08, 0, 0.08]) {
      const seam = oval(bread, m.potato, offset, 0.105, 0, 0.014, 0.015, 0.27);
      seam.rotation.y = rotation;
    }
  };
  roll(0.48, -0.36, 0.14);
  roll(0.77, -0.2, -0.1);

  const spoon = group(tray, 'wooden-spoon', 0.46, 0.11, 0.33);
  cylinder(spoon, m.wood, 0, 0.25, 0, 0.026, 0.56);
  oval(spoon, m.wood, 0, 0.56, 0, 0.1, 0.035, 0.15);
  spoon.rotation.z = -0.64;

  const drink = group(tray, 'village-drink', 0.57, 0.1, 0.25);
  cylinder(drink, m.glaze, 0, 0.17, 0, 0.17, 0.32);
  cylinder(drink, m.drink, 0, 0.34, 0, 0.13, 0.02);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 8, 16), m.glaze);
  rim.position.y = 0.34;
  rim.rotation.x = Math.PI / 2;
  drink.add(rim);
  batchStaticParts(tray);

  const steam = [];
  for (let index = 0; index < 4; index++) {
    const material = new THREE.SpriteMaterial({
      map: m.glow, color: 0xfff3dd, transparent: true, opacity: 0.17, depthWrite: false, toneMapped: false,
    });
    const puff = new THREE.Sprite(material);
    puff.name = `stew-steam-${index}`;
    puff.position.set(-0.18 + (index % 2 ? 0.08 : -0.04), 0.28 + index * 0.1, 0.05);
    puff.scale.set(0.2, 0.32, 1);
    bowl.add(puff);
    steam.push({ puff, phase: index * 1.35, baseY: puff.position.y });
  }
  let elapsed = 0;
  table.userData.update = (dt) => {
    elapsed += Math.max(0, dt);
    for (const particle of steam) {
      const cycle = (elapsed * 0.42 + particle.phase * 0.05) % 1;
      particle.puff.position.x = -0.18 + Math.sin(elapsed * 1.4 + particle.phase) * 0.08 + cycle * 0.11;
      particle.puff.position.y = particle.baseY + cycle * 0.52;
      particle.puff.position.z = 0.05 + Math.cos(elapsed * 1.1 + particle.phase) * 0.04;
      particle.puff.material.opacity = 0.18 * (1 - cycle * 0.78);
      particle.puff.scale.set(0.2 + cycle * 0.1, 0.32 + cycle * 0.26, 1);
    }
  };
  return table;
}

export function addBar(parent, m, x, z, width = 0.7, depth = 3.6) {
  const bar = group(parent, 'inn-bar', x, 0, z);
  box(bar, m.oak, 0, 0.94, 0, width, 0.18, depth);
  box(bar, m.wood, 0, 0.46, -depth / 2 + 0.12, width * 0.82, 0.76, 0.12);
  box(bar, m.beam, 0, 1.65, -width * 0.3, width * 0.18, 1.25, depth * 0.88);
  for (let i = 0; i < 4; i++) {
    addJar(bar, m, 0, 1.28, (i - 1.5) * 0.72, 0.34 + (i % 2) * 0.11,
      i % 2 ? m.glaze : m.terracotta);
  }
  contactShadow(parent, m, x, z, width + 0.35, depth + 0.25);
  batchStaticParts(bar);
  return bar;
}

export function addHangingLamp(parent, m, x, z) {
  const lamp = group(parent, 'inn-hanging-lamp', x, 0, z);
  cylinder(lamp, m.iron, 0, 3.22, 0, 0.022, 1.25);
  oval(lamp, m.brass, 0, 2.6, 0, 0.34, 0.12, 0.34);
  const light = new THREE.PointLight(0xffa044, 1.35, 4.6, 2);
  light.name = 'inn-lamp-light';
  light.position.set(0, 2.56, 0);
  lamp.add(light);
  return lamp;
}

export function addBed(parent, m, x, z) {
  const bed = group(parent, 'bed', x, 0, z);
  for (const side of [-1, 1]) {
    box(bed, m.wood, side * 0.675, 0.35, 0, 0.1, 0.26, 2.22);
    for (const end of [-1, 1]) {
      const h = end < 0 ? 1.13 : 0.72;
      box(bed, m.beam, side * 0.68, h / 2, end * 1.1, 0.14, h, 0.14);
      oval(bed, m.oak, side * 0.68, h, end * 1.1, 0.105, 0.105, 0.105);
    }
  }
  box(bed, m.oak, 0, 0.67, -1.1, 1.36, 0.7, 0.11);
  box(bed, m.wood, 0, 0.43, 1.1, 1.36, 0.41, 0.13);
  box(bed, m.linen, 0, 0.52, 0, 1.31, 0.23, 2.08);
  oval(bed, m.linen, 0, 0.705, -0.74, 0.55, 0.137, 0.28);
  box(bed, m.glaze, 0, 0.55, 0.31, 1.51, 0.26, 1.45);
  panel(bed, m.woven, 0, 0.685, 0.31, 1.51, 1.45).rotation.x = -Math.PI / 2;
  box(bed, m.linen, 0, 0.663, -0.32, 1.55, 0.1, 0.22);
  contactShadow(parent, m, x, z, 2.22, 3.18);
  return bed;
}

export function addBarrel(parent, m, x, z) {
  const barrel = group(parent, 'barrel', x, 0, z);
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8;
    const stave = box(barrel, i % 3 ? m.wood : m.oak, Math.sin(angle) * 0.374, 0.49,
      Math.cos(angle) * 0.374, 0.147, 0.98, 0.052);
    stave.rotation.y = angle;
  }
  cylinder(barrel, m.beam, 0, 0.94, 0, 0.36, 0.04);
  for (const y of [0.125, 0.49, 0.845]) cylinder(barrel, m.iron, 0, y, 0, 0.418, 0.067);
  contactShadow(parent, m, x, z, 1.36, 1.36);
  return barrel;
}
