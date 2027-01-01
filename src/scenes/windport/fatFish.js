import * as THREE from 'three';

const WORLD_POS = new THREE.Vector3(-8, 0.07, -46);
const BODY_LENGTH = 7.2;
const BODY_HALF_WIDTH = 2.96;
const BODY_HALF_HEIGHT = 3.2;

function createOffscreenCanvas(width, height) {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(width, height);
  }
  return null;
}

function sampleBodyProfile(t) {
  const clamped = THREE.MathUtils.clamp(t, 0, 1);
  const s = Math.sin(clamped * Math.PI);
  const noseBlunt = Math.pow(Math.max(s, 0), 0.54);
  const tailTaper = 1.0 - 0.48 * Math.pow(clamped, 1.65);
  const radiusNorm = (noseBlunt * tailTaper) / 0.878;
  const z = BODY_LENGTH * (0.5 - clamped);
  const centerY =
    0.22 * Math.sin(clamped * Math.PI) -
    0.16 * clamped +
    0.14 * Math.exp(-Math.pow((clamped - 0.16) / 0.15, 2));
  return { radiusNorm: Math.min(radiusNorm, 1.04), z, centerY };
}

function sampleBodyPoint(t, theta, target = new THREE.Vector3()) {
  const { radiusNorm, z, centerY } = sampleBodyProfile(t);
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);

  const cheekFullness = 1.0 + 0.055 * Math.pow(Math.abs(sinT), 2) * Math.sin(t * Math.PI);
  const bellyFlatten = cosT < 0 ? 1.0 - 0.07 * Math.pow(-cosT, 2.2) : 1.0;
  const melonBump =
    cosT > 0
      ? 1.0 + 0.065 * Math.pow(cosT, 1.8) * Math.exp(-Math.pow((t - 0.15) / 0.12, 2))
      : 1.0;

  const x = BODY_HALF_WIDTH * radiusNorm * cheekFullness * sinT;
  const y = centerY + BODY_HALF_HEIGHT * radiusNorm * bellyFlatten * melonBump * cosT;
  return target.set(x, y, z);
}

function sampleBodyNormal(t, theta, target = new THREE.Vector3()) {
  const epsT = 0.004;
  const epsA = 0.01;
  const t0 = Math.max(0.002, t - epsT);
  const t1 = Math.min(0.998, t + epsT);
  const pT0 = sampleBodyPoint(t0, theta, new THREE.Vector3());
  const pT1 = sampleBodyPoint(t1, theta, new THREE.Vector3());
  const pA0 = sampleBodyPoint(t, theta - epsA, new THREE.Vector3());
  const pA1 = sampleBodyPoint(t, theta + epsA, new THREE.Vector3());

  const dT = pT1.sub(pT0);
  const dA = pA1.sub(pA0);
  return target.crossVectors(dA, dT).normalize();
}

