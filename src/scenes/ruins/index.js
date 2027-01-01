import * as THREE from 'three';
import { RUINS_OBSERVATIONS } from '../../data/ruinsObservations.js';
import { WORLD_STOPS } from '../../data/worldStops.js';
import { createTravelMage } from '../../entities/rudeus.js';
import { onLangChange, renderBilingual } from '../../i18n/index.js';
import * as cameraRig from '../../systems/cameraRig.js';
import { createInteractionSystem } from '../../systems/interaction.js';
import { bindDuskLights } from '../../systems/lightingPresets.js';
import { createPlayerController } from '../../systems/playerController.js';
import { createWaypointPrompt } from '../../ui/waypointPrompt.js';
import { haloTexture } from '../interiors/textures.js';
import { createChamber, RIM_RADIUS, WALL_RADIUS } from './chamber.js';
import { createCircles } from './circles.js';
import { createCrystals } from './crystals.js';
import { createTorches } from './torches.js';

const station = WORLD_STOPS.find(stop => stop.id === 'magic_ruins');
const eyeHeight = 2.43, wall = WALL_RADIUS - 0.64, playerRadius = 0.34;

function createChamberLight() {
  const scene = new THREE.Scene();
  scene.name = 'magic-ruins';
  scene.background = new THREE.Color(0x070915);
  scene.fog = new THREE.Fog(0x081226, 9, 38);
  const sky = new THREE.HemisphereLight(0x91cdff, 0x6974ae, 0.79);
  const key = new THREE.DirectionalLight(0xbbebff, 1.16);
  key.position.set(-7, 19, 8);
  key.castShadow = true;
  key.shadow.radius = 2;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.025;
  key.shadow.bias = -0.0003;
  Object.assign(key.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, far: 46 });
  key.shadow.camera.updateProjectionMatrix();
  scene.add(sky, key);
  return scene;
}

function createMovement(obstacles) {
  const normal = new THREE.Vector3();
  const solids = [{ x: 0, z: 0, radius: RIM_RADIUS }, ...obstacles];
  function slide(position, velocity, overlap) {
    if (normal.lengthSq() === 0) normal.set(0, 0, 1);
    normal.normalize();
    position.addScaledVector(normal, overlap);
    const speed = velocity.dot(normal);
    if (speed < 0) velocity.addScaledVector(normal, -speed);
  }
  return (position, velocity, dt) => {
    position.addScaledVector(velocity, dt);
    // Preserve tangential movement around the rim and resolve adjoining
    // column bases and geodes without cancelling the player's entire step.
    for (let pass = 0; pass < 4; pass++) {
      let blocked = false;
      for (const { x, z, radius } of solids) {
        normal.set(position.x - x, 0, position.z - z);
        const limit = radius + playerRadius;
        if (normal.lengthSq() >= limit * limit) continue;
        slide(position, velocity, limit - normal.length());
        blocked = true;
      }
      normal.set(-position.x, 0, -position.z);
      const outside = normal.length() - (wall - playerRadius);
      if (outside > 0) slide(position, velocity, outside);
      else if (!blocked) break;
    }
  };
}

