import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Call once, before the first render, within a single rigid assembly. The root
// can move or be hidden, but the selected parts must stay fixed relative to it.
export function batchStaticParts(root, include = () => true) {
  const batches = new Map();
  root.traverseVisible(part => {
    if (!part.isMesh || part.isInstancedMesh || part.isSkinnedMesh || part.children.length ||
        Array.isArray(part.material) || part.material.transparent || !include(part)) return;
    const key = [part.material.id, part.geometry.type, part.castShadow, part.receiveShadow,
      part.layers.mask, part.renderOrder].join(':');
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(part);
  });

  root.updateWorldMatrix(true, true);
  const inverse = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const local = new THREE.Matrix4();
  for (const parts of batches.values()) {
    if (parts.length < 2) continue;
    const first = parts[0];
    let batch;
    if (parts.every(part => part.geometry === first.geometry)) {
      batch = new THREE.InstancedMesh(first.geometry, first.material, parts.length);
      parts.forEach((part, i) => batch.setMatrixAt(i, local.multiplyMatrices(inverse, part.matrixWorld)));
    } else {
      // Differently sized primitives (e.g. column bases and capitals) already
      // have distinct vertex data. Bake copies, never mutate a shared geometry.
      const geometry = mergeGeometries(parts.map(part => new THREE.BufferGeometry()
        .copy(part.geometry).applyMatrix4(local.multiplyMatrices(inverse, part.matrixWorld))));
      if (!geometry) continue;
      batch = new THREE.Mesh(geometry, first.material);
    }
    batch.name = `${root.name}-${first.name || first.geometry.type}-batch`;
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    batch.layers.mask = first.layers.mask;
    batch.renderOrder = first.renderOrder;
    for (const part of parts) part.removeFromParent();
    root.add(batch);
  }
}
