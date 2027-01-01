import * as THREE from 'three';
import { makeToonMaterial } from '../systems/toon.js';
import { createVillager } from './villager.js';

// A travelling botanist. Keep the shared villager's walking rig and add the
// folded cloak, hair and facial details to its existing breathing joints.
export function createForestCompanion() {
  const skin = 0xf4b688, auburn = 0x773929;
  const traveller = createVillager({
    height: 1.7,
    palette: { skin, hair: auburn, shirt: 0xf0d6ab, vest: 0x52736e, bottom: 0x394354, shoes: 0x553629, bodyScale: 0.91 },
  });
  const { group } = traveller;
  group.name = 'forest-companion';
  const head = group.getObjectByName('villager-head');
  const torso = group.getObjectByName('villager-torso');
  const eyes = [-1, 1].map(side => head.getObjectByName(`villager-eye-${side}`));
  const round = new THREE.SphereGeometry(1, 12, 9);
  const hair = makeToonMaterial({ color: auburn, rim: 0.15 });
  const gold = makeToonMaterial({ color: 0xffca69, rim: 0.21 });
  const warm = makeToonMaterial({ color: skin });
  const cloth = makeToonMaterial({ color: 0x7771a2, rim: 0.12, side: THREE.DoubleSide });
  const trim = makeToonMaterial({ color: 0xffdfa3, side: THREE.DoubleSide });
  function part(parent, geometry, material, x, y, z, w = 1, h = 1, d = 1) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  part(head, round, hair, 0, 0.31, -0.044, 0.265, 0.19, 0.254);
  part(head, round, hair, -0.03, 0.41, -0.235, 0.155, 0.16, 0.154);
  part(head, round, gold, -0.03, 0.388, -0.198, 0.172, 0.024, 0.15);
  for (const side of [-1, 1]) {
    part(head, round, warm, side * 0.226, 0.17, 0, 0.049, 0.064, 0.035);
    part(head, round, gold, side * 0.242, 0.106, 0.026, 0.022, 0.035, 0.021);
    part(head, round, hair, side * 0.198, 0.257, 0.101, 0.061, 0.16, 0.075).rotation.z = side * 0.28;
    part(head, round, hair, side * 0.082, 0.357, 0.151, 0.146, 0.075, 0.082).rotation.z = -side * 0.42;
    part(head, round, hair, side * 0.094, 0.258, 0.226, 0.04, 0.008, 0.01).rotation.z = -side * 0.12;
  }
  const smile = new THREE.TorusGeometry(0.058, 0.007, 5, 16, 1.48);
  part(head, smile, makeToonMaterial({ color: 0x8e4235 }), 0, 0.162, 0.231).rotation.z = -Math.PI / 2 - 0.74;
  // Leave the front open. The two edges fall in folds around a brass clasp.
  const mantle = new THREE.Group();
  mantle.name = 'forest-traveller-cloak';
  torso.add(mantle);
  function fold(profile, material) {
    const shape = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 36, 0.39, Math.PI * 2 - 0.78);
    const vertices = shape.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i), z = vertices.getZ(i);
      const pleat = 1 + 0.055 * Math.cos(9 * Math.atan2(x, z));
      vertices.setXYZ(i, x * pleat, vertices.getY(i) + 0.18 * z, z * pleat);
    }
    shape.computeVertexNormals();
    part(mantle, shape, material, 0, 0, -0.04);
  }
  fold([[0.52, -0.42], [0.47, 0.05], [0.437, 0.32], [0.345, 0.46], [0.19, 0.55]], cloth);
  fold([[0.525, -0.441], [0.521, -0.398]], trim);
  part(torso, round, cloth, 0, 0.49, 0, 0.35, 0.097, 0.332);
  part(torso, round, gold, 0, 0.45, 0.341, 0.059, 0.078, 0.032);
  part(torso, round, makeToonMaterial({ color: 0x36a692 }), 0, 0.45, 0.366, 0.036, 0.049, 0.02);

  let time = 0, attention = 0;
  function update(dt, talking) {
    traveller.update(dt);
    time += dt;
    attention = THREE.MathUtils.damp(attention, talking ? 1 : 0, 5, dt);
    head.rotation.y *= 1 - attention * 0.9;
    head.rotation.x = attention * (0.045 + 0.055 * Math.sin(time * 2.2));
    mantle.rotation.x = 0.02 + 0.02 * Math.sin(time * 1.5);
    for (const eye of eyes) eye.scale.y = 1.15 - 1.02 * Math.max(0, Math.cos(time * 1.6)) ** 180;
  }
  return { group, update };
}
