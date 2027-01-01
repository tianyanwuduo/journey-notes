import * as THREE from 'three';
import { makeToonMaterial } from '../systems/toon.js';

const ball = new THREE.SphereGeometry(1, 14, 10);
const cone = new THREE.ConeGeometry(1, 1, 8);
const band = new THREE.CylinderGeometry(1, 1, 1, 12);

const skin = makeToonMaterial({ color: 0xffc394, rim: 0.16 });
const hair = makeToonMaterial({ color: 0xb7352b, rim: 0.22 });
const hairLight = makeToonMaterial({ color: 0xe05235, rim: 0.2 });
const cloak = makeToonMaterial({ color: 0xb52b32, rim: 0.24 });
const cloakLight = makeToonMaterial({ color: 0xd84942, rim: 0.2 });
const ridingSuit = makeToonMaterial({ color: 0x403344, rim: 0.14 });
const leather = makeToonMaterial({ color: 0x633522, rim: 0.12 });
const brass = makeToonMaterial({ color: 0xd8933d, rim: 0.22 });
const ivory = makeToonMaterial({ color: 0xfff3dc, rim: false });
const ink = makeToonMaterial({ color: 0x241721, rim: false });

function pivot(parent, name, x = 0, y = 0, z = 0) {
  const joint = new THREE.Group();
  joint.name = name;
  joint.position.set(x, y, z);
  parent?.add(joint);
  return joint;
}

function part(parent, geometry, material, name, x, y, z, sx, sy, sz) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true;
  mesh.receiveShadow = material !== skin;
  parent.add(mesh);
  return mesh;
}

function makeHead(torso) {
  const head = pivot(torso, 'eris-head', 0, 0.56, 0.02);
  part(head, ball, skin, 'eris-face', 0, 0.24, 0.03, 0.25, 0.25, 0.23);

  const hairRoot = pivot(head, 'eris-red-hair');
  part(hairRoot, ball, hair, 'eris-hair-cap', 0, 0.29, -0.08, 0.28, 0.27, 0.23);
  part(hairRoot, ball, hairLight, 'eris-hair-crown', 0, 0.39, -0.01, 0.29, 0.18, 0.25);
  for (const side of [-1, 1]) {
    const lock = part(hairRoot, cone, hair, 'eris-hair-lock', side * 0.22, 0.2, 0.12, 0.09, 0.34, 0.08);
    lock.rotation.set(0.12, side * 0.25, side * 0.35);
  }
  for (const side of [-1, 1]) {
    const eye = pivot(head, side < 0 ? 'eris-eye-left' : 'eris-eye-right', side * 0.095, 0.22, 0.235);
    part(eye, ball, ivory, 'eris-eye-white', 0, 0, 0, 0.05, 0.05, 0.012);
    part(eye, ball, ink, 'eris-eye-pupil', 0, 0, 0.012, 0.027, 0.039, 0.008);
  }
  return head;
}

function makeLimb(hips, torso, side) {
  const label = side < 0 ? 'left' : 'right';
  const arm = pivot(torso, `eris-${label}-arm`, side * 0.205, 0.42);
  const forearm = pivot(arm, `eris-${label}-forearm`, 0, -0.23);
  const hand = pivot(forearm, `eris-${label}-hand`, 0, -0.2);
  part(arm, band, ridingSuit, `eris-${label}-sleeve`, 0, -0.11, 0, 0.08, 0.17, 0.08);
  part(forearm, band, ridingSuit, `eris-${label}-glove-sleeve`, 0, -0.09, 0, 0.085, 0.2, 0.085);
  part(hand, ball, skin, `eris-${label}-hand-mesh`, 0, -0.045, 0, 0.05, 0.07, 0.05);

  const thigh = pivot(hips, `eris-${label}-thigh`, side * 0.11);
  const shin = pivot(thigh, `eris-${label}-shin`, 0, -0.31);
  const boot = pivot(shin, `eris-${label}-boot`, 0, -0.31);
  part(thigh, ball, ridingSuit, `eris-${label}-riding-leg`, 0, -0.15, 0, 0.095, 0.21, 0.1);
  part(shin, band, leather, `eris-${label}-riding-boot`, 0, -0.18, 0, 0.09, 0.25, 0.09);
  part(boot, ball, leather, `eris-${label}-boot-foot`, 0, -0.04, 0.06, 0.09, 0.06, 0.15);
  return { side, arm, forearm, hand, thigh, shin, boot };
}

