import * as THREE from 'three';
import { batchStaticParts } from '../../systems/staticParts.js';
import { addJar } from './furniture.js';
import { box, cylinder, group, mesh, oval, panel } from './parts.js';
import { paint } from './textures.js';

function flameTexture() {
  return paint(128, 192, (ctx) => {
    const color = ctx.createLinearGradient(0, 0, 0, 192);
    color.addColorStop(0, '#ff4b0e');
    color.addColorStop(0.5, '#ff9e18');
    color.addColorStop(0.85, '#ffec62');
    color.addColorStop(1, '#ffde37aa');
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(65, 192);
    ctx.bezierCurveTo(-10, 177, 12, 95, 35, 73);
    ctx.quadraticCurveTo(27, 101, 45, 112);
    ctx.bezierCurveTo(35, 71, 94, 42, 64, 0);
    ctx.bezierCurveTo(112, 43, 74, 90, 108, 122);
    ctx.quadraticCurveTo(117, 119, 115, 87);
    ctx.bezierCurveTo(146, 143, 111, 191, 65, 192);
    ctx.fill();
    ctx.fillStyle = '#ffffba';
    ctx.beginPath();
    ctx.moveTo(66, 188);
    ctx.bezierCurveTo(21, 163, 70, 128, 67, 84);
    ctx.bezierCurveTo(83, 129, 110, 173, 66, 188);
    ctx.fill();
  });
}

function addFire(parent, m, y, scale) {
  const fire = group(parent, 'log-fire', 0, y, 0.62);
  fire.scale.setScalar(scale);
  const flame = new THREE.MeshBasicMaterial({
    map: flameTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  const ember = new THREE.MeshBasicMaterial({ color: 0xffcf57, toneMapped: false });
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: m.glow, color: 0xff7923, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  glow.position.set(0, 0.4, 0.12);
  glow.scale.set(2.3, 1.9, 1);
  fire.add(glow);
  for (let i = -1; i <= 1; i++) {
    const log = cylinder(fire, m.dark, 0, 0.118, i * 0.14, 0.094, 1.07);
    log.rotation.set(0, i * 0.36, Math.PI / 2);
  }
  const flames = [];
  for (let i = -2; i <= 2; i++) {
    const tongue = panel(fire, flame, i * 0.18, 0, (i % 2) * 0.074 + 0.06);
    tongue.rotation.y = i * 0.43;
    flames.push(tongue);
  }
  const sparks = Array.from({ length: 9 }, () => oval(fire, ember, 0, 0, 0, 0.014, 0.024, 0.014));
  const light = new THREE.PointLight(0xff792b, 1, 5.9 * scale, 2);
  light.name = 'firelight';
  light.position.set(0, 0.48, 0.57);
  fire.add(light);

  let time = 0;
  return (dt) => {
    time += dt;
    const flicker = 1 + 0.09 * Math.sin(time * 9.1) + 0.05 * Math.sin(time * 17.3) + 0.04 * Math.sin(time * 3.7);
    light.intensity = 6.8 * scale * scale * flicker;
    glow.material.opacity = 0.68 * flicker;
    for (let i = 0; i < flames.length; i++) {
      const tongue = flames[i];
      const height = (0.88 - Math.abs(i - 2) * 0.17) * flicker + 0.088 * Math.sin(time * 12 + i * 7.6);
      tongue.scale.set(0.44, height, 1);
      tongue.position.y = 0.1 + height / 2;
      tongue.rotation.z = 0.19 * Math.sin(time * 6.4 + i * 2);
    }
    for (let i = 0; i < sparks.length; i++) {
      const t = (time * (0.62 + i * 0.035) + i * 0.61) % 1;
      sparks[i].position.set(Math.sin(i * 5.4 + t * 2) * 0.35, 0.31 + t * 0.88, 0.16);
      sparks[i].scale.setScalar(0.022 * Math.sin(t * Math.PI));
    }
  };
}

function addFireplace(hearth, m, height) {
  box(hearth, m.dark, 0, 0.93, 0.16, 2.2, 1.6, 0.32);
  box(hearth, m.stone[1], 0, 0.13, 0.57, 2.48, 0.26, 1.14);
  for (let i = 0; i < 4; i++) {
    for (const side of [-1, 1]) {
      box(hearth, m.stone[(i + side + 1) % 4], side * 0.92, 0.411 + i * 0.303, 0.46,
        0.47 + (i % 2) * 0.06, 0.293, 0.92 + (i % 2) * 0.045);
    }
    box(hearth, m.stone[i], (i - 1.5) * 0.59, 1.64, 0.46, 0.58, 0.33, 0.92);
  }
  box(hearth, m.beam, 0, 1.9, 0.53, 2.66, 0.19, 1.06);
  box(hearth, m.oak, 0, 2, 0.54, 2.74, 0.07, 1.08);
  box(hearth, m.stone[2], 0, (height + 2) / 2, 0.3, 1.48, height - 2, 0.6);
  for (let i = 0; i < 4; i++) {
    box(hearth, m.stone[i % 2], (i % 2 ? 1 : -1) * 0.55, 2.2 + i * 0.33, 0.6, 0.38, 0.22, 0.04);
  }
  addJar(hearth, m, -0.93, 2.04, 0.69, 0.4, m.glaze);
  addJar(hearth, m, 0.95, 2.04, 0.62, 0.5);
  batchStaticParts(hearth);
  return addFire(hearth, m, 0.26, 1);
}

function addStove(stove, m) {
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 4; j++) {
      box(stove, m.stone[(j + i) % 4], (j - 1.5) * 0.43, 0.107 + i * 0.22, 0.53, 0.425, 0.213, 1.06);
    }
  }
  box(stove, m.iron, 0, 0.68, 0.55, 1.79, 0.075, 1.1);
  for (const side of [-1, 1]) {
    cylinder(stove, m.iron, side * 0.77, 1.47, 0.55, 0.038, 1.56);
    box(stove, m.stone[2], side * 0.65, 0.82, 0.55, 0.19, 0.22, 1.05);
  }
  cylinder(stove, m.iron, 0, 2.2, 0.55, 0.04, 1.75).rotation.z = Math.PI / 2;
  const pot = group(stove, 'hanging-pot', 0, 1.385, 0.57);
  oval(pot, m.iron, 0, 0, 0, 0.406, 0.303, 0.406);
  cylinder(pot, m.iron, 0, 0.18, 0, 0.385, 0.094);
  cylinder(pot, m.terracotta, 0, 0.229, 0, 0.345, 0.012);
  mesh(pot, new THREE.TorusGeometry(0.404, 0.024, 6, 20, Math.PI), m.iron, 0, 0.09, 0);
  cylinder(pot, m.iron, 0, 0.66, 0, 0.021, 0.36);
  batchStaticParts(stove);
  return addFire(stove, m, 0.718, 0.57);
}

export function addHearth(wall, m, x, height, kitchen) {
  const hearth = group(wall, kitchen ? 'cooking-stove' : 'stone-fireplace', x);
  return kitchen ? addStove(hearth, m) : addFireplace(hearth, m, height);
}
