import * as THREE from 'three';
import { makeToonMaterial } from '../systems/toon.js';

const birdBrown = makeToonMaterial({ color: 0x76503b });
const birdDark = makeToonMaterial({ color: 0x302d35 });
const birdCream = makeToonMaterial({ color: 0xd8c29b });
const wingWhite = makeToonMaterial({ color: 0xf3ead3 });
const wingBlue = makeToonMaterial({ color: 0x63879a });
const butterflyYellow = makeToonMaterial({ color: 0xf2c75a });
const butterflyBlue = makeToonMaterial({ color: 0x6fa9bd });
const butterflyPink = makeToonMaterial({ color: 0xd88487 });
const hareCoat = makeToonMaterial({ color: 0x9b7555, rim: 0.08 });
const hareLight = makeToonMaterial({ color: 0xd8b98f });
const hareDark = makeToonMaterial({ color: 0x3b2b25 });

const smallSphere = new THREE.SphereGeometry(1, 10, 7);

function addMesh(group, geometry, material, name, { castShadow = true, receiveShadow = true } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  group.add(mesh);
  return mesh;
}

function createBird(materials, name) {
  const bird = new THREE.Group();
  const body = addMesh(bird, smallSphere, materials.body, `${name}-body`, { castShadow: false });
  body.scale.set(0.12, 0.09, 0.22);
  body.position.y = 0.02;
  const head = addMesh(bird, smallSphere, materials.head, `${name}-head`, { castShadow: false });
  head.scale.setScalar(0.09);
  head.position.set(0, 0.05, 0.17);
  const beak = addMesh(bird, new THREE.ConeGeometry(0.035, 0.11, 5), materials.beak, `${name}-beak`, {
    castShadow: false,
    receiveShadow: false,
  });
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.04, 0.27);
  const wings = [];
  for (const side of [-1, 1]) {
    const wing = addMesh(bird, smallSphere, materials.wing, `${name}-wing-${side}`, {
      castShadow: false,
      receiveShadow: false,
    });
    wing.position.set(side * 0.1, 0.015, 0.01);
    wing.scale.set(0.16, 0.025, 0.1);
    wings.push(wing);
  }
  return { bird, wings };
}

function createFlock({ name, materials, count, height, radius, speed, phase = 0 }) {
  const group = new THREE.Group();
  const birds = [];
  for (let index = 0; index < count; index++) {
    const created = createBird(materials, `${name}-${index}`);
    created.bird.userData.phase = phase + index * 2.1;
    created.bird.userData.radius = radius * (0.72 + (index % 3) * 0.16);
    created.bird.userData.height = height + (index % 2) * 0.45;
    created.bird.userData.speed = speed * (0.86 + (index % 3) * 0.12);
    group.add(created.bird);
    birds.push(created);
  }
  let elapsed = 0;
  function update(dt) {
    elapsed += Math.max(0, dt);
    for (const { bird, wings } of birds) {
      const t = elapsed * bird.userData.speed + bird.userData.phase;
      const nextX = Math.cos(t) * bird.userData.radius;
      const nextZ = Math.sin(t * 0.83) * bird.userData.radius * 0.72;
      bird.position.set(nextX, bird.userData.height + Math.sin(t * 1.8) * 0.18, nextZ);
      bird.rotation.y = Math.atan2(Math.sin(t * 0.83 + Math.PI / 2), Math.cos(t + Math.PI / 2));
      const flap = Math.sin(t * 8.5) * 0.55;
      wings[0].rotation.z = flap;
      wings[1].rotation.z = -flap;
    }
  }
  update(0);
  return { group, update };
}

export function createSparrowFlock() {
  return createFlock({
    name: 'windmill-sparrow-flock',
    materials: { body: birdBrown, head: birdBrown, beak: hareDark, wing: birdCream },
    count: 3,
    height: 4.5,
    radius: 1.6,
    speed: 0.65,
    phase: 0.4,
  });
}

export function createSwallowPair() {
  return createFlock({
    name: 'eaves-swallow-pair',
    materials: { body: birdDark, head: birdDark, beak: birdCream, wing: wingBlue },
    count: 2,
    height: 2.8,
    radius: 1.15,
    speed: 0.88,
    phase: 2.6,
  });
}

