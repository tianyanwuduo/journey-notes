import * as THREE from 'three';
import { createBuenaTerrain } from '../buena/terrain.js';
import { createWindmill } from '../buena/windmill.js';
import { createOutdoorScene } from '../../systems/renderer.js';

export function createTitleScene({ camera }) {
  const scene = createOutdoorScene('sunset', { skyLight: 0x786b9a, groundLight: 0x4f604d });
  const terrain = createBuenaTerrain();
  const windmill = createWindmill();
  const target = new THREE.Vector3();
  const cameraPosition = new THREE.Vector3();
  let elapsed = 0;

  scene.name = 'journey-notes-title';
  scene.add(terrain, windmill.group);

  function update(dt) {
    elapsed += Math.max(0, dt);
    windmill.update(dt);
    terrain.userData.update?.(dt);

    // A very slow lateral drift gives the title view a living, camera-shot feeling.
    const drift = Math.sin(elapsed * 0.12) * 4.4;
    const breath = Math.sin(elapsed * 0.72) * 0.14;
    cameraPosition.set(40 + drift, 8.15 + breath, -5 + drift * 0.16);
    target.set(29 + drift * 0.12, 5.7 + breath * 0.25, -29.8);
    camera.position.copy(cameraPosition);
    camera.lookAt(target);
  }

  update(0);
  return { scene, update, fixedLighting: true };
}
