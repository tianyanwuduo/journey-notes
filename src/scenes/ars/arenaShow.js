import * as THREE from 'three';
import { createArenaRider } from '../../entities/arenaRider.js';
import { createHorse } from '../../entities/horse.js';
import { FLOOR_Y, SAND_Z } from './arenaLayout.js';

const DURATION = 14;
const TAU = Math.PI * 2;

// Nested ovals share a clock. The outside horse draws ahead on the bends
// and both riders regroup on the straight in front of the entrance.
function createPair(group, lane) {
  const horse = createHorse({ appearance: lane > 0 ? 'brown' : 'palomino' });
  const rider = createArenaRider(lane > 0 ? 0xb42536 : 0x174c75);
  const point = new THREE.Vector3();
  const rx = 14 + lane * 2.8;
  const rz = 8 + lane * 1.7;
  group.add(horse.group, rider.group);
  return function advance(dt, time) {
    const phase = (time / DURATION - 0.06) * TAU;
    const angle = phase + lane * (0.08 + 0.2 * Math.sin(phase) ** 2);
    const dx = rx * Math.cos(angle), dz = rz * Math.sin(angle);
    const speed = Math.hypot(dx, dz) * TAU / DURATION * (1 + lane * 0.2 * Math.sin(2 * phase));
    point.set(rx * Math.sin(angle), FLOOR_Y, -rz * Math.cos(angle));
    horse.setGroundPose(point, Math.atan2(dx, dz));
    horse.update(dt, { mounted: true, speed, dustActive: true });
    const seat = horse.getRiderPose();
    rider.group.position.copy(seat.position);
    rider.group.rotation.y = seat.yaw;
    rider.update(time, speed);
    return point;
  };
}

export function createArenaShow(arena, playerController, camera) {
  const group = new THREE.Group();
  group.name = 'ars-arena-double-ride';
  group.visible = false;
  arena.add(group);
  const outside = createPair(group, 1);
  const inside = createPair(group, -1);
  const focus = new THREE.Vector3();
  const eye = new THREE.Vector3();
  const orbit = new THREE.Quaternion();
  let time = 0;

  function stop() {
    if (!group.visible) return;
    group.visible = false;
    playerController.setLocked(false);
  }
  const leave = { id: 'ars-leave-show', promptKey: 'arsLeaveShow', promptKeyPosition: 'after', activate: stop };
  const watch = {
    id: 'ars-watch-show',
    discoveryId: 'ars-arena-show',
    position: arena.localToWorld(new THREE.Vector3(0, FLOOR_Y, -SAND_Z - 0.5)),
    radius: 3.5,
    promptKey: 'arsWatchShow',
    promptKeyPosition: 'after',
    captionKey: 'arsWatchShow',
    cooldown: 0.8,
    activate() {
      time = 0;
      playerController.setLocked(true);
      const player = playerController.getState();
      playerController.setPose(player.position, arena.rotation.y);
      group.visible = true;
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
    if (time >= DURATION) return stop();
    const a = outside(dt, time), b = inside(dt, time);
    focus.lerpVectors(a, b, 0.5);
    focus.y += 1.95;
    const back = Math.min(16, Math.max(10, 7 / camera.aspect));
    eye.set(focus.x * 0.56, 5.2 + 2.6 * Math.sin(time * Math.PI / DURATION), Math.max(-17, focus.z - back));
    arena.localToWorld(eye);
    arena.localToWorld(focus);
    // The rig has already produced this frame's normal follow pose. Blend
    // from it at the beginning and back to it as the riders finish the lap.
    const weight = THREE.MathUtils.smootherstep(Math.min(time, DURATION - time), 0, 0.85);
    orbit.copy(camera.quaternion);
    camera.position.lerp(eye, weight);
    camera.lookAt(focus);
    camera.quaternion.slerp(orbit, 1 - weight);
  }
  return { getTarget, update, dispose: stop };
}
