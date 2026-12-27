import * as THREE from 'three';

const PUFF_COUNT = 6;
const PUFF_LIFETIME = 0.62;

/** Small pooled puffs attached to the horse's muzzle while it is running. */
export function createHorseBreath({ parent } = {}) {
  const group = new THREE.Group();
  const geometry = new THREE.SphereGeometry(0.12, 8, 6);
  const puffs = Array.from({ length: PUFF_COUNT }, (_, index) => {
    const puff = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      color: 0xf7fbff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }));
    puff.name = `horse-breath-puff-${index}`;
    puff.visible = false;
    group.add(puff);
    return {
      puff,
      age: PUFF_LIFETIME,
      vx: 0,
      vy: 0,
      vz: 0,
    };
  });
  let nextPuff = 0;
  let spawnClock = 0;

  function spawn() {
    const particle = puffs[nextPuff];
    nextPuff = (nextPuff + 1) % PUFF_COUNT;
    particle.age = 0;
    particle.vx = (Math.random() - 0.5) * 0.12;
    particle.vy = 0.08 + Math.random() * 0.09;
    particle.vz = 0.3 + Math.random() * 0.18;
    particle.puff.position.set((Math.random() - 0.5) * 0.08, 0.78 + Math.random() * 0.06, 1.42);
    particle.puff.scale.setScalar(0.45 + Math.random() * 0.16);
    particle.puff.visible = true;
  }

  function update(dt, running = false) {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    if (running) {
      spawnClock -= safeDt;
      while (spawnClock <= 0) {
        spawn();
        spawnClock += 0.23;
      }
    } else {
      spawnClock = Math.min(spawnClock, 0.12);
    }

    for (const particle of puffs) {
      particle.age += safeDt;
      const life = THREE.MathUtils.clamp(particle.age / PUFF_LIFETIME, 0, 1);
      if (life >= 1) {
        particle.puff.visible = false;
        continue;
      }
      particle.puff.position.x += particle.vx * safeDt;
      particle.puff.position.y += particle.vy * safeDt;
      particle.puff.position.z += particle.vz * safeDt;
      particle.puff.scale.setScalar((0.45 + life * 0.8) * (1 - life * 0.12));
      particle.puff.material.opacity = (1 - life) * 0.3;
    }
  }

  group.name = 'horse-running-breath';
  parent?.add(group);
  // Keeps the initial render free of visible stale puffs.
  update(0, false);
  return { group, update };
}
