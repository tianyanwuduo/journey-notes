import * as THREE from 'three';
import { VILLAGE_LAYOUT } from '../../data/village.js';
import { batchStaticParts } from '../../systems/staticParts.js';
import { RIM_STRENGTH, makeToonMaterial } from '../../systems/toon.js';
import { getTerrainHeight } from './terrain.js';
import { addInnAnimals } from './inn.js';

const { cottages } = VILLAGE_LAYOUT;
const cube = new THREE.BoxGeometry();

const SIDES = Object.freeze({
  front: { rotation: 0 },
  back: { rotation: Math.PI },
  right: { rotation: Math.PI / 2 },
  left: { rotation: -Math.PI / 2 },
});

const textureSize = 128;

function canvasTexture(draw) {
  const canvas = document.createElement('canvas');
  canvas.width = textureSize;
  canvas.height = textureSize;
  draw(canvas.getContext('2d'), textureSize);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function createSignTexture() {
  return canvasTexture((context, size) => {
    context.fillStyle = '#6e3e28';
    context.fillRect(0, 0, size, size);
    context.strokeStyle = '#c48446';
    context.lineWidth = 5;
    context.strokeRect(7, 7, size - 14, size - 14);
    context.fillStyle = '#ffe0a0';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = '700 29px Microsoft YaHei, sans-serif';
    context.fillText('旅舍', size / 2, 43);
    context.font = '700 16px Segoe UI, sans-serif';
    context.fillText('INN', size / 2, 82);
  });
}

function createSmokeTexture() {
  return canvasTexture((context, size) => {
    const glow = context.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    glow.addColorStop(0, '#fff8e8aa');
    glow.addColorStop(0.52, '#e6d8c599');
    glow.addColorStop(1, '#c3b4a000');
    context.fillStyle = glow;
    context.fillRect(0, 0, size, size);
  });
}

function createPlasterTexture() {
  return canvasTexture((context, size) => {
    context.fillStyle = '#b8b0a0';
    context.fillRect(0, 0, size, size);
    for (let index = 0; index < 900; index++) {
      const x = (index * 47 + 19) % size;
      const y = (index * 83 + 7) % size;
      const tone = 142 + ((index * 29) % 43);
      context.fillStyle = `rgba(${tone}, ${tone - 5}, ${tone - 14}, ${0.04 + (index % 5) * 0.012})`;
      const width = 1 + (index % 4);
      context.fillRect(x, y, width, width);
    }
    context.strokeStyle = 'rgba(91, 83, 72, 0.16)';
    context.lineWidth = 1;
    for (let index = 0; index < 30; index++) {
      const x = (index * 31 + 11) % size;
      const y = (index * 61 + 23) % size;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + 4 + (index % 4) * 3, y + ((index % 2) ? 5 : -5));
      context.stroke();
    }
  });
}

function createWoodTexture() {
  return canvasTexture((context, size) => {
    context.fillStyle = '#3e2b20';
    context.fillRect(0, 0, size, size);
    for (let index = 0; index < 26; index++) {
      const x = index * 5 + (index % 3);
      context.strokeStyle = `rgba(${92 + (index % 4) * 8}, ${54 + (index % 5) * 5}, 32, 0.62)`;
      context.lineWidth = 1 + (index % 3) * 0.4;
      context.beginPath();
      context.moveTo(x, 0);
      context.bezierCurveTo(x - 4, 32, x + 5, 74, x + ((index % 2) ? 4 : -4), size);
      context.stroke();
    }
    for (let index = 0; index < 8; index++) {
      const x = 10 + (index * 37) % (size - 20);
      const y = 14 + (index * 53) % (size - 28);
      context.strokeStyle = 'rgba(25, 16, 12, 0.7)';
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(x, y, 4 + index % 3, 2 + index % 2, 0.2, 0, Math.PI * 2);
      context.stroke();
    }
  });
}

