import * as THREE from 'three';

// Horizontal offset per metre of height, shared with the shadow-casting sun.
export const SUN_DIRECTION = new THREE.Vector3(0.64, 1, 0.13);

// Ground centre, spread, canopy height and intensity. Slivers next to the
// broad cones give each opening in the canopy an irregular, broken edge.
const openings = [
  [0.5, 0.2, 2.75, 16, 0.27], [0.84, 0.45, 0.91, 16, 0.24], [-0.77, 0.14, 0.27, 16, 0.22],
  [2.58, -0.75, 0.48, 15, 0.26], [3.4, -1.1, 0.17, 15, 0.2],
  [-7.5, 2.1, 1.68, 14, 0.28], [-6.8, 2.25, 0.37, 14, 0.21], [-9, 2.3, 0.32, 14, 0.19],
  [6.9, 5.7, 1.48, 12, 0.28], [5.55, 5.45, 0.28, 12, 0.22],
  [-4.4, 8.15, 0.74, 14, 0.15], [-5.4, 8.7, 0.21, 14, 0.14],
  [6, -10.8, 2.1, 14, 0.24], [7, -10.6, 0.33, 14, 0.25], [-11, -7, 1.45, 16, 0.22],
  [3.65, 12, 1.17, 15, 0.2], [5.2, 11.7, 0.45, 15, 0.23],
];

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

function shafts(time, floor, sunlight) {
  const geometry = floor ? new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
    : new THREE.CylinderGeometry(0.42, 1, 1, 32, 1, true).translate(0, 0.5, 0);
  geometry.setAttribute('strength', new THREE.InstancedBufferAttribute(new Float32Array(openings.map(o => o[4])), 1));
  const material = new THREE.ShaderMaterial({
    ...additive,
    defines: floor ? { FOREST_FLOOR: 1 } : {},
    uniforms: { time, sunlight: { value: sunlight } },
    vertexShader: /* glsl */ `
      uniform float time;
      uniform vec3 sunlight;
      attribute float strength;
      varying vec2 radial;
      varying vec2 viewAcross;
      varying float intensity;
      varying float height;
      void main() {
        vec3 p = (instanceMatrix * vec4(position, 1.0)).xyz;
        float phase = instanceMatrix[3].z * 0.69;
        float wind = sin(time * 0.59 + phase) + 0.38 * sin(time * 1.23 + phase);
        height = position.y;
        // The tip stays anchored in the branches; the patch of light below
        // drifts in exactly the same wind as the open end of its cone.
        vec2 slope = sunlight.xz / sunlight.y;
        p.xz += p.y * slope + (1.0 - height) * vec2(0.22, 0.095) * wind;
        vec3 eye = cameraPosition - p;
        viewAcross = eye.xz - eye.y * slope;
        radial = position.xz;
        intensity = strength * (0.9 + 0.1 * sin(phase + time * 0.83));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 radial;
      varying vec2 viewAcross;
      varying float intensity;
      varying float height;
      void main() {
        float a = intensity;
        #ifdef FOREST_FLOOR
          float flecks = sin(radial.x * 17.0 + 2.0 * sin(radial.y * 9.0)) * sin(radial.y * 29.0);
          a *= (1.0 - smoothstep(0.12, 1.0, length(radial))) * (0.84 + 0.33 * flecks);
        #else
          // Fade the silhouette using the chord length through the shaft.
          float chord = max(0.0, dot(normalize(radial), normalize(viewAcross)));
          a *= chord * chord * (0.71 + height * 1.15);
          a *= smoothstep(0.0, 0.055, height) * (1.0 - smoothstep(0.76, 1.0, height));
          a *= smoothstep(0.65, 3.5, 1.0 / gl_FragCoord.w);
        #endif
        gl_FragColor = vec4(1.0, 0.81, 0.36, a);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, openings.length);
  mesh.name = floor ? 'forest-golden-pools' : 'forest-sunbeams';
  const matrix = new THREE.Matrix4();
  openings.forEach(([x, z, r, h], i) => {
    matrix.makeScale(r, h, r).setPosition(x, floor ? 0.014 : 0, z);
    mesh.setMatrixAt(i, matrix);
  });
  // Shear is applied on the GPU, outside the untransformed bounding sphere.
  mesh.frustumCulled = false;
  return mesh;
}

function particles(time, fireflies) {
  const count = fireflies ? 135 : 1800;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 16;
    positions[i * 3] = Math.cos(angle) * r;
    positions[i * 3 + 1] = fireflies ? 0.63 + Math.random() * 2.5 : Math.random() * 12;
    positions[i * 3 + 2] = Math.sin(angle) * r;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.ShaderMaterial({
    ...additive,
    defines: fireflies ? { FIREFLIES: 1 } : {},
    uniforms: { time, pixelScale: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float time;
      uniform float pixelScale;
      varying float brightness;
      void main() {
        vec3 p = position;
        float phase = p.x * 4.0 + p.z * 2.7;
        float t = time * (0.65 + 0.18 * sin(phase)) + phase;
        p.xz += vec2(sin(t * 0.8), cos(t * 0.67)) * 0.74;
        #ifdef FIREFLIES
          p.y += sin(t * 1.43) * 0.31 + cos(t * 0.5) * 0.17;
          brightness = 0.24 + 0.76 * smoothstep(-0.52, 0.9, sin(t * 2.2));
        #else
          p.y = mod(p.y + time * (0.11 + 0.06 * sin(phase)), 12.0);
          brightness = (0.4 + 0.24 * sin(t * 3.0)) * smoothstep(0.0, 1.2, p.y);
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        float d = max(gl_Position.w, 0.1);
        brightness *= smoothstep(0.6, 2.4, d) * (1.0 - smoothstep(15.0, 31.0, d));
        #ifdef FIREFLIES
          gl_PointSize = pixelScale * clamp(270.0 / d, 9.0, 59.0);
        #else
          gl_PointSize = pixelScale * clamp(39.0 / d, 1.6, 5.0);
        #endif
      }`,
    fragmentShader: /* glsl */ `
      varying float brightness;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        #ifdef FIREFLIES
          float glow = 0.56 * pow(max(0.0, 1.0 - r), 3.0) + 1.0 - smoothstep(0.06, 0.21, r);
          gl_FragColor = vec4(0.94, 1.0, 0.24, brightness * glow);
        #else
          gl_FragColor = vec4(1.0, 0.91, 0.58, brightness * (1.0 - smoothstep(0.17, 1.0, r)));
        #endif
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.name = fireflies ? 'forest-fireflies' : 'forest-dust';
  const size = new THREE.Vector2();
  points.onBeforeRender = renderer => {
    material.uniforms.pixelScale.value = THREE.MathUtils.clamp(renderer.getDrawingBufferSize(size).y / 720, 0.75, 2.5);
  };
  return points;
}

export function createSunbeams(sunlight = SUN_DIRECTION) {
  const group = new THREE.Group();
  group.name = 'forest-golden-light';
  const time = { value: 0 };
  group.add(shafts(time, false, sunlight), shafts(time, true, sunlight), particles(time, true), particles(time, false));
  return { group, update(dt) { time.value += dt; } };
}
