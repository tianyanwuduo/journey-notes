import * as THREE from 'three';
import { VILLAGE_LAYOUT } from '../data/village.js';
import { createHorseBreath } from './horseBreath.js';
import { createHoofDust } from './hoofDust.js';
import { makeToonMaterial } from '../systems/toon.js';
import { getTerrainHeight } from '../scenes/buena/terrain.js';

export const HORSE_INTERACTION = VILLAGE_LAYOUT.interactions.horse;

function addMesh(group, geometry, material, name) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function addSegment(group, start, end, radiusTop, radiusBottom, material, name) {
  const direction = new THREE.Vector3().subVectors(end, start);
  const length = direction.length();
  const mesh = addMesh(
    group,
    new THREE.CylinderGeometry(radiusTop, radiusBottom, length, 8),
    material,
    name,
  );
  mesh.position.copy(start).addScaledVector(direction, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

function createMaterials(appearance = 'brown') {
  const palomino = appearance === 'palomino';
  return {
    coat: makeToonMaterial({ color: palomino ? 0xe2b96f : 0x8b4d2d, rim: 0.12 }),
    coatLight: makeToonMaterial({ color: palomino ? 0xf4d99a : 0xa9663b, rim: 0.1 }),
    mane: makeToonMaterial({ color: palomino ? 0xfff8e6 : 0x35231a }),
    muzzle: makeToonMaterial({ color: palomino ? 0xd5a875 : 0x6c3828 }),
    hoof: makeToonMaterial({ color: 0x251b16 }),
    leather: makeToonMaterial({ color: 0x60341e }),
    leatherLight: makeToonMaterial({ color: 0x87502c }),
    blanket: makeToonMaterial({ color: 0x704047 }),
    eye: makeToonMaterial({ color: 0x17100d }),
    metal: makeToonMaterial({ color: 0x473e36 }),
  };
}

function createLeg(group, x, z, materials, name) {
  const rig = new THREE.Group();
  rig.name = `${name}-rig`;
  rig.position.set(x, 1.29, z);
  const upper = addMesh(rig, new THREE.CylinderGeometry(0.13, 0.17, 1.22, 8), materials.coat, `${name}-leg`);
  upper.position.y = -0.61;
  const hoof = addMesh(rig, new THREE.BoxGeometry(0.25, 0.18, 0.38), materials.hoof, `${name}-hoof`);
  hoof.position.set(0, -1.21, 0.07);
  group.add(rig);
  return rig;
}

function createHeadRig(materials) {
  const headRig = new THREE.Group();
  headRig.name = 'horse-head-and-neck';
  headRig.position.set(0, 1.68, 0.72);

  addSegment(
    headRig,
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.92, 0.42),
    0.3,
    0.48,
    materials.coat,
    'horse-neck',
  );
  const head = addMesh(headRig, new THREE.SphereGeometry(1, 14, 10), materials.coatLight, 'horse-head');
  head.position.set(0, 0.98, 0.65);
  head.scale.set(0.43, 0.49, 0.64);
  const muzzle = addMesh(headRig, new THREE.SphereGeometry(1, 12, 8), materials.muzzle, 'horse-muzzle');
  muzzle.position.set(0, 0.78, 1.17);
  muzzle.scale.set(0.31, 0.27, 0.35);

  for (const x of [-0.23, 0.23]) {
    const ear = addMesh(headRig, new THREE.ConeGeometry(0.14, 0.42, 4), materials.coat, 'horse-ear');
    ear.position.set(x, 1.47, 0.53);
    ear.rotation.z = x < 0 ? -0.15 : 0.15;
    const eye = addMesh(headRig, new THREE.SphereGeometry(0.065, 8, 6), materials.eye, 'horse-eye');
    eye.position.set(x * 1.7, 1.08, 0.98);
  }

  const mane = new THREE.Group();
  mane.name = 'horse-mane';
  addSegment(
    mane,
    new THREE.Vector3(-0.34, 0.16, 0.02),
    new THREE.Vector3(-0.34, 0.88, 0.43),
    0.11,
    0.14,
    materials.mane,
    'horse-mane-base',
  );
  for (let index = 0; index < 5; index++) {
    const tuft = addMesh(mane, new THREE.ConeGeometry(0.12, 0.35, 6), materials.mane, 'horse-mane-tuft');
    tuft.position.set(-0.38, 0.28 + index * 0.16, 0.08 + index * 0.1);
    tuft.rotation.z = -Math.PI / 2;
  }
  headRig.add(mane);

  const bridle = addMesh(headRig, new THREE.TorusGeometry(0.32, 0.026, 6, 16), materials.leather, 'horse-bridle-noseband');
  bridle.position.set(0, 0.79, 1.13);
  const forehead = addMesh(headRig, new THREE.BoxGeometry(0.08, 0.64, 0.06), materials.leather, 'horse-bridle-forehead');
  forehead.position.set(0, 1.08, 1.02);
  for (const x of [-0.22, 0.22]) {
    addSegment(
      headRig,
      new THREE.Vector3(x, 0.78, 1.11),
      new THREE.Vector3(x * 2.1, 0.42, 0.02),
      0.018,
      0.026,
      materials.leather,
      'horse-rein',
    );
  }
  return headRig;
}

function createTail(materials) {
  const tail = new THREE.Group();
  tail.name = 'horse-tail';
  tail.position.set(0, 1.58, -1.35);
  addSegment(tail, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.08, -0.52), 0.13, 0.19, materials.mane, 'horse-tail-base');
  addSegment(tail, new THREE.Vector3(0, -0.08, -0.5), new THREE.Vector3(0, -0.25, -0.98), 0.1, 0.14, materials.mane, 'horse-tail-middle');
  addSegment(tail, new THREE.Vector3(0, -0.25, -0.95), new THREE.Vector3(0, -0.43, -1.38), 0.07, 0.11, materials.mane, 'horse-tail-end');
  const tuft = addMesh(tail, new THREE.SphereGeometry(0.22, 8, 6), materials.mane, 'horse-tail-tuft');
  tuft.position.set(0, -0.48, -1.46);
  tuft.scale.set(0.8, 1.5, 1.1);
  return tail;
}

