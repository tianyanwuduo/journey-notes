import * as THREE from 'three';
import { FOREST_MEMORY } from '../../data/forestMemory.js';
import { createForestCompanion } from '../../entities/forestCompanion.js';
import { CAPTION_DURATION, createInteractionSystem } from '../../systems/interaction.js';
import { createWaypointPrompt } from '../../ui/waypointPrompt.js';

const restingYaw = -1.65;
const duration = FOREST_MEMORY.captionKeys.length * CAPTION_DURATION;
const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function createReunion(app, keyboard, playerController) {
  const companion = createForestCompanion();
  const { group } = companion;
  group.position.set(0.8, 0, 0.64);
  group.rotation.y = restingYaw;
  const { x, z } = group.position;
  const obstacle = { x, z, radius: 0.39, height: 1.83 };
  let active = false, elapsed = 0;
  const target = {
    id: FOREST_MEMORY.id, kind: 'memory', position: group.position, radius: 2.5,
    promptKey: 'talk', promptKeyPosition: 'after', captionSeparator: '',
    captionKeys: FOREST_MEMORY.captionKeys, captionDuration: duration, postCooldown: 0.65,
    onInteract() {
      active = true;
      elapsed = 0;
      playerController.setLocked(true);
      app.classList.add('is-forest-reunion');
    },
    onEnd() {
      active = false;
      playerController.setLocked(false);
      app.classList.remove('is-forest-reunion');
    },
  };
  const interaction = app && keyboard ? createInteractionSystem({
    playerController, keyboard, prompt: createWaypointPrompt(app),
    getTarget(position) {
      if (active) return null;
      target.distance = Math.hypot(position.x - x, position.z - z);
      return target.distance <= target.radius ? target : null;
    },
  }) : null;

  const aim = new THREE.Vector3(x, 1.08, z);
  const follow = new THREE.Quaternion();
  function update(dt, player, camera, mage) {
    const facing = active ? Math.atan2(player.position.x - x, player.position.z - z) : restingYaw;
    group.rotation.y += turn(group.rotation.y, facing) * (1 - Math.exp(-dt * (active ? 4.8 : 1.8)));
    companion.update(dt, active);
    if (!active) return;
    elapsed += dt;
    const mix = THREE.MathUtils.smoothstep(Math.min(elapsed, duration - elapsed), 0, 1.15);
    const progress = THREE.MathUtils.smoothstep(elapsed, 0, duration);
    // Approach along an arc, so even a shot starting behind the companion
    // never interpolates through her. The ordinary follow rig runs underneath.
    const dx = camera.position.x - x, dz = camera.position.z - z;
    const start = Math.atan2(dx, dz);
    const yaw = start + turn(start, facing + 0.23) * mix;
    const halfFov = Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV() / 2));
    const distance = Math.max(1.07, 0.67 / camera.aspect) * (1.16 - 0.16 * progress) / halfFov;
    const radius = THREE.MathUtils.lerp(Math.hypot(dx, dz), distance, mix);
    camera.position.set(x + radius * Math.sin(yaw), THREE.MathUtils.lerp(camera.position.y, 1.47, mix),
      z + radius * Math.cos(yaw));
    follow.copy(camera.quaternion);
    camera.lookAt(aim);
    camera.quaternion.slerp(follow, 1 - mix);
    if (mix > 0.08) mage.group.visible = false;
  }
  return { group, obstacle, interaction, update, isActive: () => active };
}
