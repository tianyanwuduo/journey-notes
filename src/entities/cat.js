import * as THREE from 'three';
import { makeToonMaterial } from '../systems/toon.js';

const ginger = new THREE.Color(0xff962e);
const cinnamon = new THREE.Color(0x9c3817);
const coat = makeToonMaterial({ color: ginger, rim: 0.09 });
const tabby = makeToonMaterial({ vertexColors: true, rim: 0.09 });
const cream = makeToonMaterial({ color: 0xffedc5 });
const pink = makeToonMaterial({ color: 0xf47970 });
const nose = makeToonMaterial({ color: 0x9c3b40 });
const ink = makeToonMaterial({ color: 0x271621 });
const jade = makeToonMaterial({ color: 0x75be84 });
const ball = new THREE.SphereGeometry(1, 16, 12);
const ear = new THREE.ConeGeometry(1, 1, 8);

// Paint the bands into the curved surfaces so they follow the coat without extra shells.
function striped(geometry, pigment) {
  const { position, uv } = geometry.attributes;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const color = pigment(Math.abs(position.getX(i)), position.getY(i), position.getZ(i), uv.getX(i));
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

const bodyShape = striped(new THREE.SphereGeometry(1, 56, 40), (x, y, z) => {
  // Three sweeping bars, widest along the spine and tapered down the flanks.
  const band = y + 0.32 * x * x;
  const edge = Math.min(Math.abs(band - 0.61), Math.abs(band - 0.16), Math.abs(band + 0.32));
  return z < 0.2 && edge < (0.2 - z) * 0.105 ? cinnamon : ginger;
});

const headShape = striped(new THREE.SphereGeometry(1, 72, 48), (x, y, z) => {
  const crown = Math.min(x, Math.abs(x - 0.34 - 0.09 * z));
  if (crown < (y - 0.14 - 0.16 * z) * 0.19) return cinnamon;
  const cheek = y + 0.18 * z;
  const edge = Math.min(Math.abs(cheek - 0.08), Math.abs(cheek + 0.19));
  return edge < (0.74 - z) * 0.085 && x > 0.58 ? cinnamon : ginger;
});

function tube(points, radius, segments) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(curve, segments, radius, 8);
}

const smile = tube([
  [-0.039, -0.054, 0.199], [-0.021, -0.065, 0.196], [0, -0.046, 0.192],
  [0.021, -0.065, 0.196], [0.039, -0.054, 0.199],
], 0.003, 16);
const whiskers = [-1, 0, 1].map(i => tube([
  [0.077, 0.009 * i, 0.188], [0.165, 0.031 * i + 0.008, 0.178], [0.269, 0.058 * i, 0.14],
], 0.0027, 6));

const curl = striped(tube([
  [0, 0, 0], [0, -0.032, -0.108], [-0.095, -0.06, -0.18], [-0.25, -0.06, -0.165],
  [-0.36, -0.054, -0.05], [-0.396, 0, 0.09], [-0.36, 0.09, 0.143], [-0.31, 0.13, 0.09],
], 0.045, 48), (x, y, z, u) => {
  if (u > 0.87) return cream.color;
  return Math.floor(u * 12) % 2 ? cinnamon : ginger;
});

function pivot(parent, name, x, y, z) {
  const joint = new THREE.Group();
  joint.name = name;
  joint.position.set(x, y, z);
  parent.add(joint);
  return joint;
}

function part(parent, geometry, material, x, y, z, sx = 1, sy = 1, sz = 1) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  const fineDetail = geometry === smile || whiskers.includes(geometry);
  mesh.castShadow = !fineDetail && Math.max(sx, sy, sz) > 0.05;
  mesh.receiveShadow = mesh.castShadow;
  parent.add(mesh);
  return mesh;
}

