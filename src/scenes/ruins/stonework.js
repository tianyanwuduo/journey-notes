import * as THREE from 'three';
import { paint } from '../interiors/textures.js';

// A unit-depth voussoir, centred on the arch's axis. The same blocks laid
// flat form the flagstones, so the opening in the floor is real geometry.
export function wedge(inner, outer, angle, flare = 0) {
  const geometry = new THREE.BoxGeometry(1, 1, 1, 4, 1, 1);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) * angle;
    const r = (p.getY(i) > 0 ? outer : inner) + flare * (0.5 - p.getZ(i));
    p.setXYZ(i, Math.sin(a) * r, Math.cos(a) * r, p.getZ(i));
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Bake the static masonry and fittings into a draw per shape, including tint.
export function createBatches(group) {
  const transform = new THREE.Object3D();
  const batches = [];
  function batch(name, geometry, material, cast = false) {
    const pieces = [];
    batches.push({ name, geometry, material, cast, pieces });
    return (color, x, y, z, w, h, d, yaw = 0, pitch = 0, roll = 0) => {
      transform.position.set(x, y, z);
      transform.scale.set(w, h, d);
      transform.rotation.set(pitch, yaw, roll, 'YXZ');
      transform.updateMatrix();
      pieces.push({ color, matrix: transform.matrix.clone() });
    };
  }
  function finish() {
    const tint = new THREE.Color();
    for (const { name, geometry, material, cast, pieces } of batches) {
      const mesh = new THREE.InstancedMesh(geometry, material, pieces.length);
      mesh.name = `ruins-${name}`;
      mesh.castShadow = cast;
      mesh.receiveShadow = material.isMeshToonMaterial;
      pieces.forEach(({ color, matrix }, i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, tint.set(color));
      });
      group.add(mesh);
    }
  }
  return { batch, finish };
}

// Chipped edges, hairline fractures and broad, uneven mineral stains. Keep
// the painted relief neutral so the fire and crystal light can tint it.
export function stoneTexture(random) {
  return paint(256, 256, ctx => {
    ctx.fillStyle = '#565960';
    ctx.fillRect(0, 0, 256, 256);
    for (const [color, inset] of [['#868891', 1], ['#f5f6ff', 3], ['#cbced3', 6]]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        ctx.lineTo(inset + 9, inset);
        for (let k = 1; k < 15; k++) ctx.lineTo(k * 16, inset + random() ** 6 * 6);
        ctx.lineTo(243 - inset, inset);
        ctx.translate(256, 0);
        ctx.rotate(Math.PI / 2);
      }
      ctx.fill();
    }
    for (let i = 0; i < 1100; i++) {
      ctx.fillStyle = i % 2 ? '#10131c13' : '#fffff917';
      ctx.beginPath();
      const r = i < 70 ? 6 + random() * 30 : random() * 2.5;
      ctx.ellipse(random() * 256, random() * 256, r, r * 0.56, -0.24, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#31303880';
    for (const x of [51, 210]) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x - 12, 18);
      ctx.lineTo(x - 9, 24);
      ctx.lineTo(x - 36, 55);
      ctx.stroke();
      ctx.translate(256, 256);
      ctx.rotate(Math.PI);
    }
  });
}
