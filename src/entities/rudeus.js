import * as THREE from 'three';
import { batchStaticParts } from '../systems/staticParts.js';
import { makeToonMaterial } from '../systems/toon.js';
import { ANKLE_HEIGHT, LEG_SEGMENT, createMageMotion } from './mageMotion.js';

// The meshes share geometry and materials; each mage owns its pivots and pose.
const ball = new THREE.SphereGeometry(1, 16, 12);
const box = new THREE.BoxGeometry();
const gem = new THREE.OctahedronGeometry();
const band = new THREE.CylinderGeometry(1, 1, 1, 16);
const flare = new THREE.CylinderGeometry(0.75, 1, 1, 16);
const mantle = new THREE.CylinderGeometry(0.46, 1, 1, 16);
const halfSkirt = new THREE.CylinderGeometry(0.69, 1, 1, 10, 1, false, 0, Math.PI);
const smile = new THREE.TorusGeometry(0.036, 0.0045, 5, 12, 1.65);

// Taper a sphere to a point at the lower end for overlapping, swept locks.
const lock = new THREE.SphereGeometry(1, 12, 10);
const vertices = lock.attributes.position;
for (let i = 0; i < vertices.count; i++) {
  const y = vertices.getY(i);
  const width = Math.sqrt(1 + y);
  vertices.setXYZ(i, vertices.getX(i) * width, y * 0.5, vertices.getZ(i) * width);
}
lock.computeVertexNormals();

const cloth = (color, rim = true) => makeToonMaterial({ color, rim });
const skin = cloth(0xffc394, 0.16);
const hair = cloth(0x603229, 0.21);
const chestnut = cloth(0x87452b, 0.23);
const ink = cloth(0x23192a, false);
const ivory = cloth(0xfff6dc, false);
const amber = cloth(0xd78232, false);
const robe = cloth(0x9397a3);
const lining = cloth(0x40475c, 0.16);
const travelColors = { cape: cloth(0x216276, 0.26), scarf: cloth(0x359899, 0.25) };
const yellowColors = { cape: cloth(0xffca25, 0.26), scarf: cloth(0xffed8a, 0.25) };
const leather = cloth(0x80442b, 0.13);
const sole = cloth(0x422633, false);
const brass = cloth(0xf1ae4a, 0.25);

function pivot(parent, name, x = 0, y = 0, z = 0) {
  const joint = new THREE.Group();
  joint.name = name;
  joint.position.set(x, y, z);
  parent?.add(joint);
  return joint;
}

function part(parent, geometry, material, x, y, z, sx, sy, sz) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  // Tiny face details and trim are smaller than a village shadow-map texel.
  mesh.castShadow = Math.max(sx, sy, sz) > 0.09 && geometry !== smile;
  mesh.receiveShadow = mesh.castShadow && material !== skin;
  parent.add(mesh);
  return mesh;
}

function addHood(head) {
  const hood = pivot(head, 'yellow-hood', 0, 0.247, 0);
  // Revolve around the face axis, leaving the front open. The raised back
  // seam gathers into a point; the rolled edge turns in towards the cheeks.
  function clothPanel(profile, material) {
    const geometry = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), 32);
    geometry.rotateX(Math.PI / 2);
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), z = p.getZ(i);
      const fold = THREE.MathUtils.smoothstep(-z, 0.14, 0.49);
      p.setXYZ(i, p.getX(i) * (1 - 0.26 * y), y * 1.12 + 0.225 * fold, z + y * 0.16);
    }
    geometry.computeVertexNormals();
    part(hood, geometry, material, 0, 0, 0, 1, 1, 1);
  }
  clothPanel([[0, -0.49], [0.15, -0.37], [0.29, -0.23], [0.342, -0.05], [0.33, 0.11], [0.3, 0.207]], yellowColors.cape);
  clothPanel([[0.3, 0.207], [0.306, 0.226], [0.291, 0.255], [0.266, 0.244], [0.245, 0.14]], yellowColors.scarf);
}

