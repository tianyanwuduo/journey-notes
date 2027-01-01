import * as THREE from 'three';
import { createSky } from './sky.js';

const transitionSeconds = 2;
const rigs = new WeakMap();
const localLights = new WeakMap();

// The three sky stops are zenith, low sky and the fog-colored horizon. The
// underside is only visible when looking down past the edge of the terrain.
function preset(zh, en, values) {
  return Object.freeze({
    label: Object.freeze({ zh, en }),
    ...values,
    sunDirection: Object.freeze(values.sunDirection), // From the ground towards the light.
  });
}

export const LIGHTING_PRESETS = Object.freeze({
  morning: preset('清晨', 'Morning', {
    zenith: 0x639eda, lowSky: 0xa3dbe9, fogColor: 0xffe6cc, belowHorizon: 0xd6c2b9,
    fogDensity: 0.0118, sunDirection: [-68, 41, -76], sun: 0xffe0b7, sunIntensity: 2.75,
    skyLight: 0xb5deff, groundLight: 0x88b4b1, hemisphereIntensity: 1.55,
    ambient: 0xd9eeff, ambientIntensity: 0.19, fill: 0xfff0df, fillIntensity: 0.4,
    exposure: 1.12, shadowRadius: 2.1, dusk: 0,
  }),
  warmAfternoon: preset('暖午后', 'Warm Afternoon', {
    zenith: 0x75b4ea, lowSky: 0xb0ddf6, fogColor: 0xffe2b0, belowHorizon: 0xf1bd95,
    fogDensity: 0.0095, sunDirection: [84, 54, -48], sun: 0xffd9a3, sunIntensity: 3.2,
    skyLight: 0xbfdfff, groundLight: 0xa5c785, hemisphereIntensity: 1.5,
    ambient: 0xcfe4ca, ambientIntensity: 0.13, fill: 0xfff1d6, fillIntensity: 0.45,
    exposure: 1.08, shadowRadius: 1.5, dusk: 0,
  }),
  sunset: preset('黄昏', 'Sunset', {
    zenith: 0x1d2b54, lowSky: 0x615678, fogColor: 0xf0a477, belowHorizon: 0x70445e,
    fogDensity: 0.0108, sunDirection: [90, 33, -54], sun: 0xffb36b, sunIntensity: 3.05,
    skyLight: 0x9583b6, groundLight: 0x86665d, hemisphereIntensity: 1.42,
    ambient: 0xe7b6b1, ambientIntensity: 0.2, fill: 0xffc48c, fillIntensity: 0.76,
    exposure: 1.02, shadowRadius: 2.5, dusk: 0.85,
  }),
  snowTwilight: preset('雪暮', 'Snow Twilight', {
    zenith: 0x091435, lowSky: 0x253e7c, fogColor: 0xa0b1e1, belowHorizon: 0x7887bd,
    fogDensity: 0.0155, sunDirection: [-46, 59, -82], sun: 0x8ca7e3, sunIntensity: 2.95,
    skyLight: 0xa1c2ff, groundLight: 0x69678e, hemisphereIntensity: 1.48,
    ambient: 0xabc8ff, ambientIntensity: 0.23, fill: 0xdeb9ba, fillIntensity: 0.48,
    exposure: 1.04, shadowRadius: 3.2, dusk: 1,
  }),
});

const colorKeys = ['zenith', 'lowSky', 'fogColor', 'belowHorizon', 'sun', 'skyLight', 'groundLight', 'ambient', 'fill'];
const scalarKeys = ['fogDensity', 'sunIntensity', 'hemisphereIntensity', 'ambientIntensity', 'fillIntensity', 'exposure', 'shadowRadius', 'dusk'];

function resolveName(name) {
  if (Object.hasOwn(LIGHTING_PRESETS, name)) return name;
  for (const [id, { label }] of Object.entries(LIGHTING_PRESETS)) {
    if (name === label.en || name === label.zh) return id;
  }
  throw new RangeError(`Unknown lighting preset: ${name}`);
}

function makeTarget(id, overrides = {}) {
  const values = { ...LIGHTING_PRESETS[id], ...overrides };
  // Legacy outdoor palettes called the shared sky/fog color 'horizon'.
  values.fogColor = overrides.fogColor ?? overrides.horizon ?? values.fogColor;
  for (const key of colorKeys) values[key] = new THREE.Color(values[key]);
  values.sunDirection = new THREE.Vector3(...values.sunDirection).normalize();
  return values;
}

function createRig(scene, id, overrides, indoor) {
  const base = makeTarget(id, overrides);
  const sun = new THREE.DirectionalLight();
  sun.name = 'sun';
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.04;
  const camera = sun.shadow.camera;
  Object.assign(camera, { left: -64, right: 64, bottom: -64, top: 64, near: 1, far: 220 });
  camera.updateProjectionMatrix();

  const hemisphere = new THREE.HemisphereLight();
  const ambient = new THREE.AmbientLight();
  const fill = indoor ? null : new THREE.DirectionalLight();
  if (fill) fill.position.set(-3, 2, 4);
  if (!indoor || base.fogDensity > 0) scene.fog = new THREE.FogExp2(base.fogColor, base.fogDensity);

  // The shader uniforms and the lights keep these same Color objects for the
  // scene's lifetime. Only transitions write to them, in linear color space.
  const live = {
    zenith: new THREE.Color(), lowSky: new THREE.Color(), belowHorizon: new THREE.Color(),
    fogColor: scene.fog?.color ?? new THREE.Color(), sunDirection: new THREE.Vector3(),
    sun: sun.color, skyLight: hemisphere.color, groundLight: hemisphere.groundColor,
    ambient: ambient.color, fill: fill?.color ?? new THREE.Color(),
  };
  if (!indoor) scene.add(createSky(live));
  scene.add(sun, sun.target, hemisphere, ambient);
  if (fill) scene.add(fill);

  return {
    indoor, baseId: id, base, target: base, live, sun, hemisphere, ambient, fill, fog: scene.fog,
    sunDistance: overrides.sunDistance ?? 110, transition: null,
  };
}

