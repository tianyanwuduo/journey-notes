import { Vector3 } from 'three';

export const VILLAGE_RADIUS = 55;

/** Horizontal movement in metres. A camera yaw of zero looks along -Z. */
export function createPlayerController({
  walkSpeed = 2.2,
  runSpeed = 5,
  acceleration = 18,
  braking = 24,
  turnRate = 14,
  radius = VILLAGE_RADIUS,
  move,
  resolveCollision,
  position: spawn = new Vector3(),
  yaw = 0,
} = {}) {
  const position = new Vector3().copy(spawn);
  const state = { position, yaw, speed: 0, mode: 'idle' };
  const velocity = new Vector3();
  const desired = new Vector3();
  const radial = new Vector3();
  let locked = false;

  function moveWithinBoundary(dt) {
    const distance = radial.set(position.x, 0, position.z).length();
    radial.normalize();

    // Brake only the outward component, preserving motion along the village edge.
    const outward = velocity.dot(radial);
    const limit = Math.max(0, radius - distance) * 6;
    if (outward > limit) velocity.addScaledVector(radial, limit - outward);
    if (velocity.lengthSq() < 0.02 ** 2) velocity.setScalar(0);
    position.addScaledVector(velocity, dt);

    // Correct tangential overshoot, or ease an out-of-bounds spawn back inside.
    const nextDistance = Math.hypot(position.x, position.z);
    const maxDistance = radius + Math.max(0, distance - radius) * Math.exp(-6 * dt);
    if (nextDistance > maxDistance) {
      const scale = maxDistance / nextDistance;
      position.x *= scale;
      position.z *= scale;
    }
  }

  /** dt in seconds, inputState keyed by KeyboardEvent.code, cameraYaw in radians. */
  function update(dt, inputState = {}, cameraYaw = 0) {
    if (locked) return state;
    dt = Math.min(Math.max(dt, 0), 0.1);
    const left = inputState.KeyA || inputState.ArrowLeft;
    const right = inputState.KeyD || inputState.ArrowRight;
    const forward = inputState.KeyW || inputState.ArrowUp;
    const back = inputState.KeyS || inputState.ArrowDown;
    const sprint = inputState.ShiftLeft || inputState.ShiftRight;
    const x = (right ? 1 : 0) - (left ? 1 : 0);
    const z = (back ? 1 : 0) - (forward ? 1 : 0);
    const moving = x !== 0 || z !== 0;

    const sin = Math.sin(cameraYaw);
    const cos = Math.cos(cameraYaw);
    desired.set(x * cos + z * sin, 0, z * cos - x * sin);
    desired.setLength(sprint ? runSpeed : walkSpeed);
    const maxChange = (moving ? acceleration : braking) * dt;
    velocity.add(desired.sub(velocity).clampLength(0, maxChange));
    // An interior can resolve the same velocity against walls and furniture.
    if (move) move(position, velocity, dt);
    else moveWithinBoundary(dt);
    resolveCollision?.(position, velocity);

    state.speed = velocity.length();
    if (state.speed > 0) {
      // The character faces +Z. Take the shortest turn across the ±π seam.
      const delta = Math.atan2(velocity.x, velocity.z) - state.yaw;
      state.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-turnRate * dt));
    }
    state.mode = !moving || !state.speed ? 'idle' : sprint ? 'run' : 'walk';
    return state;
  }

  // update returns the live pose for the render loop; snapshots can safely be retained.
  function getState() {
    return { ...state, position: position.clone() };
  }

  function setLocked(nextLocked) {
    locked = Boolean(nextLocked);
    velocity.set(0, 0, 0);
    if (!locked) {
      state.speed = 0;
      state.mode = 'idle';
    }
  }

  function setPose(nextPosition, nextYaw, speed = 0, mode = 'idle') {
    if (nextPosition) position.copy(nextPosition);
    if (nextYaw !== undefined) state.yaw = nextYaw;
    state.speed = speed;
    state.mode = mode;
  }

  return { update, getState, setLocked, setPose };
}

export const { update, getState } = createPlayerController();
