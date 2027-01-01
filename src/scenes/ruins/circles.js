import * as THREE from 'three';
import { paint } from '../interiors/textures.js';
import { PIT_RADIUS, RIM_RADIUS, SEAL_RADIUS } from './chamber.js';

const TAU = Math.PI * 2;

// Draw in a 1000-unit disc. The outer inscription is an alphabet of split
// stems, cross strokes and hooks, independent of installed browser fonts.
function inscription(ctx, count, radius, height) {
  for (let i = 0; i < count; i++) {
    ctx.save();
    ctx.rotate(i * TAU / count);
    ctx.translate(0, -radius);
    ctx.scale(height, height);
    const code = (i * 19 + Math.floor(i / 7) * 11) % 31;
    const side = code & 1 ? 1 : -1;
    ctx.moveTo(0, 0.5);
    ctx.lineTo(0, -0.5);
    ctx.lineTo(side * 0.31, -0.22);
    if (code & 2) ctx.lineTo(0, 0.05);
    ctx.moveTo(0, code & 4 ? 0.39 : 0.04);
    ctx.lineTo(-side * 0.3, code & 8 ? -0.33 : 0.25);
    if (code & 16) ctx.lineTo(-side * 0.3, 0.48);
    ctx.restore();
  }
}

function sealTexture(red) {
  const size = red ? 1024 : 1536;
  return paint(size, size, ctx => {
    ctx.translate(size / 2, size / 2);
    ctx.scale(size / 1000, size / 1000);
    const wash = ctx.createRadialGradient(0, 0, 0, 0, 0, 500);
    wash.addColorStop(0, red ? '#ffffff60' : '#ffffff00');
    wash.addColorStop(0.62, red ? '#ffffff26' : '#ffffff00');
    wash.addColorStop(0.68, '#ffffff26');
    wash.addColorStop(0.91, '#ffffff17');
    wash.addColorStop(1, '#ffffff00');
    ctx.fillStyle = wash;
    ctx.fillRect(-500, -500, 1000, 1000);
    ctx.strokeStyle = '#fff';
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.shadowColor = '#fff';
    ctx.shadowBlur = size * 0.009;
    function ring(r, y = 0) {
      ctx.moveTo(r, y);
      ctx.arc(0, y, r, 0, TAU);
    }
    function star(n, r, inset) {
      ctx.moveTo(0, -r);
      for (let i = 1; i <= n * 2; i++) {
        const a = i * Math.PI / n, length = i % 2 ? inset : r;
        ctx.lineTo(Math.sin(a) * length, -Math.cos(a) * length);
      }
    }
    ctx.beginPath();
    for (const r of [481, 416, 403, 324]) ring(r);
    if (red) {
      star(6, 397, 132);
      star(6, 313, 181);
      ring(178);
      ring(78);
      star(6, 72, 25);
    } else {
      // Both polygons stay on the stone annulus, leaving a clear aperture.
      star(12, 402, 325);
      star(12, 326, 401);
    }
    ctx.lineWidth = 4.4;
    ctx.stroke();
    ctx.beginPath();
    inscription(ctx, red ? 48 : 60, 449, 41);
    const accents = red ? 6 : 24;
    for (let i = 0; i < accents; i++) {
      ctx.rotate(TAU / accents);
      ring(red ? 27 : 14, -364);
      ctx.moveTo(0, -353);
      ctx.lineTo(0, -375);
      if (red) {
        ctx.moveTo(0, -132);
        ctx.lineTo(0, -76);
      }
    }
    for (let i = 0; i < 144; i++) {
      ctx.rotate(TAU / 144);
      ctx.moveTo(0, -481);
      ctx.lineTo(0, i % 6 ? -486 : -496);
    }
    ctx.lineWidth = 3;
    ctx.stroke();
  });
}

export function createCircles(halo) {
  const group = new THREE.Group();
  group.name = 'ruins-magic';
  const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false };
  function seal(name, radius, y, red) {
    const material = new THREE.MeshBasicMaterial({
      ...additive, map: sealTexture(red), color: red ? 0xff1930 : 0x46fcff,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2).rotateX(-Math.PI / 2), material);
    mesh.name = `ruins-${name}-circle`;
    mesh.position.y = y;
    group.add(mesh);
    return mesh;
  }
  const cyan = seal('cyan', SEAL_RADIUS, 0.018, false);
  // Suspend the second seal partway down the shaft. There is no solid disc
  // below the player or depth-test override to reveal it through the rim.
  const red = seal('red', PIT_RADIUS - 0.12, -1.25, true);
  const light = new THREE.PointLight(0xff0b1b, 15, RIM_RADIUS * 1.7, 1.25);
  light.name = 'ruins-pit-light';
  light.position.y = -0.62;
  group.add(light);
  const positions = new Float32Array(96 * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const motes = new THREE.Points(geometry, new THREE.PointsMaterial({
    ...additive, map: halo, size: 0.135, color: 0xff3748,
  }));
  motes.name = 'ruins-red-motes';
  group.add(motes);
  let dusk = 0, cyanPulse = 0.82, redPulse = 0.74;
  function setDusk(value) {
    dusk = value;
    cyan.material.opacity = cyanPulse + (1 - cyanPulse) * 0.52 * dusk;
    red.material.opacity = redPulse + (1 - redPulse) * 0.48 * dusk;
    light.intensity = (24 + 10 * dusk) * redPulse;
    motes.material.opacity = red.material.opacity;
  }
  function update(time) {
    cyan.rotation.y = time * 0.072;
    red.rotation.y = -time * 0.028;
    cyanPulse = 0.82 + 0.15 * Math.sin(time * 1.62);
    redPulse = 0.74 + 0.23 * Math.sin(time * 1.08);
    setDusk(dusk);
    for (let i = 0; i < positions.length / 3; i++) {
      const a = i * 2.4 + time * 0.09, r = 0.65 + i % 13 * 0.21;
      const t = (time * (0.11 + (i % 7) * 0.014) + i * 0.731) % 1;
      positions[i * 3] = Math.sin(a) * r;
      positions[i * 3 + 1] = -1.8 + t * 2.92;
      positions[i * 3 + 2] = Math.cos(a) * r;
    }
    geometry.attributes.position.needsUpdate = true;
  }
  return { group, update, setDusk };
}