function makeHead(torso, hooded) {
  const head = pivot(torso, 'head', 0, 0.54, 0.014);
  const face = pivot(head, 'face');
  part(face, ball, skin, 0, 0.25, 0.03, 0.254, 0.25, 0.235);
  part(face, smile, ink, 0, 0.154, 0.253, 1, 1, 1).rotation.set(0.52, 0, 3.89);

  const hairRoot = pivot(head, 'hair');
  part(hairRoot, ball, hair, 0, 0.275, -0.082, 0.277, 0.27, 0.224);
  part(hairRoot, ball, hair, 0, 0.38, -0.015, 0.289, 0.193, 0.269);
  for (const side of [-1, 1]) {
    part(face, ball, skin, side * 0.25, 0.2, 0.005, 0.042, 0.058, 0.039);
    const eye = pivot(face, side > 0 ? 'leftEye' : 'rightEye', side * 0.096, 0.209, 0.243);
    eye.rotation.set(0.15, side * 0.37, 0);
    part(eye, ball, ivory, 0, 0, 0, 0.051, 0.051, 0.011);
    part(eye, ball, ink, 0, 0.003, 0.008, 0.036, 0.052, 0.011);
    part(eye, ball, amber, 0, -0.007, 0.013, 0.028, 0.037, 0.009);
    part(eye, ball, ink, 0, 0.005, 0.019, 0.017, 0.028, 0.006);
    part(eye, ball, ivory, -0.012, 0.022, 0.024, 0.01, 0.011, 0.005);
    part(eye, ball, hair, 0, 0.077, -0.011, 0.044, 0.007, 0.007).rotation.z = -side * 0.13;
    part(hairRoot, lock, hair, side * 0.245, 0.283, 0.102, 0.057, 0.29, 0.085).rotation.x = -0.2;
    part(hairRoot, lock, chestnut, side * 0.229, 0.35, 0.144, 0.061, 0.252, 0.076).rotation.z = side * 0.39;
  }

  const bangs = pivot(hairRoot, 'bangs');
  part(bangs, lock, chestnut, -0.133, 0.398, 0.19, 0.092, 0.339, 0.076).rotation.z = -0.67;
  part(bangs, lock, hair, -0.057, 0.383, 0.229, 0.092, 0.318, 0.071).rotation.z = -0.68;
  part(bangs, lock, chestnut, 0.017, 0.401, 0.236, 0.081, 0.301, 0.064).rotation.z = -0.39;
  part(bangs, lock, hair, 0.145, 0.389, 0.194, 0.087, 0.291, 0.075).rotation.z = 0.52;
  if (!hooded) part(bangs, lock, chestnut, -0.052, 0.531, 0.04, 0.058, 0.309, 0.1).rotation.z = -1.96;
  for (const y of [0.335, 0.362]) {
    part(bangs, box, brass, 0.182, y, 0.261, 0.085, 0.012, 0.012).rotation.set(0, 0.44, -0.28);
  }
  batchStaticParts(face);
  if (hooded) {
    hairRoot.scale.set(0.92, 0.96, 0.96);
    addHood(head);
  } else {
    for (let i = -2; i <= 2; i++) {
      const angle = i * 0.47;
      const tuft = part(hairRoot, lock, hair, Math.sin(angle) * 0.211, 0.206,
        -0.061 - Math.cos(angle) * 0.198, 0.09, 0.277, 0.059);
      tuft.rotation.set(0.15, -angle, -0.22);
    }
  }
  // The locks have custom vertices; keep the two larger hair volumes separate.
  batchStaticParts(hairRoot, part => part.geometry !== ball);
  return head;
}

function makeCoat(torso, { cape, scarf }) {
  part(torso, flare, robe, 0, 0.26, 0, 0.201, 0.443, 0.146).rotation.x = Math.PI;
  part(torso, band, skin, 0, 0.531, 0, 0.09, 0.143, 0.084);
  part(torso, box, lining, 0, 0.243, 0.131, 0.035, 0.29, 0.014).rotation.x = 0.085;
  part(torso, box, leather, -0.01, 0.25, 0.142, 0.049, 0.416, 0.018).rotation.set(0.08, 0, -0.72);
  part(torso, band, leather, 0, 0.073, 0, 0.194, 0.065, 0.151);
  part(torso, box, brass, 0, 0.073, 0.154, 0.09, 0.056, 0.018);
  part(torso, box, sole, 0, 0.073, 0.165, 0.059, 0.031, 0.009);
  part(torso, box, leather, -0.152, 0.037, 0.119, 0.117, 0.128, 0.07).rotation.y = -0.38;
  part(torso, box, brass, -0.165, 0.044, 0.153, 0.025, 0.025, 0.014).rotation.y = -0.38;

  part(torso, mantle, cape, 0, 0.441, 0, 0.321, 0.154, 0.194);
  part(torso, band, brass, 0, 0.365, 0, 0.322, 0.014, 0.195);
  part(torso, ball, scarf, 0, 0.497, 0.009, 0.195, 0.064, 0.153).rotation.z = -0.09;
  part(torso, band, brass, 0, 0.397, 0.185, 0.051, 0.023, 0.051).rotation.x = Math.PI / 2;
  part(torso, gem, scarf, 0, 0.397, 0.202, 0.026, 0.046, 0.015).rotation.z = -0.35;

  const cloak = pivot(torso, 'cape', 0, 0.46, -0.123);
  part(cloak, flare, cape, 0, -0.222, 0, 0.252, 0.444, 0.048);
  part(cloak, band, scarf, 0, -0.439, 0, 0.254, 0.026, 0.05);
  part(cloak, gem, brass, 0, -0.238, -0.045, 0.038, 0.112, 0.01);
  part(cloak, gem, brass, 0, -0.238, -0.046, 0.09, 0.034, 0.01);
  return cloak;
}

