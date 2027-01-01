import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { VILLAGE_LAYOUT } from '../src/data/village.js';
import { createHorse } from '../src/entities/horse.js';
import { doors } from '../src/scenes/buena/buildings.js';
import { resolveInnCollision } from '../src/scenes/buena/inn.js';
import { createPlayerController } from '../src/systems/playerController.js';
import { createRidingController } from '../src/systems/riding.js';

const inn = VILLAGE_LAYOUT.cottages.find(spec => spec.role === 'inn');
assert.ok(inn, 'VILLAGE_LAYOUT must define the inn');

const innX = inn.position.x;
const innZ = inn.position.z;
// The inn is rotated a quarter turn: depth spans world X and width spans world Z.
const HALF_X = inn.size.depth / 2 + 0.32;
const HALF_Z = inn.size.width / 2 + 0.32;
const TOLERANCE = 1e-6;
const STEP = 1 / 60;

function assertClose(actual, expected, message) {
  assert.ok(
    Math.abs(actual - expected) <= TOLERANCE,
    `${message}: expected ${expected}, received ${actual}`,
  );
}

function assertOutsideInn(position, message) {
  const overlapX = HALF_X - Math.abs(position.x - innX);
  const overlapZ = HALF_Z - Math.abs(position.z - innZ);
  assert.ok(
    overlapX <= TOLERANCE || overlapZ <= TOLERANCE,
    `${message}: (${position.x}, ${position.z}) is inside the inn collision box`,
  );
}

test('旅舍四面碰撞会推出角色并保留切向速度', async t => {
  const cases = [
    {
      side: '南侧',
      x: innX,
      z: innZ + HALF_Z - 0.08,
      vx: 1.4,
      vz: -2.5,
      axis: 'z',
      sign: 1,
    },
    {
      side: '北侧',
      x: innX,
      z: innZ - HALF_Z + 0.08,
      vx: -0.9,
      vz: 2.5,
      axis: 'z',
      sign: -1,
    },
    {
      side: '东侧',
      x: innX + HALF_X - 0.08,
      z: innZ,
      vx: -2.5,
      vz: 1.1,
      axis: 'x',
      sign: 1,
    },
    {
      side: '西侧',
      x: innX - HALF_X + 0.08,
      z: innZ,
      vx: 2.5,
      vz: -1.1,
      axis: 'x',
      sign: -1,
    },
  ];

  for (const item of cases) {
    await t.test(item.side, () => {
      const position = new Vector3(item.x, 0, item.z);
      const velocity = new Vector3(item.vx, 0, item.vz);

      resolveInnCollision(position, velocity);

      if (item.axis === 'z') {
        assertClose(position.z, innZ + item.sign * HALF_Z, `${item.side}推出位置`);
        assertClose(position.x, item.x, `${item.side}不应改变切向位置`);
        assert.equal(velocity.z, 0, `${item.side}法向速度应清零`);
        assert.equal(velocity.x, item.vx, `${item.side}切向速度应保留`);
      } else {
        assertClose(position.x, innX + item.sign * HALF_X, `${item.side}推出位置`);
        assertClose(position.z, item.z, `${item.side}不应改变切向位置`);
        assert.equal(velocity.x, 0, `${item.side}法向速度应清零`);
        assert.equal(velocity.z, item.vz, `${item.side}切向速度应保留`);
      }
      assertOutsideInn(position, item.side);
    });
  }
});

test('对角输入沿南墙滑行并绕过旅舍东南角', () => {
  const eastEdge = innX + HALF_X;
  const southEdge = innZ + HALF_Z;
  const startX = innX + 1.5;
  const walker = createPlayerController({
    resolveCollision: resolveInnCollision,
    position: new Vector3(startX, 0, southEdge + 0.45),
    yaw: 0,
  });

  let slidAlongSouth = false;
  let previousX = startX;
  for (let frame = 0; frame < 180; frame++) {
    const state = walker.update(STEP, { KeyW: true, KeyD: true }, 0);
    assertOutsideInn(state.position, `对角移动第 ${frame + 1} 帧`);
    if (
      Math.abs(state.position.z - southEdge) <= TOLERANCE
      && state.position.x > previousX + 1e-4
      && state.position.x < eastEdge
    ) {
      slidAlongSouth = true;
    }
    previousX = state.position.x;
  }

  assert.ok(slidAlongSouth, '对角接近时应贴着南墙滑向东南角');
  const end = walker.getState().position;
  assert.ok(end.x > eastEdge + 0.2, `应绕过东侧边界，实际 x=${end.x}`);
  assert.ok(end.z < southEdge - 0.2, `应越过南侧边界，实际 z=${end.z}`);
});

test('步行接近旅舍门口能进入交互范围', () => {
  const door = doors.find(item => item.id === 'north-cottage-door');
  assert.ok(door, '旅舍门记录应存在');

  const outwardX = Math.sin(door.facing);
  const outwardZ = Math.cos(door.facing);
  const walker = createPlayerController({
    resolveCollision: resolveInnCollision,
    position: new Vector3(
      door.position.x + outwardX * 3,
      0,
      door.position.z + outwardZ * 3,
    ),
    yaw: 0,
  });

  for (let frame = 0; frame < 240; frame++) {
    walker.update(STEP, { KeyW: true }, door.facing);
  }

  const { position } = walker.getState();
  const dx = position.x - door.position.x;
  const dz = position.z - door.position.z;
  const distance = Math.hypot(dx, dz);
  const front = dx * outwardX + dz * outwardZ;

  assert.ok(distance <= 1.5, `玩家应停在门口 1.5m 交互范围内，实际 ${distance}m`);
  assert.ok(front >= -0.15, `玩家应位于门口外侧，实际 front=${front}`);
  assert.ok(front > 0, `玩家应停在门外面向门的一侧，实际 front=${front}`);
  assertOutsideInn(position, '门口');
});

test('马匹位置省略 velocity 传参时会被安全推出旅舍', () => {
  const position = new Vector3(innX + HALF_X - 0.1, 0, innZ + 0.5);

  assert.doesNotThrow(() => resolveInnCollision(position));
  assertClose(position.x, innX + HALF_X, '省略 velocity 时的推出位置');
  assertOutsideInn(position, '无 velocity 位置');
});

test('骑乘更新以无 velocity 的位置调用旅舍碰撞', () => {
  const southEdge = innZ + HALF_Z;
  const horse = createHorse();
  horse.setGroundPose(new Vector3(innX, 0, southEdge - 0.05), Math.PI);

  const playerController = createPlayerController({
    resolveCollision: resolveInnCollision,
  });
  const riding = createRidingController({
    playerController,
    horse,
    resolveCollision: resolveInnCollision,
  });

  try {
    riding.mount();
    for (let frame = 0; frame < 60; frame++) {
      riding.update(STEP, { KeyW: true }, 0);
      assertOutsideInn(horse.group.position, `骑乘第 ${frame + 1} 帧`);
    }
    assertClose(horse.group.position.z, southEdge, '朝旅舍骑行应停在碰撞边界');
    assert.ok(riding.getSpeed() > 0, '骑乘输入应保持速度');
  } finally {
    riding.dispose();
  }
});