function makeHead(chest) {
  const head = pivot(chest, 'cat-head', 0, 0.413, 0.091);
  part(head, headShape, tabby, 0, 0, 0, 0.215, 0.174, 0.178);
  const eyes = [];
  for (const side of [-1, 1]) {
    const pinna = pivot(head, 'cat-ear', side * 0.139, 0.145, 0.025);
    pinna.rotation.z = -side * 0.28;
    part(pinna, ear, coat, 0, 0, 0, 0.089, 0.193, 0.082);
    part(pinna, ear, pink, 0, -0.005, 0.027, 0.059, 0.134, 0.067);

    const eye = pivot(head, 'cat-eye', side * 0.08, 0.002, 0.165);
    eye.rotation.y = side * 0.34;
    part(eye, ball, ink, 0, 0, 0, 0.034, 0.041, 0.01);
    part(eye, ball, jade, 0, -0.003, 0.006, 0.029, 0.034, 0.009);
    part(eye, ball, ink, 0, 0.003, 0.012, 0.019, 0.032, 0.008);
    part(eye, ball, cream, -0.009, 0.018, 0.019, 0.009, 0.01, 0.005);
    eyes.push(eye);

    part(head, ball, cream, side * 0.038, -0.052, 0.16, 0.065, 0.046, 0.038);
    for (const whisker of whiskers) part(head, whisker, cream, 0, -0.052, 0, side);
  }
  part(head, smile, ink, 0, 0, 0);
  part(head, ball, nose, 0, -0.032, 0.193, 0.021, 0.014, 0.012);
  return { head, eyes };
}

/** Seated on the XZ plane, facing local +Z. The room owns the root pose. */
export function createCat() {
  const group = new THREE.Group();
  group.name = 'orange-tabby-cat';
  const chest = pivot(group, 'cat-chest', 0, 0, 0);
  part(chest, bodyShape, tabby, 0, 0.213, -0.034, 0.19, 0.205, 0.219).rotation.x = 0.29;
  part(chest, ball, cream, 0, 0.252, 0.104, 0.12, 0.136, 0.095);
  const { head, eyes } = makeHead(chest);

  // Fold the back legs alongside the body. All four paws stay planted during a breath.
  for (const side of [-1, 1]) {
    part(group, ball, coat, side * 0.128, 0.134, -0.061, 0.096, 0.131, 0.142);
    part(group, ball, cream, side * 0.146, 0.034, 0.023, 0.061, 0.034, 0.081);
    part(group, ball, coat, side * 0.066, 0.146, 0.137, 0.053, 0.131, 0.058).rotation.x = -0.13;
    part(group, ball, cream, side * 0.066, 0.034, 0.175, 0.058, 0.034, 0.075);
  }
  const tail = pivot(group, 'cat-tail', 0, 0.119, -0.177);
  part(tail, curl, tabby, 0, 0, 0);
  part(tail, ball, cream, -0.31, 0.13, 0.09, 0.045, 0.045, 0.045);

  let elapsed = 0;
  let petting = false;
  let petElapsed = 0;
  function update(dt) {
    elapsed += Math.max(0, dt);
    petElapsed = petting ? Math.min(1.2, petElapsed + Math.max(0, dt)) : Math.max(0, petElapsed - Math.max(0, dt) * 3);
    const response = petting ? THREE.MathUtils.smoothstep(petElapsed, 0, 0.28) : 0;
    const breath = Math.sin(elapsed * 2.3);
    chest.scale.set(1 + 0.012 * breath, 1 + 0.018 * breath, 1 + 0.01 * breath);
    tail.rotation.x = -0.62 * response + 0.04 * Math.sin(elapsed * 1.16);
    tail.rotation.y = 0.17 * Math.sin(elapsed * 1.16) + 0.04 * Math.sin(elapsed * 2.2);

    const t = elapsed % 11;
    const glance = THREE.MathUtils.smoothstep(t, 2.8, 3.65) - THREE.MathUtils.smoothstep(t, 4.9, 5.95);
    const tilt = THREE.MathUtils.smoothstep(t, 7.6, 8.3) - THREE.MathUtils.smoothstep(t, 8.8, 9.6);
    head.position.y = 0.413 + 0.014 * response * Math.sin(petElapsed * 9);
    // The player approaches from the room side while the cat faces the hearth;
    // nuzzle back along local -Z toward the outstretched hand.
    head.position.z = 0.091 - 0.024 * response;
    head.rotation.set(-0.07 - 0.16 * glance - 0.1 * response,
      -1.15 * glance + 0.35 * tilt + 0.14 * response,
      0.11 * glance - 0.14 * tilt - 0.08 * response, 'YXZ');
    const blink = Math.min(Math.abs(t - 2.5), Math.abs(t - 6.25), Math.abs(t - 6.68), Math.abs(t - 9.95));
    for (const eye of eyes) {
      const open = 0.06 + 0.94 * THREE.MathUtils.smoothstep(blink, 0.02, 0.15);
      eye.scale.y = petting ? 0.11 + open * 0.18 : open;
    }
  }

  function setPetting(active) {
    petting = Boolean(active);
    if (petting) petElapsed = 0;
  }

  update(0);
  return { group, update, setPetting };
}
