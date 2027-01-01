import { MathUtils, Vector3 } from 'three';

const floorY = 0.4;
const defaultDistance = 5.5;
const defaultPitch = Math.asin((2.4 - 1.6) / defaultDistance);
const defaults = {
  eyeHeight: 1.6, minPitch: MathUtils.degToRad(-10), minDistance: 3.5, maxDistance: 9,
  orbitRadius: 9.5, aerialHeight: 20,
};
const maxPitch = MathUtils.degToRad(55);
const frequency = 18;
const modeDuration = 1.5;
const orbitRate = 0.12, aerialRate = 0.025;
const aerialSlope = Math.tan(MathUtils.degToRad(60));

const pivot = new Vector3();
const velocity = new Vector3();
const offset = new Vector3();
const step = new Vector3();
const aim = new Vector3();
let camera;
let settings = defaults;
let orbitInput;
let initialized = false;
let yaw = 0;
let pitch = defaultPitch;
let distance = defaultDistance;
let zoom = defaultDistance;
let baseEyeHeight = defaults.eyeHeight;
let followProfile = null;
let profileRestoreZoom = defaultDistance;
let focus = null;
let mode = 'follow';
let transition = null;
let orbitWeight = 0, aerialWeight = 0;
let yawOffset = 0;
let shotEyeHeight = 1.5;

function bindOrbit(canvas) {
  const listeners = new AbortController();
  const { signal } = listeners;
  let pointerId = null;
  let lastX, lastY;

  function endDrag() {
    if (pointerId !== null && canvas.hasPointerCapture(pointerId)) {
      canvas.releasePointerCapture(pointerId);
    }
    pointerId = null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (mode !== 'follow' || event.button !== 0 || pointerId !== null) return;
    canvas.setPointerCapture(event.pointerId);
    pointerId = event.pointerId;
    lastX = event.clientX;
    lastY = event.clientY;
  }, { signal });

  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId !== pointerId) return;
    if (!(event.buttons & 1)) return endDrag();
    yaw -= (event.clientX - lastX) * 0.005;
    pitch = MathUtils.clamp(pitch + (event.clientY - lastY) * 0.004, settings.minPitch, maxPitch);
    lastX = event.clientX;
    lastY = event.clientY;
  }, { signal });

  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, (event) => {
      if (event.pointerId === pointerId) endDrag();
    }, { signal });
  }
  window.addEventListener('blur', endDrag, { signal });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (mode !== 'follow') return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
    zoom = MathUtils.clamp(zoom * Math.exp(event.deltaY * unit * 0.001), settings.minDistance, settings.maxDistance);
  }, { passive: false, signal });

  return {
    setAutomatic(active) {
      if (active) endDrag();
      canvas.classList?.toggle('is-cinematic', active);
    },
    dispose() {
      endDrag();
      listeners.abort();
      canvas.classList?.remove('is-cinematic');
    },
  };
}

export function initCameraRig(view, canvas, initialYaw = 0, options = {}) {
  dispose();
  camera = view;
  settings = { ...defaults, ...options };
  baseEyeHeight = settings.eyeHeight;
  yaw = initialYaw;
  pitch = options.pitch ?? defaultPitch;
  distance = zoom = options.distance ?? defaultDistance;
  followProfile = null;
  profileRestoreZoom = zoom;
  velocity.setScalar(0);
  initialized = false;
  if (canvas) orbitInput = bindOrbit(canvas);
}

export function dispose() {
  orbitInput?.dispose();
  orbitInput = null;
  camera = null;
  followProfile = null;
  focus = null;
  mode = 'follow';
  transition = null;
  orbitWeight = aerialWeight = yawOffset = 0;
  shotEyeHeight = 1.5;
}

export function getYaw() {
  return yaw + yawOffset;
}

// A door's return point stores the manual orbit, never an automatic pan.
export function getOrbit() {
  return { yaw, pitch, distance: zoom };
}

export function getMode() {
  return mode;
}

export function getCinematicWeight() {
  return orbitWeight + aerialWeight;
}

export function cycleMode() {
  mode = mode === 'follow' ? 'orbit' : mode === 'orbit' ? 'aerial' : 'follow';
  orbitInput?.setAutomatic(mode !== 'follow');
  // Restart from the current blend even if C interrupts a previous transition.
  transition = {
    elapsed: 0, orbitWeight, aerialWeight,
    offset: Math.atan2(Math.sin(yawOffset), Math.cos(yawOffset)),
  };
  return mode;
}