function addWinterClothes(torso, cape, limbs) {
  const wool = makeToonMaterial({ color: 0x181924, rim: 0.09, rimColor: 0xaebfe0 });
  const fur = makeToonMaterial({ color: 0xfffaf1, rim: 0.13 });
  const coat = new THREE.CylinderGeometry(0.78, 1, 1, 16);
  part(torso, coat, wool, 'eris-winter-coat', 0, 0.12, 0, 0.235, 0.67, 0.175);
  part(torso, band, fur, 'eris-coat-hem', 0, -0.2, 0, 0.24, 0.062, 0.18);
  part(torso, band, leather, 'eris-coat-belt', 0, 0.075, 0, 0.222, 0.073, 0.172);
  for (const y of [0.075, 0.18, 0.28]) part(torso, ball, brass, 'eris-button', 0, y, 0.17, 0.023, 0.023, 0.014);
  part(torso, ball, fur, 'eris-winter-collar', 0, 0.47, 0, 0.32, 0.11, 0.225);
  const mantle = new THREE.CylinderGeometry(0.63, 1, 1, 16);
  part(cape, mantle, wool, 'eris-cloak', 0, -0.396, -0.08, 0.365, 0.81, 0.135);
  part(cape, band, fur, 'eris-cloak-trim', 0, -0.79, -0.08, 0.37, 0.07, 0.14);
  for (const { side, arm, forearm, hand, shin } of limbs) {
    const label = side < 0 ? 'left' : 'right';
    part(arm, ball, fur, `eris-${label}-capelet`, 0, -0.02, 0, 0.118, 0.095, 0.12);
    part(forearm, band, fur, `eris-${label}-cuff`, 0, -0.16, 0, 0.096, 0.085, 0.097);
    part(hand, ball, wool, `eris-${label}-mitten`, 0, -0.045, 0, 0.068, 0.087, 0.069);
    part(shin, band, fur, `eris-${label}-boot-cuff`, 0, -0.055, 0, 0.101, 0.07, 0.105);
  }
}

/** A compact programmatic Eris rider, rooted at the soles like the travel mage. */
export function createEris({ winter = false } = {}) {
  const group = pivot(null, 'eris-rider');
  const hips = pivot(group, 'eris-hips');
  const torso = pivot(hips, 'eris-torso');
  const head = makeHead(torso);
  const cape = pivot(torso, winter ? 'eris-winter-cloak' : 'eris-red-cloak', 0, 0.45, -0.13);
  const limbs = [-1, 1].map(side => makeLimb(hips, torso, side));
  if (winter) addWinterClothes(torso, cape, limbs);
  else {
    part(cape, cone, cloak, 'eris-cloak', 0, -0.22, 0, 0.3, 0.46, 0.17).rotation.x = Math.PI;
    part(cape, band, cloakLight, 'eris-cloak-trim', 0, -0.43, 0, 0.27, 0.035, 0.18);
  }
  part(torso, band, brass, 'eris-cloak-fastener', 0, 0.37, 0.18, 0.05, 0.025, 0.05).rotation.x = Math.PI / 2;
  let elapsed = 0;
  let pose = winter ? null : 'ride-horse';

  function update(dt, state = 'idle') {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    elapsed += safeDt;
    const riding = pose === 'ride-horse';
    const moving = state === 'walk' || state === 'run';
    const stride = moving ? Math.sin(elapsed * (state === 'run' ? 8 : 5.8)) : 0;
    const bob = riding ? Math.sin(elapsed * (moving ? 8.5 : 2.1)) * (moving ? 0.025 : 0.009) : 0;
    hips.position.y = winter && !riding ? 0.72 : 0.6 + bob;
    torso.rotation.set(riding ? 0.13 : 0.04, stride * (moving ? 0.035 : 0.012), riding ? -0.035 : 0);
    head.rotation.set(riding ? -0.08 : 0, -torso.rotation.y * 0.7, 0.02);
    if (winter) {
      torso.position.y = Math.sin(elapsed * 2.1) * 0.008;
      head.rotation.x = pose === 'talk' ? 0.075 * Math.sin(elapsed * 4.1) : 0;
    }
    cape.rotation.x = riding ? 0.22 + Math.abs(stride) * 0.08 : 0.08;
    cape.rotation.z = Math.sin(elapsed * (moving ? 7 : 2.2)) * (moving ? 0.05 : 0.018);
    for (const limb of limbs) {
      const swing = stride * limb.side;
      limb.thigh.rotation.x = riding ? -0.72 : swing * 0.22;
      limb.shin.rotation.x = riding ? 1.48 : 0;
      limb.boot.rotation.x = riding ? -0.18 : 0;
      limb.arm.rotation.x = riding ? -0.62 : swing * 0.35;
      limb.arm.rotation.z = limb.side * (riding ? 0.14 : 0.2);
      limb.forearm.rotation.x = riding ? -0.8 : -0.2;
      limb.forearm.rotation.z = limb.side * (riding ? 0.08 : 0.04);
      limb.hand.rotation.x = riding ? -0.22 : 0;
    }
  }

  function setPose(nextPose = null) {
    pose = nextPose;
  }

  update(0, 'idle');
  return { group, update, setPose };
}
