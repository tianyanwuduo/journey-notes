import { Vector3 } from 'three';

const MAX_FORWARD_SPEED = 4.8;
const MAX_REVERSE_SPEED = 1.3;
const ACCELERATION = 2.8;
const BRAKING = 2.15;
const STEER_RESPONSE = 5.5;
const TURN_RATE = 0.72;
const BOARD_RADIUS = 2.25;

function moveToward(value, target, amount) {
  if (value < target) return Math.min(value + amount, target);
  if (value > target) return Math.max(value - amount, target);
  return value;
}

function distanceXZ(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/**
 * A fixed helm stance keeps the player safely on deck while the boat controller
 * owns the vessel transform and the base controller remains the public player API.
 */
export function createBoatingController({
  playerController,
  boat,
  cameraRig,
  dockBoat,
  dockPlayer,
  shoreZ = Infinity,
  piers = [],
  bounds = { minX: -31, maxX: 31, minZ: -70, maxZ: -14.5 },
} = {}) {
  if (!playerController || !boat) throw new TypeError('Boating needs a player controller and sailboat');

  let boarded = false;
  let speed = 0;
  let steering = 0;
  const nextPosition = new Vector3();
  const dockPlayerPosition = dockPlayer?.position ?? dockPlayer;
  const dockPlayerYaw = dockPlayer?.yaw ?? Math.PI;
  const boardPosition = boat.getBoardingPoint?.() ?? dockPlayerPosition;
  const boardTarget = {
    id: 'sailboat-board',
    position: { x: boardPosition.x, y: boardPosition.y, z: boardPosition.z },
    radius: BOARD_RADIUS,
    promptKey: 'boardBoat',
    promptKeyPosition: 'after',
    distance: Infinity,
  };
  const disembarkTarget = {
    id: 'sailboat-disembark',
    position: { x: 0, y: 0, z: 0 },
    radius: 1.2,
    promptKey: 'leaveBoat',
    promptKeyPosition: 'after',
    distance: 0,
  };

  function syncPlayer() {
    const pose = boat.getRiderPose();
    playerController.setPose(pose.position, pose.yaw, Math.abs(speed), 'idle');
  }

  function constrain(position, yaw) {
    // Project the hull onto the two harbour axes so turning cannot sweep the bow
    // through a pier. Include a little clearance for the boat's pitch and roll.
    const sin = Math.abs(Math.sin(yaw));
    const cos = Math.abs(Math.cos(yaw));
    const halfX = 1.8 * cos + 3.55 * sin;
    const halfZ = 1.8 * sin + 3.55 * cos;
    const shoreLimit = Math.min(bounds.maxZ, shoreZ - halfZ);
    let hit = false;
    if (position.x < bounds.minX) {
      position.x = bounds.minX;
      hit = true;
    } else if (position.x > bounds.maxX) {
      position.x = bounds.maxX;
      hit = true;
    }
    if (position.z < bounds.minZ) {
      position.z = bounds.minZ;
      hit = true;
    } else if (position.z > shoreLimit) {
      position.z = shoreLimit;
      hit = true;
    }
    for (const pier of piers) {
      const dx = position.x - pier.x;
      const clearance = pier.width / 2 + halfX;
      const endZ = shoreZ - pier.length - halfZ;
      if (Math.abs(dx) >= clearance || position.z <= endZ) continue;
      if (position.z - endZ < clearance - Math.abs(dx)) position.z = endZ;
      else position.x = pier.x + (dx < 0 ? -clearance : clearance);
      hit = true;
    }
    if (hit) speed *= 0.22;
  }

  function mount() {
    if (boarded) return false;
    boarded = true;
    speed = 0;
    steering = 0;
    playerController.setLocked(true);
    syncPlayer();
    cameraRig?.setFollowProfile?.({ distance: 9, cameraHeight: 4.05 });
    return true;
  }

  function dismount() {
    if (!boarded) return false;
    boarded = false;
    speed = 0;
    steering = 0;
    boat.setWorldPose(dockBoat.x, dockBoat.z, dockBoat.yaw);
    boat.update(0, { speed: 0, steering: 0 });
    playerController.setPose(dockPlayerPosition, dockPlayerYaw, 0, 'idle');
    playerController.setLocked(false);
    cameraRig?.setFollowProfile?.(null);
    return true;
  }

  function update(dt, inputState = {}, cameraYaw = 0) {
    if (!boarded) {
      boat.update(dt, { speed: 0, steering: 0 });
      return playerController.update(dt, inputState, cameraYaw);
    }

    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    const left = inputState.KeyA || inputState.ArrowLeft;
    const right = inputState.KeyD || inputState.ArrowRight;
    const forward = inputState.KeyW || inputState.ArrowUp;
    const back = inputState.KeyS || inputState.ArrowDown;
    // With the bow on local +Z, positive Y rotation turns to port (left).
    const turnInput = (left ? 1 : 0) - (right ? 1 : 0);
    const driveInput = (forward ? 1 : 0) - (back ? 1 : 0);
    const targetSpeed = driveInput > 0
      ? MAX_FORWARD_SPEED
      : driveInput < 0 ? -MAX_REVERSE_SPEED : 0;
    speed = moveToward(speed, targetSpeed, (driveInput === 0 ? BRAKING : ACCELERATION) * safeDt);
    if (Math.abs(speed) < 0.01 && driveInput === 0) speed = 0;
    steering += (turnInput - steering) * (1 - Math.exp(-STEER_RESPONSE * safeDt));

    const boatYaw = boat.group.rotation.y + steering * TURN_RATE * (0.55 + Math.min(1, Math.abs(speed) / MAX_FORWARD_SPEED))
      * (speed < 0 ? -1 : 1) * safeDt;
    nextPosition.set(
      boat.group.position.x + Math.sin(boatYaw) * speed * safeDt,
      boat.group.position.y,
      boat.group.position.z + Math.cos(boatYaw) * speed * safeDt,
    );
    constrain(nextPosition, boatYaw);
    boat.setWorldPose(nextPosition.x, nextPosition.z, boatYaw);
    boat.update(safeDt, { speed, steering });
    syncPlayer();
    // The base controller is locked; this returns its live state without applying land input.
    return playerController.update(0, {}, cameraYaw);
  }

  function getInteraction(playerPosition) {
    if (!playerPosition) return null;
    if (boarded) {
      const pose = boat.getRiderPose();
      disembarkTarget.position.x = pose.position.x;
      disembarkTarget.position.y = pose.position.y;
      disembarkTarget.position.z = pose.position.z;
      disembarkTarget.distance = 0;
      return disembarkTarget;
    }
    const distance = distanceXZ(playerPosition, boardTarget.position);
    if (distance > BOARD_RADIUS) return null;
    boardTarget.distance = distance;
    return boardTarget;
  }

  return {
    update,
    getState: playerController.getState,
    setLocked: playerController.setLocked,
    setPose: playerController.setPose,
    getInteraction,
    getVisualPose: () => boarded ? boat.getRiderPose() : null,
    isMounted: () => boarded,
    isBoarded: () => boarded,
    mount,
    dismount,
    getSpeed: () => speed,
    getSteering: () => steering,
    dispose() {
      if (boarded) dismount();
    },
  };
}
