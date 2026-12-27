import * as THREE from 'three';
import { makeToonMaterial } from '../systems/toon.js';

// A level test field until the village terrain supplies its own walkable area.
export function createPreviewField(radius) {
  const field = new THREE.Group();
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(radius + 140, 96),
    makeToonMaterial({ color: 0x90ba72 }),
  );
  const path = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.6, radius + 0.6, 160),
    makeToonMaterial({ color: 0xd7b879 }),
  );
  ground.rotation.x = path.rotation.x = -Math.PI / 2;
  ground.receiveShadow = path.receiveShadow = true;
  path.position.y = 0.008;

  // A single instanced draw gives the player visible motion cues while travelling.
  const tuft = new THREE.BufferGeometry();
  tuft.setAttribute('position', new THREE.Float32BufferAttribute([
    -0.055, 0, 0, 0, 0, 0, -0.115, 0.11, 0,
    -0.023, 0, 0, 0.026, 0, 0, 0.012, 0.17, 0,
    0, 0, 0, 0.046, 0, 0, 0.1, 0.08, 0,
  ], 3));
  tuft.computeVertexNormals();
  const grass = new THREE.InstancedMesh(tuft,
    makeToonMaterial({ color: 0x659756, side: THREE.DoubleSide }), Math.ceil(radius ** 2 * 2));
  const placement = new THREE.Object3D();
  for (let i = 0; i < grass.count; i++) {
    const r = Math.sqrt(Math.random()) * (radius - 0.7);
    const angle = Math.random() * Math.PI * 2;
    placement.position.set(Math.sin(angle) * r, 0, Math.cos(angle) * r);
    placement.rotation.y = Math.random() * Math.PI;
    placement.scale.setScalar(0.45 + Math.random() * 0.7);
    placement.updateMatrix();
    grass.setMatrixAt(i, placement.matrix);
  }
  field.add(ground, path, grass);
  return field;
}