function createSaddle(group, materials) {
  const blanket = addMesh(group, new THREE.BoxGeometry(1.32, 0.09, 1.42), materials.blanket, 'horse-saddle-blanket');
  blanket.position.set(0, 2.06, -0.05);
  blanket.rotation.x = 0.04;
  const seat = addMesh(group, new THREE.SphereGeometry(1, 12, 8), materials.leatherLight, 'horse-leather-saddle');
  seat.position.set(0, 2.19, -0.05);
  seat.scale.set(0.75, 0.18, 0.82);
  const horn = addMesh(group, new THREE.SphereGeometry(0.13, 8, 6), materials.leather, 'horse-saddle-horn');
  horn.position.set(0, 2.38, 0.52);
  for (const x of [-0.56, 0.56]) {
    const girth = addMesh(group, new THREE.BoxGeometry(0.1, 0.72, 1.22), materials.leather, 'horse-saddle-girth');
    girth.position.set(x, 1.72, -0.05);
  }
}

export function createHorse({ appearance = 'brown', interaction = HORSE_INTERACTION } = {}) {
  const group = new THREE.Group();
  const bodyRig = new THREE.Group();
  const materials = createMaterials(appearance);
  let elapsed = 0;
  let gaitPhase = 0;

  group.name = appearance === 'palomino' ? 'saddled-palomino-horse' : 'saddled-brown-horse';
  group.position.set(interaction.x, interaction.y + getTerrainHeight(interaction.x, interaction.z), interaction.z);
  group.rotation.y = interaction.yaw;
  group.userData.interactionPoint = interaction;
  bodyRig.name = 'horse-body-and-legs';

  const body = addMesh(bodyRig, new THREE.SphereGeometry(1, 16, 12), materials.coat, 'horse-torso');
  body.position.set(0, 1.48, -0.05);
  body.scale.set(0.78, 0.82, 1.5);
  addMesh(bodyRig, new THREE.SphereGeometry(1, 14, 10), materials.coatLight, 'horse-rump').position.set(0, 1.48, -1.02);
  bodyRig.children[bodyRig.children.length - 1].scale.set(0.69, 0.77, 0.72);

  const legs = [
    createLeg(bodyRig, -0.46, 0.76, materials, 'horse-front-left'),
    createLeg(bodyRig, 0.46, 0.76, materials, 'horse-front-right'),
    createLeg(bodyRig, -0.46, -0.78, materials, 'horse-back-left'),
    createLeg(bodyRig, 0.46, -0.78, materials, 'horse-back-right'),
  ];
  createSaddle(bodyRig, materials);

  const headRig = createHeadRig(materials);
  const tail = createTail(materials);
  const mane = headRig.getObjectByName('horse-mane');
  const breathEffect = createHorseBreath({ parent: headRig });
  const hoofDust = createHoofDust({ parent: group });
  group.add(bodyRig, headRig, tail);

  function getGroundPose() {
    return {
      position: new THREE.Vector3(group.position.x, group.position.y, group.position.z),
      yaw: group.rotation.y,
    };
  }

  function getRiderPose() {
    return {
      position: new THREE.Vector3(group.position.x, group.position.y + 1.36 + bodyRig.position.y, group.position.z),
      yaw: group.rotation.y,
    };
  }

  function setGroundPose(position, yaw = group.rotation.y) {
    group.position.copy(position);
    group.rotation.y = yaw;
  }

  function update(dt, rider = {}) {
    const safeDt = Math.max(0, dt);
    elapsed += safeDt;
    const rideSpeed = Math.abs(rider.speed ?? 0);
    const ridden = Boolean(rider.mounted);
    const running = ridden && rideSpeed > 3.5;
    const runBlend = THREE.MathUtils.smoothstep(rideSpeed, 3.2, 5.2);
    const breathing = 1 + Math.sin(elapsed * 2.05) * 0.018;
    body.scale.y = 0.82 * breathing;
    tail.rotation.y = Math.sin(elapsed * 1.7) * 0.13 + Math.sin(elapsed * 3.1) * 0.035;

    if (ridden && rideSpeed > 0.04) {
      const gaitRate = (running ? 3.6 : 2.5) + Math.min(rideSpeed, 10.5) * (running ? 0.72 : 0.58);
      gaitPhase = (gaitPhase + safeDt * gaitRate) % (Math.PI * 2);
      const stride = THREE.MathUtils.clamp(rideSpeed / 7.5, 0, 1.15);
      const trotOffsets = [0, Math.PI, Math.PI, 0];
      const runOffsets = [0, Math.PI * 0.92, Math.PI * 0.35, Math.PI * 1.18];
      legs.forEach((leg, index) => {
        const offset = THREE.MathUtils.lerp(trotOffsets[index], runOffsets[index], runBlend);
        const phase = gaitPhase + offset;
        leg.rotation.x = Math.sin(phase) * (0.12 + stride * (0.18 + runBlend * 0.1));
        if (rider.lift) leg.rotation.x = THREE.MathUtils.lerp(leg.rotation.x, index < 2 ? -0.88 : 0.72, rider.lift);
        leg.rotation.z = Math.cos(phase) * stride * (index % 2 ? -0.022 : 0.022);
      });
      bodyRig.position.y = Math.sin(gaitPhase * (running ? 2.2 : 2))
        * Math.min(running ? 0.052 : 0.035, rideSpeed * (running ? 0.006 : 0.004));
    } else {
      legs.forEach((leg) => {
        leg.rotation.x = THREE.MathUtils.damp(leg.rotation.x, 0, 10, safeDt);
        leg.rotation.z = THREE.MathUtils.damp(leg.rotation.z, 0, 10, safeDt);
      });
      bodyRig.position.y = THREE.MathUtils.damp(bodyRig.position.y, 0, 10, safeDt);
    }
    if (mane) {
      const maneSwing = (0.035 + runBlend * 0.11) * (ridden ? 1 : 0.35);
      mane.rotation.z = Math.sin(elapsed * (running ? 8.5 : 3.6)) * maneSwing;
      mane.rotation.y = Math.cos(elapsed * (running ? 6.2 : 2.4)) * maneSwing * 0.32;
    }
    tail.rotation.x = Math.sin(elapsed * (running ? 7.2 : 2.2)) * (0.035 + runBlend * 0.08);
    tail.rotation.z = Math.cos(elapsed * (running ? 5.8 : 2.1)) * (0.025 + runBlend * 0.06);
    breathEffect.update(safeDt, running);
    hoofDust.update(safeDt, rideSpeed, Boolean(rider.dustActive));
    hoofDust.points.visible = !rider.lift;

    const cycle = elapsed % 8.2;
    const attack = THREE.MathUtils.clamp((cycle - 5.7) / 0.22, 0, 1);
    const release = THREE.MathUtils.clamp((6.75 - cycle) / 0.32, 0, 1);
    const envelope = Math.min(attack, release);
    const shake = Math.sin((cycle - 5.7) * 18) * envelope * 0.12;
    headRig.rotation.y = shake;
    headRig.rotation.z = shake * 0.18;
  }

  return { group, update, getGroundPose, getRiderPose, setGroundPose };
}
