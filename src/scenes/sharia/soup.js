import * as THREE from 'three';
import { batchStaticParts } from '../../systems/staticParts.js';
import { makeToonMaterial } from '../../systems/toon.js';
import { box, cylinder, group, mesh, oval } from '../interiors/parts.js';

const PI = Math.PI;

function servingBowl(parent, glaze, inside, rim, radius, height) {
  const foot = radius * 0.61;
  cylinder(parent, glaze, 0, 0.013, 0, foot, 0.026);
  mesh(parent, new THREE.CylinderGeometry(radius, foot, height, 36), glaze, 0, height / 2 + 0.02, 0);
  cylinder(parent, inside, 0, height + 0.022, 0, radius * 0.94, 0.009);
  mesh(parent, new THREE.TorusGeometry(radius, 0.013, 6, 40), rim, 0, height + 0.03, 0).rotation.x = PI / 2;
}

function addSteam(bowl, map) {
  const plumes = [];
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Sprite(new THREE.SpriteMaterial({
      map, color: 0xfff8e7, transparent: true, depthWrite: false, toneMapped: false,
    }));
    puff.name = 'kelly-soup-steam';
    bowl.add(puff);
    plumes.push(puff);
  }
  let time = 0;
  return dt => {
    time += dt;
    plumes.forEach((puff, i) => {
      const t = (time * 0.52 + i / plumes.length) % 1;
      puff.position.set(Math.sin(time * 2.3 + i) * 0.11 + t * 0.1, 0.28 + t * 0.55, 0.08 * Math.cos(i * 2));
      puff.scale.set(0.19 + t * 0.23, 0.38 + t * 0.31, 1);
      puff.material.opacity = 0.58 * Math.sin(PI * t);
    });
  };
}

export function createSoupTable(parent, glowTexture) {
  const table = group(parent, 'sharia-window-table', -5.65, 0, 5.75);
  table.rotation.y = PI / 2; // Face the street; tray right runs north along the sill.
  const toon = color => makeToonMaterial({ color });
  const oak = toon(0x975136), walnut = toon(0x572d28), gold = toon(0xf2b55e);
  const ivory = toon(0xffefcf), glaze = toon(0x205464), cloth = toon(0x983747);
  const toast = toon(0xdb8437), cream = toon(0xffdd8b), herbs = toon(0x578535);
  const soup = makeToonMaterial({ color: 0xe96718, emissive: 0xa53509, emissiveIntensity: 0.48 });
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) box(table, walnut, end * 0.9, 0.41, side * 0.48, 0.13, 0.82, 0.13);
    box(table, oak, 0, 0.67, side * 0.48, 1.9, 0.17, 0.1);
  }
  for (let i = -2; i <= 2; i++) box(table, i % 2 ? walnut : oak, 0, 0.82, i * 0.25, 2.14, 0.12, 0.248);
  box(table, cloth, 0, 0.89, 0, 1.33, 0.019, 1.27);
  box(table, cloth, 0, 0.65, 0.63, 1.33, 0.48, 0.026);
  for (const y of [0.45, 0.51]) box(table, gold, 0, y, 0.647, 1.33, 0.019, 0.01);
  const tray = group(table, 'kelly-spiced-soup-tray', 0, 0.97, 0);
  box(tray, oak, 0, -0.035, 0, 1.72, 0.07, 1.05);
  box(tray, ivory, 0, 0, 0, 1.57, 0.008, 0.91);
  for (const side of [-1, 1]) {
    box(tray, walnut, side * 0.835, 0.022, 0, 0.055, 0.13, 1.05);
    box(tray, walnut, 0, 0.018, side * 0.5, 1.66, 0.12, 0.055);
    box(tray, gold, 0, 0.08, side * 0.5, 1.66, 0.008, 0.024);
    box(tray, gold, side * 0.9, 0.025, 0, 0.09, 0.045, 0.34);
  }

  const bowl = group(tray, 'kelly-spiced-soup', -0.29, 0.01, 0);
  servingBowl(bowl, glaze, soup, gold, 0.356, 0.205);
  const spiral = [];
  for (let i = 0; i <= 36; i++) {
    const a = i * 0.29, radius = 0.034 + i * 0.006;
    spiral.push(new THREE.Vector3(Math.cos(a) * radius, 0.232, Math.sin(a) * radius));
  }
  mesh(bowl, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiral), 56, 0.008, 5), cream, 0, 0, 0);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1;
    oval(bowl, herbs, 0.048 * Math.sin(a), 0.247, 0.048 * Math.cos(a), 0.029, 0.012, 0.063).rotation.y = a;
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, radius = 0.16 + i * 0.017;
    box(bowl, i % 2 ? toast : gold, Math.cos(a) * radius, 0.237, Math.sin(a) * radius, 0.05, 0.035, 0.053).rotation.y = a;
  }

  const bread = group(tray, 'kelly-bread', 0.4, 0.015, -0.22);
  for (const side of [-1, 1]) {
    const roll = group(bread, 'crusty-roll', side * 0.145, 0.095, 0);
    roll.rotation.y = side * 0.35;
    oval(roll, toast, 0, 0, 0, 0.136, 0.112, 0.216);
    for (const z of [-0.086, 0, 0.086]) {
      oval(roll, cream, 0, z ? 0.09 : 0.103, z, 0.09, 0.014, 0.022).rotation.y = 0.32;
    }
  }
  const spices = group(tray, 'kelly-spice-dish', 0.42, 0.01, 0.236);
  servingBowl(spices, glaze, ivory, gold, 0.2, 0.055);
  const paprika = toon(0xba341c);
  oval(spices, paprika, -0.073, 0.086, 0.025, 0.08, 0.047, 0.092);
  oval(spices, gold, 0.052, 0.086, -0.068, 0.074, 0.038, 0.069);
  for (let i = 0; i < 4; i++) oval(spices, walnut, 0.061, 0.099, 0.072, 0.017, 0.009, 0.06).rotation.y = i * PI / 4;
  // Bound the solid serving pieces before attaching the transparent steam.
  const obstacle = new THREE.Box3().setFromObject(table);
  batchStaticParts(table);
  return { table, obstacle, update: addSteam(bowl, glowTexture) };
}
