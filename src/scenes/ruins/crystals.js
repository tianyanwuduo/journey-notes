import * as THREE from 'three';
import { RUINS_CRYSTAL } from '../../data/ruinsObservations.js';
import { makeToonMaterial } from '../../systems/toon.js';
import { paint } from '../interiors/textures.js';
import { createBatches } from './stonework.js';

// Each prismatic face has its own bright edge and value, even in the shadow
// of an arch. The pointed termination catches almost pure white light.
function crystalMaterial() {
  const emissiveMap = paint(384, 128, ctx => {
    for (let i = 0; i < 6; i++) {
      const gradient = ctx.createLinearGradient(0, 0, 0, 128);
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(0.21, i % 2 ? '#defaff' : '#ffffff');
      gradient.addColorStop(0.23, ['#ffffff', '#69bddd', '#b4ebfa'][i % 3]);
      gradient.addColorStop(1, i % 2 ? '#225684' : '#85b1c4');
      ctx.fillStyle = gradient;
      ctx.fillRect(i * 64, 0, 64, 128);
      ctx.fillStyle = '#ffffffc0';
      ctx.fillRect(i * 64, 0, 3, 128);
    }
  });
  return makeToonMaterial({ color: 0x93daf3, emissive: 0xffffff, emissiveMap, rim: 0.26, rimColor: 0xd6faff });
}

function prism() {
  const geometry = new THREE.CylinderGeometry(1, 0.73, 1, 6, 2, true).toNonIndexed();
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const t = uv.getY(i);
    const y = t === 0.5 ? 0.77 : t;
    if (t === 1) position.setXYZ(i, 0.15, 1, -0.12);
    else position.setY(i, y);
    uv.setY(i, y);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function createCrystals(halo, obstacles) {
  const group = new THREE.Group();
  group.name = 'ruins-crystals';
  const { batch, finish } = createBatches(group);
  const crystal = crystalMaterial();
  const shard = batch('white-prisms', prism(), crystal, true);
  const rock = batch('geodes', new THREE.DodecahedronGeometry(), makeToonMaterial());
  const soft = { map: halo, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false };
  const glow = new THREE.SpriteMaterial({ ...soft, color: 0x71eaff });
  const pool = batch('crystal-pools', new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({ ...soft, opacity: 0.38 }));
  const clusters = [
    [RUINS_CRYSTAL.position.x, RUINS_CRYSTAL.position.z, 0.85], [4.75, 7.42, 0.73], [-7.99, -2.12, 1.34], [8.16, 1.52, 1.1],
    [-1.16, -8.52, 0.8], [1.66, -8.45, 1.1], [-10.95, 6.82, 0.86], [10.98, -7.1, 0.98],
    [-6.8, -14.3, 1.52], [7.93, -13.7, 1.16], [1.93, 15.66, 1.3], [-15.62, 2.2, 1.2], [15.72, -1.46, 1.1],
  ];
  for (const [x, z, s] of clusters) {
    const sprite = new THREE.Sprite(glow);
    sprite.position.set(x, 1.08 * s, z);
    sprite.scale.set(4.4 * s, 4.8 * s, 1);
    group.add(sprite);
    pool(0x40d9ff, x, 0.018, z, 5.6 * s, 5.6 * s, 1, 0, -Math.PI / 2);
    obstacles.push({ x, z, radius: 1.04 * s, height: 2.45 * s });
    for (let i = 0; i < 11; i++) {
      const a = x + i * 2.4, r = Math.sqrt(i / 10) * s;
      const px = x + Math.sin(a) * r * 0.53, pz = z + Math.cos(a) * r * 0.53;
      const h = (2.27 - Math.sqrt(i) * 0.49 + 0.15 * Math.cos(z + i * 7)) * s;
      const w = (0.22 + 0.045 * Math.sin(a)) * s;
      shard(0xffffff, px, 0.055, pz, w, h, w, a, 0.12 + 0.049 * i);
      rock(i % 2 ? 0x3d5164 : 0x657281, px, 0.03, pz, 0.42 * s, w, 0.44 * s, a, 0.18);
    }
  }
  finish();
  function update(time) {
    const pulse = Math.sin(time * 1.37);
    crystal.emissiveIntensity = 1.55 + 0.24 * pulse;
    glow.opacity = 0.29 + 0.071 * pulse;
  }
  return { group, update };
}
