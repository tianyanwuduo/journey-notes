import * as THREE from 'three';
import { createTravelMage } from '../../entities/rudeus.js';
import * as orbit from '../../systems/cameraRig.js';
import { createInteractionSystem } from '../../systems/interaction.js';
import { createPlayerController } from '../../systems/playerController.js';
import { createFlavorProgress } from '../../systems/flavors.js';
import { createWaypointPrompt } from '../../ui/waypointPrompt.js';
import { requestInterior, switchScene } from '../sceneManager.js';
import { buildLayout } from './layouts.js';

function createRoomMovement({ width, depth, obstacles }) {
  const half = 0.34;
  const limitX = width / 2 - half - 0.13;
  const limitZ = depth / 2 - half - 0.15;
  // Sweep one axis at a time. Stop the blocked component and slide along the other.
  return (position, velocity, dt) => {
    let x = THREE.MathUtils.clamp(position.x + velocity.x * dt, -limitX, limitX);
    for (const box of obstacles) {
      if (position.z <= box.minZ - half || position.z >= box.maxZ + half) continue;
      if (position.x <= box.minX - half) x = Math.min(x, box.minX - half);
      if (position.x >= box.maxX + half) x = Math.max(x, box.maxX + half);
    }
    let z = THREE.MathUtils.clamp(position.z + velocity.z * dt, -limitZ, limitZ);
    for (const box of obstacles) {
      if (x <= box.minX - half || x >= box.maxX + half) continue;
      if (position.z <= box.minZ - half) z = Math.min(z, box.minZ - half);
      if (position.z >= box.maxZ + half) z = Math.max(z, box.maxZ + half);
    }
    if (x === position.x) velocity.x = 0;
    if (z === position.z) velocity.z = 0;
    position.set(x, position.y, z);
  };
}

function createRoomCamera(camera, canvas, room) {
  const target = new THREE.Vector3();
  orbit.initCameraRig(camera, canvas, 0, {
    pitch: THREE.MathUtils.degToRad(24), minPitch: THREE.MathUtils.degToRad(12),
    distance: room.depth + 0.45, minDistance: 4.6, maxDistance: 8.5, eyeHeight: 1,
    orbitRadius: 9, aerialHeight: room.depth + 4,
  });
  function update(dt, position, elapsed) {
    // Bias slightly toward the room centre to keep nearby furniture in view.
    target.copy(position).multiplyScalar(0.72 + 0.28 * orbit.getCinematicWeight());
    orbit.update(dt, target, elapsed);
    room.faceCamera(camera.position);
  }
  return {
    update,
    getYaw: orbit.getYaw,
    getMode: orbit.getMode,
    cycleMode: orbit.cycleMode,
    easeTo: orbit.easeTo,
    cancelEase: orbit.cancelEase,
    dispose: orbit.dispose,
  };
}