function snapshot({ live }) {
  const copy = { ...live, sunDirection: live.sunDirection.clone() };
  for (const key of colorKeys) copy[key] = live[key].clone();
  return copy;
}

function blend(rig, from, t) {
  const { live, target, sun, hemisphere, ambient, fill, fog } = rig;
  for (const key of colorKeys) live[key].lerpColors(from[key], target[key], t);
  for (const key of scalarKeys) live[key] = THREE.MathUtils.lerp(from[key], target[key], t);
  live.sunDirection.lerpVectors(from.sunDirection, target.sunDirection, t).normalize();
  sun.position.copy(live.sunDirection).multiplyScalar(rig.sunDistance);
  sun.intensity = live.sunIntensity;
  sun.shadow.radius = live.shadowRadius;
  hemisphere.intensity = live.hemisphereIntensity;
  ambient.intensity = live.ambientIntensity;
  if (fill) fill.intensity = live.fillIntensity;
  if (fog) fog.density = live.fogDensity;
  rig.setDusk?.(live.dusk);
}

function startTransition(rig, from, duration) {
  rig.transition = from && duration > 0 ? { from, duration, elapsed: 0 } : null;
  if (rig.transition) blend(rig, from, 0);
  else blend(rig, rig.target, 1);
}

/** Durations are in game seconds. First use installs the rig immediately;
 *  subsequent calls can retarget a running blend without a jump. */
export function applyPreset(scene, name, { duration = transitionSeconds, overrides = {}, indoor = false } = {}) {
  if (!Number.isFinite(duration) || duration < 0) throw new RangeError('Invalid lighting duration');
  // A local-only scene must never acquire an outdoor sky, even when the
  // public preset API is called directly. null restores its native lighting.
  const local = localLights.get(scene);
  if (local) {
    const strength = name === null ? 0 : LIGHTING_PRESETS[resolveName(name)].dusk;
    setLocalDusk(local, strength, duration);
    return;
  }
  const id = resolveName(name);
  let rig = rigs.get(scene);
  if (!rig) {
    rig = createRig(scene, id, overrides, indoor);
    rigs.set(scene, rig);
    startTransition(rig, null, 0);
  } else {
    if (scene.userData.lightingPreset === id && duration > 0) return;
    rig.target = id === rig.baseId ? rig.base : makeTarget(id);
    startTransition(rig, duration > 0 ? snapshot(rig) : null, duration);
  }
  scene.userData.lightingPreset = id;
}

// Outdoor accents share the sky's exact interpolation, including travel. Rooms
// and the underground chamber instead fade only their local sources of light.
export function bindDuskLights(scene, setDusk) {
  const rig = rigs.get(scene);
  if (rig && !rig.indoor) {
    rig.setDusk = setDusk;
    setDusk(rig.live.dusk);
  } else {
    localLights.set(scene, { setDusk, strength: 0, transition: null });
  }
}

function setLocalDusk(local, to, duration) {
  if (duration > 0 && to !== local.strength) {
    local.transition = { from: local.strength, to, duration, elapsed: 0 };
  } else {
    local.transition = null;
    local.strength = to;
    local.setDusk(to);
  }
}

// Carry only numeric/color values across the manager's dispose/create boundary.
export function captureOutdoorLighting(scene) {
  const rig = rigs.get(scene);
  return rig && !rig.indoor ? snapshot(rig) : null;
}

export function fadeFromOutdoorLighting(scene, from) {
  const rig = rigs.get(scene);
  if (rig && !rig.indoor) startTransition(rig, from, transitionSeconds);
}

/** Run once before rendering, including paused frames (dt = 0) so a new
 *  scene always sets its own exposure on the shared renderer. */
export function updateLighting(scene, dt, renderer) {
  const rig = rigs.get(scene);
  const transition = rig?.transition;
  if (transition && dt > 0) {
    transition.elapsed += dt;
    const t = THREE.MathUtils.smoothstep(transition.elapsed, 0, transition.duration);
    blend(rig, transition.from, t);
    if (t === 1) rig.transition = null;
  }
  const local = localLights.get(scene);
  const fade = local?.transition;
  if (fade && dt > 0) {
    fade.elapsed += dt;
    const t = THREE.MathUtils.smoothstep(fade.elapsed, 0, fade.duration);
    local.strength = THREE.MathUtils.lerp(fade.from, fade.to, t);
    local.setDusk(local.strength);
    if (t === 1) local.transition = null;
  }
  if (renderer) renderer.toneMappingExposure = rig?.live.exposure ?? LIGHTING_PRESETS.warmAfternoon.exposure;
}
