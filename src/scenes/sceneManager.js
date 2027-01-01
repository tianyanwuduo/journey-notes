import { captureOutdoorLighting, fadeFromOutdoorLighting } from '../systems/lightingPresets.js';
import { toonGradient } from '../systems/toon.js';

const factories = new Map();
let current = null;
let transitioning = false;
let queue = Promise.resolve();
let curtain = null;
let closing = false;

/** A factory returns a THREE.Scene or a scene with optional gameplay and lifecycle hooks. */
export function registerScene(id, factory) {
  if (!id || typeof factory !== 'function') throw new TypeError('Expected a scene id and factory');
  factories.set(id, factory);
}

export function getCurrent() {
  return current;
}

export function isTransitioning() {
  return transitioning;
}

function disposeResources(scene) {
  const resources = new Set();
  function collectTexture(texture) {
    if (Array.isArray(texture)) return texture.forEach(collectTexture);
    if (texture?.isTexture && texture !== toonGradient) resources.add(texture);
  }
  function collectMaterial(material) {
    if (!material || resources.has(material)) return;
    resources.add(material);
    for (const value of Object.values(material)) collectTexture(value);
    for (const uniform of Object.values(material.uniforms ?? {})) collectTexture(uniform.value);
  }

  collectTexture(scene.background);
  collectTexture(scene.environment);
  collectMaterial(scene.overrideMaterial);
  scene.traverse((node) => {
    if (node.geometry) resources.add(node.geometry);
    if (Array.isArray(node.material)) node.material.forEach(collectMaterial);
    else collectMaterial(node.material);
    collectMaterial(node.customDepthMaterial);
    collectMaterial(node.customDistanceMaterial);
    // Instance buffers and light shadow targets have their own lifecycles.
    if (node.isInstancedMesh || node.isLight) node.dispose?.();
  });
  for (const resource of resources) resource.dispose();
  scene.clear();
}

async function unloadCurrent() {
  const previous = current;
  current = null;
  if (!previous) return;
  try {
    await previous.dispose?.();
  } finally {
    disposeResources(previous.scene);
  }
}

export async function disposeSceneManager() {
  closing = true;
  factories.clear();
  // A hidden document may never advance another fade animation.
  curtain?.getAnimations().forEach((animation) => animation.finish());
  try {
    await queue;
    await unloadCurrent();
  } finally {
    toonGradient.dispose();
    closing = false;
  }
}

// Serialize requests so an async factory cannot install a scene over a newer one.
function transition(fadeMs, change) {
  const next = queue.then(async () => {
    if (closing) return;
    transitioning = true;
    try {
      if (fadeMs > 0 && typeof document !== 'undefined') {
        curtain = document.createElement('div');
        curtain.className = 'scene-fade';
        document.body.appendChild(curtain);
        await curtain.animate({ opacity: [0, 1] }, fadeMs).finished;
      }
      if (closing) return;
      const result = await change();
      if (curtain && !closing) await curtain.animate({ opacity: [1, 0] }, fadeMs).finished;
      return result;
    } finally {
      curtain?.remove();
      curtain = null;
      transitioning = false;
    }
  });
  // Propagate errors to the caller, but keep the queue usable.
  queue = next.then(() => {}, () => {});
  return next;
}

/** params travels with this queued transition, even after the previous scene is disposed. */
export async function switchScene(id, { fadeMs = 250, params } = {}) {
  const factory = factories.get(id);
  if (!factory) throw new Error(`Unknown scene: ${id}`);
  return transition(fadeMs, async () => {
    const lighting = fadeMs > 0 ? captureOutdoorLighting(current?.scene) : null;
    await unloadCurrent();
    if (closing) return;
    const instance = await factory(params);
    const entry = instance?.isScene ? { scene: instance } : instance;
    if (!entry?.scene?.isScene) throw new TypeError(`Invalid scene: ${id}`);
    if (lighting && !entry.fixedLighting) fadeFromOutdoorLighting(entry.scene, lighting);
    current = { ...entry, id };
    return current;
  });
}

// The scene handler can await switchScene itself without nesting queued fades.
export async function requestInterior(enter, doorId) {
  if (current?.onInterior) return current.onInterior(enter, doorId);
  return transition(250, () => {});
}

/** Reserved station-level hook; a city scene can expose requestCityMap later. */
export async function requestCityMap(stationId) {
  if (current?.requestCityMap) return current.requestCityMap(stationId);
  return false;
}
