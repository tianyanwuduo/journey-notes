import * as THREE from 'three';
import { HINT_LAYER } from '../../systems/cleanView.js';
import { applyPreset, bindDuskLights } from '../../systems/lightingPresets.js';
import { batchStaticParts } from '../../systems/staticParts.js';
import { makeToonMaterial } from '../../systems/toon.js';
import { addFlowers } from './furniture.js';
import { box, cylinder, group, mesh, oval, panel } from './parts.js';
import { daylightTexture, paint } from './textures.js';

function addWall(scene, m, name, x, z, yaw, width, height) {
  // Local +Z always faces into the room, including for wall-mounted furniture.
  const wall = group(scene, name, x, 0, z);
  wall.rotation.y = yaw;
  box(wall, m.wall, 0, height / 2, -0.085, width + 0.18, height, 0.17).castShadow = false;
  for (const [y, h, d] of [[0.24, 0.48, 0.06], [0.51, 0.09, 0.12], [height - 0.13, 0.26, 0.22]]) {
    box(wall, m.beam, 0, y, 0, width, h, d);
  }
  for (const side of [-1, 1]) {
    box(wall, m.beam, side * (width / 2 - 0.1), height / 2, 0, 0.21, height, 0.23);
    box(wall, m.wood, side * (width / 2 - 0.67), height - 0.7, 0, 1.47, 0.16, 0.15)
      .rotation.z = -side * Math.PI / 4;
  }
  return wall;
}

function addCurtains(frame, m, width, height) {
  const cloth = makeToonMaterial({ color: 0x31736b, side: THREE.DoubleSide });
  cylinder(frame, m.beam, 0, height / 2 + 0.21, 0.29, 0.046, width + 1.33).rotation.z = Math.PI / 2;
  for (const side of [-1, 1]) {
    const clothGeometry = new THREE.PlaneGeometry(1, 1, 24, 20);
    const vertices = clothGeometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const u = vertices.getX(i) + 0.5;
      const v = vertices.getY(i) + 0.5;
      const spread = Math.abs(v - 0.35);
      const fold = Math.cos(u * Math.PI * 7);
      vertices.setXYZ(i,
        side * (width / 2 + 0.15 + (u - 0.5) * (0.16 + spread * 1.04) - 0.25 * spread),
        (v - 0.5) * (height + 0.54) - 0.08 + fold * 0.028 * (1 - v),
        0.29 + fold * (0.033 + spread * 0.074));
    }
    clothGeometry.computeVertexNormals();
    mesh(frame, clothGeometry, cloth, 0, 0, 0);
    cylinder(frame, m.brass, side * (width / 2 + 0.15), -0.15 * (height + 0.54) - 0.08, 0.29, 0.133, 0.105);
    oval(frame, m.brass, side * (width / 2 + 0.69), height / 2 + 0.21, 0.29, 0.093, 0.093, 0.093);
  }
}

function addWindow(wall, m, x, small) {
  const width = small ? 1.29 : 2.08;
  const height = small ? 1.09 : 1.55;
  const frame = group(wall, 'daylight-window', x, 1.96, 0.04);
  const view = new THREE.MeshBasicMaterial({ map: daylightTexture(), toneMapped: false });
  panel(frame, view, 0, 0, 0.01, width, height);
  for (const side of [-1, 1]) {
    box(frame, m.beam, side * width / 2, 0, 0.07, 0.125, height + 0.19, 0.16);
    box(frame, m.wood, 0, side * height / 2, 0.08, width + 0.22, 0.12, 0.19);
  }
  box(frame, m.oak, 0, -height / 2 - 0.055, 0.23, width + 0.37, 0.11, 0.5);
  box(frame, m.wood, 0, 0, 0.06, 0.065, height, 0.1);
  box(frame, m.wood, 0, 0, 0.06, width, 0.055, 0.1);
  if (!small) addCurtains(frame, m, width, height);
  addFlowers(frame, m, width * 0.27, -height / 2, 0.26);
  const daylight = new THREE.PointLight(0xffedc0, small ? 3.5 : 6.5, 6.4);
  daylight.name = 'window-light';
  daylight.position.set(0, 0.06, 0.92);
  frame.add(daylight);

  const sun = paint(256, 256, (ctx) => {
    ctx.filter = 'blur(6px)';
    ctx.fillStyle = '#ffedab';
    for (const u of [16, 135]) {
      for (const v of [16, 135]) ctx.fillRect(u, v, 105, 105);
    }
  });
  const patch = panel(wall, new THREE.MeshBasicMaterial({
    map: sun, transparent: true, depthWrite: false, opacity: 0.27, blending: THREE.AdditiveBlending,
  }), x - 0.65, 0.036, 1.68, width * 1.32, height * 1.61);
  patch.rotation.set(-Math.PI / 2, 0, -0.28);
  return daylight;
}

