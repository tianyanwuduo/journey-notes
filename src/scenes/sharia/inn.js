import * as THREE from 'three';
import { KELLY_SOUP } from '../../data/shariaFlavors.js';
import { createEris } from '../../entities/eris.js';
import { createFlavorProgress } from '../../systems/flavors.js';
import { createInteractionSystem } from '../../systems/interaction.js';
import { createWaypointPrompt } from '../../ui/waypointPrompt.js';
import { createSoupTable } from './soup.js';

export function createShariaInn(street, app) {
  const eris = createEris({ winter: true });
  eris.group.name = 'sharia-eris';
  eris.group.position.set(-2.05, 0, 10.45);
  eris.group.rotation.y = 0.65;
  const signLight = new THREE.PointLight(0xffb260, 4.5, 4.8, 2);
  signLight.name = 'sharia-inn-sign-light';
  signLight.position.set(-5.02, 3.04, 10.74);
  street.group.add(eris.group, signLight);
  const soup = createSoupTable(street.group, street.glowTexture);
  const flavors = createFlavorProgress();
  const obstacles = [soup.obstacle, new THREE.Box3().setFromObject(eris.group)];

  let focus = null;
  let elapsed = 0;
  const talk = {
    id: 'sharia-eris', position: eris.group.position, radius: 2.45,
    promptKey: 'shariaEris', promptKeyPosition: 'after', captionDuration: 5, captionSeparator: '',
  };
  const interactiveTable = {
    id: KELLY_SOUP.trackTarget, position: soup.table.position, radius: 2.05,
    kind: 'flavor', promptKey: KELLY_SOUP.captionKey, promptKeyPosition: 'after', captionDuration: 5, captionSeparator: '',
    onTaste: () => flavors.taste(KELLY_SOUP),
  };
  const targets = [talk, interactiveTable];

  function bindInteraction(playerController, keyboard, getStreetTarget) {
    if (!app || !keyboard) return null;
    for (const target of targets) {
      target.onInteract = () => {
        if (target === talk) {
          target.captionKey = flavors.getFlavors().includes(KELLY_SOUP.id) ? 'shariaErisAfterSoup' : 'shariaEris';
          eris.setPose('talk');
        }
        focus = target;
        elapsed = 0;
        playerController.setLocked(true);
        app.classList.add('is-sharia-closeup');
      };
      target.onEnd = () => {
        focus = null;
        eris.setPose(null);
        playerController.setLocked(false);
        app.classList.remove('is-sharia-closeup');
      };
    }
    return createInteractionSystem({
      playerController, keyboard, prompt: createWaypointPrompt(app),
      getTarget(position) {
        if (focus) return null;
        for (const target of targets) {
          const distance = Math.hypot(position.x - target.position.x, position.z - target.position.z);
          if (distance <= target.radius) {
            target.distance = distance;
            return target;
          }
        }
        return getStreetTarget?.(position) ?? null;
      },
    });
  }

  const aim = new THREE.Vector3();
  const direction = new THREE.Vector3();
  function update(dt, camera, mage) {
    soup.update(dt);
    eris.update(dt);
    if (!focus) return;
    // Frame from the open street, independently of which side the player
    // approached from. The normal follow rig continues underneath the shot.
    mage.group.visible = false;
    elapsed += dt;
    const t = THREE.MathUtils.smoothstep(elapsed, 0, focus.captionDuration);
    const halfFov = Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV() / 2));
    const dining = focus === interactiveTable;
    aim.copy(focus.position).y = dining ? 0.98 : 0.96;
    const halfHeight = dining ? Math.max(0.93, 1.13 / camera.aspect) : Math.max(1.02, 0.53 / camera.aspect);
    const distance = halfHeight * (1.12 - 0.12 * t) / halfFov;
    if (dining) direction.set(1, 1.05, 0.14 - 0.16 * t);
    else direction.set(0.65, 0.11, 0.8);
    camera.position.copy(aim).addScaledVector(direction.normalize(), distance);
    camera.lookAt(aim);
    // Raise the tray above the two subtitle lines, including at full push-in.
    if (dining) camera.rotateX(-Math.atan(halfFov * 0.2));
  }

  return { obstacles, interactiveTable, bindInteraction, update };
}
