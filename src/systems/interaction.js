import { load, patch } from './save.js';
import { messages } from '../i18n/index.js';

export { PROGRESS_STORAGE_KEY } from './save.js';
export const CAPTION_DURATION = 3.5;
export const FLASH_DURATION = 180;

export function createInteractionSystem({
  waypoints,
  observations,
  villagers,
  handcart,
  riding,
  playerController,
  cameraRig,
  keyboard,
  prompt,
  getDoor,
  getTarget,
}) {
  let cooldown = 0;
  let captionTime = 0;
  let captionIndex = 0;
  let actionCooldown = 0;
  let activeTarget = null;
  // The keyboard outlives scenes. A held E must not activate the door on the other side.
  let interactionWasDown = Boolean(keyboard.state.KeyE);

  function discover(id) {
    const { discovered } = load();
    if (!discovered.includes(id)) patch({ discovered: [...discovered, id] });
  }

  function observe(id) {
    const { observed } = load();
    if (observed.includes(id)) return false;
    patch({ observed: [...observed, id] });
    return true;
  }

  function finishTarget(completed = false) {
    if (!activeTarget) return;
    const target = activeTarget;
    activeTarget = null;
    // Scene teardown also ends the shot, but only the last line earns a memory.
    if (completed && target.kind === 'memory') discover(target.id);
    target.onEnd?.();
    if (target.holdCamera) cameraRig.cancelEase();
  }

  function trigger(target) {
    const duration = target.captionDuration ?? CAPTION_DURATION;
    const postCooldown = target.postCooldown ?? 0;
    let result = null;
    if (target.kind === 'flavor') {
      result = target.onTaste?.();
      if (result?.captionKey) target.captionKey = result.captionKey;
      if (result?.progress) {
        target.progress = result.progress;
        prompt.showFlavorToast?.(result.progress);
      }
      if (result?.unlocked) prompt.notifyUnlock?.();
    } else if (target.kind === 'observation') {
      const unlocked = observe(target.discoveryId ?? target.id);
      const progress = target.getProgress?.();
      if (progress) {
        target.progress = progress;
        prompt.showObservationToast?.(progress);
      }
      if (unlocked) prompt.notifyUnlock?.();
    } else if (target.kind === 'memory') {
      captionIndex = 0;
      target.captionKey = target.captionKeys[0];
    } else {
      discover(target.discoveryId ?? target.id);
    }
    cooldown = duration + postCooldown;
    captionTime = duration;
    activeTarget = target;
    if (target.camera) {
      cameraRig.easeTo({
        ...target.camera,
        duration: target.camera.duration ?? 1.6,
        hold: Boolean(target.holdCamera),
      });
    }
    target.onInteract?.(result);
    prompt.showCaption(target);
    prompt.flash(FLASH_DURATION);
  }

  function applyCartPose(pose, speed = 0, mode = 'idle') {
    if (!pose) return;
    playerController?.setPose(pose.position, pose.yaw, speed, mode);
  }

  function releaseHandcart() {
    if (!handcart?.isPushing()) return;
    const pose = handcart.getPlayerPose();
    handcart.stopPush();
    applyCartPose(pose);
    playerController?.setLocked(false);
  }

  function update(dt, playerPos) {
    const safeDt = Math.max(0, dt);
    // Captions and the E cooldown share game time, including pauses.
    cooldown = Math.max(0, cooldown - safeDt);
    if (captionTime > 0) {
      captionTime = Math.max(0, captionTime - safeDt);
      if (captionTime === 0) {
        prompt.hideCaption();
        finishTarget(true);
      } else if (activeTarget?.kind === 'memory') {
        const { captionKeys, captionDuration } = activeTarget;
        const index = Math.min(captionKeys.length - 1, Math.floor((1 - captionTime / captionDuration) * captionKeys.length));
        if (index !== captionIndex) {
          captionIndex = index;
          activeTarget.captionKey = captionKeys[index];
          prompt.showCaption(activeTarget);
        }
      }
    }
    actionCooldown = Math.max(0, actionCooldown - safeDt);

    if (riding?.isMounted()) {
      // Keep shared markers and wildlife alive while mounted, but reserve E
      // for dismounting and suppress every other interaction target.
      waypoints?.update(safeDt, playerPos);
      observations?.update(safeDt, playerPos);
      const mountedTarget = riding.getInteraction(playerPos);
      prompt.setWaypoint(mountedTarget);
      const interactionDown = Boolean(keyboard.state.KeyE);
      if (interactionDown && !interactionWasDown) {
        riding.dismount();
        prompt.setWaypoint(null);
      }
      interactionWasDown = interactionDown;
      return mountedTarget;
    }

    if (handcart?.isPushing()) {
      const interactionDown = Boolean(keyboard.state.KeyE);
      if (interactionDown && !interactionWasDown) {
        releaseHandcart();
      } else {
        const result = handcart.updatePush(safeDt, keyboard.state, playerPos);
        applyCartPose(result, result?.speed, result?.mode);
        if (result?.released) playerController?.setLocked(false);
      }
      prompt.setWaypoint(null);
      interactionWasDown = interactionDown;
      return null;
    }

    const waypoint = waypoints?.update(safeDt, playerPos);
    const door = getDoor?.(playerPos);
    const target = getTarget?.(playerPos);
    const handcartTarget = handcart?.getInteraction(playerPos);
    const villager = villagers?.getNearest(playerPos);
    const observation = observations?.update(safeDt, playerPos);
    const horseTarget = riding?.getInteraction(playerPos);
    const nearest = door ?? target ?? handcartTarget ?? villager ?? observation ?? horseTarget ?? waypoint ?? null;
    prompt.setWaypoint(nearest?.hidePrompt ? null : nearest);
    const interactionDown = Boolean(keyboard.state.KeyE);
    if (interactionDown && !interactionWasDown) {
      if (door) {
        if (!door.cooldown || actionCooldown <= 0) {
          if (door.discoveryId) discover(door.discoveryId);
          if (door.captionKey) {
            cooldown = CAPTION_DURATION;
            captionTime = CAPTION_DURATION;
            actionCooldown = Math.max(0, door.cooldown ?? 0);
            prompt.showCaption(door);
            prompt.flash(FLASH_DURATION);
          }
          void door.activate();
        }
      } else if (target && cooldown <= 0) trigger(target);
      else if (handcartTarget && cooldown <= 0) {
        handcart.startPush();
        playerController?.setLocked(true);
        applyCartPose(handcart.getPlayerPose());
        prompt.setWaypoint(null);
      } else if (villager && cooldown <= 0) trigger(villager);
      else if (observation && cooldown <= 0) trigger(observation);
      else if (horseTarget && cooldown <= 0) {
        riding.mount();
        prompt.setWaypoint(null);
      }
      else if (waypoint && cooldown <= 0) trigger(waypoint);
    }
    interactionWasDown = interactionDown;
    return nearest;
  }

  return {
    update,
    showAmbientCaption(captionKey, duration = CAPTION_DURATION) {
      if (captionTime > 0 || !messages.captions[captionKey]) return false;
      captionTime = Math.max(0, duration);
      prompt.showCaption({ captionKey });
      return true;
    },
    getNearest(position) {
      if (handcart?.isPushing()) return null;
      return getDoor?.(position)
        ?? getTarget?.(position)
        ?? handcart?.getInteraction(position)
        ?? villagers?.getNearest(position)
        ?? observations?.getNearest(position)
        ?? riding?.getInteraction(position)
        ?? waypoints?.getNearest(position)
        ?? null;
    },
    getDiscovered: () => load().discovered,
    isDiscovered: (id) => load().discovered.includes(id),
    dispose() {
      releaseHandcart();
      finishTarget();
      riding?.dispose();
      prompt.dispose();
    },
  };
}
