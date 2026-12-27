import * as THREE from 'three';
import { makeToonMaterial } from '../systems/toon.js';

const coat = makeToonMaterial({ color: 0xa9633d, rim: 0.1 });
const coatLight = makeToonMaterial({ color: 0xc27a4c, rim: 0.08 });
const white = makeToonMaterial({ color: 0xf3dfbd });
const belly = makeToonMaterial({ color: 0xe7c99b });
const dark = makeToonMaterial({ color: 0x493025 });
const hoof = makeToonMaterial({ color: 0x35231d });
const antler = makeToonMaterial({ color: 0x72513a });

const bodyGeometry = new THREE.SphereGeometry(1, 18, 12);
const headGeometry = new THREE.SphereGeometry(1, 14, 10);
const eyeGeometry = new THREE.SphereGeometry(1, 8, 6);

function addMesh(group, geometry, material, name, { castShadow = true, receiveShadow = true } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  group.add(mesh);
  return mesh;
}

function addSegment(group, start, end, radiusTop, radiusBottom, material, name) {
  const direction = new THREE.Vector3().subVectors(end, start);
  const mesh = addMesh(
    group,
    new THREE.CylinderGeometry(radiusTop, radiusBottom, direction.length(), 7),
    material,
    name,
  );
  mesh.position.copy(start).addScaledVector(direction, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

function pivot(parent, name, x, y, z) {
  const joint = new THREE.Group();
  joint.name = name;
  joint.position.set(x, y, z);
  parent.add(joint);
  return joint;
}

function addSpot(group, x, y, z, sx, sy, sz, side) {
  const spot = addMesh(group, bodyGeometry, white, `deer-white-spot-${side}`, {
    castShadow: false,
    receiveShadow: true,
  });
  spot.position.set(x, y, z);
  spot.scale.set(sx, sy, sz);
  return spot;
}

function createAntlers(headRig) {
  for (const side of [-1, 1]) {
    const base = new THREE.Vector3(side * 0.13, 0.97, 0.43);
    const crown = new THREE.Vector3(side * 0.23, 1.3, 0.39);
    addSegment(headRig, base, crown, 0.035, 0.05, antler, 'deer-short-antler');
    addSegment(
      headRig,
      new THREE.Vector3(side * 0.21, 1.14, 0.4),
      new THREE.Vector3(side * 0.37, 1.27, 0.37),
      0.022,
      0.03,
      antler,
      'deer-antler-tine',
    );
    addSegment(
      headRig,
      new THREE.Vector3(side * 0.24, 1.23, 0.39),
      new THREE.Vector3(side * 0.26, 1.45, 0.36),
      0.019,
      0.026,
      antler,
      'deer-antler-tine',
    );
  }
}

function createLegs(group) {
  for (const side of [-1, 1]) {
    for (const front of [true, false]) {
      const x = side * 0.34;
      const z = front ? 0.53 : -0.62;
      const knee = new THREE.Vector3(x, 0.55, z + (front ? 0.04 : -0.02));
      const ankle = new THREE.Vector3(x + side * (front ? 0.015 : -0.012), 0.1, z + (front ? 0.08 : -0.04));
      addSegment(
        group,
        new THREE.Vector3(x, 1.08, z),
        knee,
        0.065,
        0.085,
        coatLight,
        `deer-${front ? 'front' : 'back'}-${side}-upper-leg`,
      );
      addSegment(
        group,
        knee,
        ankle,
        0.045,
        0.058,
        coatLight,
        `deer-${front ? 'front' : 'back'}-${side}-lower-leg`,
      );
      const foot = addMesh(group, new THREE.BoxGeometry(0.105, 0.08, 0.19), hoof, 'deer-hoof');
      foot.position.copy(ankle).add(new THREE.Vector3(0, -0.04, 0.035));
    }
  }
}

/** Origin at the hooves, +Y up and +Z forward. */
export function createDeer({ size = 1, antlers = false, phase = 0 } = {}) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  const headRig = pivot(group, 'deer-head-rig', 0, 1.48, 0.48);
  const ears = [];
  let elapsed = phase;

  group.name = antlers ? 'adult-spotted-deer' : 'young-spotted-deer';
  group.scale.setScalar(size);
  group.userData.species = 'spotted-deer';

  const torso = addMesh(body, bodyGeometry, coat, 'deer-spotted-torso');
  torso.position.set(0, 1.15, -0.08);
  torso.scale.set(0.62, 0.66, 1.05);
  const rump = addMesh(body, bodyGeometry, coatLight, 'deer-rump');
  rump.position.set(0, 1.2, -0.75);
  rump.scale.set(0.57, 0.62, 0.58);
  const bellyPatch = addMesh(body, bodyGeometry, belly, 'deer-light-belly', {
    castShadow: false,
    receiveShadow: true,
  });
  bellyPatch.position.set(0, 1.02, 0.53);
  bellyPatch.scale.set(0.43, 0.4, 0.48);
  addSpot(body, -0.53, 1.36, -0.47, 0.035, 0.11, 0.18, 'left-rear');
  addSpot(body, -0.56, 1.46, -0.05, 0.035, 0.1, 0.15, 'left-middle');
  addSpot(body, -0.52, 1.25, 0.34, 0.035, 0.09, 0.13, 'left-front');
  addSpot(body, 0.53, 1.36, -0.47, 0.035, 0.11, 0.18, 'right-rear');
  addSpot(body, 0.56, 1.46, -0.05, 0.035, 0.1, 0.15, 'right-middle');
  addSpot(body, 0.52, 1.25, 0.34, 0.035, 0.09, 0.13, 'right-front');
  createLegs(group);
  group.add(body);

  addSegment(
    headRig,
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.58, 0.3),
    0.17,
    0.23,
    coat,
    'deer-neck',
  );
  const head = addMesh(headRig, headGeometry, coatLight, 'deer-head');
  head.position.set(0, 0.66, 0.43);
  head.scale.set(0.3, 0.34, 0.43);
  const muzzle = addMesh(headRig, headGeometry, belly, 'deer-muzzle');
  muzzle.position.set(0, 0.51, 0.78);
  muzzle.scale.set(0.22, 0.18, 0.27);
  const nose = addMesh(headRig, eyeGeometry, dark, 'deer-nose');
  nose.position.set(0, 0.52, 1.02);
  nose.scale.set(0.075, 0.055, 0.06);

  for (const side of [-1, 1]) {
    const ear = pivot(headRig, `deer-ear-${side}`, side * 0.24, 0.93, 0.42);
    ear.rotation.z = side * 0.18;
    const earMesh = addMesh(ear, new THREE.ConeGeometry(0.12, 0.42, 5), coatLight, 'deer-large-ear');
    earMesh.rotation.z = side * 0.22;
    earMesh.scale.set(0.7, 1, 0.42);
    ears.push(ear);

    const eye = addMesh(headRig, eyeGeometry, dark, `deer-eye-${side}`);
    eye.position.set(side * 0.235, 0.72, 0.75);
    eye.scale.set(0.045, 0.05, 0.025);
  }
  if (antlers) createAntlers(headRig);

  const tail = pivot(group, 'deer-short-tail', 0, 1.32, -1.1);
  const tailStem = addMesh(tail, new THREE.ConeGeometry(0.12, 0.28, 7), coatLight, 'deer-tail-stem');
  tailStem.rotation.x = -0.55;
  tailStem.position.z = -0.08;
  const tailTip = addMesh(tail, eyeGeometry, white, 'deer-tail-white-tip');
  tailTip.position.set(0, 0.08, -0.2);
  tailTip.scale.set(0.14, 0.16, 0.14);

  function update(dt) {
    const safeDt = Math.max(0, dt);
    elapsed += safeDt;
    const cycle = elapsed % 12.8;
    const drink = THREE.MathUtils.smoothstep(cycle, 1.15, 2.45)
      - THREE.MathUtils.smoothstep(cycle, 6.05, 7.35);
    const alert = THREE.MathUtils.smoothstep(cycle, 7.35, 8.15)
      - THREE.MathUtils.smoothstep(cycle, 10.15, 11.2);
    const breath = Math.sin(elapsed * 2.05 + phase);

    torso.scale.y = 0.66 * (1 + breath * 0.018);
    rump.scale.y = 0.62 * (1 + breath * 0.014);
    headRig.position.y = 1.48 - drink * 0.055 + alert * 0.03;
    headRig.rotation.set(
      0.06 + drink * 0.68 - alert * 0.17,
      alert * (Math.sin(elapsed * 1.7) * 0.3),
      alert * Math.sin(elapsed * 2.1) * 0.08,
      'YXZ',
    );
    for (const [index, ear] of ears.entries()) {
      ear.rotation.x = Math.sin(elapsed * 5.4 + index * 1.9) * 0.08;
      ear.rotation.y = Math.sin(elapsed * 1.7 + index) * 0.06;
    }
    tail.rotation.y = Math.sin(elapsed * 1.55 + phase) * 0.18 + alert * 0.12;
    tail.rotation.x = Math.sin(elapsed * 2.2 + phase) * 0.035;
  }

  update(0);
  return { group, update };
}