function updateMode(dt) {
  const rate = mode === 'orbit' ? orbitRate : mode === 'aerial' ? aerialRate : 0;
  if (!transition) {
    yawOffset += rate * dt;
    return;
  }
  const from = transition;
  from.elapsed += dt;
  const t = Math.min(1, from.elapsed / modeDuration);
  const mix = MathUtils.smoothstep(t, 0, 1);
  orbitWeight = MathUtils.lerp(from.orbitWeight, mode === 'orbit' ? 1 : 0, mix);
  aerialWeight = MathUtils.lerp(from.aerialWeight, mode === 'aerial' ? 1 : 0, mix);
  if (mode === 'follow') {
    yawOffset = from.offset * (1 - mix); // Shortest arc back to the manual heading.
  } else {
    // Integrate the smoothstep speed change so the pan is frame-rate independent.
    const oldRate = from.orbitWeight * orbitRate + from.aerialWeight * aerialRate;
    const fadeTime = modeDuration * (t - t ** 3 + 0.5 * t ** 4);
    yawOffset = from.offset + oldRate * fadeTime + rate * (from.elapsed - fadeTime);
  }
  if (t === 1) transition = null;
}

// Exact critically damped spring for a target held constant over this time step.
function follow(dt, targetPos) {
  if (!initialized) {
    pivot.copy(targetPos);
    initialized = true;
    return;
  }
  const decay = Math.exp(-frequency * dt);
  offset.subVectors(pivot, targetPos);
  step.copy(velocity).addScaledVector(offset, frequency).multiplyScalar(dt);
  pivot.copy(targetPos).addScaledVector(offset.add(step), decay);
  velocity.addScaledVector(step, -frequency).multiplyScalar(decay);
}

/** Optional world-space pose. Duration in seconds includes the automatic return. */
export function easeTo({ position, target, duration = 1.6, hold = false } = {}) {
  focus = {
    position: position && new Vector3().copy(position),
    target: target && new Vector3().copy(target),
    duration: Math.max(0, duration),
    hold,
    elapsed: 0,
  };
}

export function cancelEase() {
  focus = null;
}

/** Smoothly changes the outdoor follow framing without changing orbit input. */
export function setFollowProfile(profile = null) {
  if (profile && !followProfile) profileRestoreZoom = zoom;
  if (!profile && followProfile) zoom = profileRestoreZoom;
  followProfile = profile ? { ...profile } : null;
  if (followProfile?.distance !== undefined) {
    zoom = MathUtils.clamp(followProfile.distance, settings.minDistance, settings.maxDistance);
  }
}

/** targetPos is the character's foot position; dt is in seconds. */
export function update(dt, targetPos, elapsed = dt) {
  updateMode(elapsed);
  follow(dt, targetPos);
  aim.copy(pivot);
  distance = MathUtils.damp(distance, zoom, 14, dt);
  const profileEyeHeight = followProfile?.cameraHeight === undefined
    ? followProfile?.eyeHeight ?? baseEyeHeight
    : followProfile.cameraHeight - distance * Math.sin(pitch);
  settings.eyeHeight = MathUtils.damp(settings.eyeHeight, profileEyeHeight, 8, dt);
  shotEyeHeight = MathUtils.damp(shotEyeHeight, followProfile?.shotEyeHeight ?? 1.5, 8, dt);
  const cinematic = getCinematicWeight();
  aim.y += MathUtils.lerp(settings.eyeHeight, shotEyeHeight, cinematic);

  // Blend the boom in cylindrical coordinates: turning never cuts through the player.
  const rise = Math.max(floorY - pivot.y - settings.eyeHeight, distance * Math.sin(pitch));
  const radius = Math.sqrt(Math.max(0, distance ** 2 - rise ** 2));
  const aerialRise = settings.aerialHeight - shotEyeHeight;
  const height = rise * (1 - cinematic) + 2.6 * orbitWeight + aerialRise * aerialWeight;
  const horizontal = radius * (1 - cinematic) + settings.orbitRadius * orbitWeight + aerialRise / aerialSlope * aerialWeight;
  const heading = getYaw();
  camera.position.set(horizontal * Math.sin(heading), height, horizontal * Math.cos(heading)).add(aim);

  // The normal follow pose keeps moving behind the temporary focus shot.
  if (focus) {
    focus.elapsed += dt;
    if (!focus.hold && focus.elapsed >= focus.duration) {
      focus = null;
    } else {
      const t = focus.duration ? Math.min(1, focus.elapsed / focus.duration) : 1;
      const weight = focus.hold
        ? MathUtils.smoothstep(t, 0, 0.35)
        : MathUtils.smoothstep(Math.min(t, 1 - t), 0, 0.35);
      if (focus.position) camera.position.lerp(focus.position, weight);
      else camera.position.lerp(aim, 0.1 * weight);
      if (focus.target) aim.lerp(focus.target, weight);
    }
  }
  camera.position.y = Math.max(floorY, camera.position.y);
  camera.lookAt(aim);
}
