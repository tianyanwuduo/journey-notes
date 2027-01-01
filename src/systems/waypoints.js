import * as THREE from 'three';
import { BUENA_WAYPOINTS } from '../data/buenaWaypoints.js';
import { messages, t } from '../i18n/index.js';
import { getTerrainHeight } from '../scenes/buena/terrain.js';
import { HINT_LAYER } from './cleanView.js';

const ringRadius = 1.18;
const iconHeight = 2.55;
const TAU = Math.PI * 2;
let activeWaypoints = null;

function createQuestionTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  const glow = context.createRadialGradient(64, 64, 10, 64, 64, 62);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  glow.addColorStop(0.35, 'rgba(255, 250, 230, 0.52)');
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, 128, 128);
  context.font = 'bold 82px Georgia, serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.shadowColor = 'rgba(255, 225, 164, 0.9)';
  context.shadowBlur = 14;
  context.fillStyle = '#fffdf4';
  context.fillText(t(messages.common.waypointIcon), 64, 62);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createRing(material, inner, outer, name) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 64), material);
  ring.name = name;
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.035;
  ring.renderOrder = 2;
  return ring;
}

function distanceXZ(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function makeRecord(definition, index, questionTexture) {
  const group = new THREE.Group();
  const groundY = definition.position.y + getTerrainHeight(definition.position.x, definition.position.z);
  const ringCoreMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ringAuraMaterial = new THREE.MeshBasicMaterial({
    color: 0xfff5da,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const ringCore = createRing(ringCoreMaterial, ringRadius * 0.88, ringRadius, `${definition.id}-waypoint-ring`);
  const ringAura = createRing(ringAuraMaterial, ringRadius * 0.98, ringRadius * 1.55, `${definition.id}-waypoint-aura`);
  const iconMaterial = new THREE.SpriteMaterial({
    map: questionTexture,
    color: 0xffffff,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    depthTest: true,
  });
  const icon = new THREE.Sprite(iconMaterial);
  icon.name = `${definition.id}-waypoint-question`;
  icon.scale.set(1.18, 1.18, 1);
  icon.renderOrder = 3;
  group.name = `${definition.id}-waypoint`;
  group.position.set(definition.position.x, groundY, definition.position.z);
  group.add(ringAura, ringCore, icon);
  icon.position.y = iconHeight;
  group.userData.waypoint = definition;
  const hit = { ...definition, distance: 0 };
  return { definition, hit, group, ringCore, ringAura, icon, phase: (index * TAU) / BUENA_WAYPOINTS.length };
}

export function createWaypoints({ getPosition } = {}) {
  const group = new THREE.Group();
  const questionTexture = createQuestionTexture();
  const records = BUENA_WAYPOINTS.map((point, index) => makeRecord(point, index, questionTexture));
  let elapsed = 0;
  group.name = 'buena-waypoints';
  group.add(...records.map(({ group: waypointGroup }) => waypointGroup));
  group.traverse(node => node.layers.set(HINT_LAYER));

  function animateMarker(record, distance) {
    const proximity = distance / record.definition.radius;
    const pulse = Math.sin(elapsed * 2.1 + record.phase);
    const auraPulse = Math.sin(elapsed * 1.65 + record.phase);
    record.ringCore.scale.setScalar(1 + pulse * 0.045);
    record.ringAura.scale.setScalar(1 + auraPulse * 0.07);
    record.ringCore.material.opacity = 0.4 + pulse * 0.08;
    record.ringAura.material.opacity = 0.1 + auraPulse * 0.035;
    record.icon.position.y = iconHeight + Math.sin(elapsed * 1.7 + record.phase) * 0.14;
    // The question mark fades into the scene near the ring.
    record.icon.material.opacity = 0.1 + THREE.MathUtils.smoothstep(proximity, 0, 1) * 0.68;
  }

  function findNearest(playerPos, animate) {
    let nearest = null;
    let nearestDistance = Infinity;
    for (const record of records) {
      const dynamicPosition = getPosition?.(record.definition.id);
      const position = dynamicPosition ?? record.definition.position;
      if (dynamicPosition) record.group.position.copy(position);
      else record.group.position.y = position.y + getTerrainHeight(position.x, position.z);
      const distance = distanceXZ(playerPos, position);
      if (animate) animateMarker(record, distance);
      if (distance <= record.definition.radius && distance < nearestDistance) {
        nearest = record;
        nearestDistance = distance;
      }
    }
    if (!nearest) return null;
    const position = getPosition?.(nearest.definition.id) ?? nearest.definition.position;
    // Like playerController, update returns a live result; explicit queries return snapshots.
    if (!animate) return { ...nearest.definition, position: { ...position }, distance: nearestDistance };
    nearest.hit.position = { ...position };
    nearest.hit.distance = nearestDistance;
    return nearest.hit;
  }

  function getNearest(playerPos) {
    return findNearest(playerPos, false);
  }

  function updateWaypoints(dt, playerPos) {
    elapsed += Math.max(0, dt);
    return findNearest(playerPos, true);
  }

  function dispose() {
    if (activeWaypoints === api) activeWaypoints = null;
  }

  const api = { group, update: updateWaypoints, getNearest, dispose };
  activeWaypoints = api;
  return api;
}

// Named exports keep the system compatible with the future scene-level singleton hook.
export function update(dt, playerPos) {
  return activeWaypoints?.update(dt, playerPos) ?? null;
}

export function getNearest(playerPos) {
  return activeWaypoints?.getNearest(playerPos) ?? null;
}