function createMaterials() {
  const plaster = createPlasterTexture();
  plaster.repeat.set(2, 2);
  const wood = createWoodTexture();
  wood.repeat.set(1.2, 2.5);

  return {
    plaster: makeToonMaterial({
      color: 0xe1d8c7,
      map: plaster,
      rim: RIM_STRENGTH.landmark,
    }),
    stone: makeToonMaterial({ color: 0x867d70, rim: 0.1 }),
    wood: makeToonMaterial({ color: 0x5a3928, map: wood }),
    beam: makeToonMaterial({ color: 0x6a422e, map: wood }),
    oak: makeToonMaterial({ color: 0x9b633b, map: wood }),
    brass: makeToonMaterial({ color: 0xd79b45 }),
    darkWood: makeToonMaterial({ color: 0x39251c, map: wood }),
    roof: makeToonMaterial({ color: 0xa65338, rim: RIM_STRENGTH.landmark }),
    roofEdge: makeToonMaterial({ color: 0x6f3829 }),
    windowFrame: makeToonMaterial({ color: 0x4b3022, map: wood }),
    windowPane: makeToonMaterial({
      color: 0xffc36b,
      emissive: 0xff7c2a,
      emissiveIntensity: 1.35,
      transparent: true,
      opacity: 0.92,
    }),
    innWindowPane: makeToonMaterial({
      color: 0xffb84f,
      emissive: 0xff6a1f,
      emissiveIntensity: 2.1,
      transparent: true,
      opacity: 0.96,
    }),
    signText: new THREE.MeshBasicMaterial({
      map: createSignTexture(), transparent: true, side: THREE.DoubleSide, toneMapped: false,
    }),
    smoke: new THREE.SpriteMaterial({
      map: createSmokeTexture(), color: 0xfff1d9, transparent: true, opacity: 0.28,
      depthWrite: false, toneMapped: false,
    }),
    flower: makeToonMaterial({ color: 0xf0a45d }),
  };
}

function addMesh(group, geometry, material, name) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function facadePosition(spec, side, u, y, offset) {
  const { width, depth } = spec.size;
  switch (side) {
    case 'back':
      return new THREE.Vector3(u, y, -depth / 2 - offset);
    case 'right':
      return new THREE.Vector3(width / 2 + offset, y, u);
    case 'left':
      return new THREE.Vector3(-width / 2 - offset, y, u);
    case 'front':
    default:
      return new THREE.Vector3(u, y, depth / 2 + offset);
  }
}

function addBox(group, size, material, name) {
  const mesh = addMesh(group, cube, material, name);
  mesh.scale.set(...size);
  return mesh;
}

function addFacadeBox(group, spec, side, u, y, size, material, offset, name) {
  const mesh = addBox(group, size, material, name);
  mesh.position.copy(facadePosition(spec, side, u, y, offset));
  mesh.rotation.y = SIDES[side].rotation;
  return mesh;
}

function addFoundation(group, spec, materials) {
  const { width, depth } = spec.size;
  addBox(
    group,
    [width + 0.18, 0.62, depth + 0.18],
    materials.stone,
    `${spec.id}-stone-foundation`,
  ).position.y = 0.31;
}

