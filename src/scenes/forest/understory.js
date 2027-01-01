import * as THREE from 'three';
import { makeToonMaterial } from '../../systems/toon.js';

const TAU = Math.PI * 2;

// The forest is static apart from the light and airborne particles. Batch by
// silhouette so hundreds of plants share one geometry and one draw call.
export function instances(group, name, geometry, material) {
  const parts = [], part = new THREE.Object3D();
  function add(color, x, y, z, w, h, d, yaw = 0, roll = 0) {
    part.position.set(x, y, z);
    part.scale.set(w, h, d);
    part.rotation.set(0, yaw, roll);
    part.updateMatrix();
    parts.push({ matrix: part.matrix.clone(), color });
  }
  function finish(castShadow = true) {
    const mesh = new THREE.InstancedMesh(geometry, material, parts.length);
    mesh.name = `forest-${name}`;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    const tint = new THREE.Color();
    parts.forEach(({ matrix, color }, index) => {
      mesh.setMatrixAt(index, matrix);
      mesh.setColorAt(index, tint.set(color));
    });
    group.add(mesh);
  }
  return { add, finish };
}

function mossFloor(random, obstacles) {
  const size = 768, width = 64;
  const pixels = new Uint8Array(size * size * 4);
  const values = Float32Array.from({ length: 256 * 256 }, random);
  const sample = (x, z) => values[(x & 255) + (z & 255) * 256];
  function noise(x, z) {
    const i = Math.floor(x), j = Math.floor(z);
    const a = THREE.MathUtils.lerp(sample(i, j), sample(i + 1, j), x - i);
    const b = THREE.MathUtils.lerp(sample(i, j + 1), sample(i + 1, j + 1), x - i);
    return THREE.MathUtils.lerp(a, b, z - j);
  }
  // Bake the deep green fringe and soft contact shade under the spreading
  // roots. The same coordinates are used for the tree geometry and walking.
  const shade = new Float32Array(size * size);
  for (const { x, z, radius } of obstacles) {
    const cx = (x / width + 0.5) * size, cy = (0.5 - z / width) * size;
    const r = (radius * 1.6 + 0.9) * size / width;
    for (let j = Math.floor(cy - r); j <= cy + r; j++) {
      for (let i = Math.floor(cx - r); i <= cx + r; i++) {
        const d = ((i - cx) ** 2 + (j - cy) ** 2) / (r * r);
        shade[j * size + i] = Math.max(shade[j * size + i], 1 - d);
      }
    }
  }
  for (let j = 0; j < size; j++) {
    const z = (0.5 - j / size) * width;
    for (let i = 0; i < size; i++) {
      const x = (i / size - 0.5) * width, k = j * size + i;
      const patch = noise(x * 0.35, z * 0.35), fleck = noise(x * 2.6, z * 3.7);
      const edge = Math.sqrt(x * x + z * z) + patch * 3;
      const open = 1 - THREE.MathUtils.smoothstep(edge, 6, 18);
      const dapples = THREE.MathUtils.smoothstep(fleck + noise(x, z) * 0.78, 1.22, 1.47);
      const light = (0.43 + 0.57 * open) * (0.69 + patch * 0.44 + fleck * 0.21 + (random() - 0.5) * 0.16);
      const value = (light + 0.27 * dapples) * (1 - 0.55 * shade[k]);
      pixels[k * 4] = (58 + 64 * open + 23 * dapples) * value;
      pixels[k * 4 + 1] = (131 + 24 * open) * value;
      pixels[k * 4 + 2] = (135 - 65 * open) * value;
      pixels[k * 4 + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(width, width), makeToonMaterial({ map }));
  ground.name = 'forest-moss-floor';
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  return ground;
}

// Each frond arches out from a shared centre. Pairs of pointed leaflets get
// smaller and lighter along the rachis, keeping the silhouette at eye level.
function plantGeometry(fern) {
  const positions = [], colors = [];
  for (let i = 0; i < (fern ? 9 : 6); i++) {
    const a = 2.4 * i, sin = Math.sin(a), cos = Math.cos(a);
    const spread = 0.57 + 0.44 * Math.sin(i * 5.1);
    function point(t, lateral) {
      const r = spread * t;
      const y = t * (1.75 - t * (0.64 + 0.76 * spread));
      positions.push(r * sin + lateral * cos, y, r * cos - lateral * sin);
      colors.push(0.24 + t * 0.95, 0.36 + t * 0.73, 0.42 + t * 0.46);
    }
    if (!fern) {
      point(0, -0.11); point(0, 0.11); point(1, 0);
      continue;
    }
    for (let j = 0; j < 8; j++) {
      const t = j / 8;
      point(t, -0.019); point(t, 0.019); point(t + 0.15, 0);
      if (j === 0) continue;
      for (const side of [-1, 1]) {
        const w = side * 0.175 * Math.sin(0.6 + t * 2.37);
        point(t, 0); point(t + 0.07, w * 0.72); point(t + 0.16, w);
        point(t, 0); point(t + 0.16, w); point(t + 0.12, 0);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function mushrooms(group, random) {
  const stem = instances(group, 'mushroom-stems', new THREE.CylinderGeometry(0.12, 0.21, 1, 7),
    makeToonMaterial({ color: 0xb2e4c7, emissive: 0x347b68, emissiveIntensity: 0.45 }));
  const profile = [[0,0], [0.79,0.045], [1,0.15], [0.93,0.34], [0.64,0.62], [0.34,0.74], [0,0.78]];
  const cap = instances(group, 'glowing-mushrooms', new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 12),
    makeToonMaterial({ emissive: 0x0dc0ab, emissiveIntensity: 0.72 }));
  const spot = instances(group, 'mushroom-spots', new THREE.IcosahedronGeometry(1),
    new THREE.MeshBasicMaterial({ toneMapped: false }));
  const lights = [];
  function cluster(x, z, scale) {
    for (let i = 0; i < 5; i++) {
      const w = scale * (i ? 0.1 + random() * 0.14 : 0.33);
      const h = w * (1.1 + random() * 0.85);
      const px = x + Math.cos(i * 2.4) * (i ? 0.35 + i * 0.13 : 0);
      const pz = z + Math.sin(i * 2.4) * (i ? 0.35 + i * 0.13 : 0);
      stem.add(0xffffff, px, h / 2, pz, w, h, w);
      cap.add(0x36d6c0, px, h, pz, w, w, w);
      lights.push(px, h + 0.27 * w, pz);
      for (let j = 0; j < 6; j++) {
        const a = j * TAU / 6;
        spot.add(0xfffbd1, px + Math.cos(a) * w * 0.78, h + 0.47 * w, pz + Math.sin(a) * w * 0.78,
          w * 0.12, w * 0.12, w * 0.12);
      }
    }
  }
  for (const [x, z, s] of [[-3.5,9.45,1.23], [3.1,10.3,0.92], [5.7,1.6,1], [-6,1.2,1.26],
    [-1.2,-2.4,0.94], [2.8,-3.2,1.23], [-10.3,-3,1.5], [10,-7,0.84], [7.6,7,0.74]]) cluster(x, z, s);
  for (let i = 0; i < 19; i++) {
    const a = (i + 0.5) * TAU / 19, r = 12 + random() * 4;
    cluster(Math.sin(a) * r, Math.cos(a) * r, 0.65 + random() * 0.7);
  }
  stem.finish(); cap.finish(); spot.finish(false);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(lights, 3));
  const glow = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(700.0 / max(gl_Position.w, 0.1), 3.0, 175.0);
      }`,
    fragmentShader: /* glsl */ `
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(0.13, 1.0, 0.79, 0.46 * pow(max(0.0, 1.0 - r), 2.0));
      }`,
  }));
  glow.name = 'forest-mushroom-halos';
  group.add(glow);
}

export function createUnderstory(group, random, obstacles) {
  group.add(mossFloor(random, obstacles));
  const plant = makeToonMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const fern = instances(group, 'ferns', plantGeometry(true), plant);
  const tuft = instances(group, 'grass', plantGeometry(false), plant);
  const stone = instances(group, 'mossy-stones', new THREE.DodecahedronGeometry(), makeToonMaterial());
  const petal = instances(group, 'fallen-leaves', new THREE.OctahedronGeometry(), makeToonMaterial());
  for (let i = 0; i < 470; i++) {
    const a = i * 2.4, r = 15.5 + random() * 10;
    const w = 0.34 + random() * 1.9;
    const x = Math.sin(a) * (r + w), z = Math.cos(a) * (r + w);
    stone.add(i % 3 ? 0x416344 : 0x394c40, x, -0.18, z, w, w * 0.63, w, a);
    if (w > 1 && r < 24.5) obstacles.push({ x, z, radius: w, height: w * 0.63 - 0.18 });
  }
  for (let i = 0; i < 8300; i++) {
    const a = random() * TAU, r = Math.sqrt(random()) * 17;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    const clearing = THREE.MathUtils.smoothstep(r, 4, 13);
    const w = (0.08 + random() * 0.23) * (0.62 + clearing * 1.16);
    tuft.add(i % 3 ? 0x81ac44 : 0x4e8e40, x, 0, z, w, w, w, a);
    if (i % 6 === 0) petal.add([0xdba64d, 0xffda70, 0x9ab847][i / 6 % 3], x, 0.021, z, w * 0.49, 0.023, w * 0.22, a);
  }
  for (let i = 0; i < 148; i++) {
    const a = i * 2.4, r = 6 + random() * 11;
    const s = 0.5 + random() * 0.97;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (z > 0 && Math.abs(x) < 2.9) continue;
    fern.add(i % 3 ? 0x91be3c : 0x4ca35b, x, 0, z, s, s, s, a);
  }
  for (const [x, z, s] of [[3.95,10,1.48], [-3.1,10.85,1.23], [-4.6,8.9,1.4], [3.75,8.7,1.14],
    [-5.6,0,1.5], [3.8,-2,1.21], [-1.7,-1.7,0.87]]) fern.add(0x8ebf3f, x, 0, z, s, s, s, x);
  fern.finish(); tuft.finish(false); stone.finish(); petal.finish(false);
  mushrooms(group, random);
}