function createButterfly(color, index) {
  const butterfly = new THREE.Group();
  const body = addMesh(butterfly, new THREE.CylinderGeometry(0.018, 0.025, 0.18, 6), hareDark, `butterfly-${index}-body`, {
    castShadow: false,
    receiveShadow: false,
  });
  body.rotation.x = Math.PI / 2;
  const wings = [];
  for (const side of [-1, 1]) {
    const wing = addMesh(butterfly, smallSphere, color, `butterfly-${index}-wing-${side}`, {
      castShadow: false,
      receiveShadow: false,
    });
    wing.position.set(side * 0.085, 0, 0);
    wing.scale.set(0.1, 0.018, 0.16);
    wings.push(wing);
  }
  return { butterfly, wings };
}

export function createButterflyPatch() {
  const group = new THREE.Group();
  const colors = [butterflyYellow, butterflyBlue, butterflyPink];
  const butterflies = colors.map((color, index) => {
    const created = createButterfly(color, index);
    created.butterfly.userData.phase = index * 2.05;
    created.butterfly.userData.radius = 0.45 + index * 0.18;
    group.add(created.butterfly);
    return created;
  });
  let elapsed = 0;
  function update(dt) {
    elapsed += Math.max(0, dt);
    for (const { butterfly, wings } of butterflies) {
      const t = elapsed * 0.8 + butterfly.userData.phase;
      butterfly.position.set(
        Math.cos(t) * butterfly.userData.radius,
        0.85 + Math.sin(t * 1.7) * 0.28,
        Math.sin(t * 0.78) * butterfly.userData.radius,
      );
      butterfly.rotation.y = -t;
      const flap = Math.sin(t * 10) * 0.42;
      wings[0].rotation.y = flap;
      wings[1].rotation.y = -flap;
    }
  }
  update(0);
  return { group, update };
}

export function createHare() {
  const group = new THREE.Group();
  const bodyRig = new THREE.Group();
  const body = addMesh(bodyRig, smallSphere, hareCoat, 'hill-hare-body');
  body.position.set(0, 0.38, 0);
  body.scale.set(0.3, 0.32, 0.48);
  const chest = addMesh(bodyRig, smallSphere, hareLight, 'hill-hare-chest', { castShadow: false });
  chest.position.set(0, 0.39, 0.27);
  chest.scale.set(0.2, 0.22, 0.23);
  const head = addMesh(bodyRig, smallSphere, hareCoat, 'hill-hare-head');
  head.position.set(0, 0.66, 0.35);
  head.scale.set(0.22, 0.22, 0.24);
  for (const side of [-1, 1]) {
    const ear = addMesh(bodyRig, new THREE.CapsuleGeometry(0.055, 0.3, 4, 8), hareCoat, 'hill-hare-ear');
    ear.position.set(side * 0.09, 0.98, 0.34);
    ear.rotation.z = side * 0.12;
    const eye = addMesh(bodyRig, new THREE.SphereGeometry(1, 8, 6), hareDark, 'hill-hare-eye', {
      castShadow: false,
      receiveShadow: false,
    });
    eye.position.set(side * 0.16, 0.7, 0.53);
    eye.scale.setScalar(0.025);
  }
  const tail = addMesh(bodyRig, smallSphere, hareLight, 'hill-hare-tail');
  tail.position.set(0, 0.48, -0.43);
  tail.scale.setScalar(0.14);
  for (const side of [-1, 1]) {
    const foot = addMesh(bodyRig, smallSphere, hareDark, 'hill-hare-foot');
    foot.position.set(side * 0.2, 0.13, 0.22);
    foot.scale.set(0.13, 0.08, 0.21);
  }
  group.add(bodyRig);
  let elapsed = 0;
  function update(dt) {
    elapsed += Math.max(0, dt);
    const cycle = elapsed % 3.8;
    const hop = THREE.MathUtils.smoothstep(cycle, 1.1, 1.5)
      - THREE.MathUtils.smoothstep(cycle, 2.25, 2.7);
    bodyRig.position.y = hop * 0.22;
    bodyRig.rotation.x = hop * -0.12;
    head.rotation.z = Math.sin(elapsed * 0.9) * 0.05;
    tail.rotation.y = Math.sin(elapsed * 2.8) * 0.18;
  }
  update(0);
  return { group, update };
}