function addWallBeams(group, spec, materials) {
  const { width, height, depth } = spec.size;
  const beam = 0.22;
  const facadeZ = depth / 2 + 0.04;
  const facadeX = width / 2 + 0.04;
  const horizontalYs = [0.82, height - 0.25];

  for (const z of [-facadeZ, facadeZ]) {
    for (const y of horizontalYs) {
      const horizontal = addBox(group, [width + 0.3, beam, beam], materials.wood, `${spec.id}-front-back-beam`);
      horizontal.position.set(0, y, z);
    }
    for (const x of [-width * 0.5, 0, width * 0.5]) {
      const vertical = addBox(group, [beam, height + 0.12, beam], materials.darkWood, `${spec.id}-facade-post`);
      vertical.position.set(x, height / 2, z);
    }
  }

  for (const x of [-facadeX, facadeX]) {
    for (const y of horizontalYs) {
      const horizontal = addBox(group, [beam, beam, depth + 0.3], materials.wood, `${spec.id}-side-beam`);
      horizontal.position.set(x, y, 0);
    }
    for (const z of [-depth * 0.5, 0, depth * 0.5]) {
      const vertical = addBox(group, [beam, height + 0.12, beam], materials.darkWood, `${spec.id}-side-post`);
      vertical.position.set(x, height / 2, z);
    }
  }

  const addFrontBrace = (z, startX, endX) => {
    const startY = 0.92;
    const endY = height - 0.48;
    const dx = endX - startX;
    const dy = endY - startY;
    const length = Math.hypot(dx, dy);
    const brace = addBox(group, [beam * 1.08, length, beam], materials.darkWood, `${spec.id}-diagonal-brace`);
    brace.position.set((startX + endX) / 2, (startY + endY) / 2, z);
    brace.rotation.z = Math.atan2(-dx, dy);
  };
  for (const z of [-facadeZ, facadeZ]) {
    addFrontBrace(z, -width * 0.42, -width * 0.06);
    addFrontBrace(z, width * 0.42, width * 0.06);
  }

  const addSideBrace = (x, startZ, endZ) => {
    const startY = 0.92;
    const endY = height - 0.48;
    const dz = endZ - startZ;
    const dy = endY - startY;
    const length = Math.hypot(dz, dy);
    const brace = addBox(group, [beam * 1.08, length, beam], materials.darkWood, `${spec.id}-side-diagonal-brace`);
    brace.position.set(x, (startY + endY) / 2, (startZ + endZ) / 2);
    brace.rotation.x = Math.atan2(dz, dy);
  };
  for (const x of [-facadeX, facadeX]) {
    addSideBrace(x, -depth * 0.42, -depth * 0.06);
    addSideBrace(x, depth * 0.42, depth * 0.06);
  }
}

function addRoof(group, spec, materials) {
  const { width, height, depth } = spec.size;
  const overhang = 0.52;
  const roofRise = 2.05;
  const run = width / 2 + overhang;
  const slopeLength = Math.hypot(run, roofRise);
  const pitch = Math.atan2(roofRise, run);
  const roofDepth = depth + overhang * 2;

  const left = addBox(group, [slopeLength, 0.24, roofDepth], materials.roof, `${spec.id}-left-roof`);
  left.position.set(-run / 2, height + roofRise / 2, 0);
  left.rotation.z = pitch;
  const right = addBox(group, [slopeLength, 0.24, roofDepth], materials.roof, `${spec.id}-right-roof`);
  right.position.set(run / 2, height + roofRise / 2, 0);
  right.rotation.z = -pitch;

  const ridge = addMesh(group, new THREE.CylinderGeometry(0.16, 0.16, roofDepth + 0.18, 8), materials.roofEdge, `${spec.id}-roof-ridge`);
  ridge.position.set(0, height + roofRise + 0.03, 0);
  ridge.rotation.x = Math.PI / 2;
  return { roofRise, run };
}

function addChimney(group, spec, materials, roof) {
  const { width, height } = spec.size;
  const x = width * 0.22;
  const roofHeight = height + roof.roofRise * Math.max(0.15, 1 - Math.abs(x) / roof.run);
  const chimney = addBox(group, [0.5, 1.35, 0.5], materials.stone, `${spec.id}-chimney`);
  chimney.position.set(x, roofHeight + 0.48, -0.08);
  const cap = addBox(group, [0.65, 0.12, 0.65], materials.darkWood, `${spec.id}-chimney-cap`);
  cap.position.set(x, roofHeight + 1.17, -0.08);
}

function addDoor(group, spec, materials) {
  const { side, u } = spec.door;
  const doorWidth = 0.95;
  const doorHeight = 1.92;
  const door = addFacadeBox(
    group,
    spec,
    side,
    u,
    doorHeight / 2,
    [doorWidth, doorHeight, 0.14],
    materials.darkWood,
    0.11,
    `${spec.id}-door`,
  );
  door.userData.doorId = `${spec.id}-door`;

  addFacadeBox(group, spec, side, u, doorHeight + 0.1, [doorWidth + 0.22, 0.2, 0.18], materials.wood, 0.13, `${spec.id}-door-lintel`);
  for (const offset of [-doorWidth / 2 - 0.06, doorWidth / 2 + 0.06]) {
    addFacadeBox(group, spec, side, u + offset, doorHeight / 2, [0.16, doorHeight + 0.18, 0.18], materials.wood, 0.13, `${spec.id}-door-frame`);
  }
}

