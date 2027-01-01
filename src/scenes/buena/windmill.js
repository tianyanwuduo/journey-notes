import * as THREE from 'three';
import { VILLAGE_LAYOUT } from '../../data/village.js';
import { batchStaticParts } from '../../systems/staticParts.js';
import { RIM_STRENGTH, makeToonMaterial } from '../../systems/toon.js';
import { getTerrainHeight } from './terrain.js';

export const WINDMILL_ANGULAR_SPEED = 0.3;

function addMesh(group, geometry, material, name) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function createSailTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  context.fillStyle = '#ead8b5';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = 'rgba(116, 79, 52, 0.22)';
  context.lineWidth = 2;
  for (let y = 8; y < canvas.height; y += 13) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(canvas.width, y + 4);
    context.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function createMaterials() {
  return {
    stone: makeToonMaterial({ color: 0x86796c, rim: RIM_STRENGTH.landmark }),
    stoneBand: makeToonMaterial({ color: 0x665b51 }),
    roof: makeToonMaterial({ color: 0x9f4d35, rim: RIM_STRENGTH.landmark }),
    wood: makeToonMaterial({ color: 0x5b3826 }),
    sail: makeToonMaterial({ color: 0xf4e2bc, map: createSailTexture(), side: THREE.DoubleSide }),
  };
}

function createBlade(materials, index) {
  const blade = new THREE.Group();
  blade.name = `windmill-blade-${index}`;

  const sailShape = new THREE.Shape();
  sailShape.moveTo(0.14, 0.48);
  sailShape.lineTo(1.42, 0.86);
  sailShape.lineTo(1.25, 3.48);
  sailShape.lineTo(0.08, 4.12);
  sailShape.closePath();
  const sail = addMesh(blade, new THREE.ShapeGeometry(sailShape), materials.sail, `windmill-blade-${index}-canvas`);
  sail.position.z = 0.09;

  const spar = addMesh(blade, new THREE.BoxGeometry(0.18, 4.35, 0.16), materials.wood, `windmill-blade-${index}-spar`);
  spar.position.set(0, 2.15, 0.14);
  for (const y of [1.08, 2.12, 3.16]) {
    const crossbar = addMesh(blade, new THREE.BoxGeometry(1.35, 0.1, 0.14), materials.wood, `windmill-blade-${index}-crossbar`);
    crossbar.position.set(0.67, y, 0.15);
  }
  return blade;
}

export function createWindmill() {
  const group = new THREE.Group();
  const rotor = new THREE.Group();
  const materials = createMaterials();
  const position = VILLAGE_LAYOUT.buildings.windmill;
  const baseHeight = getTerrainHeight(position.x, position.z);
  const towerHeight = 9.2;

  group.name = 'buena-hillside-windmill';
  group.position.set(position.x, position.y + baseHeight, position.z);

  const foundation = addMesh(group, new THREE.CylinderGeometry(3.8, 4.1, 0.55, 16), materials.stoneBand, 'windmill-stone-foundation');
  foundation.position.y = 0.28;
  const tower = addMesh(group, new THREE.CylinderGeometry(2.55, 3.35, towerHeight, 16), materials.stone, 'windmill-round-stone-tower');
  tower.position.y = towerHeight / 2 + 0.45;
  const roof = addMesh(group, new THREE.ConeGeometry(3.35, 2.55, 16), materials.roof, 'windmill-conical-roof');
  roof.position.y = towerHeight + 0.45 + 1.28;

  const rotorHeight = towerHeight + 0.45;
  rotor.name = 'windmill-rotor';
  rotor.position.set(0, rotorHeight, 3.08);
  const axle = addMesh(rotor, new THREE.CylinderGeometry(0.22, 0.22, 0.85, 10), materials.wood, 'windmill-axle');
  axle.rotation.x = Math.PI / 2;
  axle.position.z = -0.35;
  const hub = addMesh(rotor, new THREE.SphereGeometry(0.38, 12, 8), materials.wood, 'windmill-hub');
  hub.position.z = 0.05;
  for (let index = 0; index < 4; index++) {
    const blade = createBlade(materials, index);
    blade.rotation.z = index * Math.PI / 2;
    rotor.add(blade);
  }
  batchStaticParts(rotor);
  group.add(rotor);

  function update(dt) {
    rotor.rotation.z = (rotor.rotation.z + Math.max(0, dt) * WINDMILL_ANGULAR_SPEED) % (Math.PI * 2);
  }

  return { group, update };
}
