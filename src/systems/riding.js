import { Vector3 } from 'three';
import { getTerrainHeight } from '../scenes/buena/terrain.js';
import { VILLAGE_RADIUS } from './playerController.js';

const TROTTING_SPEED = 3.5;
const RUNNING_SPEED = 7.5;
const SPRINT_SPEED = 10.5;
const REVERSE_SPEED = 3.2;
const ACCELERATION = 4.05;
const BRAKING = 2.35;
const STEER_RESPONSE = 5.5;
const TURN_RATE = 2.55;
const HORSE_RADIUS = 2.35;
const DISMOUNT_DISTANCE = 1.18;
const COMPANION_RIGHT_OFFSET = 1.6;
const COMPANION_BACK_OFFSET = 0.6;
const COMPANION_POSITION_GAIN = 5;
const COMPANION_VELOCITY_RESPONSE = 8;
const COMPANION_FOLLOW_TOLERANCE = 0.18;
const COMPANION_DIALOGUE_INTERVAL = 7;
const COMPANION_TURN_ACCELERATION = 14;
const COMPANION_TURN_DAMPING = 6;
const COMPANION_MAX_TURN_RATE = 2.8;

const nextPosition = new Vector3();
const groundPosition = new Vector3();
const companionTarget = new Vector3();
const companionGround = new Vector3();
const companionVelocity = new Vector3();
const companionDesiredVelocity = new Vector3();

function moveToward(value, target, amount) {
  if (value < target) return Math.min(value + amount, target);
  if (value > target) return Math.max(value - amount, target);
  return value;
}