function makeLimbs(hips, torso, side) {
  const name = side > 0 ? 'left' : 'right';
  const arm = pivot(torso, `${name}UpperArm`, side * 0.206, 0.424);
  const forearm = pivot(arm, `${name}Forearm`, 0, -0.234);
  const hand = pivot(forearm, `${name}Hand`, 0, -0.208);
  part(arm, ball, robe, 0, -0.111, 0, 0.08, 0.165, 0.08);
  part(forearm, flare, robe, 0, -0.091, 0, 0.091, 0.222, 0.091);
  part(forearm, band, lining, 0, -0.177, 0, 0.092, 0.052, 0.092);
  part(forearm, band, brass, 0, -0.164, 0, 0.093, 0.011, 0.093);
  part(hand, ball, skin, 0, -0.046, 0, 0.05, 0.073, 0.052);
  part(hand, ball, skin, -side * 0.037, -0.038, 0.034, 0.023, 0.037, 0.024);

  const hem = pivot(hips, `${name}Hem`);
  const panel = part(hem, halfSkirt, robe, 0, -0.089, 0, 0.273, 0.329, 0.211);
  panel.rotation.y = side > 0 ? 0 : Math.PI;
  const trim = part(hem, halfSkirt, lining, 0, -0.25, 0, 0.279, 0.041, 0.216);
  trim.rotation.y = panel.rotation.y;

  const thigh = pivot(hips, `${name}Thigh`, side * 0.107);
  const shin = pivot(thigh, `${name}Shin`, 0, -LEG_SEGMENT);
  const boot = pivot(shin, `${name}Boot`, 0, -LEG_SEGMENT);
  part(thigh, ball, lining, 0, -0.149, 0, 0.093, 0.207, 0.097);
  part(shin, ball, lining, 0, -0.064, 0, 0.073, 0.141, 0.076);
  part(shin, flare, leather, 0, -0.209, 0, 0.085, 0.255, 0.088).rotation.x = Math.PI;
  part(shin, band, leather, 0, -0.089, 0, 0.093, 0.059, 0.097);
  part(shin, band, sole, 0, -0.139, 0, 0.084, 0.028, 0.087);
  part(shin, box, brass, side * 0.057, -0.139, 0.065, 0.033, 0.031, 0.02).rotation.y = side * 0.7;
  part(boot, ball, leather, 0, -0.038, 0.051, 0.09, 0.061, 0.151);
  part(boot, band, sole, 0, -ANKLE_HEIGHT + 0.017, 0.051, 0.092, 0.034, 0.153);
  return { side, arm, forearm, hand, hem, thigh, shin, boot };
}

/** Origin at the soles, +Y up, +Z forward. The controller owns the root transform. */
export function createTravelMage({ yellowCloak = false } = {}) {
  const group = pivot(null, 'root');
  const hips = pivot(group, 'hips');
  const torso = pivot(hips, 'torso');
  const head = makeHead(torso, yellowCloak);
  const cloak = makeCoat(torso, yellowCloak ? yellowColors : travelColors);
  if (yellowCloak) cloak.scale.set(1.34, 1.76, 1.45);
  const limbs = [-1, 1].map((side) => makeLimbs(hips, torso, side));
  const motion = createMageMotion({ hips, torso, head, cloak, limbs });
  const update = (dt, state) => motion(dt, state);
  const setPose = pose => motion.setPose(pose);
  update(0, 'idle');
  return { group, update, setPose };
}

export { createTravelMage as createRudeus };