function addWindow(group, spec, window, materials, index) {
  const width = 0.98;
  const height = 0.78;
  const y = window.y;
  const pane = addFacadeBox(
    group,
    spec,
    window.side,
    window.u,
    y,
    [width, height, 0.08],
    spec.role === 'inn' ? materials.innWindowPane : materials.windowPane,
    0.095,
    `${spec.id}-window-${index}-glow`,
  );
  pane.userData.warmWindow = true;

  if (spec.role === 'inn') {
    const glow = new THREE.PointLight(0xff9147, 0.82, 3.4, 2);
    glow.name = `${spec.id}-window-light-${index}`;
    glow.position.copy(facadePosition(spec, window.side, window.u, y, -0.18));
    group.add(glow);
  }

  const frameDepth = 0.16;
  for (const dy of [-height / 2 - 0.06, height / 2 + 0.06]) {
    addFacadeBox(group, spec, window.side, window.u, y + dy, [width + 0.2, 0.1, frameDepth], materials.windowFrame, 0.13, `${spec.id}-window-${index}-horizontal-frame`);
  }
  for (const du of [-width / 2 - 0.06, width / 2 + 0.06]) {
    addFacadeBox(group, spec, window.side, window.u + du, y, [0.1, height + 0.2, frameDepth], materials.windowFrame, 0.13, `${spec.id}-window-${index}-vertical-frame`);
  }
  addFacadeBox(group, spec, window.side, window.u, y, [0.075, height + 0.04, frameDepth], materials.windowFrame, 0.145, `${spec.id}-window-${index}-mullion`);
  addFacadeBox(group, spec, window.side, window.u, y, [width + 0.04, 0.075, frameDepth], materials.windowFrame, 0.145, `${spec.id}-window-${index}-crossbar`);
}

function outwardVector(side) {
  if (side === 'front') return { x: 0, z: 1 };
  if (side === 'back') return { x: 0, z: -1 };
  if (side === 'right') return { x: 1, z: 0 };
  return { x: -1, z: 0 };
}

function tangentVector(side) {
  return side === 'front' || side === 'back' ? { x: 1, z: 0 } : { x: 0, z: 1 };
}

function addOrientedBox(parent, material, center, dimensions, name) {
  const mesh = addBox(parent, dimensions, material, name);
  mesh.position.set(center.x, center.y, center.z);
  return mesh;
}

function addInnFlowers(parent, spec, materials, center, tangent) {
  const flowerGeometry = new THREE.SphereGeometry(0.085, 8, 6);
  const leafGeometry = new THREE.SphereGeometry(0.06, 8, 6);
  for (let index = -2; index <= 2; index++) {
    const x = center.x + tangent.x * index * 0.2;
    const z = center.z + tangent.z * index * 0.2;
    const leaf = addMesh(parent, leafGeometry, materials.wood, `${spec.id}-flower-leaf-${index}`);
    leaf.position.set(x, center.y + 0.18, z);
    leaf.scale.set(1.5, 0.45, 0.7);
    const flower = addMesh(parent, flowerGeometry, materials.flower, `${spec.id}-flower-${index}`);
    flower.position.set(x, center.y + 0.28 + (index % 2) * 0.04, z);
    flower.scale.setScalar(0.72 + (Math.abs(index) % 2) * 0.16);
  }
}

