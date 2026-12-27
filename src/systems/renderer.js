import * as THREE from 'three';

const colors = {
  zenith: 0x75b4ea,
  lowSky: 0xb0ddf6,
  horizon: 0xffe2b0,
  belowHorizon: 0xf1bd95,
  sun: 0xffd9a3,
  skyLight: 0xbfdfff,
  groundLight: 0xa5c785,
  fill: 0xfff1d6,
};

export function createRenderer(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  // Three.js r188 replaces PCFSoftShadowMap with radius-controlled PCF filtering.
  renderer.shadowMap.type = THREE.PCFShadowMap;
  container.appendChild(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 240);
  function resize() {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    renderer.setDrawingBufferSize(width, height, Math.min(window.devicePixelRatio, 2));
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  resize();

  function dispose() {
    renderer.dispose();
    renderer.domElement.remove();
  }

  return { renderer, camera, resize, dispose };
}

function createSky(horizon) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    // Three.js blends fog after tone mapping. Keep its horizon color identical here.
    toneMapped: false,
    uniforms: {
      zenith: { value: new THREE.Color(colors.zenith) },
      lowSky: { value: new THREE.Color(colors.lowSky) },
      horizon: { value: horizon },
      belowHorizon: { value: new THREE.Color(colors.belowHorizon) },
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
  sky.frustumCulled = false;
  sky.renderOrder = 1;
  return sky;
}

export function createOutdoorScene() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(colors.horizon, 24, 130);
  scene.add(createSky(scene.fog.color));

  const sun = new THREE.DirectionalLight(colors.sun, 3.2);
  sun.position.set(84, 54, -48);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 1.5;
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.04;

  const shadowCamera = sun.shadow.camera;
  const extent = 64;
  shadowCamera.left = shadowCamera.bottom = -extent;
  shadowCamera.right = shadowCamera.top = extent;
  shadowCamera.near = 1;
  shadowCamera.far = 220;
  shadowCamera.updateProjectionMatrix();

  const hemisphere = new THREE.HemisphereLight(colors.skyLight, colors.groundLight, 1.65);
  const fill = new THREE.DirectionalLight(colors.fill, 0.45);
  fill.position.set(-3, 2, 4);
  scene.add(sun, sun.target, hemisphere, fill);
  return scene;
}
