import * as THREE from 'three';
import { makeToonMaterial } from '../../systems/toon.js';

// A single, non-repeating snow cover. In the wheel ruts the packed snow thins
// out enough to see the staggered courses of stone underneath.
export function createSnowRoad(width, length) {
  const w = 384, h = 1536;
  const data = new Uint8Array(w * h * 4);
  let seed = 1927;
  for (let row = 0; row < h; row++) {
    const z = length * (row / h - 0.5);
    const bend = 0.28 * Math.sin(z * 0.33) + 0.13 * Math.cos(z * 0.57);
    const course = row / 10;
    for (let col = 0; col < w; col++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const grain = (seed >>> 24) / 255 - 0.5;
      const x = width * (col / w - 0.5);
      const stone = col / 17 + (Math.floor(course) % 2) * 0.5;
      const edge = Math.max(Math.abs(stone % 1 - 0.5), Math.abs(course % 1 - 0.5));
      const joints = THREE.MathUtils.smoothstep(edge + grain * 0.06, 0.35, 0.5);
      const shade = Math.sin(Math.floor(stone) * 24 + Math.floor(course) * 57);
      const drift = Math.sin(3.7 * x + z) * Math.cos(2.3 * z - x) + grain * 0.5;
      const track = Math.abs(x - bend);
      const rut = 1 - THREE.MathUtils.smoothstep(Math.abs(track - 0.93) + drift * 0.065, 0.06, 0.23);
      const wear = (1 - THREE.MathUtils.smoothstep(track + drift, 0.9, 3.6)) * (0.49 + drift * 0.3);
      const depth = Math.min(1, wear + rut * 0.5) * (56 + 52 * joints + 21 * shade);
      const value = 230 + 9 * drift + 13 * grain - depth - 32 * THREE.MathUtils.smoothstep(Math.abs(x), 4, 7);
      const i = (row * w + col) * 4;
      data[i] = value - 10;
      data[i + 1] = value;
      data[i + 2] = Math.min(255, value + 15);
      data[i + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(data, w, h);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(width, length), makeToonMaterial({ map }));
  road.name = 'sharia-snow-road';
  road.rotation.x = -Math.PI / 2;
  road.receiveShadow = true;
  return road;
}

export function createSnowfall(width, length) {
  const count = 3500;
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  const geometry = new THREE.BufferGeometry();
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * width;
    positions[i * 3 + 1] = Math.random() * 16;
    positions[i * 3 + 2] = (Math.random() - 0.5) * length;
    speeds[i] = 0.55 + Math.random() * 0.9;
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('speed', new THREE.BufferAttribute(speeds, 1));
  // Animate in world space, so turning or walking through the flakes gives
  // parallax. Only the scene clock changes; no buffer uploads between frames.
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, pixelScale: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float time;
      uniform float pixelScale;
      attribute float speed;
      varying float opacity;
      void main() {
        vec3 p = position;
        p.y = mod(p.y - time * speed, 16.0);
        p.x += 0.62 * sin(time * 0.75 + position.z) + 0.55 * sin(time * 0.51 + p.y * 0.4);
        p.z += 0.35 * sin(time * speed + position.x);
        vec4 eye = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * eye;
        float d = -eye.z;
        gl_PointSize = pixelScale * clamp(43.0 * speed / max(d, 0.1), 1.8, 13.0);
        opacity = smoothstep(0.35, 2.0, d) * (1.0 - smoothstep(14.0, 36.0, d));
      }
    `,
    fragmentShader: /* glsl */ `
      varying float opacity;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(0.90, 0.95, 1.0, opacity * (1.0 - smoothstep(0.08, 0.5, r)));
        #include <colorspace_fragment>
      }
    `,
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'sharia-snowfall';
  points.renderOrder = 3;
  const size = new THREE.Vector2();
  points.onBeforeRender = renderer => {
    material.uniforms.pixelScale.value = THREE.MathUtils.clamp(renderer.getDrawingBufferSize(size).y / 720, 0.75, 2.5);
  };
  return { points, update(dt) { material.uniforms.time.value += dt; } };
}