function addInnDetails(group, spec, materials, roof) {
  const { side, u } = spec.door;
  const normal = outwardVector(side);
  const tangent = tangentVector(side);
  const wall = facadePosition(spec, side, u, 0, 0);
  const porch = {
    x: wall.x + normal.x * 0.72,
    z: wall.z + normal.z * 0.72,
  };
  const along = (amount) => ({ x: tangent.x * amount, z: tangent.z * amount });
  const outward = (amount) => ({ x: normal.x * amount, z: normal.z * amount });
  const horizontalDimensions = (outwardSize, ySize, tangentSize) => side === 'front' || side === 'back'
    ? [tangentSize, ySize, outwardSize]
    : [outwardSize, ySize, tangentSize];

  addOrientedBox(group, materials.wood, { x: porch.x, y: 2.34, z: porch.z },
    horizontalDimensions(1.48, 0.18, 2.22), `${spec.id}-porch-roof`);
  for (const offset of [-0.86, 0.86]) {
    const post = along(offset);
    const position = { x: porch.x + post.x + normal.x * 0.48, y: 1.12, z: porch.z + post.z + normal.z * 0.48 };
    addOrientedBox(group, materials.beam, position, [0.14, 2.14, 0.14], `${spec.id}-porch-post`);
  }
  const signPosition = outward(0.88);
  addOrientedBox(group, materials.darkWood, {
    x: porch.x + signPosition.x, y: 2.03, z: porch.z + signPosition.z,
  }, horizontalDimensions(0.1, 0.68, 1.52), `${spec.id}-inn-sign`);
  const sign = addMesh(group, new THREE.PlaneGeometry(1.29, 0.54), materials.signText, `${spec.id}-inn-sign-text`);
  const signNormal = outward(0.94);
  sign.position.set(porch.x + signNormal.x, 2.03, porch.z + signNormal.z);
  sign.rotation.y = side === 'front' ? 0 : side === 'back' ? Math.PI : side === 'right' ? Math.PI / 2 : -Math.PI / 2;

  const polePosition = outward(0.46);
  const pole = addMesh(group, new THREE.CylinderGeometry(0.025, 0.025, 1.22, 8), materials.brass ?? materials.wood,
    `${spec.id}-hanging-flag-pole`);
  pole.position.set(porch.x + polePosition.x, 2.55, porch.z + polePosition.z + tangent.z * 0.82);
  pole.rotation.z = tangent.x * Math.PI / 2;
  pole.rotation.x = -tangent.z * Math.PI / 2;
  const flag = addMesh(group, new THREE.PlaneGeometry(0.56, 0.42), materials.roof, `${spec.id}-hanging-flag`);
  flag.position.set(porch.x + polePosition.x + normal.x * 0.01, 2.36,
    porch.z + polePosition.z + tangent.z * 0.82);
  flag.rotation.y = sign.rotation.y;

  const benchOffset = along(0.9);
  const benchPosition = {
    x: porch.x + benchOffset.x + normal.x * 0.84,
    y: 0.38,
    z: porch.z + benchOffset.z + normal.z * 0.84,
  };
  addOrientedBox(group, materials.oak, benchPosition,
    horizontalDimensions(0.48, 0.14, 1.48), `${spec.id}-porch-bench-seat`);
  for (const offset of [-0.56, 0.56]) {
    const leg = along(offset);
    addOrientedBox(group, materials.beam, {
      x: benchPosition.x + leg.x, y: 0.18, z: benchPosition.z + leg.z,
    }, horizontalDimensions(0.13, 0.36, 0.13), `${spec.id}-porch-bench-leg`);
  }

  const boxOffset = along(-0.92);
  const flowerBox = {
    x: porch.x + boxOffset.x + normal.x * 0.55,
    y: 1.02,
    z: porch.z + boxOffset.z + normal.z * 0.55,
  };
  addOrientedBox(group, materials.darkWood, flowerBox,
    horizontalDimensions(0.44, 0.24, 1.18), `${spec.id}-flower-box`);
  addOrientedBox(group, materials.darkWood, {
    x: flowerBox.x + normal.x * 0.015, y: flowerBox.y + 0.14, z: flowerBox.z + normal.z * 0.015,
  }, horizontalDimensions(0.31, 0.025, 1.03), `${spec.id}-flower-box-soil`);
  addInnFlowers(group, spec, materials, flowerBox, tangent);

  const smoke = [];
  const smokeOrigin = { x: spec.size.width * 0.22, z: -0.08 };
  for (let index = 0; index < 5; index++) {
    const puff = new THREE.Sprite(materials.smoke);
    puff.name = `${spec.id}-chimney-smoke-${index}`;
    puff.position.set(smokeOrigin.x, spec.size.height + roof.roofRise + 1.14 + index * 0.29, smokeOrigin.z);
    puff.scale.setScalar(0.52 + index * 0.08);
    group.add(puff);
    smoke.push({ puff, phase: index * 1.7, height: puff.position.y });
  }
  let elapsed = 0;
  return (dt) => {
    elapsed += Math.max(0, dt);
    for (const particle of smoke) {
      const cycle = (elapsed * 0.16 + particle.phase * 0.08) % 1;
      particle.puff.position.y = particle.height + cycle * 1.25;
      particle.puff.position.x = smokeOrigin.x + Math.sin(elapsed * 0.7 + particle.phase) * (0.12 + cycle * 0.2);
      particle.puff.position.z = smokeOrigin.z + Math.cos(elapsed * 0.52 + particle.phase) * (0.08 + cycle * 0.12);
      particle.puff.material.opacity = 0.24 * (1 - cycle * 0.7);
      particle.puff.scale.setScalar((0.52 + particle.phase * 0.03) * (1 + cycle * 0.65));
    }
  };
}

