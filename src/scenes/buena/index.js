import { BUENA_INTERIORS } from '../../data/buenaInteriors.js';
import { VILLAGE_LAYOUT } from '../../data/village.js';
import { createHandcart } from '../../entities/handcart.js';
import { createEris } from '../../entities/eris.js';
import { createHorse } from '../../entities/horse.js';
import { createTravelMage } from '../../entities/rudeus.js';
import { messages, onLangChange, renderBilingual } from '../../i18n/index.js';
import * as cameraRig from '../../systems/cameraRig.js';
import { createInteractionSystem } from '../../systems/interaction.js';
import { bindDuskLights } from '../../systems/lightingPresets.js';
import { createPlayerController, VILLAGE_RADIUS } from '../../systems/playerController.js';
import { createOutdoorScene } from '../../systems/renderer.js';
import { createRidingController } from '../../systems/riding.js';
import { createWaypoints } from '../../systems/waypoints.js';
import { createWaypointPrompt } from '../../ui/waypointPrompt.js';
import { createVillagers } from '../../systems/villagers.js';
import { createObservations } from '../../systems/observations.js';
import { requestInterior, switchScene } from '../sceneManager.js';
import { createBuenaBuildings, doors } from './buildings.js';
import { loadInnModels, resolveInnCollision } from './inn.js';
import { createBuenaProps } from './props.js';
import { createBuenaTerrain, getTerrainHeight } from './terrain.js';
import { createBuenaVegetation } from './vegetation.js';
import { createWindmill } from './windmill.js';

function mountVillageTitle(app) {
  const title = document.createElement('h1');
  title.className = 'village-title';
  app.appendChild(title);

  function renderTitle() {
    renderBilingual(title, messages.ui.villageName);
  }

  renderTitle();
  const unsubscribe = onLangChange(renderTitle);
  return () => {
    unsubscribe();
    title.remove();
  };
}

const entrances = BUENA_INTERIORS.map(room => ({
  ...doors.find(door => door.id === room.doorId),
  roomId: room.id, promptKey: room.promptKey, promptKeyPosition: room.promptKeyPosition, discoveryId: room.discoveryId,
  activate: () => requestInterior(true, room.doorId),
}));

function getDoor(position) {
  for (const door of entrances) {
    const dx = position.x - door.position.x;
    const dz = position.z - door.position.z;
    // At the south cottage the outer part of the 2.2 m waypoint still lets us knock.
    if (dx * dx + dz * dz <= 1.5 ** 2 && dx * Math.sin(door.facing) + dz * Math.cos(door.facing) >= -0.15) {
      return door;
    }
  }
  return null;
}