function createRuinsCamera(camera, canvas, orbit, obstacles, mage) {
  const zoom = camera.zoom;
  cameraRig.initCameraRig(camera, canvas, orbit?.yaw ?? 0, {
    eyeHeight, distance: orbit?.distance ?? 5.6, pitch: orbit?.pitch ?? 0.365,
    minPitch: -0.35, maxDistance: 7.8, aerialHeight: 10.5, // Below the central dome.
  });
  const ray = new THREE.Ray();
  const target = new THREE.Vector3();
  const { smoothstep } = THREE.MathUtils;
  let clearance = Infinity;
  function update(dt, position, elapsed) {
    const wide = zoom * 0.64 * THREE.MathUtils.clamp(camera.aspect, 0.62, 1);
    if (camera.zoom !== wide) {
      camera.zoom = wide;
      camera.updateProjectionMatrix();
    }
    cameraRig.update(dt, position, elapsed);
    ray.origin.copy(position).y += eyeHeight;
    const d = ray.direction.subVectors(camera.position, ray.origin);
    // Lift the view over the traveller's shoulder only while looking into
    // the well. Leave the saved orbit and manual high/low angles intact.
    const r = Math.hypot(position.x, position.z), horizontal = Math.hypot(d.x, d.z);
    const facing = (position.x * d.x + position.z * d.z) / Math.max(0.001, r * horizontal);
    const lift = (1 - cameraRig.getCinematicWeight())
      * (1 - smoothstep(r, RIM_RADIUS + playerRadius, 8.1)) * smoothstep(facing, 0.35, 0.98)
      * smoothstep(d.y, 0, 1.35) * (1 - smoothstep(d.y, 2.1, 4.5));
    if (lift > 0) {
      camera.position.y += 2.65 * lift;
      target.copy(ray.origin).addScaledVector(position, -lift * 1.25 / r);
      camera.lookAt(target);
      d.subVectors(camera.position, ray.origin);
    }
    const distance = d.length();
    d.normalize();
    const planar = Math.max(1e-6, d.x * d.x + d.z * d.z);
    const along = position.x * d.x + position.z * d.z;
    // Exit the wall cylinder, or the high central nave above the gallery.
    const exit = radius => (Math.sqrt(Math.max(0, along * along + planar * (radius * radius - r * r))) - along) / planar;
    let limit = Math.min(distance, exit(wall) - 0.22);
    if (d.y > 0 && camera.position.y > 4.54) {
      limit = Math.min(limit, Math.max((4.54 - eyeHeight) / d.y, r < 10.35 ? exit(10.35) : 0));
    }
    // Low broken columns can be seen over; a high boom must still stop
    // before crossing a full pillar or a brazier.
    for (const { x, z, radius, height } of obstacles) {
      if (height + 0.16 < Math.min(eyeHeight, camera.position.y)) continue;
      const dx = x - position.x, dz = z - position.z;
      const projection = dx * d.x + dz * d.z;
      const chordSq = projection ** 2 - planar * (dx * dx + dz * dz - (radius + 0.14) ** 2);
      if (projection <= 0 || chordSq < 0) continue;
      const chord = Math.sqrt(chordSq);
      let entry = (projection - chord) / planar;
      if (height + 0.16 < eyeHeight) entry = Math.max(entry, (height + 0.16 - eyeHeight) / d.y);
      if (entry > (projection + chord) / planar || eyeHeight + entry * d.y > height + 0.161) continue;
      limit = Math.min(limit, entry - 0.18);
    }
    clearance = Math.max(0.12, Math.min(limit, clearance + dt * 10));
    if (clearance < distance) ray.at(clearance, camera.position);
    else clearance = Infinity;
    mage.group.visible = clearance > 1.42;
  }
  function dispose() {
    cameraRig.dispose();
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
  }
  return { ...cameraRig, update, dispose };
}

function mountTitle(app) {
  if (!app) return () => {};
  const title = document.createElement('h1');
  title.className = 'village-title ruins-title';
  const render = () => renderBilingual(title, station.name);
  render();
  app.appendChild(title);
  const unsubscribe = onLangChange(render);
  return () => {
    unsubscribe();
    title.remove();
  };
}

function createRuinsInteraction(app, keyboard) {
  if (!app || !keyboard) return null;
  const prompt = createWaypointPrompt(app);
  let observing = false;
  const targets = RUINS_OBSERVATIONS.map(({ id, kind, position, radius, captionKey }) => ({
    id, kind, position, radius, captionKey, captionDuration: 4.5, captionSeparator: '',
    promptKey: 'observe', promptKeyPosition: 'after',
    onInteract() {
      observing = true;
      prompt.setWaypoint(null);
      app.classList.add('is-ruins-observation');
    },
    onEnd() {
      observing = false;
      app.classList.remove('is-ruins-observation');
    },
  }));
  return createInteractionSystem({
    keyboard, prompt,
    getTarget({ x, z }) {
      if (observing) return null;
      // The pit boundary turns the central target into a walkable annulus.
      for (const target of targets) {
        const distance = Math.hypot(x - target.position.x, z - target.position.z);
        if (distance <= target.radius) return target;
      }
      return null;
    },
  });
}

export function createMagicRuins({ app, camera, canvas, keyboard, returnPoint } = {}) {
  const scene = createChamberLight();
  const { group, obstacles } = createChamber();
  const halo = haloTexture();
  const torches = createTorches(halo, obstacles);
  const crystals = createCrystals(halo, obstacles);
  const circles = createCircles(halo);
  bindDuskLights(scene, dusk => {
    torches.setDusk(dusk);
    circles.setDusk(dusk);
  });
  const mage = createTravelMage({ yellowCloak: true });
  scene.add(group, torches.group, crystals.group, circles.group, mage.group);
  const playerController = createPlayerController({
    position: returnPoint?.player?.position ?? { x: 0, y: 0, z: 7.65 },
    yaw: returnPoint?.player?.yaw ?? Math.PI,
    move: createMovement(obstacles),
  });
  const rig = createRuinsCamera(camera, canvas, returnPoint?.orbit, obstacles, mage);
  const interaction = createRuinsInteraction(app, keyboard);
  const removeTitle = mountTitle(app);
  let time = 0;
  function update(dt, player = playerController.getState()) {
    time += dt;
    mage.group.position.copy(player.position);
    mage.group.rotation.y = player.yaw;
    mage.update(dt, player.mode);
    torches.update(time);
    crystals.update(time);
    circles.update(time);
  }
  update(0);
  rig.update(0, mage.group.position);
  function dispose() {
    interaction?.dispose();
    rig.dispose();
    removeTitle();
  }
  return { scene, playerController, cameraRig: rig, interaction, update, dispose };
}
