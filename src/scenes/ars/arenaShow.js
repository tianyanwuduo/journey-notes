import * as THREE from 'three';
import { createArenaRider } from '../../entities/arenaRider.js';
import { createHorse } from '../../entities/horse.js';
import { FLOOR_Y } from './arenaLayout.js';

const DURATION = 9.6;
const BLEND = 0.8;
const TAU = Math.PI * 2;

// Change lanes twice per lap. The lead is greatest precisely when the
// lanes cross, so the second horse passes through the first one's wake.
function createPair(group, lane) {
  const horse = createHorse({ appearance: lane > 0 ? 'brown' : 'palomino' });
  const rider = createArenaRider(lane > 0 ? 0xb42536 : 0x174c75);
  const point = new THREE.Vector3();
  horse.group.rotation.order = 'YXZ';
  group.add(horse.group, rider.group);
  return function advance(dt, time) {
    const phase = time * TAU / DURATION;
    const offset = lane * 2.4 * Math.cos(phase);
    const angle = phase + 0.72 + lane * 0.255 * Math.sin(phase);
    const rx = 15.5 + offset, rz = 9 + offset;
    const sin = Math.sin(angle), cos = Math.cos(angle);
    const drift = -lane * 2.4 * Math.sin(phase);
    const turn = 1 + lane * 0.255 * Math.cos(phase);
    const dx = drift * sin + rx * cos * turn;
    const dz = drift * cos - rz * sin * turn;
    const speed = Math.hypot(dx, dz) * TAU / DURATION;

    // A staggered pair of jumps, then a shared leap on the far straight.
    const beat = time < DURATION / 2 ? 2.4 - lane * 0.37 : 7.15;
    const jumpTime = THREE.MathUtils.clamp((time - beat) / 0.58, -1, 1);
    const lift = (1 - jumpTime ** 2) ** 2;
    point.set(rx * sin, FLOOR_Y + 1.55 * lift, rz * cos);
    horse.setGroundPose(point, Math.atan2(dx, dz));
    horse.group.rotation.x = 0.55 * jumpTime * (1 - jumpTime ** 2);
    horse.update(dt, { mounted: true, speed, lift, dustActive: lift === 0 });
    const seat = horse.getRiderPose();
    rider.group.position.subVectors(seat.position, point).applyQuaternion(horse.group.quaternion).add(point);
    rider.group.quaternion.copy(horse.group.quaternion);
    rider.update(time, speed, lift);
    return point;
  };
}

export function createArenaShow(arena, playerController, camera, onWatchingChange) {
  const group = new THREE.Group();
  group.name = 'ars-arena-double-ride';
  group.visible = false;
  arena.add(group);
  const chestnut = createPair(group, 1);
  const palomino = createPair(group, -1);
  const focus = new THREE.Vector3();
  const eye = new THREE.Vector3();
  const angles = new THREE.Euler(0, 0, 0, 'YXZ');
  const rotation = new THREE.Quaternion();
  let time = 0;
  let followZoom;

  function stop() {
    if (!group.visible) return;
    group.visible = false;
    playerController.setLocked(false);
    if (camera.zoom !== followZoom) {
      camera.zoom = followZoom;
      camera.updateProjectionMatrix();
    }
    onWatchingChange?.(false);
  }
  const leave = { id: 'ars-leave-show', hidePrompt: true, activate: stop };
  const watch = {
    id: 'ars-watch-show',
    discoveryId: 'ars-arena-show',
    position: arena.localToWorld(new THREE.Vector3(0, FLOOR_Y, 0)),
    radius: 2.6,
    promptKey: 'arsWatchShow',
    promptKeyPosition: 'after',
    activate() {
      time = 0;
      followZoom = camera.zoom;
      playerController.setLocked(true);
      playerController.setPose(null);
      group.visible = true;
      onWatchingChange?.(true);
    },
  };

  function getTarget(position) {
    if (group.visible) return leave;
    watch.distance = Math.hypot(position.x - watch.position.x, position.z - watch.position.z);
    return watch.distance <= watch.radius ? watch : null;
  }

  function update(dt) {
    if (!group.visible) return;
    time += dt;
    if (time >= DURATION - 1e-8) return stop();
    const a = chestnut(dt, time), b = palomino(dt, time);
    focus.lerpVectors(a, b, 0.5);
    focus.y = FLOOR_Y + 1.95 + (focus.y - FLOOR_Y) * 0.45;
    // Hold the shot's heading through each blend so even a player facing
    // the opposite way gets one continuous turn across the ±PI seam.
    const sweep = THREE.MathUtils.smoothstep(time, BLEND, DURATION - BLEND);
    const azimuth = (sweep - 0.5) * 3.08;
    const rise = 4.65 + 2.2 * Math.cos(time / DURATION * TAU * 2);
    eye.set(focus.x + 12 * Math.sin(azimuth), focus.y + rise, focus.z + 12 * Math.cos(azimuth));
    arena.localToWorld(eye);
    // The rig has already produced this frame's normal follow pose. Blend
    // from it at the beginning and back to it as the riders finish the lap.
    const weight = THREE.MathUtils.smootherstep(Math.min(time, DURATION - time), 0, BLEND);
    angles.x = -Math.atan2(rise, 12);
    angles.y = arena.rotation.y + azimuth;
    rotation.setFromEuler(angles);
    camera.position.lerp(eye, weight);
    camera.quaternion.slerp(rotation, weight);
    if (camera.aspect < 1.3) {
      camera.zoom = followZoom * THREE.MathUtils.lerp(1, camera.aspect / 1.3, weight);
      camera.updateProjectionMatrix();
    }
  }
  return { getTarget, update, isPlaying: () => group.visible, dispose: stop };
}
