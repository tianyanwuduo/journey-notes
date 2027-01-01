import * as THREE from 'three';
import { createDeer } from '../entities/deer.js';
import {
  createButterflyPatch,
  createHare,
  createSparrowFlock,
  createSwallowPair,
} from '../entities/wildlife.js';
import { BUENA_OBSERVATIONS, OBSERVATION_IDS, OBSERVATION_TOTAL } from '../data/buenaObservations.js';
import { load } from './save.js';
import { HINT_LAYER } from './cleanView.js';
import { getTerrainHeight } from '../scenes/buena/terrain.js';

const ringGeometry = new THREE.RingGeometry(0.82, 0.88, 48);
const auraGeometry = new THREE.RingGeometry(0.9, 1.3, 48);

function distanceXZ(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function createDeerPair() {
  const group = new THREE.Group();
  const adult = createDeer({ size: 1.02, antlers: true, phase: 0.6 });
  const young = createDeer({ size: 0.78, antlers: false, phase: 4.1 });
  adult.group.position.set(-0.92, 0, -0.2);
  adult.group.rotation.y = Math.PI;
  young.group.position.set(0.88, 0, 0.18);
  young.group.rotation.y = Math.PI + 0.08;
  group.add(adult.group, young.group);
  return {
    group,
    update(dt) {
      adult.update(dt);
      young.update(dt);
    },
  };
}

function createWildlife(definition) {
  switch (definition.kind) {
    case 'deer': return createDeerPair();
    case 'sparrows': return createSparrowFlock();
    case 'swallows': return createSwallowPair();
    case 'butterflies': return createButterflyPatch();
    case 'hare': return createHare();
    default: throw new Error(`Unknown observation wildlife: ${definition.kind}`);
  }
}

function createMarker(id) {
  const ring = new THREE.Mesh(
    ringGeometry,
    new THREE.MeshBasicMaterial({
      color: 0xfff2c5,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  ring.name = `${id}-observation-ring`;
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  ring.renderOrder = 2;

  const aura = new THREE.Mesh(
    auraGeometry,
    new THREE.MeshBasicMaterial({
      color: 0xffd98a,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  aura.name = `${id}-observation-aura`;
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.035;
  aura.renderOrder = 1;
  ring.layers.set(HINT_LAYER);
  aura.layers.set(HINT_LAYER);
  return { ring, aura };
}

function progressText() {
  const observed = load().observed;
  const found = OBSERVATION_IDS.reduce((count, id) => count + (observed.includes(id) ? 1 : 0), 0);
  return `${found}/${OBSERVATION_TOTAL}`;
}

function createRecord(definition, index) {
  const visual = createWildlife(definition);
  const group = new THREE.Group();
  const marker = createMarker(definition.id);
  const groundY = definition.position.y + getTerrainHeight(definition.position.x, definition.position.z);
  group.name = `buena-observation-${definition.id}`;
  group.position.set(definition.position.x, groundY, definition.position.z);
  group.userData.observation = definition;
  group.add(visual.group, marker.aura, marker.ring);
  return {
    definition,
    visual,
    group,
    marker,
    phase: (index * Math.PI * 2) / BUENA_OBSERVATIONS.length,
    hit: {
      id: `observation-${definition.id}`,
      position: { x: definition.position.x, y: groundY, z: definition.position.z },
      radius: definition.radius,
      promptKey: 'observe',
      promptKeyPosition: 'after',
      labelKey: definition.id,
      captionKey: definition.captionKey,
      camera: definition.camera,
      discoveryId: definition.discoveryId,
      kind: 'observation',
      progress: progressText(),
      getProgress: progressText,
      distance: Infinity,
    },
  };
}

export function createObservations() {
  const group = new THREE.Group();
  const records = BUENA_OBSERVATIONS.map(createRecord);
  let elapsed = 0;
  let active = true;
  group.name = 'buena-observations';
  group.add(...records.map(record => record.group));

  function animateMarker(record, distance) {
    const proximity = distance / record.definition.radius;
    const pulse = Math.sin(elapsed * 1.8 + record.phase);
    const auraPulse = Math.sin(elapsed * 1.25 + record.phase);
    record.marker.ring.scale.setScalar(1 + pulse * 0.04);
    record.marker.aura.scale.setScalar(1 + auraPulse * 0.08);
    record.marker.ring.material.opacity = 0.2 + pulse * 0.05;
    record.marker.aura.material.opacity = 0.06 + auraPulse * 0.025;
    const fade = THREE.MathUtils.smoothstep(proximity, 0, 1);
    record.marker.ring.material.opacity *= 1 - fade * 0.48;
    record.marker.aura.material.opacity *= 1 - fade * 0.5;
  }

  function findNearest(playerPosition, animate) {
    let nearest = null;
    let nearestDistance = Infinity;
    for (const record of records) {
      const distance = distanceXZ(playerPosition, record.definition.position);
      if (animate) animateMarker(record, distance);
      if (distance <= record.definition.radius && distance < nearestDistance) {
        nearest = record;
        nearestDistance = distance;
      }
    }
    if (!nearest) return null;
    nearest.hit.distance = nearestDistance;
    nearest.hit.position.y = nearest.group.position.y;
    nearest.hit.progress = progressText();
    return { ...nearest.hit, position: { ...nearest.hit.position } };
  }

  function update(dt, playerPosition) {
    if (!active) return null;
    const safeDt = Math.max(0, dt);
    elapsed += safeDt;
    for (const record of records) record.visual.update(safeDt);
    return playerPosition ? findNearest(playerPosition, true) : null;
  }

  function getNearest(playerPosition) {
    if (!active || !playerPosition) return null;
    return findNearest(playerPosition, false);
  }

  function dispose() {
    active = false;
  }

  return {
    group,
    update,
    getNearest,
    getProgress: progressText,
    dispose,
    records,
  };
}
