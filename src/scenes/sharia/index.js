import * as THREE from 'three';
import { WORLD_STOPS } from '../../data/worldStops.js';
import { createTravelMage } from '../../entities/rudeus.js';
import { onLangChange, renderBilingual } from '../../i18n/index.js';
import * as cameraRig from '../../systems/cameraRig.js';
import { createPlayerController } from '../../systems/playerController.js';
import { bindDuskLights } from '../../systems/lightingPresets.js';
import { createOutdoorScene } from '../../systems/renderer.js';
import { createShariaInn } from './inn.js';
import { createSnowfall } from './snow.js';
import { createSnowLetter } from './snowLetter.js';
import { load } from '../../systems/save.js';
import { createStreet, HALF_LENGTH, HALF_WIDTH } from './street.js';

const station = WORLD_STOPS.find(stop => stop.id === 'sharia');
const eyeHeight = 1.68;
const lane = new THREE.Box3(
  new THREE.Vector3(-HALF_WIDTH + 1.42, 0, -HALF_LENGTH + 0.86),
  new THREE.Vector3(HALF_WIDTH - 1.42, 22, HALF_LENGTH - 1.42),
);

function createMovement(obstacles) {
  const radius = 0.34;
  const bounds = obstacles.map(box => box.clone().expandByScalar(radius));
  function step(position, velocity, dt, axis, other) {
    const next = position[axis] + velocity[axis] * dt;
    let limit = THREE.MathUtils.clamp(next, lane.min[axis] + radius, lane.max[axis] - radius);
    for (const { min, max } of bounds) {
      if (position[other] <= min[other] || position[other] >= max[other]) continue;
      if (position[axis] <= min[axis]) limit = Math.min(limit, min[axis]);
      if (position[axis] >= max[axis]) limit = Math.max(limit, max[axis]);
    }
    if (limit !== next) velocity[axis] = 0;
    position[axis] = limit;
  }
  return (position, velocity, dt) => {
    step(position, velocity, dt, 'x', 'z');
    step(position, velocity, dt, 'z', 'x');
  };
}

function createStreetCamera(camera, canvas, orbit, street, mage) {
  const zoom = camera.zoom;
  cameraRig.initCameraRig(camera, canvas, orbit?.yaw ?? 0, {
    eyeHeight, distance: orbit?.distance ?? 5.35, pitch: orbit?.pitch ?? -0.025,
  });
  const ray = new THREE.Ray();
  const hit = new THREE.Vector3();
  const blockers = [...street.obstacles, ...street.shopCanopies];
  let clearance = Infinity;
  return {
    ...cameraRig,
    update(dt, position, elapsed) {
      const streetZoom = zoom * 0.77 * THREE.MathUtils.clamp(camera.aspect, 0.72, 1);
      if (camera.zoom !== streetZoom) {
        camera.zoom = streetZoom;
        camera.updateProjectionMatrix();
      }
      cameraRig.update(dt, position, elapsed);
      // Keep the desired orbit intact. Shorten only the rendered boom near a
      // wall or a tree, and ease back out after rounding the corner.
      ray.origin.copy(position).y += eyeHeight;
      ray.direction.subVectors(camera.position, ray.origin);
      const length = ray.direction.length();
      ray.direction.normalize();
      let limit = length;
      if (ray.intersectBox(lane, hit)) limit = Math.min(limit, ray.origin.distanceTo(hit) - 0.17);
      for (const box of blockers) {
        if (ray.intersectBox(box, hit)) limit = Math.min(limit, ray.origin.distanceTo(hit) - 0.28);
      }
      clearance = Math.max(0.15, Math.min(limit, clearance + dt * 10));
      if (clearance < length) ray.at(clearance, camera.position);
      else clearance = Infinity;
      mage.group.visible = clearance > 1.45;
    },
    dispose() {
      cameraRig.dispose();
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    },
  };
}

function mountTitle(app) {
  if (!app) return () => {};
  const title = document.createElement('h1');
  title.className = 'village-title sharia-title';
  app.appendChild(title);
  const render = () => renderBilingual(title, station.name);
  render();
  const unsubscribe = onLangChange(render);
  return () => {
    unsubscribe();
    title.remove();
  };
}

export function createSharia({ app, camera, canvas, keyboard, returnPoint } = {}) {
  const scene = createOutdoorScene('snowTwilight');
  scene.name = 'sharia-winter-dusk';
  const street = createStreet();
  bindDuskLights(scene, street.setDusk);
  const inn = createShariaInn(street, app);
  street.obstacles.push(...inn.obstacles);
  const { discovered } = load();
  const letter = createSnowLetter({
    obstacles: street.obstacles,
    completed: discovered.includes('snow-letter-delivered'),
    carrying: discovered.includes('snow-letter-picked'),
  });
  scene.add(letter.group);
  const snow = createSnowfall(HALF_WIDTH * 2, HALF_LENGTH * 2);
  const mage = createTravelMage();
  scene.add(street.group, snow.points, mage.group);
  const playerController = createPlayerController({
    position: returnPoint?.player?.position ?? { x: 0, y: 0, z: 18 },
    yaw: returnPoint?.player?.yaw ?? Math.PI,
    move: createMovement(street.obstacles),
  });
  const rig = createStreetCamera(camera, canvas, returnPoint?.orbit, street, mage);
  const interaction = inn.bindInteraction(playerController, keyboard, letter.getTarget);
  const removeTitle = mountTitle(app);

  function update(dt, player = playerController.getState()) {
    mage.group.position.copy(player.position);
    mage.group.rotation.y = player.yaw;
    mage.update(dt, player.mode);
    snow.update(dt);
    letter.update(dt);
    inn.update(dt, camera, mage);
  }
  update(0);
  rig.update(0, mage.group.position);

  function dispose() {
    interaction?.dispose();
    rig.dispose();
    removeTitle();
  }
  return { scene, playerController, cameraRig: rig, interaction, interactiveTable: inn.interactiveTable, update, dispose };
}
