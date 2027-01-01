import * as THREE from 'three';
import { createCat } from '../../entities/cat.js';
import {
  addBar, addBarrel, addBed, addDiningSet, addHangingLamp, addJar, addRug, addShelves, addStewTable,
} from './furniture.js';
import { addHearth } from './hearth.js';
import { box, contactShadow, createMaterials } from './parts.js';
import { addExitMarker, createRoom } from './room.js';

const layouts = {
  'living-room': { width: 9, depth: 6.6, height: 3.8, kitchen: false },
  'kitchen-bedroom': { width: 6.6, depth: 5.6, height: 3.45, kitchen: true },
  'inn-dining': { width: 9.2, depth: 8.4, height: 3.9, kitchen: false, inn: true },
};

export function buildLayout(scene, style, catPosition) {
  if (!Object.hasOwn(layouts, style)) throw new Error(`Unknown interior style: ${style}`);
  const layout = layouts[style];
  const { width, depth, height, kitchen, inn } = layout;
  const m = createMaterials(kitchen, inn);
  const room = createRoom(scene, m, layout);
  const obstacles = [];
  // Keep the walkable footprint independent of shadows, particles and overhanging trim.
  function block(x, z, w, d) {
    obstacles.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  }

  const hearthX = kitchen ? -1.62 : -1.56;
  const hearthZ = -depth / 2 + 0.57;
  const updateFire = addHearth(room.back, m, hearthX, height, kitchen);
  block(hearthX, hearthZ, kitchen ? 1.8 : 2.5, 1.14);
  let interactiveTable = null;
  if (inn) {
    // Leave a walkable strip between the front bench and the door's return zone.
    interactiveTable = addStewTable(scene, m, 0.15, 0.35);
    block(interactiveTable.position.x, interactiveTable.position.z, 2.55, 2.3);
    addDiningSet(scene, m, -2.65, 1.55, false);
    block(-2.65, 1.55, 2.42, 2.18);
    addDiningSet(scene, m, -2.65, -0.8, false);
    block(-2.65, -0.8, 2.42, 2.18);
    addDiningSet(scene, m, 1.75, -2.07, false);
    block(1.75, -2.07, 2.42, 2.18);
    addBar(scene, m, 3.72, -0.45, 0.72, 3.65);
    block(3.72, -0.45, 0.86, 3.8);
    addBarrel(scene, m, 3.42, -3.32);
    block(3.42, -3.32, 0.84, 0.84);
    addHangingLamp(scene, m, -1.8, 0.45);
    addHangingLamp(scene, m, 1.65, 0.5);
    addHangingLamp(scene, m, 2.9, 1.95);
    addRug(scene, m, -0.25, 0.1, 7.1, 5.7);
  } else if (kitchen) {
    addBed(scene, m, 2.36, -1.35);
    block(2.36, -1.35, 1.56, 2.4);
    addBarrel(scene, m, -2.69, -0.54);
    block(-2.69, -0.54, 0.84, 0.84);
    addDiningSet(scene, m, 1.62, 1.1, true);
    block(1.62, 1.1, 1.38, 0.78);
    addRug(scene, m, -0.39, 0.22, 2.78, 1.74);
    block(0.65, -depth / 2 + 0.26, 1.68, 0.52);
  } else {
    addShelves(room.left, m);
    block(-width / 2 + 0.29, 0, 0.58, 2.28);
    addDiningSet(scene, m, 2.06, 0.11, false);
    block(2.06, 0.11, 2.42, 2.18);
    addRug(scene, m, -0.76, 0.01, 4.85, 3.27);
    addJar(scene, m, -3.73, -2.47, 1.04, m.glaze);
    addJar(scene, m, -3.16, -2.04, 0.61);
    block(-3.54, -2.34, 1.38, 1.27);
    block(1.89, -depth / 2 + 0.26, 2.64, 0.52);
    for (const wall of [room.left, room.right]) {
      for (const x of [-1.66, 1.66]) box(wall, m.beam, x, height / 2, 0, 0.16, height, 0.18);
    }
  }

  const cat = catPosition && createCat();
  if (cat) {
    const { x, y, z } = catPosition;
    cat.group.position.copy(catPosition);
    cat.group.rotation.y = Math.atan2(hearthX - x, hearthZ - z);
    scene.add(cat.group);
    contactShadow(scene, m, x, z, 0.9, 0.95);
    block(x, z, 0.44, 0.46);
  }

  // Light must remain in the world even when the camera looks through its wall.
  const lights = [];
  room.back.traverse(node => { if (node.isPointLight) lights.push(node); });
  for (const light of lights) scene.attach(light);

  const exit = { x: 0, y: 0, z: depth / 2 - 0.8 };
  const marker = addExitMarker(scene, exit);
  let elapsed = 0;
  function update(dt) {
    elapsed += dt;
    updateFire(dt);
    cat?.update(dt);
    interactiveTable?.userData.update?.(dt);
    marker.material.opacity = 0.84 + 0.16 * Math.sin(elapsed * 3.2);
  }
  return {
    width, depth, obstacles, exit, cat, interactiveTable, update, faceCamera: room.faceCamera,
  };
}
