import * as THREE from 'three';
import { makeToonMaterial } from '../systems/toon.js';

// The origin is the horse's rider pose, including the vertical saddle motion.
export function createArenaRider(color) {
  const group = new THREE.Group();
  group.name = 'ars-arena-rider';
  const uniform = makeToonMaterial({ color, rim: true });
  const gold = makeToonMaterial({ color: 0xefbc54 });
  const leather = makeToonMaterial({ color: 0x3b2630 });
  const ivory = makeToonMaterial({ color: 0xf3e6cc });
  const face = makeToonMaterial({ color: 0xd89872 });
  const ball = new THREE.SphereGeometry(1, 12, 8);
  function part(parent, material, x, y, z, sx, sy, sz) {
    const mesh = new THREE.Mesh(ball, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const torso = new THREE.Group();
  torso.position.set(0, 1.01, -0.12);
  group.add(torso);
  part(torso, uniform, 0, 0.31, 0, 0.33, 0.48, 0.24);
  part(torso, gold, 0, 0.12, 0, 0.32, 0.085, 0.245);
  part(torso, ivory, 0, 0.69, 0, 0.28, 0.11, 0.23);
  part(torso, face, 0, 0.92, 0, 0.235, 0.28, 0.24);
  part(torso, leather, 0, 1.06, -0.055, 0.28, 0.26, 0.28);
  part(torso, gold, 0, 1.04, 0.04, 0.31, 0.055, 0.34);
  part(torso, uniform, 0, 1.37, -0.14, 0.09, 0.14, 0.39).rotation.x = -0.31;
  const cape = part(torso, uniform, 0, 0.3, -0.63, 0.46, 0.085, 0.67);
  for (const side of [-1, 1]) {
    part(torso, leather, side * 0.1, 0.94, 0.22, 0.023, 0.036, 0.025);
    part(torso, gold, side * 0.31, 0.56, 0, 0.16, 0.13, 0.2);
    part(torso, ivory, side * 0.32, 0.35, 0.25, 0.105, 0.115, 0.37).rotation.x = 0.64;
    part(torso, leather, side * 0.31, 0.15, 0.54, 0.1, 0.095, 0.14);
    part(group, ivory, side * 0.46, 0.88, 0.05, 0.43, 0.15, 0.19).rotation.z = -side * 0.44;
    part(group, leather, side * 0.8, 0.48, 0.08, 0.12, 0.33, 0.15);
    part(group, leather, side * 0.8, 0.2, 0.14, 0.12, 0.115, 0.24);
  }
  return {
    group,
    update(time, speed, lift) {
      torso.rotation.x = 0.08 + speed * 0.016 + lift * 0.34;
      cape.rotation.x = -0.35 + 0.09 * Math.sin(time * 9) + lift * 0.18;
    },
  };
}
