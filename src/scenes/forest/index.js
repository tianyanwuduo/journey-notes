import * as THREE from 'three';
import { FOREST_MEMORY } from '../../data/forestMemory.js';
import { WORLD_STOPS } from '../../data/worldStops.js';
import { createTravelMage } from '../../entities/rudeus.js';
import { onLangChange, renderBilingual } from '../../i18n/index.js';
import * as cameraRig from '../../systems/cameraRig.js';
import { createPlayerController } from '../../systems/playerController.js';
import { createOutdoorScene } from '../../systems/renderer.js';
import { CLEARING_RADIUS, createGrove } from './grove.js';
import { createReunion } from './reunion.js';
import { createSunbeams, SUN_DIRECTION } from './sunbeams.js';

const station = WORLD_STOPS.find(stop => stop.id === FOREST_MEMORY.stationId);
const eyeHeight = 2.15;

function createForestLight() {
  const scene = createOutdoorScene('warmAfternoon', {
    zenith: 0xb9ebca, lowSky: 0xfff5b4, fogColor: 0x70ab96, belowHorizon: 0x365c52,
    sun: 0xffe3a0, skyLight: 0xbdebd8, groundLight: 0x559177, fill: 0xffddb1,
    fogDensity: 0.026, sunDirection: SUN_DIRECTION.toArray(), sunIntensity: 2.65, shadowRadius: 2.4,
  });
  scene.name = 'ancient-forest-clearing';
  const sun = scene.getObjectByName('sun');
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24 });
  sun.shadow.camera.updateProjectionMatrix();
  return scene;
}

function createMovement(obstacles) {
  const normal = new THREE.Vector3();
  function push(position, velocity, distance) {
    if (!normal.lengthSq()) normal.set(0, 0, 1);
    normal.normalize();
    position.addScaledVector(normal, distance);
    const inward = velocity.dot(normal);
    if (inward < 0) velocity.addScaledVector(normal, -inward);
  }
  return (position, velocity, dt) => {
    position.addScaledVector(velocity, dt);
    // Resolve overlaps between neighbouring root sections without cancelling
    // the tangential component of a step along the bark.
    for (let pass = 0; pass < 3; pass++) {
      let blocked = false;
      for (const { x, z, radius } of obstacles) {
        normal.set(position.x - x, 0, position.z - z);
        const limit = radius + 0.34;
        if (normal.lengthSq() >= limit * limit) continue;
        push(position, velocity, limit - normal.length());
        blocked = true;
      }
      if (!blocked) break;
    }
    const outside = normal.set(-position.x, 0, -position.z).length() - CLEARING_RADIUS;
    if (outside > 0) push(position, velocity, outside);
  };
}

function createForestCamera(camera, canvas, orbit, obstacles, mage) {
  const zoom = camera.zoom;
  cameraRig.initCameraRig(camera, canvas, orbit?.yaw ?? 0, {
    eyeHeight, distance: orbit?.distance ?? 6.1, pitch: orbit?.pitch ?? -0.015, minPitch: -0.36,
    aerialHeight: 10, // Stay below the canopy.
  });
  const ray = new THREE.Ray();
  // Leave space for the near plane and the irregular bark ridges. Low
  // branches and roots are wider at the foot than at eye level.
  const blockers = obstacles.map(({ x, z, radius, height }) => ({
    x, z, radius: radius + 0.15, height: height + 0.18,
  }));
  let clearance = Infinity;
  return {
    ...cameraRig,
    update(dt, position, elapsed) {
      const wide = zoom * 0.68 * THREE.MathUtils.clamp(camera.aspect, 0.68, 1);
      if (camera.zoom !== wide) {
        camera.zoom = wide;
        camera.updateProjectionMatrix();
      }
      cameraRig.update(dt, position, elapsed);
      ray.origin.copy(position).y += eyeHeight;
      ray.direction.subVectors(camera.position, ray.origin);
      const distance = ray.direction.length();
      ray.direction.normalize();
      let limit = distance;
      // Clip the boom to the same round profiles as walking. A ray above a
      // low root can pass over it, even when the player is right next to it.
      const d = ray.direction, horizontal = d.x * d.x + d.z * d.z;
      for (const { x, z, radius, height } of blockers) {
        if (height < Math.min(camera.position.y, ray.origin.y) || horizontal < 1e-6) continue;
        const dx = x - position.x, dz = z - position.z;
        const along = dx * d.x + dz * d.z;
        const chordSq = along * along - horizontal * (dx * dx + dz * dz - radius * radius);
        if (along <= 0 || chordSq < 0) continue;
        const chord = Math.sqrt(chordSq);
        let entry = (along - chord) / horizontal;
        if (height < ray.origin.y) entry = Math.max(entry, (height - ray.origin.y) / d.y);
        if (entry > (along + chord) / horizontal || ray.origin.y + entry * d.y > height + 1e-5) continue;
        limit = Math.min(limit, entry - 0.22);
      }
      clearance = Math.max(0.15, Math.min(limit, clearance + dt * 10));
      if (clearance < distance) ray.at(clearance, camera.position);
      else clearance = Infinity;
      mage.group.visible = clearance > 1.5;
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
  title.className = 'village-title forest-title';
  app.appendChild(title);
  const render = () => renderBilingual(title, station.name);
  render();
  const unsubscribe = onLangChange(render);
  return () => {
    unsubscribe();
    title.remove();
  };
}

export function createForestClearing({ app, camera, canvas, keyboard, returnPoint } = {}) {
  const scene = createForestLight();
  const grove = createGrove();
  const light = createSunbeams(scene.getObjectByName('sun').position);
  const mage = createTravelMage();
  scene.add(grove.group, light.group, mage.group);
  const playerController = createPlayerController({
    position: returnPoint?.player?.position ?? { x: 0, y: 0, z: 10 },
    yaw: returnPoint?.player?.yaw ?? Math.PI,
    move: createMovement(grove.obstacles),
  });
  const reunion = createReunion(app, keyboard, playerController);
  scene.add(reunion.group);
  grove.obstacles.push(reunion.obstacle);
  const rig = createForestCamera(camera, canvas, returnPoint?.orbit, grove.obstacles, mage);
  const removeTitle = mountTitle(app);
  function update(dt, player = playerController.getState()) {
    mage.group.position.copy(player.position);
    mage.group.rotation.y = player.yaw;
    mage.update(dt, reunion.isActive() ? 'idle' : player.mode);
    light.update(dt);
    reunion.update(dt, player, camera, mage);
  }
  update(0);
  rig.update(0, mage.group.position);

  function dispose() {
    reunion.interaction?.dispose();
    rig.dispose();
    removeTitle();
  }
  return { scene, playerController, cameraRig: rig, interaction: reunion.interaction, update, dispose };
}
