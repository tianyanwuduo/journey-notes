import { MathUtils, Vector3 } from 'three';

const floorY = 0.4;
const defaultDistance = 5.5;
const defaultPitch = Math.asin((2.4 - 1.6) / defaultDistance);
const defaults = { eyeHeight: 1.6, minPitch: MathUtils.degToRad(-10), minDistance: 3.5, maxDistance: 9 };
const maxPitch = MathUtils.degToRad(55);
const frequency = 18;

const pivot = new Vector3();
const velocity = new Vector3();
const offset = new Vector3();
const step = new Vector3();
const aim = new Vector3();
let camera;
let settings = defaults;
let unbind;
let initialized = false;
let yaw = 0;
let pitch = defaultPitch;
let distance = defaultDistance;
let zoom = defaultDistance;
let baseEyeHeight = defaults.eyeHeight;
let followProfile = null;
let profileRestoreZoom = defaultDistance;
let focus = null;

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
    if (event.button !== 0 || pointerId !== null) return;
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
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
    zoom = MathUtils.clamp(zoom * Math.exp(event.deltaY * unit * 0.001), settings.minDistance, settings.maxDistance);
  }, { passive: false, signal });

  return () => {
    endDrag();
    listeners.abort();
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
  if (canvas) unbind = bindOrbit(canvas);
}

export function dispose() {
  unbind?.();
  unbind = null;
  camera = null;
  followProfile = null;
  focus = null;
}

export function getYaw() {
  return yaw;
}

export function getOrbit() {
  return { yaw, pitch, distance: zoom };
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
export function update(dt, targetPos) {
  follow(dt, targetPos);
  aim.copy(pivot);
  distance = MathUtils.damp(distance, zoom, 14, dt);
  const profileEyeHeight = followProfile?.cameraHeight === undefined
    ? followProfile?.eyeHeight ?? baseEyeHeight
    : followProfile.cameraHeight - distance * Math.sin(pitch);
  settings.eyeHeight = MathUtils.damp(settings.eyeHeight, profileEyeHeight, 8, dt);
  aim.y += settings.eyeHeight;

  // Raise the orbit at the floor without changing its radius or the user's pitch.
  const height = Math.max(floorY - aim.y, distance * Math.sin(pitch));
  const horizontal = Math.sqrt(Math.max(0, distance ** 2 - height ** 2));
  camera.position.set(horizontal * Math.sin(yaw), height, horizontal * Math.cos(yaw)).add(aim);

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
