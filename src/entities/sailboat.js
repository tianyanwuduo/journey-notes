import * as THREE from 'three';
import { makeToonMaterial } from '../systems/toon.js';

const MAX_WAKE_PARTICLES = 32;
const WAKE_LIFETIME = 0.82;
const DECK_HEIGHT = 0.93;
const HELM_Z = -1.72;

function addMesh(group, geometry, material, name, { castShadow = true, receiveShadow = true } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  group.add(mesh);
  return mesh;
}

function addBox(group, size, position, material, name) {
  const mesh = addMesh(group, new THREE.BoxGeometry(...size), material, name);
  mesh.position.set(position.x, position.y, position.z);
  return mesh;
}

function addSegment(group, start, end, radius, material, name) {
  const direction = new THREE.Vector3().subVectors(end, start);
  const mesh = addMesh(
    group,
    new THREE.CylinderGeometry(radius, radius * 1.08, direction.length(), 8),
    material,
    name,
  );
  mesh.position.copy(start).addScaledVector(direction, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

function createSailGeometry() {
  // A low-poly curved triangle keeps the cream sail visibly billowed without a texture.
  const positions = [
    0, 0, 0,
    0, 2.45, 0.15,
    0, 5.2, 0,
    1.25, 0.72, 0.34,
    2.45, 0.22, 0.06,
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex([0, 1, 3, 1, 2, 3, 2, 4, 3]);
  geometry.computeVertexNormals();
  return geometry;
}

function createWake() {
  const group = new THREE.Group();
  group.name = 'sailboat-wake-and-spray';
  const particles = [];
  for (let index = 0; index < MAX_WAKE_PARTICLES; index++) {
    const particle = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 6, 4),
      new THREE.MeshBasicMaterial({
        color: 0xc8ece0,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    particle.name = 'sailboat-wake-particle';
    particle.visible = false;
    particle.userData.age = WAKE_LIFETIME;
    group.add(particle);
    particles.push(particle);
  }

  let spawnCursor = 0;
  let spawnAccumulator = 0;
  const side = new THREE.Vector3();
  const forward = new THREE.Vector3();

  function spawn(boatPosition, yaw, speed, waterHeight, index) {
    const particle = particles[index];
    const wave = (index % 5) * 0.17;
    forward.set(Math.sin(yaw), 0, Math.cos(yaw));
    side.set(Math.cos(yaw), 0, -Math.sin(yaw));
    particle.position.copy(boatPosition)
      .addScaledVector(forward, -2.65 - wave)
      .addScaledVector(side, ((index % 3) - 1) * 0.46);
    particle.position.y = waterHeight + 0.1;
    particle.userData.age = 0;
    particle.userData.velocity = forward.clone().multiplyScalar(-0.18 - Math.abs(speed) * 0.06)
      .addScaledVector(side, ((index % 4) - 1.5) * 0.08);
    particle.visible = true;
  }

  function update(dt, boatPosition, yaw, speed, waterHeight) {
    const safeDt = Math.max(0, dt);
    const moving = Math.abs(speed) > 0.35;
    if (moving) {
      spawnAccumulator += safeDt * Math.min(16, 4 + Math.abs(speed) * 3.2);
      while (spawnAccumulator >= 1) {
        spawnAccumulator -= 1;
        spawn(boatPosition, yaw, speed, waterHeight, spawnCursor);
        spawnCursor = (spawnCursor + 1) % particles.length;
      }
    } else {
      spawnAccumulator = Math.min(spawnAccumulator, 0.8);
    }

    for (const particle of particles) {
      const age = particle.userData.age + safeDt;
      particle.userData.age = age;
      if (age >= WAKE_LIFETIME) {
        particle.visible = false;
        continue;
      }
      particle.position.addScaledVector(particle.userData.velocity, safeDt);
      particle.position.y = waterHeight + 0.1 + Math.sin(age * 10 + particle.id) * 0.025;
      const progress = age / WAKE_LIFETIME;
      particle.material.opacity = 0.5 * (1 - progress) ** 1.4;
      particle.scale.setScalar(0.65 + progress * 1.7);
    }
  }

  return { group, update };
}

function createMaterials() {
  return {
    hull: makeToonMaterial({ color: 0x75462c, rim: 0.12 }),
    hullLight: makeToonMaterial({ color: 0xa86b3f }),
    hullDark: makeToonMaterial({ color: 0x3c251c }),
    deck: makeToonMaterial({ color: 0xc18a50 }),
    mast: makeToonMaterial({ color: 0x704329 }),
    sail: makeToonMaterial({ color: 0xf1e0b9, side: THREE.DoubleSide, rim: 0.08 }),
    rope: new THREE.LineBasicMaterial({ color: 0x60432d }),
    metal: makeToonMaterial({ color: 0x41403a }),
    brass: makeToonMaterial({ color: 0xd49b45 }),
  };
}

function createSteeringWheel(group, materials) {
  const wheel = new THREE.Group();
  wheel.name = 'sailboat-steering-wheel';
  wheel.position.set(0, DECK_HEIGHT + 0.95, HELM_Z + 0.52);
  addBox(group, [0.14, 0.95, 0.14], { x: 0, y: DECK_HEIGHT + 0.475, z: wheel.position.z + 0.09 }, materials.mast, 'sailboat-wheel-post');
  addMesh(
    wheel,
    new THREE.TorusGeometry(0.48, 0.065, 8, 18),
    materials.hullDark,
    'sailboat-wheel-rim',
  );
  for (let index = 0; index < 4; index++) {
    const spoke = addBox(wheel, [0.055, 1.18, 0.055], { x: 0, y: 0, z: 0 }, materials.metal, `sailboat-wheel-spoke-${index}`);
    spoke.rotation.z = index * Math.PI / 4;
  }
  const hub = addMesh(wheel, new THREE.SphereGeometry(0.11, 8, 6), materials.brass, 'sailboat-wheel-hub');
  hub.position.z = 0.02;
  group.add(wheel);
  return wheel;
}

export function createSailboat({
  position = { x: 0, y: 0.07, z: 0 },
  yaw = Math.PI,
  waterHeight = 0.07,
  boardingPoint = { x: 0, y: 0.62, z: 0 },
} = {}) {
  const group = new THREE.Group();
  const materials = createMaterials();
  const wake = createWake();
  const sail = new THREE.Group();
  const wheel = createSteeringWheel(group, materials);
  let elapsed = 0;
  let lastSpeed = 0;
  let lastSteering = 0;

  group.name = 'wind-port-sailboat';
  group.position.set(position.x, waterHeight, position.z);
  group.rotation.set(0, yaw, 0, 'YXZ');

  const hull = addMesh(group, new THREE.SphereGeometry(1, 20, 12), materials.hull, 'sailboat-wood-hull');
  hull.position.y = 0.36;
  hull.scale.set(1.72, 0.56, 3.12);
  const lowerHull = addMesh(group, new THREE.SphereGeometry(1, 16, 10), materials.hullDark, 'sailboat-keel');
  lowerHull.position.set(0, 0.28, -0.05);
  lowerHull.scale.set(1.35, 0.3, 2.62);
  addBox(group, [2.55, 0.12, 5.25], { x: 0, y: DECK_HEIGHT - 0.06, z: -0.02 }, materials.deck, 'sailboat-wooden-deck');
  addBox(group, [0.16, 0.32, 5.1], { x: -1.28, y: 1.02, z: 0 }, materials.hullDark, 'sailboat-left-gunwale');
  addBox(group, [0.16, 0.32, 5.1], { x: 1.28, y: 1.02, z: 0 }, materials.hullDark, 'sailboat-right-gunwale');
  const bow = addMesh(group, new THREE.SphereGeometry(1, 12, 8), materials.hullLight, 'sailboat-bow');
  bow.position.set(0, 0.62, 2.82);
  bow.scale.set(0.8, 0.38, 0.65);

  const mast = addMesh(group, new THREE.CylinderGeometry(0.1, 0.15, 7.2, 10), materials.mast, 'sailboat-mast');
  mast.position.set(0, 4.15, 0.35);
  const mastCap = addMesh(group, new THREE.SphereGeometry(0.15, 8, 6), materials.brass, 'sailboat-mast-cap');
  mastCap.position.set(0, 7.76, 0.35);
  const boom = addSegment(
    group,
    new THREE.Vector3(0, 1.85, 0.35),
    new THREE.Vector3(2.15, 1.85, 0.35),
    0.075,
    materials.mast,
    'sailboat-boom',
  );
  boom.rotation.z = -0.02;

  const sailMesh = addMesh(group, createSailGeometry(), materials.sail, 'sailboat-billowed-cream-sail');
  sailMesh.position.set(0.04, 1.95, 0.44);
  sail.add(sailMesh);
  group.add(sail);
  const riggingPoints = [
    [new THREE.Vector3(0, 7.68, 0.35), new THREE.Vector3(0, 1.05, 3.05), 'sailboat-front-rigging'],
    [new THREE.Vector3(0, 7.68, 0.35), new THREE.Vector3(0, 1.05, -2.8), 'sailboat-rear-rigging'],
  ];
  for (const [start, end, name] of riggingPoints) {
    const geometry = new THREE.BufferGeometry().setFromPoints([start, end]);
    const line = new THREE.Line(geometry, materials.rope);
    line.name = name;
    group.add(line);
  }

  addBox(group, [0.16, 0.72, 0.12], { x: 0, y: 0.66, z: -2.72 }, materials.metal, 'sailboat-rudder-stock');
  const rudder = addBox(group, [0.1, 0.76, 0.58], { x: 0, y: 0.28, z: -3.02 }, materials.hullDark, 'sailboat-rudder');
  rudder.rotation.y = Math.PI / 2;

  function setWorldPose(nextX, nextZ, nextYaw = group.rotation.y) {
    group.position.x = nextX;
    group.position.z = nextZ;
    group.rotation.y = nextYaw;
  }

  const riderPose = { position: new THREE.Vector3(), yaw };
  function getRiderPose() {
    // Rotate the feet with the deck, including local pitch and roll at the helm.
    riderPose.position.set(0, DECK_HEIGHT, HELM_Z).applyQuaternion(group.quaternion).add(group.position);
    riderPose.yaw = group.rotation.y;
    return riderPose;
  }

  function getGroundPose() {
    return { position: group.position.clone(), yaw: group.rotation.y };
  }

  function update(dt, { speed = 0, steering = 0 } = {}) {
    const safeDt = Math.max(0, dt);
    elapsed += safeDt;
    lastSpeed = speed;
    lastSteering = steering;
    const waveRoll = Math.sin(elapsed * 1.42 + group.position.z * 0.11) * 0.045;
    const wavePitch = Math.cos(elapsed * 1.16 + group.position.x * 0.09) * 0.032;
    group.position.y = waterHeight + Math.sin(elapsed * 1.3 + group.position.x * 0.08) * 0.08;
    group.rotation.x = wavePitch + Math.min(0.08, Math.abs(speed) * 0.008);
    group.rotation.z = waveRoll - steering * 0.08;
    sail.rotation.z = Math.sin(elapsed * 1.2) * 0.025 + speed * 0.006;
    boom.rotation.y = Math.sin(elapsed * 1.1) * 0.035;
    wheel.rotation.z = THREE.MathUtils.damp(wheel.rotation.z, -steering * 0.85, 7, safeDt);
    rudder.rotation.y = Math.PI / 2 + steering * 0.28;
    wake.update(safeDt, group.position, group.rotation.y, speed, waterHeight);
  }

  return {
    group,
    wake: wake.group,
    update,
    setWorldPose,
    getRiderPose,
    getGroundPose,
    getBoardingPoint: () => ({ ...boardingPoint }),
    getSpeed: () => lastSpeed,
    getSteering: () => lastSteering,
  };
}