function addDoor(wall, m) {
  const door = group(wall, 'return-door', 0, 0, 0.088);
  box(door, m.dark, 0, 1.11, 0, 1.41, 2.22, 0.07);
  for (let i = -2; i <= 2; i++) box(door, m.wood, i * 0.244, 1.06, 0.05, 0.236, 2.12, 0.08);
  for (const side of [-1, 1]) {
    box(door, m.beam, side * 0.687, 1.1, 0.076, 0.158, 2.2, 0.17);
    box(door, m.beam, 0, 1.08 + side * 0.73, 0.107, 1.21, 0.155, 0.071);
  }
  box(door, m.oak, 0, 2.22, 0.083, 1.74, 0.2, 0.2);
  oval(door, m.brass, -0.42, 1.04, 0.165, 0.085, 0.085, 0.085);
}

export function addExitMarker(scene, position) {
  const map = paint(256, 256, (ctx) => {
    ctx.strokeStyle = '#fff1b1';
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#ffbd47';
    ctx.shadowBlur = 13;
    ctx.beginPath();
    ctx.arc(128, 128, 105, 0, Math.PI * 2);
    ctx.stroke();
    for (const y of [80, 128]) {
      ctx.beginPath();
      ctx.moveTo(74, y);
      ctx.lineTo(128, y + 40);
      ctx.lineTo(182, y);
      ctx.stroke();
    }
  });
  const marker = panel(scene, new THREE.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, toneMapped: false,
  }), position.x, 0.043, position.z, 1.43, 1.43);
  marker.rotation.x = -Math.PI / 2;
  marker.name = 'return-marker';
  marker.layers.set(HINT_LAYER);
  return marker;
}

export function createRoom(scene, m, { width, height, depth, kitchen, inn }) {
  scene.background = new THREE.Color(inn ? 0x30201e : 0x2c2127);
  applyPreset(scene, 'warmAfternoon', {
    indoor: true,
    overrides: {
      fogDensity: 0, skyLight: 0xffefd9, groundLight: 0xe1a078, hemisphereIntensity: 1.22,
      ambient: 0xffc599, ambientIntensity: 0.1, sun: 0xffe6be, sunIntensity: 1.95,
      sunDirection: [3, 7, -3], sunDistance: 8.2, shadowRadius: 3,
    },
  });
  const sun = scene.getObjectByName('sun');
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, bottom: -6, top: 6, near: 0.1, far: 18 });
  sun.shadow.normalBias = 0.023;
  sun.shadow.bias = -0.0003;
  sun.shadow.camera.updateProjectionMatrix();

  box(scene, m.beam, 0, -0.17, 0, width + 0.28, 0.32, depth + 0.28);
  panel(scene, m.floor, 0, 0, 0, width, depth).rotation.x = -Math.PI / 2;
  const back = addWall(scene, m, 'back-wall', 0, -depth / 2, 0, width, height);
  const front = addWall(scene, m, 'door-wall', 0, depth / 2, Math.PI, width, height);
  const left = addWall(scene, m, 'left-wall', -width / 2, 0, Math.PI / 2, depth, height);
  const right = addWall(scene, m, 'right-wall', width / 2, 0, -Math.PI / 2, depth, height);
  const windowLight = addWindow(back, m, inn ? 1.35 : kitchen ? 0.65 : 1.89, kitchen && !inn);
  const daylight = windowLight.intensity;
  bindDuskLights(scene, dusk => {
    windowLight.intensity = daylight * (1 + dusk * 0.65);
    sun.intensity = 1.95 - dusk * 0.65;
  });
  addDoor(front, m);
  // Keep each wall's cutaway independent; the animated hearth is added later.
  for (const wall of [back, front, left, right]) batchStaticParts(wall);

  // Cut away just the walls between the orbit camera and the player.
  function faceCamera(position) {
    front.visible = position.z < depth / 2;
    back.visible = position.z > -depth / 2;
    left.visible = position.x > -width / 2;
    right.visible = position.x < width / 2;
  }
  return { back, left, right, faceCamera };
}
