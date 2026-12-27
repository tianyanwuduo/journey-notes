import * as THREE from 'three';

const PARTICLE_COUNT = 24;
const DUST_LIFETIME = 0.52;

export function createHoofDust({ parent } = {}) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(PARTICLE_COUNT * 3);
  for (let index = 0; index < PARTICLE_COUNT; index++) positions[index * 3 + 1] = -10;
  const material = new THREE.PointsMaterial({
    color: 0xd0ad7b,
    size: 0.16,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'horse-hoof-dust';
  points.frustumCulled = false;
  const particles = Array.from({ length: PARTICLE_COUNT }, (_, index) => ({
    life: 0,
    x: 0,
    y: -10,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
  }));
  let spawnClock = 0;
  let nextParticle = 0;

  function spawn(speed) {
    const particle = particles[nextParticle];
    nextParticle = (nextParticle + 1) % PARTICLE_COUNT;
    const side = nextParticle % 2 ? 1 : -1;
    const rear = nextParticle % 3 ? -0.72 : 0.7;
    particle.life = DUST_LIFETIME;
    particle.x = side * (0.42 + Math.random() * 0.12);
    particle.y = 0.09;
    particle.z = rear + (Math.random() - 0.5) * 0.18;
    particle.vx = (Math.random() - 0.5) * 0.35;
    particle.vy = 0.18 + Math.random() * 0.22;
    particle.vz = -Math.sign(speed || 1) * (0.12 + Math.random() * 0.28);
  }

  function update(dt, speed = 0, active = false) {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    if (active && speed > 1.25) {
      spawnClock -= safeDt;
      const interval = Math.max(0.065, 0.18 - speed * 0.009);
      while (spawnClock <= 0) {
        spawn(speed);
        spawnClock += interval;
      }
    } else {
      spawnClock = Math.min(spawnClock, 0.1);
    }

    const attribute = geometry.getAttribute('position');
    for (let index = 0; index < particles.length; index++) {
      const particle = particles[index];
      particle.life = Math.max(0, particle.life - safeDt);
      if (particle.life > 0) {
        particle.x += particle.vx * safeDt;
        particle.y += particle.vy * safeDt;
        particle.z += particle.vz * safeDt;
        particle.vy -= 0.62 * safeDt;
        attribute.setXYZ(index, particle.x, Math.max(0.02, particle.y), particle.z);
      } else {
        attribute.setXYZ(index, 0, -10, 0);
      }
    }
    attribute.needsUpdate = true;
    const activeCount = particles.reduce((count, particle) => count + (particle.life > 0 ? 1 : 0), 0);
    material.opacity = activeCount ? 0.22 + (activeCount / PARTICLE_COUNT) * 0.24 : 0;
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  parent?.add(points);
  return { points, update };
}