function createCottage(spec, materials, house) {
  const group = new THREE.Group();
  const { width, height, depth } = spec.size;
  group.name = spec.id;
  group.position.set(spec.position.x, spec.position.y + getTerrainHeight(spec.position.x, spec.position.z), spec.position.z);
  group.rotation.y = spec.yaw;
  if (spec.role === 'inn' && house) {
    const exterior = house.scene;
    exterior.name = 'wayside-inn';
    exterior.rotation.y = SIDES[spec.door.side].rotation;
    exterior.scale.set(depth / 6, 1, width / 4);
    exterior.getObjectByName('Door').userData.doorId = spec.id + '-door';
    group.add(exterior);
    const roof = { roofRise: 2.08, run: width / 2 };
    addChimney(group, spec, materials, roof);
    return { group, update: addInnDetails(group, spec, materials, roof) };
  }

  addBox(group, [width, height, depth], materials.plaster, `${spec.id}-plaster-walls`).position.y = height / 2;
  addFoundation(group, spec, materials);
  addWallBeams(group, spec, materials);
  const roof = addRoof(group, spec, materials);
  addChimney(group, spec, materials, roof);
  addDoor(group, spec, materials);
  spec.windows.forEach((window, index) => addWindow(group, spec, window, materials, index));
  const update = spec.role === 'inn' ? addInnDetails(group, spec, materials, roof) : null;
  batchStaticParts(group, part => !part.userData.doorId);
  return { group, update };
}

function worldDoorRecord(spec) {
  const { side, u } = spec.door;
  const local = facadePosition(spec, side, u, 0, 0.14);
  const world = new THREE.Vector3(local.x, 0, local.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), spec.yaw);
  world.x += spec.position.x;
  world.y += spec.position.y + getTerrainHeight(spec.position.x, spec.position.z);
  world.z += spec.position.z;
  return Object.freeze({
    id: `${spec.id}-door`,
    buildingId: spec.id,
    position: Object.freeze({ x: world.x, y: world.y, z: world.z }),
    facing: spec.yaw + SIDES[side].rotation,
    side,
  });
}

// Stable world-space records for interaction points and future interior transitions.
export const doors = Object.freeze(cottages.map(worldDoorRecord));

export function createBuenaBuildings(models) {
  const group = new THREE.Group();
  group.name = 'buena-village-buildings';
  const materials = createMaterials();
  const updates = [addInnAnimals(group, models)];
  for (const spec of cottages) {
    const cottage = createCottage(spec, materials, models.house);
    group.add(cottage.group);
    if (cottage.update) updates.push(cottage.update);
  }
  group.userData.update = (dt) => updates.forEach(update => update(dt));
  const windowLights = [];
  group.traverse(node => { if (node.isPointLight) windowLights.push(node); });
  group.userData.setDusk = dusk => {
    materials.windowPane.emissiveIntensity = 1.35 + 1.05 * dusk;
    materials.innWindowPane.emissiveIntensity = 2.1 + 1.35 * dusk;
    for (const light of windowLights) light.intensity = 0.82 + 1.8 * dusk;
  };
  return group;
}
