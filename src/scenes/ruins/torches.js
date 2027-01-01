import * as THREE from 'three';
import { makeToonMaterial } from '../../systems/toon.js';
import { createBatches } from './stonework.js';

const fireHeight = 2.67;
const gold = 0xffc74c, brass = 0xc7822d, patina = 0x544136;

function addPillars(group, sites) {
  const { batch, finish } = createBatches(group);
  const metal = makeToonMaterial({ emissive: 0x532506, rim: 0.16, rimColor: 0xffb83d });
  const drum = batch('torch-columns', new THREE.CylinderGeometry(1, 1, 1, 8), metal, true);
  const bowl = batch('fire-bowls', new THREE.CylinderGeometry(1, 0.46, 1, 8), metal, true);
  const spike = batch('braziers', new THREE.OctahedronGeometry(), metal);
  const filigree = batch('torch-filigree', new THREE.BoxGeometry(), metal);
  const inset = batch('torch-inlays', new THREE.OctahedronGeometry(), new THREE.MeshBasicMaterial({ toneMapped: false }));
  for (const { x, z } of sites) {
    for (const [y, r, h, color] of [
      [0.1, 0.62, 0.2, patina], [0.23, 0.55, 0.07, gold], [0.36, 0.45, 0.19, brass],
      [0.52, 0.37, 0.15, gold], [1.32, 0.26, 1.53, patina], [2.04, 0.33, 0.1, gold],
      [2.17, 0.28, 0.19, brass], [2.3, 0.36, 0.08, gold], [2.61, 0.57, 0.1, gold],
    ]) drum(color, x, y, z, r, h, r);
    bowl(brass, x, 2.43, z, 0.54, 0.32, 0.54);
    for (let j = 0; j < 8; j++) {
      const a = j * Math.PI / 4, dx = Math.sin(a), dz = Math.cos(a);
      filigree(gold, x + dx * 0.26, 1.32, z + dz * 0.26, 0.075, 1.44, 0.08, a);
      spike(gold, x + dx * 0.51, 2.66, z + dz * 0.51, 0.13, j % 2 ? 0.25 : 0.4, 0.12, a, 0.27);
      if (j % 2 === 0) {
        spike(brass, x + dx * 0.31, 1.52, z + dz * 0.31, 0.19, 0.43, 0.09, a);
        inset(0xffe979, x + dx * 0.38, 1.52, z + dz * 0.38, 0.087, 0.25, 0.06, a);
      }
    }
  }
  finish();
}

function flameGeometry() {
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const p = geometry.attributes.position;
  const colors = [], color = new THREE.Color();
  const tip = new THREE.Color(0xff5010);
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) + 1) * 0.5;
    const width = 1.29 - t * 1.18;
    p.setXYZ(i, p.getX(i) * width + Math.sin(t * 7) * t * 0.42, t, p.getZ(i) * width);
    color.setHex(0xffffb1).lerp(tip, t ** 0.68);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

export function createTorches(halo, obstacles) {
  const group = new THREE.Group();
  group.name = 'ruins-torches';
  const sites = [];
  for (const x of [-5.85, 5.85]) for (const z of [-5.55, 5.55]) {
    const light = new THREE.PointLight(0xff9c32, 23, 8.8, 1.8);
    light.name = 'ruins-firelight';
    light.position.set(x, fireHeight + 0.44, z);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: halo, color: 0xff8117, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, toneMapped: false,
    }));
    glow.scale.set(3.84, 4.32, 1);
    glow.position.copy(light.position);
    group.add(light, glow);
    sites.push({ x, z, light, glow, flicker: 1 });
    obstacles.push({ x, z, radius: 0.62, height: fireHeight + 1.44 });
  }
  addPillars(group, sites);
  const fire = new THREE.InstancedMesh(flameGeometry(),
    new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), sites.length * 7);
  const sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(),
    new THREE.MeshBasicMaterial({ color: 0xffdb65, toneMapped: false }), sites.length * 26);
  fire.name = 'ruins-flames';
  sparks.name = 'ruins-embers';
  group.add(fire, sparks);
  const part = new THREE.Object3D();
  let strength = 1;
  function illuminate({ light, glow, flicker }) {
    light.intensity = 23 * flicker * strength;
    glow.material.opacity = 0.48 * flicker * strength;
  }
  function setDusk(dusk) {
    strength = 1 + dusk * 0.38;
    sites.forEach(illuminate);
  }
  function update(time) {
    let flame = 0, ember = 0;
    for (const site of sites) {
      const { x, z } = site;
      const phase = x + z * 0.35;
      const flicker = 1 + 0.1 * Math.sin(time * 9 + phase) + 0.06 * Math.sin(time * 17.2 - phase);
      site.flicker = flicker;
      illuminate(site);
      for (let i = 0; i < 7; i++) {
        const a = i * Math.PI / 3 + phase, r = i ? 0.235 : 0;
        const w = i ? 0.165 : 0.37;
        const h = (i ? 0.71 : 1.26) * flicker + 0.18 * Math.sin(time * 11 + i * 4 + phase);
        part.position.set(x + Math.sin(a) * r, fireHeight - 0.11, z + Math.cos(a) * r);
        part.rotation.set(0.14 * Math.cos(a + time * 6), a, 0.13 * Math.sin(time * 7 + a));
        part.scale.set(w, h, w);
        part.updateMatrix();
        fire.setMatrixAt(flame++, part.matrix);
      }
      for (let i = 0; i < 26; i++) {
        const t = (time * (0.52 + (i % 5) * 0.089) + i * 0.618 + phase + 9) % 1;
        const a = i * 2.4 + 2 * t, r = 0.12 + t * (0.47 + Math.cos(i) * 0.25);
        const size = Math.sin(t * Math.PI) * 0.028;
        part.position.set(x + Math.sin(a) * r, fireHeight + t * 2.14, z + Math.cos(a) * r);
        part.scale.set(size, size * 2.64, size);
        part.updateMatrix();
        sparks.setMatrixAt(ember++, part.matrix);
      }
    }
    fire.instanceMatrix.needsUpdate = sparks.instanceMatrix.needsUpdate = true;
  }
  return { group, update, setDusk };
}
