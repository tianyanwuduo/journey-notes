import * as THREE from 'three';
import { BUENA_VILLAGERS } from '../data/buenaVillagers.js';
import { createVillager } from '../entities/villager.js';
import { getTerrainHeight } from '../scenes/buena/terrain.js';
import { VILLAGE_LAYOUT } from '../data/village.js';

const PLAYER_STOP_DISTANCE = 1.35;
const PLAYER_CLEAR_DISTANCE = 2.4;
const AGENT_CLEAR_DISTANCE = 1.15;

function distanceXZ(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function makeCurve(points) {
  return new THREE.CatmullRomCurve3(
    points.map(({ x, z }) => new THREE.Vector3(x, 0, z)),
    true,
    'centripetal',
    0.38,
  );
}

function clearOfBuildings(x, z) {
  for (const cottage of VILLAGE_LAYOUT.cottages) {
    const radius = Math.hypot(cottage.size.width, cottage.size.depth) * 0.5 + 0.85;
    if (Math.hypot(x - cottage.position.x, z - cottage.position.z) < radius) return false;
  }

  const pond = VILLAGE_LAYOUT.landmarks.pond;
  if (Math.hypot(x - pond.x, z - pond.z) < 8.85) return false;
  const windmill = VILLAGE_LAYOUT.buildings.windmill;
  return Math.hypot(x - windmill.x, z - windmill.z) >= 4.9;
}

function conversationCamera(agent, playerPosition) {
  const npc = agent.character.group.position;
  const dx = playerPosition.x - npc.x;
  const dz = playerPosition.z - npc.z;
  const length = Math.max(0.001, Math.hypot(dx, dz));
  const sideX = -dz / length;
  const sideZ = dx / length;
  const centerX = (npc.x + playerPosition.x) * 0.5;
  const centerZ = (npc.z + playerPosition.z) * 0.5;
  const cameraX = centerX + sideX * 3.25;
  const cameraZ = centerZ + sideZ * 3.25;
  return {
    position: { x: cameraX, y: getTerrainHeight(cameraX, cameraZ) + 2.15, z: cameraZ },
    target: { x: centerX, y: npc.y + 0.92, z: centerZ },
    duration: 1.1,
  };
}

function createRecord(definition, index) {
  const character = createVillager({
    palette: definition.palette,
    height: definition.height,
    accessories: definition.accessories,
  });
  const curve = makeCurve(definition.route);
  const hit = {
    id: definition.id,
    position: { x: 0, y: 0, z: 0 },
    radius: definition.radius,
    promptKey: definition.promptKey,
    promptKeyPosition: definition.promptKeyPosition,
    captionKey: definition.captionKey,
    discoveryId: definition.discoveryId,
    captionDuration: definition.dialogueDuration,
    postCooldown: definition.postCooldown,
    holdCamera: definition.holdCamera,
    distance: Infinity,
    camera: null,
  };
  const record = {
    definition,
    character,
    curve,
    length: curve.getLength(),
    progress: (index / BUENA_VILLAGERS.length + 0.13) % 1,
    hit,
    previousYaw: 0,
    talking: false,
    talkRemaining: 0,
    conversationTarget: null,
  };

  character.group.name = `buena-villager-${definition.id}`;
  character.group.userData.villager = definition;
  const initial = curve.getPointAt(record.progress);
  character.group.position.set(initial.x, getTerrainHeight(initial.x, initial.z), initial.z);
  const tangent = curve.getTangentAt(record.progress).setY(0).normalize();
  character.group.rotation.y = Math.atan2(tangent.x, tangent.z);
  record.previousYaw = character.group.rotation.y;
  return record;
}

function smoothAngle(current, target, amount) {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + delta * amount;
}

export function createVillagers() {
  const group = new THREE.Group();
  const records = BUENA_VILLAGERS.map(createRecord);
  let active = true;
  group.name = 'buena-villagers';
  group.add(...records.map(record => record.character.group));

  function movementFactor(record, playerPosition) {
    if (!playerPosition) return 1;
    const distance = distanceXZ(record.character.group.position, playerPosition);
    return THREE.MathUtils.smoothstep(distance, PLAYER_STOP_DISTANCE, PLAYER_CLEAR_DISTANCE);
  }

  function crowdFactor(record) {
    let factor = 1;
    for (const other of records) {
      if (other === record) continue;
      const distance = distanceXZ(record.character.group.position, other.character.group.position);
      if (distance < AGENT_CLEAR_DISTANCE) factor = 0;
    }
    return factor;
  }

  function beginConversation(record) {
    record.talking = true;
    record.talkRemaining = record.definition.dialogueDuration ?? 4;
  }

  function endConversation(record) {
    record.talking = false;
    record.talkRemaining = 0;
    record.conversationTarget = null;
  }

  function facePlayer(record, playerPosition, dt) {
    const target = playerPosition ?? record.conversationTarget;
    if (!target) return;
    const dx = target.x - record.character.group.position.x;
    const dz = target.z - record.character.group.position.z;
    if (dx * dx + dz * dz < 0.0001) return;
    const targetYaw = Math.atan2(dx, dz);
    record.previousYaw = smoothAngle(record.previousYaw, targetYaw, 1 - Math.exp(-14 * dt));
    record.character.group.rotation.y = record.previousYaw;
  }

  function update(dt, playerPosition) {
    if (!active) return;
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    for (const record of records) {
      if (record.talking) {
        record.talkRemaining = Math.max(0, record.talkRemaining - safeDt);
        record.conversationTarget = playerPosition
          ? { x: playerPosition.x, z: playerPosition.z }
          : record.conversationTarget;
        facePlayer(record, playerPosition, safeDt);
        record.character.update(safeDt, 'idle');
        if (record.talkRemaining === 0) endConversation(record);
        continue;
      }
      const playerFactor = movementFactor(record, playerPosition);
      const speedFactor = playerFactor * crowdFactor(record);
      record.progress = (record.progress + (record.definition.speed * speedFactor * safeDt) / record.length) % 1;
      const position = record.curve.getPointAt(record.progress);
      if (clearOfBuildings(position.x, position.z)) {
        record.character.group.position.set(position.x, getTerrainHeight(position.x, position.z), position.z);
      }

      const tangent = record.curve.getTangentAt(record.progress).setY(0);
      if (tangent.lengthSq() > 0.0001) {
        const targetYaw = Math.atan2(tangent.x, tangent.z);
        record.previousYaw = smoothAngle(record.previousYaw, targetYaw, 1 - Math.exp(-8 * safeDt));
        record.character.group.rotation.y = record.previousYaw;
      }
      record.character.update(safeDt, speedFactor > 0.08 ? 'walk' : 'idle');
    }
  }

  function getNearest(playerPosition) {
    let nearest = null;
    let nearestDistance = Infinity;
    for (const record of records) {
      const distance = distanceXZ(record.character.group.position, playerPosition);
      if (distance <= record.definition.radius && distance < nearestDistance) {
        nearest = record;
        nearestDistance = distance;
      }
    }
    if (!nearest) return null;
    const { x, y, z } = nearest.character.group.position;
    nearest.hit.position.x = x;
    nearest.hit.position.y = y;
    nearest.hit.position.z = z;
    nearest.hit.distance = nearestDistance;
    nearest.hit.camera = conversationCamera(nearest, playerPosition);
    nearest.hit.onInteract = () => {
      nearest.conversationTarget = { x: playerPosition.x, z: playerPosition.z };
      beginConversation(nearest);
    };
    nearest.hit.onEnd = () => endConversation(nearest);
    return nearest.hit;
  }

  function dispose() {
    active = false;
  }

  return { group, update, getNearest, dispose, records };
}