function distanceXZ(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/**
 * Adds a horse-specific movement layer while leaving the existing walking
 * controller as the source of the public player state and pose API.
 */
export function createRidingController({
  playerController,
  horse,
  companion = null,
  onCompanionDialogue = null,
  cameraRig,
  radius = VILLAGE_RADIUS,
  terrainHeight = getTerrainHeight,
  resolveCollision,
} = {}) {
  if (!playerController || !horse) throw new TypeError('Riding needs a player controller and horse');

  let mounted = false;
  let speed = 0;
  let steering = 0;
  let dustActive = false;
  let companionEnabled = false;
  let companionSpeed = 0;
  let companionYawVelocity = 0;
  let companionDialogueTime = 0;
  let companionDialogueIndex = 0;
  const companionRightOffset = companion?.rightOffset ?? COMPANION_RIGHT_OFFSET;
  const companionBackOffset = companion?.backOffset ?? COMPANION_BACK_OFFSET;
  const companionDialogueKeys = companion?.dialogueKeys ?? [];
  const companionDialogueInterval = companion?.dialogueInterval ?? COMPANION_DIALOGUE_INTERVAL;
  const companionStandby = companion?.horse ? {
    position: new Vector3().copy(companion.standbyPosition ?? companion.horse.group.position),
    yaw: companion.standbyYaw ?? companion.horse.group.rotation.y,
  } : null;
  const rideTarget = {
    id: 'horse-mount',
    position: { x: 0, y: 0, z: 0 },
    radius: HORSE_RADIUS,
    promptKey: 'mountHorse',
    promptKeyPosition: 'after',
    distance: Infinity,
  };
  const dismountTarget = {
    id: 'horse-dismount',
    position: rideTarget.position,
    radius: 1.4,
    promptKey: 'dismountHorse',
    promptKeyPosition: 'after',
    distance: 0,
  };

  function getHorseGroundPose() {
    return horse.getGroundPose?.() ?? {
      position: horse.group.position,
      yaw: horse.group.rotation.y,
    };
  }

  function syncPlayer(speedValue = speed, mode = Math.abs(speedValue) > TROTTING_SPEED ? 'run' : 'walk') {
    const pose = getHorseGroundPose();
    playerController.setPose(pose.position, pose.yaw, Math.abs(speedValue), Math.abs(speedValue) < 0.02 ? 'idle' : mode);
  }

  function constrainHorse() {
    const maximum = Math.max(0, radius - 0.65);
    const distance = Math.hypot(horse.group.position.x, horse.group.position.z);
    if (distance <= maximum || distance < 0.0001) return;
    const scale = maximum / distance;
    horse.group.position.x *= scale;
    horse.group.position.z *= scale;
    speed *= 0.35;
  }

  function constrainCompanion(position) {
    const maximum = Math.max(0, radius - 0.65);
    const distance = Math.hypot(position.x, position.z);
    if (distance <= maximum || distance < 0.0001) return false;
    const scale = maximum / distance;
    position.x *= scale;
    position.z *= scale;
    return true;
  }

  function setCompanionTarget(heading) {
    // +Z is forward; the right vector is (+cos, -sin) in the XZ plane.
    companionTarget.set(
      horse.group.position.x + Math.cos(heading) * companionRightOffset - Math.sin(heading) * companionBackOffset,
      0,
      horse.group.position.z - Math.sin(heading) * companionRightOffset - Math.cos(heading) * companionBackOffset,
    );
    constrainCompanion(companionTarget);
    companionTarget.y = terrainHeight(companionTarget.x, companionTarget.z);
  }

  function placeCompanionBesideHorse() {
    if (!companion?.horse) return;
    const heading = horse.group.rotation.y;
    setCompanionTarget(heading);
    companion.horse.setGroundPose?.(companionTarget, heading);
    companionVelocity.setScalar(0);
    companionSpeed = 0;
    companionYawVelocity = 0;
    companionDialogueTime = 0;
  }

  function resetCompanion() {
    if (!companion?.horse || !companionStandby) return;
    companion.horse.setGroundPose?.(companionStandby.position, companionStandby.yaw);
    companionVelocity.setScalar(0);
    companionSpeed = 0;
    companionYawVelocity = 0;
    companionDialogueTime = 0;
  }

  function updateCompanion(dt) {
    if (!companion?.horse) return;
    const active = companionEnabled && mounted;
    let inFormation = false;
    if (active) {
      const heading = horse.group.rotation.y;
      setCompanionTarget(heading);
      companionGround.copy(companion.horse.group.position);
      const distance = Math.hypot(companionTarget.x - companionGround.x, companionTarget.z - companionGround.z);
      companionDesiredVelocity.set(
        Math.sin(heading) * speed + (companionTarget.x - companionGround.x) * COMPANION_POSITION_GAIN,
        0,
        Math.cos(heading) * speed + (companionTarget.z - companionGround.z) * COMPANION_POSITION_GAIN,
      );
      if (companionDesiredVelocity.length() > SPRINT_SPEED) companionDesiredVelocity.setLength(SPRINT_SPEED);
      companionVelocity.lerp(companionDesiredVelocity, 1 - Math.exp(-COMPANION_VELOCITY_RESPONSE * dt));
      companionSpeed = companionVelocity.length();
      companionGround.x += companionVelocity.x * dt;
      companionGround.z += companionVelocity.z * dt;
      if (constrainCompanion(companionGround)) companionVelocity.multiplyScalar(0.35);
      companionGround.y = terrainHeight(companionGround.x, companionGround.z);
      const targetYaw = companionSpeed > 0.04
        ? Math.atan2(companionVelocity.x, companionVelocity.z)
        : heading;
      const yawError = Math.atan2(
        Math.sin(targetYaw - companion.horse.group.rotation.y),
        Math.cos(targetYaw - companion.horse.group.rotation.y),
      );
      companionYawVelocity += (yawError * COMPANION_TURN_ACCELERATION
        - companionYawVelocity * COMPANION_TURN_DAMPING) * dt;
      companionYawVelocity = Math.max(-COMPANION_MAX_TURN_RATE,
        Math.min(COMPANION_MAX_TURN_RATE, companionYawVelocity));
      const companionYaw = companion.horse.group.rotation.y + companionYawVelocity * dt;
      companion.horse.setGroundPose?.(companionGround, companionYaw);
      inFormation = Math.hypot(companionTarget.x - companionGround.x,
        companionTarget.z - companionGround.z) <= 0.9;
    } else {
      resetCompanion();
    }

    if (inFormation && companionDialogueKeys.length > 0 && onCompanionDialogue) {
      companionDialogueTime += dt;
      if (companionDialogueTime >= companionDialogueInterval) {
        const key = companionDialogueKeys[companionDialogueIndex];
        if (onCompanionDialogue(key) !== false) {
          companionDialogueTime = 0;
          companionDialogueIndex = (companionDialogueIndex + 1) % companionDialogueKeys.length;
        }
      }
    } else {
      companionDialogueTime = 0;
    }

    companion.horse.update(dt, {
      speed: active ? companionSpeed : 0,
      mounted: true,
      dustActive: active && dustActive,
    });
    const riderPose = companion.horse.getRiderPose?.();
    if (riderPose && companion.rider?.group) {
      companion.rider.group.position.copy(riderPose.position);
      companion.rider.group.rotation.y = riderPose.yaw;
      companion.rider.setPose?.('ride-horse');
      const riderMode = !active || companionSpeed < 0.04
        ? 'idle'
        : companionSpeed > TROTTING_SPEED ? 'run' : 'walk';
      companion.rider.update?.(dt, riderMode);
    }
  }

  function mount() {
    if (mounted) return false;
    mounted = true;
    speed = 0;
    steering = 0;
    dustActive = false;
    playerController.setLocked(true);
    syncPlayer(0, 'idle');
    if (companionEnabled) placeCompanionBesideHorse();
    cameraRig?.setFollowProfile?.({ distance: 8.5, cameraHeight: 3.6, shotEyeHeight: 2.35 });
    return true;
  }

  function dismount() {
    if (!mounted) return false;
    const heading = horse.group.rotation.y;
    // Step to the horse's right side, then project the point onto the terrain.
    const x = horse.group.position.x + Math.cos(heading) * DISMOUNT_DISTANCE;
    const z = horse.group.position.z - Math.sin(heading) * DISMOUNT_DISTANCE;
    groundPosition.set(x, terrainHeight(x, z), z);
    const maximum = Math.max(0, radius - 0.65);
    const distance = Math.hypot(groundPosition.x, groundPosition.z);
    if (distance > maximum && distance > 0.0001) {
      groundPosition.x *= maximum / distance;
      groundPosition.z *= maximum / distance;
      groundPosition.y = terrainHeight(groundPosition.x, groundPosition.z);
    }
    playerController.setPose(groundPosition, heading, 0, 'idle');
    playerController.setLocked(false);
    mounted = false;
    speed = 0;
    steering = 0;
    dustActive = false;
    resetCompanion();
    cameraRig?.setFollowProfile?.(null);
    return true;
  }

  function update(dt, inputState = {}, cameraYaw = 0) {
    if (!mounted) {
      dustActive = false;
      const player = playerController.update(dt, inputState, cameraYaw);
      updateCompanion(Math.min(Math.max(dt, 0), 0.1));
      return player;
    }

    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    const left = inputState.KeyA || inputState.ArrowLeft;
    const right = inputState.KeyD || inputState.ArrowRight;
    const forward = inputState.KeyW || inputState.ArrowUp;
    const back = inputState.KeyS || inputState.ArrowDown;
    const turnInput = (right ? 1 : 0) - (left ? 1 : 0);
    const driveInput = (forward ? 1 : 0) - (back ? 1 : 0);
    const targetMagnitude = driveInput < 0
      ? REVERSE_SPEED
      : inputState.ShiftLeft || inputState.ShiftRight ? SPRINT_SPEED : RUNNING_SPEED;
    const targetSpeed = driveInput * targetMagnitude;
    const response = driveInput === 0 ? BRAKING : ACCELERATION;
    speed = moveToward(speed, targetSpeed, response * safeDt);
    if (Math.abs(speed) < 0.01 && driveInput === 0) speed = 0;
    dustActive = driveInput !== 0 && Math.abs(speed) > 1.25;

    steering += (turnInput - steering) * (1 - Math.exp(-STEER_RESPONSE * safeDt));
    const turnScale = 1 / (1 + Math.abs(speed) * 0.22);
    horse.group.rotation.y += steering * TURN_RATE * turnScale * safeDt;

    const heading = horse.group.rotation.y;
    nextPosition.set(
      horse.group.position.x + Math.sin(heading) * speed * safeDt,
      0,
      horse.group.position.z + Math.cos(heading) * speed * safeDt,
    );
    horse.group.position.x = nextPosition.x;
    horse.group.position.z = nextPosition.z;
    constrainHorse();
    resolveCollision?.(horse.group.position);
    horse.group.position.y = terrainHeight(horse.group.position.x, horse.group.position.z);

    const mode = Math.abs(speed) > TROTTING_SPEED ? 'run' : 'walk';
    syncPlayer(speed, mode);
    // A locked base controller returns its live state without applying walking input.
    const player = playerController.update(0, {}, cameraYaw);
    updateCompanion(safeDt);
    return player;
  }

  function getInteraction(playerPosition) {
    if (!playerPosition) return null;
    const pose = getHorseGroundPose();
    const distance = distanceXZ(playerPosition, pose.position);
    const target = mounted ? dismountTarget : rideTarget;
    if (!mounted && distance > HORSE_RADIUS) return null;
    target.position.x = pose.position.x;
    target.position.y = pose.position.y;
    target.position.z = pose.position.z;
    target.distance = distance;
    return target;
  }

  function getVisualPose() {
    if (!mounted) return null;
    return horse.getRiderPose?.() ?? getHorseGroundPose();
  }

  return {
    update,
    getState: playerController.getState,
    setLocked: playerController.setLocked,
    setPose: playerController.setPose,
    getInteraction,
    getVisualPose,
    isMounted: () => mounted,
    mount,
    dismount,
    getSpeed: () => speed,
    getDustActive: () => dustActive,
    getCompanionSpeed: () => companionSpeed,
    getCompanionState() {
      const pose = companion?.horse?.getGroundPose?.();
      return {
        enabled: companionEnabled,
        mounted,
        speed: companionSpeed,
        position: pose?.position ?? null,
        yaw: pose?.yaw ?? 0,
      };
    },
    isCompanionEnabled: () => companionEnabled,
    setCompanionEnabled(nextEnabled) {
      companionEnabled = Boolean(nextEnabled);
      if (companionEnabled && mounted) placeCompanionBesideHorse();
      if (!companionEnabled) resetCompanion();
      return companionEnabled;
    },
    dispose() {
      if (mounted) dismount();
    },
  };
}