export async function createBuenaVillage({ app, camera, canvas, keyboard, returnPoint }) {
  const models = await loadInnModels();
  const scene = createOutdoorScene('warmAfternoon');
  const terrain = createBuenaTerrain();
  const buildings = createBuenaBuildings(models);
  bindDuskLights(scene, buildings.userData.setDusk);
  const mage = createTravelMage();
  const horse = createHorse();
  const eris = createEris();
  const erisHorse = createHorse({
    appearance: 'palomino',
    interaction: VILLAGE_LAYOUT.interactions.erisHorse,
  });
  const cartPosition = VILLAGE_LAYOUT.landmarks.handcart.position;
  const handcart = createHandcart({
    position: cartPosition,
    yaw: VILLAGE_LAYOUT.landmarks.handcart.yaw,
    roadPath: VILLAGE_LAYOUT.roads.main,
    getTerrainHeight,
  });
  const windmill = createWindmill();
  const vegetation = createBuenaVegetation();
  const villageProps = createBuenaProps();
  const waypoints = createWaypoints({
    getPosition: id => id === 'horse'
      ? horse.group.position
      : id === 'eris' ? erisHorse.group.position : null,
  });
  const observations = createObservations();
  const villagers = createVillagers();
  const walkingController = createPlayerController({
    resolveCollision: resolveInnCollision,
    position: returnPoint?.player.position ?? VILLAGE_LAYOUT.spawn,
    yaw: returnPoint?.player.yaw ?? 0,
    radius: VILLAGE_RADIUS,
  });
  let interaction;
  const riding = createRidingController({
    resolveCollision: resolveInnCollision,
    playerController: walkingController,
    horse,
    companion: {
      horse: erisHorse,
      rider: eris,
      standbyPosition: erisHorse.group.position,
      standbyYaw: erisHorse.group.rotation.y,
      dialogueKeys: ['rideTogetherTalk1', 'rideTogetherTalk2', 'rideTogetherTalk3', 'rideTogetherTalk4'],
      dialogueInterval: 7,
    },
    onCompanionDialogue: captionKey => interaction?.showAmbientCaption?.(captionKey),
    cameraRig,
    radius: VILLAGE_RADIUS,
    terrainHeight: getTerrainHeight,
  });
  const playerController = riding;
  if (returnPoint?.companionEnabled) riding.setCompanionEnabled(true);
  const erisTarget = {
    id: 'eris-companion',
    position: { x: 0, y: 0, z: 0 },
    radius: 2.8,
    promptKey: 'rideTogether',
    promptKeyPosition: 'after',
    captionKey: 'rideTogetherOn',
    discoveryId: 'eris-companion',
    captionDuration: 2.5,
    postCooldown: 0.5,
    distance: Infinity,
  };

  function getErisTarget(position) {
    const horsePosition = erisHorse.group.position;
    const distance = Math.hypot(position.x - horsePosition.x, position.z - horsePosition.z);
    if (distance > erisTarget.radius) return null;
    const enabled = riding.isCompanionEnabled();
    erisTarget.position.x = horsePosition.x;
    erisTarget.position.y = horsePosition.y;
    erisTarget.position.z = horsePosition.z;
    erisTarget.distance = distance;
    erisTarget.promptKey = enabled ? 'stopRidingTogether' : 'rideTogether';
    erisTarget.captionKey = enabled ? 'rideTogetherOff' : 'rideTogetherOn';
    erisTarget.onInteract = () => riding.setCompanionEnabled(!riding.isCompanionEnabled());
    return erisTarget;
  }
  scene.add(
    terrain,
    buildings,
    windmill.group,
    vegetation.group,
    villageProps.group,
    handcart.group,
    waypoints.group,
    observations.group,
    villagers.group,
    horse.group,
    erisHorse.group,
    mage.group,
    eris.group,
  );

  const removeTitle = mountVillageTitle(app);
  interaction = createInteractionSystem({
    waypoints,
    observations,
    villagers,
    handcart,
    playerController,
    riding,
    getDoor,
    getTarget: getErisTarget,
    cameraRig,
    keyboard,
    prompt: createWaypointPrompt(app),
  });
  const orbit = returnPoint?.orbit;
  cameraRig.initCameraRig(camera, canvas, orbit?.yaw ?? Math.PI, orbit);
  // The scene can be rendered during fade-in before its first gameplay tick.
  const initial = playerController.getState();
  mage.group.position.copy(initial.position);
  mage.group.rotation.y = initial.yaw;
  const erisPose = erisHorse.getRiderPose();
  eris.group.position.copy(erisPose.position);
  eris.group.rotation.y = erisPose.yaw;
  eris.setPose('ride-horse');
  eris.update(0, 'idle');
  cameraRig.update(0, mage.group.position);

  function onInterior(enter, doorId) {
    const door = entrances.find(entry => entry.id === doorId);
    if (!enter || !door) return;
    const params = {
      player: playerController.getState(),
      orbit: cameraRig.getOrbit(),
      companionEnabled: riding.isCompanionEnabled(),
    };
    return switchScene(door.roomId, { params });
  }

  function update(dt, player) {
    horse.update(dt, {
      speed: player.speed,
      mounted: riding.isMounted(),
      dustActive: riding.getDustActive?.(),
    });
    const visualPose = riding.getVisualPose?.() ?? player;
    mage.group.position.copy(visualPose.position);
    mage.group.rotation.y = visualPose.yaw;
    mage.setPose(riding.isMounted() ? 'ride-horse' : handcart.isPushing() ? 'push-handcart' : null);
    mage.update(dt, player.mode);
    handcart.update(dt);
    windmill.update(dt);
    terrain.userData.update?.(dt);
    buildings.userData.update?.(dt);
    villagers.update(dt, player.position);
  }

  function dispose() {
    interaction.dispose();
    waypoints.dispose();
    observations.dispose();
    villagers.dispose();
    riding.dispose();
    cameraRig.dispose();
    removeTitle();
  }

  return { scene, doors, playerController, cameraRig, interaction, onInterior, update, dispose };
}
