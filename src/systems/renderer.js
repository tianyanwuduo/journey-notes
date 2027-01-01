import * as THREE from 'three';
import { applyPreset, LIGHTING_PRESETS } from './lightingPresets.js';

function createWebGLRenderer() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { antialias: true });
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  // ANGLE/SwiftShader can report an invalid framebuffer blit when resolving
  // the multisampled canvas. Context attributes are fixed at creation time.
  if (info && /SwiftShader/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) && gl.getContextAttributes().antialias) {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return new THREE.WebGLRenderer({ antialias: false });
  }
  return new THREE.WebGLRenderer({ canvas, antialias: true });
}

export function createRenderer(container) {
  const renderer = createWebGLRenderer();
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = LIGHTING_PRESETS.warmAfternoon.exposure;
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

export function createOutdoorScene(name = 'warmAfternoon', overrides = {}) {
  // Also accept the original createOutdoorScene({ zenith, sun, ... }) signature.
  if (typeof name === 'object') {
    overrides = name;
    name = 'warmAfternoon';
  }
  const scene = new THREE.Scene();
  applyPreset(scene, name, { duration: 0, overrides });
  return scene;
}
