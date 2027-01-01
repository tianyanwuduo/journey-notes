import * as THREE from 'three';

export function createSky(colors) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    // Three.js blends fog after tone mapping. Share its color at the horizon.
    toneMapped: false,
    uniforms: {
      zenith: { value: colors.zenith },
      lowSky: { value: colors.lowSky },
      horizon: { value: colors.fogColor },
      belowHorizon: { value: colors.belowHorizon },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDirection;

      void main() {
        vDirection = position;
        // Follow the camera's rotation only and project the sky onto the far plane.
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = clip.xyww;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 zenith;
      uniform vec3 lowSky;
      uniform vec3 horizon;
      uniform vec3 belowHorizon;
      varying vec3 vDirection;

      void main() {
        float y = normalize(vDirection).y;
        vec3 sky = mix(horizon, belowHorizon, smoothstep(0.0, 0.65, -y));
        sky = mix(sky, lowSky, smoothstep(0.0, 0.2, y));
        sky = mix(sky, zenith, smoothstep(0.08, 1.0, y));
        gl_FragColor = vec4(sky, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });

  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), material);
  sky.name = 'gradient-sky';
  sky.frustumCulled = false;
  sky.renderOrder = 1;
  return sky;
}
