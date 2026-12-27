import * as THREE from 'three';
import { makeToonMaterial } from '../systems/toon.js';

const WHEEL_RADIUS = 0.43;
const MAX_PUSH_SPEED = 2.2;
const ROAD_CORRIDOR = 1.15;
const ROAD_SAMPLE_COUNT = 96;

function addMesh(group, geometry, material, name, { castShadow = true, receiveShadow = true } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  group.add(mesh);
  return mesh;
}

function addSegment(group, start, end, radius, material, name) {
  const direction = new THREE.Vector3().subVectors(end, start);
  const mesh = addMesh(
    group,
    new THREE.CylinderGeometry(radius, radius * 1.08, direction.length(), 8),
    material,
    name,
  );
  mesh.position.copy(start).addScaledVector(direction, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

function createMaterials() {
  return {
    wood: makeToonMaterial({ color: 0x75482d, rim: 0.08 }),
    woodLight: makeToonMaterial({ color: 0xa56d3f }),
    woodDark: makeToonMaterial({ color: 0x43291f }),
    iron: makeToonMaterial({ color: 0x403d3a }),
    ice: makeToonMaterial({
      color: 0x9bdff2,
      emissive: 0x3e9fba,
      emissiveIntensity: 0.08,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    snow: makeToonMaterial({ color: 0xf7f8f2, rim: 0.06 }),
    sparkle: makeToonMaterial({
      color: 0xffffff,
      emissive: 0xc8f4ff,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  };
}

function createWheel(group, x, materials, side) {
  const wheel = new THREE.Group();
  wheel.name = `handcart-wheel-${side}`;
  wheel.position.set(x, WHEEL_RADIUS, -0.44);
  wheel.rotation.y = Math.PI / 2;

  const rim = addMesh(
    wheel,
    new THREE.TorusGeometry(WHEEL_RADIUS * 0.83, 0.055, 8, 16),
    materials.iron,
    `handcart-wheel-${side}-iron-hoop`,
  );
  rim.rotation.x = 0;

  const spokeGeometry = new THREE.BoxGeometry(WHEEL_RADIUS * 1.48, 0.055, 0.045);
  for (let index = 0; index < 8; index++) {
    const angle = (index / 8) * Math.PI * 2;
    const spoke = addMesh(
      wheel,
      spokeGeometry,
      materials.woodDark,
      `handcart-wheel-${side}-spoke-${index}`,
    );
    spoke.position.set(Math.cos(angle) * WHEEL_RADIUS * 0.36, Math.sin(angle) * WHEEL_RADIUS * 0.36, 0);
    spoke.rotation.z = angle;
  }

  const hub = addMesh(
    wheel,
    new THREE.CylinderGeometry(0.11, 0.11, 0.18, 10),
    materials.woodLight,
    `handcart-wheel-${side}-hub`,
  );
  hub.rotation.x = Math.PI / 2;
  group.add(wheel);
  return wheel;
}

function createCargo(group, materials) {
  const cargo = new THREE.Group();
  cargo.name = 'handcart-ice-and-snow';

  const iceGeometry = new THREE.IcosahedronGeometry(0.34, 1);
  const icePieces = [
    [-0.27, 1.06, -0.51, 1.05, 0.72, 0.85],
    [0.22, 1.12, -0.34, 0.86, 0.92, 0.78],
    [-0.02, 1.18, -0.02, 0.82, 0.7, 1.08],
  ];
  for (const [x, y, z, sx, sy, sz] of icePieces) {
    const ice = addMesh(cargo, iceGeometry, materials.ice, 'handcart-ice-block', {
      castShadow: false,
      receiveShadow: true,
    });
    ice.position.set(x, y, z);
    ice.rotation.set(x * 0.8, z * 0.6, y * 0.25);
    ice.scale.set(sx, sy, sz);
  }

  const snowGeometry = new THREE.SphereGeometry(0.32, 10, 7);
  const snowPiles = [
    [-0.35, 0.94, -0.13, 1.25, 0.72, 0.92],
    [0.31, 0.93, -0.67, 1.1, 0.68, 0.86],
  ];
  for (const [x, y, z, sx, sy, sz] of snowPiles) {
    const snow = addMesh(cargo, snowGeometry, materials.snow, 'handcart-snow-pile');
    snow.position.set(x, y, z);
    snow.scale.set(sx, sy, sz);
  }

  const sparkleGroup = new THREE.Group();
  sparkleGroup.name = 'handcart-ice-sparkles';
  const sparkleGeometry = new THREE.OctahedronGeometry(0.035, 0);
  const sparklePositions = [[-0.31, 1.43, -0.48], [0.22, 1.52, -0.32], [-0.02, 1.53, -0.02]];
  for (const [x, y, z] of sparklePositions) {
    const sparkle = addMesh(sparkleGroup, sparkleGeometry, materials.sparkle, 'handcart-ice-sparkle', {
      castShadow: false,
      receiveShadow: false,
    });
    sparkle.position.set(x, y, z);
  }
  cargo.add(sparkleGroup);
  group.add(cargo);
  return { sparkleGroup, sparkleMaterial: materials.sparkle };
}

/** Origin at the wheel contact plane; +Y is up and +Z points toward the handles. */
export function createHandcart({ position, yaw = 0, roadPath = [], getTerrainHeight = () => 0 } = {}) {
  const group = new THREE.Group();
  const materials = createMaterials();
  const wheels = [];
  const roadCurve = roadPath.length > 1
    ? new THREE.CatmullRomCurve3(
      roadPath.map(({ x, z }) => new THREE.Vector3(x, 0, z)),
      false,
      'centripetal',
      0.35,
    )
    : null;
  const roadSample = new THREE.Vector3();
  let roadProgress = 0.5;
  let pushSpeed = 0;
  let pushing = false;
  let elapsed = 0;

  group.name = 'buena-handcart';
  if (position) group.position.set(position.x ?? 0, position.y ?? 0, position.z ?? 0);
  group.rotation.y = yaw;

  addMesh(group, new THREE.BoxGeometry(1.24, 0.14, 1.2), materials.wood, 'handcart-bed-floor').position.set(0, 0.68, -0.38);
  for (const x of [-0.63, 0.63]) {
    addMesh(group, new THREE.BoxGeometry(0.12, 0.62, 1.2), materials.woodLight, 'handcart-side-board')
      .position.set(x, 0.96, -0.38);
  }
  addMesh(group, new THREE.BoxGeometry(1.24, 0.64, 0.12), materials.woodLight, 'handcart-front-board')
    .position.set(0, 0.96, -0.96);
  addMesh(group, new THREE.BoxGeometry(1.24, 0.38, 0.12), materials.wood, 'handcart-rear-board')
    .position.set(0, 0.85, 0.2);

  for (const x of [-0.43, 0.43]) {
    addSegment(
      group,
      new THREE.Vector3(x, 0.63, 0.12),
      new THREE.Vector3(x, 1.08, 1.62),
      0.07,
      materials.woodLight,
      'handcart-long-handle',
    );
    const grip = addMesh(group, new THREE.CylinderGeometry(0.085, 0.085, 0.32, 8), materials.woodDark, 'handcart-handle-grip');
    grip.position.set(x, 1.13, 1.69);
    grip.rotation.z = Math.PI / 2;
  }
  addSegment(
    group,
    new THREE.Vector3(-0.43, 1.08, 1.62),
    new THREE.Vector3(0.43, 1.08, 1.62),
    0.055,
    materials.wood,
    'handcart-handle-crossbar',
  );

  for (const x of [-0.43, 0.43]) {
    addSegment(
      group,
      new THREE.Vector3(x, 0.64, -0.78),
      new THREE.Vector3(x, 0.06, -0.93),
      0.065,
      materials.woodDark,
      'handcart-support-leg',
    );
    addMesh(group, new THREE.BoxGeometry(0.22, 0.08, 0.28), materials.woodDark, 'handcart-support-foot')
      .position.set(x, 0.04, -0.96);
  }

  addSegment(
    group,
    new THREE.Vector3(-0.86, WHEEL_RADIUS, -0.44),
    new THREE.Vector3(0.86, WHEEL_RADIUS, -0.44),
    0.065,
    materials.iron,
    'handcart-wheel-axle',
  );
  wheels.push(createWheel(group, -0.78, materials, 'left'));
  wheels.push(createWheel(group, 0.78, materials, 'right'));
  const { sparkleGroup, sparkleMaterial } = createCargo(group, materials);

  const interaction = {
    id: 'handcart',
    position: { x: 0, y: 0, z: 0 },
    radius: 1.7,
    promptKey: 'handcart',
    promptKeyPosition: 'after',
    distance: Infinity,
  };

  function findNearestRoadPoint(x, z) {
    if (!roadCurve) return null;
    let bestT = 0;
    let bestDistanceSq = Infinity;
    for (let index = 0; index <= ROAD_SAMPLE_COUNT; index++) {
      const t = index / ROAD_SAMPLE_COUNT;
      roadCurve.getPointAt(t, roadSample);
      const dx = x - roadSample.x;
      const dz = z - roadSample.z;
      const distanceSq = dx * dx + dz * dz;
      if (distanceSq < bestDistanceSq) {
        bestT = t;
        bestDistanceSq = distanceSq;
      }
    }
    const point = roadCurve.getPointAt(bestT);
    return { t: bestT, point, distance: Math.sqrt(bestDistanceSq) };
  }

  function setGroundPose() {
    const { x, z } = group.position;
    group.position.y = getTerrainHeight(x, z);
    const heading = group.rotation.y;
    const forwardX = Math.sin(heading);
    const forwardZ = Math.cos(heading);
    const sideX = Math.cos(heading);
    const sideZ = -Math.sin(heading);
    const frontHeight = getTerrainHeight(x + forwardX * 0.78, z + forwardZ * 0.78);
    const backHeight = getTerrainHeight(x - forwardX * 0.78, z - forwardZ * 0.78);
    const rightHeight = getTerrainHeight(x + sideX * 0.55, z + sideZ * 0.55);
    const leftHeight = getTerrainHeight(x - sideX * 0.55, z - sideZ * 0.55);
    const bounce = pushing ? Math.sin(elapsed * 17) * Math.min(0.012, Math.abs(pushSpeed) * 0.006) : 0;
    group.rotation.x = THREE.MathUtils.clamp((backHeight - frontHeight) * 0.52 + bounce, -0.09, 0.09);
    group.rotation.z = THREE.MathUtils.clamp((leftHeight - rightHeight) * 0.5, -0.08, 0.08);
  }

  function getPlayerPose() {
    const heading = group.rotation.y;
    return {
      position: {
        x: group.position.x + Math.sin(heading) * 1.94,
        y: group.position.y,
        z: group.position.z + Math.cos(heading) * 1.94,
      },
      yaw: heading + Math.PI,
    };
  }

  function getInteraction(playerPosition) {
    if (pushing || !playerPosition) return null;
    const pose = getPlayerPose();
    const distance = Math.hypot(playerPosition.x - pose.position.x, playerPosition.z - pose.position.z);
    if (distance > interaction.radius) return null;
    interaction.position.x = pose.position.x;
    interaction.position.y = pose.position.y;
    interaction.position.z = pose.position.z;
    interaction.distance = distance;
    return interaction;
  }

  function startPush() {
    if (pushing) return false;
    pushing = true;
    pushSpeed = 0;
    group.userData.pushing = true;
    return true;
  }

  function stopPush() {
    pushing = false;
    pushSpeed = 0;
    group.userData.pushing = false;
  }

  function moveAlongGround(distance) {
    if (Math.abs(distance) < 0.000001) {
      setGroundPose();
      return false;
    }

    const heading = group.rotation.y;
    const currentX = group.position.x;
    const currentZ = group.position.z;
    let nextX = currentX + Math.sin(heading) * distance;
    let nextZ = currentZ + Math.cos(heading) * distance;
    let reachedEnd = false;
    const nearest = findNearestRoadPoint(nextX, nextZ);

    if (nearest) {
      const tangent = roadCurve.getTangentAt(nearest.t).setY(0).normalize();
      const movedX = nextX - currentX;
      const movedZ = nextZ - currentZ;
      const along = movedX * tangent.x + movedZ * tangent.z;
      if ((nearest.t <= 0.012 && along < 0) || (nearest.t >= 0.988 && along > 0)) {
        reachedEnd = true;
        pushSpeed = 0;
        return reachedEnd;
      }

      if (nearest.distance > ROAD_CORRIDOR) {
        const offsetX = nextX - nearest.point.x;
        const offsetZ = nextZ - nearest.point.z;
        const offsetLength = Math.max(0.0001, Math.hypot(offsetX, offsetZ));
        nextX = nearest.point.x + (offsetX / offsetLength) * ROAD_CORRIDOR;
        nextZ = nearest.point.z + (offsetZ / offsetLength) * ROAD_CORRIDOR;
      }
      roadProgress = nearest.t;
    }

    group.position.x = nextX;
    group.position.z = nextZ;
    group.position.y = getTerrainHeight(nextX, nextZ);
    const appliedDistance = Math.hypot(nextX - currentX, nextZ - currentZ);
    const signedAppliedDistance = Math.sign(distance) * appliedDistance;
    for (const wheel of wheels) {
      wheel.rotateOnAxis(new THREE.Vector3(0, 0, 1), -signedAppliedDistance / WHEEL_RADIUS);
    }
    setGroundPose();
    return reachedEnd;
  }

  function updatePush(dt, inputState, playerPosition) {
    if (!pushing) return null;
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    const left = inputState.KeyA || inputState.ArrowLeft;
    const right = inputState.KeyD || inputState.ArrowRight;
    const forward = inputState.KeyW || inputState.ArrowUp;
    const back = inputState.KeyS || inputState.ArrowDown;
    const turnInput = (right ? 1 : 0) - (left ? 1 : 0);
    const driveInput = (forward ? 1 : 0) - (back ? 1 : 0);
    const response = driveInput ? 7 : 10;

    group.rotation.y += turnInput * 0.9 * safeDt;
    const targetSpeed = driveInput * MAX_PUSH_SPEED;
    pushSpeed += (targetSpeed - pushSpeed) * (1 - Math.exp(-response * safeDt));
    if (!driveInput && Math.abs(pushSpeed) < 0.025) pushSpeed = 0;
    const reachedEnd = moveAlongGround(pushSpeed * safeDt);
    const pose = getPlayerPose();
    const distanceFromHandle = playerPosition
      ? Math.hypot(playerPosition.x - pose.position.x, playerPosition.z - pose.position.z)
      : 0;
    const released = reachedEnd || distanceFromHandle > 2.8;
    if (released) stopPush();
    return {
      ...pose,
      speed: Math.abs(pushSpeed),
      mode: Math.abs(pushSpeed) > 0.08 ? 'walk' : 'idle',
      released,
      reason: reachedEnd ? 'end' : distanceFromHandle > 2.8 ? 'distance' : null,
    };
  }

  function update(dt) {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    elapsed += safeDt;
    if (roadCurve && elapsed === safeDt) {
      const nearest = findNearestRoadPoint(group.position.x, group.position.z);
      if (nearest) roadProgress = nearest.t;
    }
    setGroundPose();
    sparkleMaterial.opacity = 0.5 + Math.sin(elapsed * 1.7) * 0.08;
    sparkleGroup.rotation.y = elapsed * 0.35;
    sparkleGroup.scale.setScalar(0.92 + Math.sin(elapsed * 1.7) * 0.08);
  }

  if (position) {
    group.position.y = getTerrainHeight(group.position.x, group.position.z);
    const nearest = findNearestRoadPoint(group.position.x, group.position.z);
    if (nearest) roadProgress = nearest.t;
    setGroundPose();
  }

  return {
    group,
    update,
    getInteraction,
    getPlayerPose,
    isPushing: () => pushing,
    startPush,
    stopPush,
    updatePush,
    getRoadProgress: () => roadProgress,
  };
}