function createBodyGeometry() {
  const rings = 56;
  const segs = 48;
  const vertexCount = (rings + 1) * (segs + 1);
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices = [];

  const pt = new THREE.Vector3();
  let ptr = 0;
  let uvPtr = 0;

  for (let i = 0; i <= rings; i++) {
    const t = 0.5 * (1 - Math.cos((Math.PI * i) / rings));
    for (let j = 0; j <= segs; j++) {
      const u = j / segs;
      const theta = u * Math.PI * 2;
      sampleBodyPoint(t, theta, pt);
      positions[ptr++] = pt.x;
      positions[ptr++] = pt.y;
      positions[ptr++] = pt.z;
      uvs[uvPtr++] = u;
      uvs[uvPtr++] = t;
    }
  }

  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * (segs + 1) + j;
      const b = (i + 1) * (segs + 1) + j;
      const c = (i + 1) * (segs + 1) + (j + 1);
      const d = i * (segs + 1) + (j + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createPectoralFinGeometry(side) {
  const spanSegs = 20;
  const chordSegs = 16;
  const rows = spanSegs + 1;
  const cols = chordSegs * 2 + 1;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const indices = [];

  let ptr = 0;
  let uvPtr = 0;

  for (let i = 0; i <= spanSegs; i++) {
    const s = i / spanSegs;
    const spanLen = 1.95;
    const outX = side * (spanLen * Math.pow(s, 0.88));
    const fanChord = 0.55 + 1.25 * Math.sin(Math.pow(s, 0.72) * Math.PI * 0.88);
    const sweepZ = -0.58 * Math.pow(s, 1.2) + 0.14 * Math.sin(s * Math.PI);
    const droopY = -0.34 * Math.pow(s, 1.35) + 0.08 * Math.sin(s * Math.PI);
    const maxThick = 0.22 * (1 - 0.84 * Math.pow(s, 0.9)) * Math.sin(Math.min(1, s * 6) * Math.PI * 0.5);

    for (let j = 0; j < cols; j++) {
      const a = (j / (cols - 1)) * Math.PI * 2;
      const chordPos = Math.cos(a);
      const thickFactor = Math.sin(a);
      const tipRound = Math.sqrt(Math.max(0.0001, 1 - Math.pow(Math.max(0, s - 0.86) / 0.14, 2)));

      const localZ = sweepZ + chordPos * fanChord * 0.5 * tipRound;
      const localY = droopY + thickFactor * maxThick * tipRound + 0.05 * Math.sin(chordPos * Math.PI * 0.5) * s;
      const localX = outX + side * (0.04 * thickFactor * (1 - s));

      positions[ptr++] = localX;
      positions[ptr++] = localY;
      positions[ptr++] = localZ;
      uvs[uvPtr++] = s;
      uvs[uvPtr++] = 0.5 + 0.5 * chordPos;
    }
  }

  for (let i = 0; i < spanSegs; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      if (side > 0) {
        indices.push(a, b, d, b, c, d);
      } else {
        indices.push(a, d, b, b, d, c);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createTailFlukeGeometry() {
  const halfSegs = 22;
  const ringSegs = 18;
  const cols = halfSegs * 2 + 1;
  const rows = ringSegs + 1;
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices = [];

  let ptr = 0;
  let uvPtr = 0;

  for (let i = 0; i < cols; i++) {
    const u = (i / (cols - 1)) * 2 - 1;
    const absU = Math.abs(u);
    const x = u * 1.48;
    const lobeBell = Math.sin(Math.pow(absU, 0.78) * Math.PI);
    const centerNotch = 1 - 0.36 * Math.exp(-Math.pow(absU / 0.22, 2));
    const chord = (0.48 + 0.72 * lobeBell) * centerNotch;
    const sweepZ = -0.32 - 0.56 * Math.pow(absU, 1.35) + 0.14 * Math.exp(-Math.pow(absU / 0.24, 2));
    const thick = (0.16 * (1 - 0.78 * absU) + 0.04) * Math.sqrt(Math.max(0.01, 1 - Math.pow(absU, 3.2)));
    const archY = 0.09 * Math.sin(absU * Math.PI);

    for (let j = 0; j < rows; j++) {
      const a = (j / ringSegs) * Math.PI * 2;
      const z = sweepZ + Math.cos(a) * chord * 0.5;
      const y = archY + Math.sin(a) * thick;
      positions[ptr++] = x;
      positions[ptr++] = y;
      positions[ptr++] = z;
      uvs[uvPtr++] = 0.5 + 0.5 * u;
      uvs[uvPtr++] = 0.5 + 0.5 * Math.cos(a);
    }
  }

  for (let i = 0; i < cols - 1; i++) {
    for (let j = 0; j < rows - 1; j++) {
      const a = i * rows + j;
      const b = (i + 1) * rows + j;
      const c = (i + 1) * rows + (j + 1);
      const d = i * rows + (j + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createAhogeFinGeometry() {
  const heightSegs = 22;
  const radialSegs = 16;
  const positions = new Float32Array((heightSegs + 1) * (radialSegs + 1) * 3);
  const uvs = new Float32Array((heightSegs + 1) * (radialSegs + 1) * 2);
  const indices = [];

  let ptr = 0;
  let uvPtr = 0;

  for (let i = 0; i <= heightSegs; i++) {
    const t = i / heightSegs;
    const spineY = 0.78 * Math.sin(t * Math.PI * 0.56);
    const spineZ = -0.34 * Math.pow(t, 1.55) + 0.14 * Math.sin(t * Math.PI);
    const spineX = 0.04 * Math.sin(t * Math.PI * 1.4);

    const widthX = 0.16 * Math.pow(1 - t, 0.72) * Math.sin(Math.min(1, t * 5 + 0.25) * Math.PI * 0.5);
    const chordZ = 0.36 * Math.pow(1 - t, 0.8) * (1 + 0.18 * Math.sin(t * Math.PI));

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const a = u * Math.PI * 2;
      const x = spineX + Math.sin(a) * widthX;
      const z = spineZ + Math.cos(a) * chordZ;
      const y = spineY - 0.05 * Math.cos(a) * t;
      positions[ptr++] = x;
      positions[ptr++] = y;
      positions[ptr++] = z;
      uvs[uvPtr++] = u;
      uvs[uvPtr++] = t;
    }
  }

  for (let i = 0; i < heightSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createBodyTextures() {
  const width = 1024;
  const height = 1024;
  const colorCanvas = createOffscreenCanvas(width, height);
  const roughCanvas = createOffscreenCanvas(width, height);

  if (!colorCanvas || !roughCanvas) {
    return { colorMap: null, roughnessMap: null };
  }

  const ctx = colorCanvas.getContext('2d');
  const rctx = roughCanvas.getContext('2d');

  const baseGrad = ctx.createLinearGradient(0, 0, width, 0);
  baseGrad.addColorStop(0.0, '#164587');
  baseGrad.addColorStop(0.11, '#2566b8');
  baseGrad.addColorStop(0.22, '#54aee8');
  baseGrad.addColorStop(0.30, '#8dd2f5');
  baseGrad.addColorStop(0.37, '#f4f0e4');
  baseGrad.addColorStop(0.50, '#fffcf3');
  baseGrad.addColorStop(0.63, '#f4f0e4');
  baseGrad.addColorStop(0.70, '#8dd2f5');
  baseGrad.addColorStop(0.78, '#54aee8');
  baseGrad.addColorStop(0.89, '#2566b8');
  baseGrad.addColorStop(1.0, '#164587');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  const lengthShade = ctx.createLinearGradient(0, 0, 0, height);
  lengthShade.addColorStop(0.0, 'rgba(130, 206, 255, 0.14)');
  lengthShade.addColorStop(0.25, 'rgba(255, 255, 255, 0.04)');
  lengthShade.addColorStop(0.68, 'rgba(18, 52, 110, 0.08)');
  lengthShade.addColorStop(1.0, 'rgba(14, 42, 92, 0.24)');
  ctx.fillStyle = lengthShade;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(width * 0.5, height * 0.06);
  ctx.bezierCurveTo(width * 0.36, height * 0.06, width * 0.27, height * 0.17, width * 0.28, height * 0.36);
  ctx.bezierCurveTo(width * 0.29, height * 0.58, width * 0.36, height * 0.78, width * 0.43, height * 0.96);
  ctx.lineTo(width * 0.57, height * 0.96);
  ctx.bezierCurveTo(width * 0.64, height * 0.78, width * 0.71, height * 0.58, width * 0.72, height * 0.36);
  ctx.bezierCurveTo(width * 0.73, height * 0.17, width * 0.64, height * 0.06, width * 0.5, height * 0.06);
  ctx.closePath();

  const bellyGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.36,
    width * 0.03,
    width * 0.5,
    height * 0.45,
    width * 0.34
  );
  bellyGrad.addColorStop(0.0, '#fffdf6');
  bellyGrad.addColorStop(0.65, '#f9f3e5');
  bellyGrad.addColorStop(0.92, 'rgba(244, 238, 224, 0.82)');
  bellyGrad.addColorStop(1.0, 'rgba(145, 210, 245, 0.0)');
  ctx.filter = 'blur(14px)';
  ctx.fillStyle = bellyGrad;
  ctx.fill();
  ctx.restore();

  const drawDorsalGlow = (cx, cy, rx, ry, alpha) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(170, 230, 255, ${alpha})`);
    g.addColorStop(0.6, `rgba(125, 206, 252, ${alpha * 0.45})`);
    g.addColorStop(1, 'rgba(125, 206, 252, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const spots = [
    [0.14, 0.31, 20, 28, 0.42],
    [0.18, 0.43, 14, 19, 0.38],
    [0.11, 0.55, 22, 30, 0.36],
    [0.19, 0.63, 12, 16, 0.34],
    [0.08, 0.72, 15, 22, 0.32],
    [0.86, 0.31, 20, 28, 0.42],
    [0.82, 0.43, 14, 19, 0.38],
    [0.89, 0.55, 22, 30, 0.36],
    [0.81, 0.63, 12, 16, 0.34],
    [0.92, 0.72, 15, 22, 0.32],
  ];
  for (const [u, v, rx, ry, a] of spots) {
    drawDorsalGlow(u * width, v * height, rx, ry, a);
  }

  ctx.save();
  ctx.lineCap = 'round';
  const arcs = [
    [0.15, 0.37, 0.032, 0.055, 0.3, 1.85, 6],
    [0.12, 0.49, 0.036, 0.062, 0.2, 1.7, 7],
    [0.16, 0.60, 0.028, 0.048, 0.35, 1.8, 5],
    [0.85, 0.37, 0.032, 0.055, Math.PI - 1.85, Math.PI - 0.3, 6],
    [0.88, 0.49, 0.036, 0.062, Math.PI - 1.7, Math.PI - 0.2, 7],
    [0.84, 0.60, 0.028, 0.048, Math.PI - 1.8, Math.PI - 0.35, 5],
  ];
  for (const [u, v, rx, ry, a0, a1, lw] of arcs) {
    ctx.strokeStyle = 'rgba(186, 236, 255, 0.42)';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.ellipse(u * width, v * height, rx * width, ry * height, 0, a0, a1);
    ctx.stroke();
  }
  ctx.restore();

  const drawBlush = (u, v) => {
    ctx.save();
    ctx.translate(u * width, v * height);
    ctx.scale(1.15, 0.78);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
    g.addColorStop(0.0, 'rgba(255, 146, 168, 0.72)');
    g.addColorStop(0.55, 'rgba(255, 168, 184, 0.38)');
    g.addColorStop(1.0, 'rgba(255, 178, 192, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawBlush(0.245, 0.175);
  drawBlush(0.755, 0.175);

  // All longitudes meet at the nose. Fade their colors together before painting the smile.
  const nose = ctx.createLinearGradient(0, 0, 0, height * 0.1);
  nose.addColorStop(0, '#91d5f5');
  nose.addColorStop(1, 'rgba(145, 213, 245, 0)');
  ctx.fillStyle = nose;
  ctx.fillRect(0, 0, width, height * 0.1);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(32, 66, 110, 0.85)';
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(width * 0.255, height * 0.156);
  ctx.bezierCurveTo(width * 0.305, height * 0.028, width * 0.36, height * 0.023, width * 0.5, height * 0.023);
  ctx.bezierCurveTo(width * 0.64, height * 0.023, width * 0.695, height * 0.028, width * 0.745, height * 0.156);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(32, 66, 110, 0.65)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(width * 0.252, height * 0.151, 9, 0.25 * Math.PI, 1.05 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(width * 0.748, height * 0.151, 9, -0.05 * Math.PI, 0.75 * Math.PI);
  ctx.stroke();
  ctx.restore();

  const roughGrad = rctx.createLinearGradient(0, 0, width, 0);
  roughGrad.addColorStop(0.0, '#464646');
  roughGrad.addColorStop(0.25, '#686868');
  roughGrad.addColorStop(0.50, '#969696');
  roughGrad.addColorStop(0.75, '#686868');
  roughGrad.addColorStop(1.0, '#464646');
  rctx.fillStyle = roughGrad;
  rctx.fillRect(0, 0, width, height);

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.flipY = false;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.ClampToEdgeWrapping;
  colorMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.flipY = false;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.needsUpdate = true;

  return { colorMap, roughnessMap };
}

function createFinTexture() {
  const canvas = createOffscreenCanvas(256, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0.0, '#2c72c4');
  g.addColorStop(0.55, '#59b2ea');
  g.addColorStop(0.88, '#9cd9f8');
  g.addColorStop(1.0, '#dcf3ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  const edgeShade = ctx.createLinearGradient(0, 0, 0, 256);
  edgeShade.addColorStop(0.0, 'rgba(20, 62, 124, 0.28)');
  edgeShade.addColorStop(0.5, 'rgba(255, 255, 255, 0.0)');
  edgeShade.addColorStop(1.0, 'rgba(255, 250, 236, 0.35)');
  ctx.fillStyle = edgeShade;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createLanternTexture() {
  const canvas = createOffscreenCanvas(256, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, '#b9691f');
  g.addColorStop(0.22, '#ffbe55');
  g.addColorStop(0.52, '#fff1b8');
  g.addColorStop(0.82, '#ffb547');
  g.addColorStop(1.0, '#a65718');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(130, 68, 16, 0.35)';
  ctx.lineWidth = 4;
  for (let i = 1; i < 8; i++) {
    const x = (i / 8) * 256;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createRadialGlowTexture(innerRgba, midRgba, outerRgba) {
  const canvas = createOffscreenCanvas(128, 128);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0.0, innerRgba);
  g.addColorStop(0.42, midRgba);
  g.addColorStop(1.0, outerRgba);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRippleTexture() {
  const canvas = createOffscreenCanvas(256, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  const drawRing = (r, width, alpha) => {
    const g = ctx.createRadialGradient(128, 128, Math.max(1, r - width), 128, 128, r + width);
    g.addColorStop(0.0, 'rgba(220, 246, 255, 0)');
    g.addColorStop(0.5, `rgba(232, 249, 255, ${alpha})`);
    g.addColorStop(1.0, 'rgba(220, 246, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(128, 128, r + width, 0, Math.PI * 2);
    ctx.fill();
  };

  drawRing(104, 14, 0.85);
  drawRing(74, 9, 0.45);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createEyeAssembly(side, eyelidMaterial) {
  const eyeGroup = new THREE.Group();
  const t = 0.165;
  const theta = side > 0 ? 1.28 : Math.PI * 2 - 1.28;
  const pos = sampleBodyPoint(t, theta, new THREE.Vector3());
  const normal = sampleBodyNormal(t, theta, new THREE.Vector3());

  eyeGroup.position.copy(pos).addScaledVector(normal, -0.02);
  eyeGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);

  const beanGeo = new THREE.SphereGeometry(0.22, 20, 16);
  beanGeo.scale(0.92, 1.15, 0.62);
  const beanMat = new THREE.MeshStandardMaterial({
    color: 0x0b111c,
    roughness: 0.08,
    metalness: 0.12,
  });
  const bean = new THREE.Mesh(beanGeo, beanMat);
  eyeGroup.add(bean);

  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mainGlint = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), glintMat);
  mainGlint.scale.set(1, 1.15, 0.45);
  mainGlint.position.set(side * -0.045, 0.075, 0.125);
  eyeGroup.add(mainGlint);

  const subGlint = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), glintMat);
  subGlint.scale.set(1, 1, 0.45);
  subGlint.position.set(side * 0.055, -0.06, 0.125);
  eyeGroup.add(subGlint);

  const lidPivot = new THREE.Group();
  const lidGeo = new THREE.SphereGeometry(0.242, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52);
  lidGeo.scale(0.98, 1.18, 0.68);
  const lidMesh = new THREE.Mesh(lidGeo, eyelidMaterial);
  lidPivot.add(lidMesh);
  lidPivot.rotation.x = -Math.PI * 0.62;
  eyeGroup.add(lidPivot);

  return { eyeGroup, lidPivot };
}

function createLanternAssembly() {
  const mount = new THREE.Group();
  const shoulderPos = sampleBodyPoint(0.32, 1.32, new THREE.Vector3());
  mount.position.copy(shoulderPos);

  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.18, -0.15, -0.05),
    new THREE.Vector3(0.42, 0.42, 0.18),
    new THREE.Vector3(0.98, 0.66, 0.36),
    new THREE.Vector3(1.22, 0.48, 0.42),
  ]);
  const armGeo = new THREE.TubeGeometry(armCurve, 20, 0.042, 10, false);
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x4b382a,
    roughness: 0.48,
    metalness: 0.62,
  });
  const armMesh = new THREE.Mesh(armGeo, bronzeMat);
  mount.add(armMesh);

  const swingPivot = new THREE.Group();
  swingPivot.position.set(1.22, 0.46, 0.42);
  mount.add(swingPivot);

  const cordGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.24, 8);
  const cord = new THREE.Mesh(cordGeo, bronzeMat);
  cord.position.y = -0.12;
  swingPivot.add(cord);

  const capProfile = [
    new THREE.Vector2(0.0, 0.08),
    new THREE.Vector2(0.11, 0.07),
    new THREE.Vector2(0.22, 0.01),
    new THREE.Vector2(0.24, -0.03),
    new THREE.Vector2(0.16, -0.05),
  ];
  const topCapGeo = new THREE.LatheGeometry(capProfile, 20);
  const topCap = new THREE.Mesh(topCapGeo, bronzeMat);
  topCap.position.y = -0.25;
  swingPivot.add(topCap);

  const lanternProfile = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const y = -t * 0.56;
    const r = 0.12 + 0.19 * Math.sin(t * Math.PI) + 0.025 * Math.sin(t * Math.PI * 3);
    lanternProfile.push(new THREE.Vector2(r, y));
  }
  const glassGeo = new THREE.LatheGeometry(lanternProfile.reverse(), 24);
  const lanternTex = createLanternTexture();
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffdf9a,
    map: lanternTex,
    emissive: new THREE.Color(0xffaa38),
    emissiveMap: lanternTex,
    emissiveIntensity: 1.35,
    roughness: 0.32,
    metalness: 0.05,
  });
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.position.y = -0.28;
  swingPivot.add(glassMesh);

  const coreMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff6cf })
  );
  coreMesh.position.y = -0.56;
  swingPivot.add(coreMesh);

  const bottomCapGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.17, 0.04),
      new THREE.Vector2(0.20, 0.0),
      new THREE.Vector2(0.10, -0.06),
      new THREE.Vector2(0.0, -0.10),
    ],
    20
  );
  const bottomCap = new THREE.Mesh(bottomCapGeo, bronzeMat);
  bottomCap.position.y = -0.84;
  swingPivot.add(bottomCap);

  const haloTex = createRadialGlowTexture(
    'rgba(255, 244, 196, 0.95)',
    'rgba(255, 192, 86, 0.42)',
    'rgba(255, 160, 48, 0.0)'
  );
  const haloMat = new THREE.SpriteMaterial({
    map: haloTex,
    color: 0xffd27a,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.position.y = -0.56;
  haloSprite.scale.set(1.75, 1.75, 1);
  swingPivot.add(haloSprite);

  const pointLight = new THREE.PointLight(0xffb95a, 4.5, 20, 1.6);
  pointLight.position.y = -0.56;
  swingPivot.add(pointLight);

  return { mount, swingPivot, glassMat, haloSprite, haloMat, pointLight };
}

function createSpoutSystem(parent) {
  const mistTex = createRadialGlowTexture(
    'rgba(246, 252, 255, 0.92)',
    'rgba(216, 242, 255, 0.46)',
    'rgba(200, 236, 255, 0.0)'
  );
  const count = 28;
  const particles = [];

  for (let i = 0; i < count; i++) {
    const mat = new THREE.SpriteMaterial({
      map: mistTex,
      color: 0xf0f9ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    parent.add(sprite);
    particles.push({
      sprite,
      mat,
      vel: new THREE.Vector3(),
      age: 0,
      life: 1,
      baseScale: 0.45,
      active: false,
    });
  }

  let burstRemaining = 0;
  let emitAccum = 0;
  let seed = 17;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  function trigger(duration = 1.15) {
    burstRemaining = Math.max(burstRemaining, duration);
  }

  function update(dt, origin) {
    if (burstRemaining > 0) {
      burstRemaining = Math.max(0, burstRemaining - dt);
      emitAccum += dt * 24;
      while (emitAccum >= 1) {
        emitAccum -= 1;
        const p = particles.find((item) => !item.active);
        if (!p) break;
        const side = nextRand() < 0.5 ? -1 : 1;
        const spread = 0.75 + nextRand() * 0.9;
        p.active = true;
        p.age = 0;
        p.life = 1.05 + nextRand() * 0.55;
        p.baseScale = 0.42 + nextRand() * 0.35;
        p.sprite.position.copy(origin);
        p.vel.set(
          side * spread,
          4.1 + nextRand() * 1.4,
          (nextRand() - 0.45) * 1.2
        );
        p.sprite.visible = true;
        p.mat.opacity = 0.82;
      }
    }

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const k = p.age / p.life;
      p.vel.y -= 4.4 * dt;
      p.vel.x *= 1 - 0.45 * dt;
      p.vel.z *= 1 - 0.45 * dt;
      p.sprite.position.addScaledVector(p.vel, dt);
      const scale = p.baseScale * (1 + k * 2.4);
      p.sprite.scale.set(scale, scale, 1);
      p.mat.opacity = Math.sin(k * Math.PI) * (1 - k * 0.45) * 0.78;
    }
  }

  return { trigger, update };
}

function createRippleSystem(parent) {
  const rippleTex = createRippleTexture();
  const planeGeo = new THREE.PlaneGeometry(1, 1);
  planeGeo.rotateX(-Math.PI * 2 / 4);
  const rings = [];

  for (let i = 0; i < 6; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: rippleTex,
      color: 0xdff6ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(planeGeo, mat);
    mesh.position.y = 0.03;
    mesh.visible = false;
    parent.add(mesh);
    rings.push({
      mesh,
      mat,
      age: 0,
      life: 2.8,
      startScale: 5.2,
      endScale: 13.5,
      active: false,
    });
  }

  function spawn(x, z, startScale = 5.0, endScale = 13.2, life = 2.9) {
    const r = rings.find((item) => !item.active);
    if (!r) return;
    r.active = true;
    r.age = 0;
    r.life = life;
    r.startScale = startScale;
    r.endScale = endScale;
    r.mesh.position.set(x, 0.03, z);
    r.mesh.scale.set(startScale, 1, startScale);
    r.mat.opacity = 0;
    r.mesh.visible = true;
  }

  function update(dt) {
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.life) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const k = r.age / r.life;
      const eased = 1 - Math.pow(1 - k, 2);
      const s = THREE.MathUtils.lerp(r.startScale, r.endScale, eased);
      r.mesh.scale.set(s, 1, s);
      r.mat.opacity = Math.sin(Math.min(1, k * 4) * Math.PI * 0.5) * Math.pow(1 - k, 1.35) * 0.62;
    }
  }

  return { spawn, update };
}

export function createFatFish() {
  const group = new THREE.Group();
  group.name = 'wind-port-fat-fish';
  group.position.copy(WORLD_POS);
  group.userData = {
    title: '风港外海的夜航胖鱼',
    nameZh: '大肥鱼',
    nameEn: 'The Big Fat Fish',
  };

  const mover = new THREE.Group();
  group.add(mover);

  const fishPivot = new THREE.Group();
  mover.add(fishPivot);

  const { colorMap, roughnessMap } = createBodyTextures();
  const bodyMat = new THREE.MeshStandardMaterial({
    map: colorMap,
    roughnessMap,
    roughness: 0.72,
    metalness: 0.04,
  });

  const bodyMesh = new THREE.Mesh(createBodyGeometry(), bodyMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  fishPivot.add(bodyMesh);

  const finTex = createFinTexture();
  const finMat = new THREE.MeshStandardMaterial({
    map: finTex,
    roughness: 0.38,
    metalness: 0.04,
  });

  const rightFinPivot = new THREE.Group();
  const rightFinAnchor = sampleBodyPoint(0.36, 1.66, new THREE.Vector3());
  rightFinPivot.position.copy(rightFinAnchor).add(new THREE.Vector3(-0.22, -0.05, 0));
  rightFinPivot.add(new THREE.Mesh(createPectoralFinGeometry(1), finMat));
  fishPivot.add(rightFinPivot);

  const leftFinPivot = new THREE.Group();
  const leftFinAnchor = sampleBodyPoint(0.36, Math.PI * 2 - 1.66, new THREE.Vector3());
  leftFinPivot.position.copy(leftFinAnchor).add(new THREE.Vector3(0.22, -0.05, 0));
  leftFinPivot.add(new THREE.Mesh(createPectoralFinGeometry(-1), finMat));
  fishPivot.add(leftFinPivot);

  const tailPivot = new THREE.Group();
  const tailAnchor = sampleBodyPoint(0.95, 0, new THREE.Vector3());
  tailPivot.position.set(0, tailAnchor.y - 0.16, -3.42);
  tailPivot.add(new THREE.Mesh(createTailFlukeGeometry(), finMat));
  fishPivot.add(tailPivot);

  const ahogePivot = new THREE.Group();
  const dorsalAnchor = sampleBodyPoint(0.47, 0, new THREE.Vector3());
  ahogePivot.position.copy(dorsalAnchor).add(new THREE.Vector3(0, -0.14, 0));
  const ahogeMat = new THREE.MeshStandardMaterial({
    color: 0x1c59a8,
    roughness: 0.36,
    metalness: 0.05,
  });
  ahogePivot.add(new THREE.Mesh(createAhogeFinGeometry(), ahogeMat));
  fishPivot.add(ahogePivot);

  const eyelidMat = new THREE.MeshStandardMaterial({
    color: 0x5db6eb,
    roughness: 0.42,
    metalness: 0.04,
  });
  const rightEye = createEyeAssembly(1, eyelidMat);
  const leftEye = createEyeAssembly(-1, eyelidMat);
  fishPivot.add(rightEye.eyeGroup, leftEye.eyeGroup);

  const lantern = createLanternAssembly();
  fishPivot.add(lantern.mount);

  const blowholeLocal = sampleBodyPoint(0.24, 0, new THREE.Vector3()).add(new THREE.Vector3(0, 0.06, 0));
  const spout = createSpoutSystem(group);
  const ripples = createRippleSystem(group);

  let elapsed = 0;
  let phase = 'idle';
  let phaseTimer = 0;
  let surfaceAmount = 0;
  let spoutedThisCycle = false;
  let waitSpoutTimer = 8.5;
  let rippleTimer = 0;
  let blinkCooldown = 3.2;
  let blinkProgress = -1;
  let yaw = 0;
  let greetingTime = 0;
  let greeting = 0;

  const dodgeOffset = new THREE.Vector2(0, 0);
  const tempBlowhole = new THREE.Vector3();
  const tempQuat = new THREE.Quaternion();
  const upAxis = new THREE.Vector3(0, 1, 0);

  const SUBMERGED_Y = -4.95;
  const SURFACED_Y = -0.45;

  function update(dt, boatPosition, boarded, dusk = 0) {
    const step = Math.min(Math.max(Number.isFinite(dt) ? dt : 0, 0), 0.1);
    const duskFactor = THREE.MathUtils.clamp(Number.isFinite(dusk) ? dusk : 0, 0, 1);
    elapsed += step;

    const hasBoat =
      boatPosition != null &&
      Number.isFinite(boatPosition.x) &&
      Number.isFinite(boatPosition.z);

    let dx = 0;
    let dz = 0;
    let boatDist = Infinity;

    if (hasBoat) {
      dx = group.position.x + dodgeOffset.x - boatPosition.x;
      dz = group.position.z + dodgeOffset.y - boatPosition.z;
      boatDist = Math.hypot(dx, dz);
    }

    if (hasBoat && boatDist < 4.0) {
      const awayX = boatDist > 0.001 ? dx / boatDist : 1;
      const awayZ = boatDist > 0.001 ? dz / boatDist : 0;
      const urgency = (4.0 - boatDist) / 4.0;
      const speed = (2.4 + 3.8 * urgency) * step;
      dodgeOffset.x += awayX * speed;
      dodgeOffset.y += awayZ * speed;
      const driftLen = dodgeOffset.length();
      if (driftLen > 8.0) {
        dodgeOffset.multiplyScalar(8.0 / driftLen);
      }
      dx = group.position.x + dodgeOffset.x - boatPosition.x;
      dz = group.position.z + dodgeOffset.y - boatPosition.z;
      boatDist = Math.hypot(dx, dz);
    } else if (!hasBoat || boatDist > 6.5) {
      const returnRate = 1 - Math.exp(-0.35 * step);
      dodgeOffset.x = THREE.MathUtils.lerp(dodgeOffset.x, 0, returnRate);
      dodgeOffset.y = THREE.MathUtils.lerp(dodgeOffset.y, 0, returnRate);
    }

    const boatNear = hasBoat && boatDist <= 12.0;

    if (phase === 'idle') {
      if (boatNear) {
        phase = 'surfacing';
        spoutedThisCycle = false;
      } else if (boarded) {
        phase = 'delay';
        phaseTimer = 5.0;
      }
    } else if (phase === 'delay') {
      if (boatNear) {
        phase = 'surfacing';
        spoutedThisCycle = false;
      } else if (!boarded) {
        phase = 'idle';
      } else {
        phaseTimer -= step;
        if (phaseTimer <= 0) {
          phase = 'surfacing';
          spoutedThisCycle = false;
        }
      }
    } else if (phase === 'surfacing') {
      surfaceAmount = Math.min(1, surfaceAmount + step / 2.7);
      if (!spoutedThisCycle && surfaceAmount >= 0.86) {
        spoutedThisCycle = true;
        spout.trigger(1.25);
        ripples.spawn(dodgeOffset.x, dodgeOffset.y, 4.8, 13.8, 3.0);
      }
      if (surfaceAmount >= 1) {
        phase = 'surfaced';
        phaseTimer = 14.0;
        waitSpoutTimer = 8.5;
      }
    } else if (phase === 'surfaced') {
      if (boatNear) {
        phaseTimer = Math.max(phaseTimer, 3.5);
        waitSpoutTimer -= step;
        if (waitSpoutTimer <= 0) {
          waitSpoutTimer = 9.0;
          spout.trigger(0.85);
          ripples.spawn(dodgeOffset.x, dodgeOffset.y, 5.2, 12.5, 2.7);
        }
      } else {
        phaseTimer -= step;
        if (phaseTimer <= 0) {
          phase = 'diving';
          ripples.spawn(dodgeOffset.x, dodgeOffset.y, 5.0, 12.8, 2.8);
        }
      }
    } else if (phase === 'diving') {
      if (boatNear) {
        phase = 'surfacing';
      } else {
        surfaceAmount = Math.max(0, surfaceAmount - step / 3.1);
        if (surfaceAmount <= 0) {
          phase = boarded ? 'submerged' : 'idle';
          phaseTimer = 11.0;
          spoutedThisCycle = false;
        }
      }
    } else if (phase === 'submerged') {
      if (boatNear) {
        phase = 'surfacing';
        spoutedThisCycle = false;
      } else if (!boarded) {
        phase = 'idle';
      } else {
        phaseTimer -= step;
        if (phaseTimer <= 0) {
          phase = 'surfacing';
          spoutedThisCycle = false;
        }
      }
    }

    const smoothSurface = surfaceAmount * surfaceAmount * (3 - 2 * surfaceAmount);
    const waveBob = Math.sin(elapsed * 1.15) * 0.14 * smoothSurface;
    const breathLift = Math.sin(elapsed * 0.65) * 0.06 * smoothSurface;
    const diveDip = phase === 'diving' ? 0.22 * Math.sin(surfaceAmount * Math.PI) : 0;
    const riseTilt = phase === 'surfacing' ? -0.18 * Math.sin(surfaceAmount * Math.PI) : 0;

    mover.position.set(dodgeOffset.x, 0, dodgeOffset.y);
    greetingTime = Math.max(0, greetingTime - step);
    greeting = THREE.MathUtils.damp(greeting, greetingTime > 0 ? 1 : 0, 4, step);
    fishPivot.position.y = THREE.MathUtils.lerp(SUBMERGED_Y, SURFACED_Y + 1.65 * greeting, smoothSurface) + waveBob + breathLift;

    let targetYaw = 0;
    if (hasBoat && boatDist <= 16.0 && surfaceAmount > 0.15) {
      const toBoatYaw = Math.atan2(boatPosition.x - (group.position.x + dodgeOffset.x), boatPosition.z - (group.position.z + dodgeOffset.y));
      const clampedYaw = THREE.MathUtils.clamp(toBoatYaw, -1.15, 1.15);
      targetYaw = clampedYaw * 0.72;
    }
    const yawLerp = 1 - Math.exp(-1.6 * step);
    yaw = THREE.MathUtils.lerp(yaw, targetYaw * (1 - greeting), yawLerp);
    mover.rotation.y = yaw;

    fishPivot.rotation.x = riseTilt + diveDip + Math.sin(elapsed * 0.95) * 0.035;
    fishPivot.rotation.z = Math.sin(elapsed * 0.8) * 0.045;

    const breathScale = 1 + Math.sin(elapsed * 1.3) * 0.012 * smoothSurface;
    bodyMesh.scale.set(breathScale, 1 / Math.sqrt(breathScale), 1);

    const finStroke = Math.sin(elapsed * 1.65);
    rightFinPivot.rotation.z = -0.12 + finStroke * 0.16;
    rightFinPivot.rotation.y = -0.08 + Math.cos(elapsed * 1.65) * 0.09;
    leftFinPivot.rotation.z = 0.12 - finStroke * 0.16;
    leftFinPivot.rotation.y = 0.08 - Math.cos(elapsed * 1.65) * 0.09;

    tailPivot.rotation.x = Math.sin(elapsed * 1.8) * 0.16;
    tailPivot.rotation.y = Math.cos(elapsed * 1.1) * 0.12;
    ahogePivot.rotation.z = Math.sin(elapsed * 2.1) * 0.08;
    ahogePivot.rotation.x = -0.04 + Math.cos(elapsed * 1.5) * 0.05;

    blinkCooldown -= step;
    if (blinkCooldown <= 0 && blinkProgress < 0) {
      blinkProgress = 0;
      blinkCooldown = 3.4 + ((Math.sin(elapsed * 12.7) + 1) * 1.3);
    }
    let blinkFactor = 0;
    if (blinkProgress >= 0) {
      blinkProgress += step / 0.22;
      if (blinkProgress >= 1) {
        blinkProgress = -1;
      } else {
        blinkFactor = Math.sin(blinkProgress * Math.PI);
      }
    }
    const lidAngle = THREE.MathUtils.lerp(-Math.PI * 0.62, 0.06, blinkFactor);
    rightEye.lidPivot.rotation.x = lidAngle;
    leftEye.lidPivot.rotation.x = lidAngle;

    const lanternWaveX = Math.sin(elapsed * 1.9 + 0.4) * 0.15 + Math.cos(elapsed * 0.85) * 0.06;
    const lanternWaveZ = Math.cos(elapsed * 1.55) * 0.18 - fishPivot.rotation.z * 0.8;
    lantern.swingPivot.rotation.x = lanternWaveX;
    lantern.swingPivot.rotation.z = lanternWaveZ;

    const flicker = 0.94 + 0.06 * Math.sin(elapsed * 7.3) + 0.04 * Math.sin(elapsed * 13.1);
    const lanternVis = THREE.MathUtils.smoothstep(surfaceAmount, 0.35, 0.85);
    const duskBoost = 1 + duskFactor * 1.85;
    lantern.glassMat.emissiveIntensity = (1.15 + duskFactor * 1.65) * flicker;
    lantern.pointLight.intensity = (1.2 + duskFactor * 3) * flicker * lanternVis;
    lantern.haloMat.opacity = (0.16 + duskFactor * 0.2) * flicker * lanternVis;
    const haloScale = (1.45 + duskFactor * 0.95) * (0.96 + 0.04 * flicker);
    lantern.haloSprite.scale.set(haloScale, haloScale, 1);

    if (surfaceAmount > 0.25) {
      rippleTimer -= step;
      if (rippleTimer <= 0) {
        rippleTimer = phase === 'surfaced' ? 2.1 : 1.05;
        ripples.spawn(dodgeOffset.x, dodgeOffset.y, 5.2, 12.2, 2.7);
      }
    }

    tempBlowhole.copy(blowholeLocal);
    tempBlowhole.applyEuler(fishPivot.rotation);
    tempBlowhole.y += fishPivot.position.y;
    tempQuat.setFromAxisAngle(upAxis, yaw);
    tempBlowhole.applyQuaternion(tempQuat);
    tempBlowhole.x += dodgeOffset.x;
    tempBlowhole.z += dodgeOffset.y;

    spout.update(step, tempBlowhole);
    ripples.update(step);

    return hasBoat && boatDist >= 4.0 && boatDist <= 12.0 && surfaceAmount >= 0.65;
  }

  return { group, update, greet(duration) { greetingTime = duration; } };
}