/** Build a fresh room. The app owns the camera/keyboard and ticks update in seconds. */
export function createInteriorScene({
  style = 'living-room', id = style, doorId, catPosition, app, camera, canvas, keyboard, returnPoint,
} = {}) {
  const scene = new THREE.Scene();
  scene.name = id;
  const room = buildLayout(scene, style, catPosition);
  const mage = createTravelMage();
  scene.add(mage.group);
  const playerController = createPlayerController({
    position: { ...room.exit, z: room.exit.z - 0.94 }, yaw: Math.PI,
    walkSpeed: 1.9, runSpeed: 3.4, move: createRoomMovement(room),
  });
  const cameraRig = camera && createRoomCamera(camera, canvas, room);
  const flavorProgress = createFlavorProgress();
  let petting = false;
  const catInteraction = room.cat && {
    id: `${id}-cat`,
    position: room.cat.group.position,
    radius: 1.18,
    promptKey: 'petCat',
    promptKeyPosition: 'after',
    captionKey: 'petCat',
    cooldown: 1.2,
    activate: () => {
      if (petting) return;
      petting = true;
      room.cat.setPetting(true);
      mage.setPose?.('pet-cat');

      const player = playerController.getState().position;
      const cat = room.cat.group.position;
      const towardCat = new THREE.Vector3(cat.x - player.x, 0, cat.z - player.z);
      if (towardCat.lengthSq() < 0.001) towardCat.set(0, 0, 1);
      else towardCat.normalize();
      const side = new THREE.Vector3(-towardCat.z, 0, towardCat.x);
      const focus = player.clone().addScaledVector(towardCat, 0.56);
      const shot = player.clone()
        .addScaledVector(towardCat, -2.45)
        .addScaledVector(side, 0.92);
      shot.y = 1.26;
      focus.y = 0.82;
      cameraRig?.easeTo({ position: shot, target: focus, duration: 0.8, hold: true });
    },
  };

  function stopPetting(position) {
    if (!petting) return;
    petting = false;
    room.cat?.setPetting(false);
    mage.setPose?.(null);
    cameraRig?.cancelEase?.();
    if (position) cameraRig?.update(0, position);
  }

  const exit = {
    id: `${id}-exit`, doorId, position: room.exit, radius: 1.13, promptKey: 'leaveHome', promptKeyPosition: 'after',
    activate: () => requestInterior(false, doorId),
  };
  const flavorInteraction = room.interactiveTable && {
    id: `${id}-stew-table`,
    position: room.interactiveTable.position,
    radius: 1.85, // The bench and player radius keep the centre at least 1.49 m away.
    promptKey: 'tasteStew',
    promptKeyPosition: 'after',
    captionKey: 'stewRootVegetables',
    kind: 'flavor',
    cooldown: 1.2,
    onTaste: () => {
      const player = playerController.getState().position;
      const table = room.interactiveTable.position;
      const fromTable = new THREE.Vector3(player.x - table.x, 0, player.z - table.z);
      if (fromTable.lengthSq() < 0.001) fromTable.set(0, 0, 1);
      else fromTable.normalize();
      const side = new THREE.Vector3(-fromTable.z, 0, fromTable.x);
      const shot = table.clone()
        .addScaledVector(fromTable, 2.35)
        .addScaledVector(side, 0.34);
      shot.y = 1.66;
      const focus = table.clone();
      focus.y = 0.98;
      flavorInteraction.camera = { position: shot, target: focus, duration: 1.8 };
      return flavorProgress.tasteNext();
    },
  };
  const interaction = app && keyboard && createInteractionSystem({
    keyboard, cameraRig, prompt: createWaypointPrompt(app),
    getDoor: pos => {
      if (Math.hypot(pos.x - exit.position.x, pos.z - exit.position.z) <= exit.radius) return exit;
      if (petting || !catInteraction) return null;
      return Math.hypot(pos.x - catInteraction.position.x, pos.z - catInteraction.position.z)
        <= catInteraction.radius ? catInteraction : null;
    },
    getTarget: pos => flavorInteraction
      && Math.hypot(pos.x - flavorInteraction.position.x, pos.z - flavorInteraction.position.z)
        <= flavorInteraction.radius ? flavorInteraction : null,
  });

  function onInterior(enter, requestedId) {
    if (enter || requestedId !== doorId) return;
    return switchScene('buena_village', { params: returnPoint });
  }

  function update(dt, player = playerController.getState()) {
    if (petting && player.speed > 0.02) stopPetting(player.position);
    mage.group.position.copy(player.position);
    mage.group.rotation.y = player.yaw;
    mage.update(dt, player.mode);
    room.update(dt);
  }

  function dispose() {
    stopPetting();
    interaction?.dispose();
    cameraRig?.dispose();
  }

  // The manager renders during the fade, before the first controller tick.
  update(0);
  cameraRig?.update(0, mage.group.position);
  return {
    id, style, scene, exit, cat: room.cat, interactiveTable: room.interactiveTable, flavorProgress,
    playerController, cameraRig, interaction, onInterior, update, dispose,
  };
}
