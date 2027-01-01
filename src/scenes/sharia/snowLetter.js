import * as THREE from 'three';

const PI = Math.PI;
const TAU = PI * 2;

const LETTER_POS = new THREE.Vector3(4.35, 0, 7.45);
const MAILBOX_POS = new THREE.Vector3(-4.85, 0, -15.1);
const MAILBOX_YAW = PI * 0.44;

const PICKUP_RADIUS_SQ = 2.15 * 2.15;
const DELIVER_RADIUS_SQ = 2.35 * 2.35;

const FLAG_DOWN = -1.16;
const FLAG_UP = 0.08;

function mergeGeometries(geometries) {
  const prepared = [];
  let totalVertices = 0;

  for (const raw of geometries) {
    const geo = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    const pos = geo.getAttribute('position');
    totalVertices += pos.count;
    prepared.push(geo);
  }

  const positions = new Float32Array(totalVertices * 3);
  const normals = new Float32Array(totalVertices * 3);
  const uvs = new Float32Array(totalVertices * 2);

  let offset = 0;
  for (const geo of prepared) {
    const pos = geo.getAttribute('position');
    const norm = geo.getAttribute('normal');
    const uv = geo.getAttribute('uv');
    for (let i = 0; i < pos.count; i++) {
      const idx3 = (offset + i) * 3;
      const idx2 = (offset + i) * 2;
      positions[idx3] = pos.getX(i);
      positions[idx3 + 1] = pos.getY(i);
      positions[idx3 + 2] = pos.getZ(i);
      normals[idx3] = norm.getX(i);
      normals[idx3 + 1] = norm.getY(i);
      normals[idx3 + 2] = norm.getZ(i);
      if (uv) {
        uvs[idx2] = uv.getX(i);
        uvs[idx2 + 1] = uv.getY(i);
      }
    }
    offset += pos.count;
    geo.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingSphere();
  return merged;
}

function createToonGradient() {
  const data = new Uint8Array([
    112, 112, 112, 255,
    168, 168, 168, 255,
    222, 222, 222, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function makeCanvasTexture(size, painter) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) painter(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 共享纹饰绘制：雪铃星纹（火漆印与邮筒徽章完全同款）
 */
function drawSnowbellCrest(ctx, cx, cy, r, { waxEdge = false } = {}) {
  ctx.save();
  ctx.translate(cx, cy);

  if (waxEdge) {
    ctx.beginPath();
    const lobes = 11;
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * TAU;
      const wobble = 1 + 0.08 * Math.sin(a * lobes + 0.4) + 0.04 * Math.cos(a * 5 - 0.8);
      const px = Math.cos(a) * r * 1.12 * wobble;
      const py = Math.sin(a) * r * 1.12 * wobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const waxGrad = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.1, 0, 0, r * 1.2);
    waxGrad.addColorStop(0, '#d84355');
    waxGrad.addColorStop(0.58, '#a62639');
    waxGrad.addColorStop(1, '#681523');
    ctx.fillStyle = waxGrad;
    ctx.fill();
  }

  // 徽章主盘面
  const discGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.08, 0, 0, r);
  discGrad.addColorStop(0, '#cf3e4f');
  discGrad.addColorStop(0.62, '#992235');
  discGrad.addColorStop(1, '#5e1320');
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.92, 0, TAU);
  ctx.fillStyle = discGrad;
  ctx.fill();

  // 金色内环与珠边
  ctx.strokeStyle = '#f4cb77';
  ctx.lineWidth = r * 0.065;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, 0, TAU);
  ctx.stroke();

  ctx.fillStyle = '#ffe5a3';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, r * 0.025, 0, TAU);
    ctx.fill();
  }

  // 下缘月桂新月弧饰
  ctx.strokeStyle = '#e7b157';
  ctx.lineWidth = r * 0.05;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, r * 0.04, r * 0.56, PI * 0.18, PI * 0.82);
  ctx.stroke();

  // 六瓣雪铃星纹
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * PI) / 3);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.1);
    ctx.bezierCurveTo(r * 0.16, -r * 0.26, r * 0.14, -r * 0.48, 0, -r * 0.58);
    ctx.bezierCurveTo(-r * 0.14, -r * 0.48, -r * 0.16, -r * 0.26, 0, -r * 0.1);
    ctx.closePath();
    const petalGrad = ctx.createLinearGradient(0, -r * 0.58, 0, -r * 0.1);
    petalGrad.addColorStop(0, '#fff2c4');
    petalGrad.addColorStop(1, '#dfa248');
    ctx.fillStyle = petalGrad;
    ctx.fill();

    // 花瓣间细星芒
    ctx.rotate(PI / 6);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.16);
    ctx.lineTo(0, -r * 0.37);
    ctx.strokeStyle = '#f8d88a';
    ctx.lineWidth = r * 0.032;
    ctx.stroke();
    ctx.restore();
  }

  // 中心星蕊
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.13, 0, TAU);
  ctx.fillStyle = '#fff5d1';
  ctx.fill();
  ctx.lineWidth = r * 0.03;
  ctx.strokeStyle = '#992235';
  ctx.stroke();

  ctx.restore();
}

function createFootprintTexture() {
  return makeCanvasTexture(256, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    ctx.save();
    ctx.translate(s * 0.5, s * 0.5);

    // 外圈被踩起的微亮雪脊
    const traceSole = (scaleX, scaleY) => {
      ctx.beginPath();
      ctx.moveTo(0, -96 * scaleY);
      ctx.bezierCurveTo(44 * scaleX, -96 * scaleY, 54 * scaleX, -42 * scaleY, 40 * scaleX, -2 * scaleY);
      ctx.bezierCurveTo(30 * scaleX, 22 * scaleY, 34 * scaleX, 46 * scaleY, 38 * scaleX, 68 * scaleY);
      ctx.bezierCurveTo(38 * scaleX, 96 * scaleY, -34 * scaleX, 98 * scaleY, -36 * scaleX, 68 * scaleY);
      ctx.bezierCurveTo(-38 * scaleX, 44 * scaleY, -24 * scaleX, 20 * scaleY, -34 * scaleX, -6 * scaleY);
      ctx.bezierCurveTo(-48 * scaleX, -46 * scaleY, -40 * scaleX, -96 * scaleY, 0, -96 * scaleY);
      ctx.closePath();
    };

    ctx.shadowColor = 'rgba(236, 246, 255, 0.72)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = 'rgba(228, 241, 255, 0.36)';
    traceSole(1.16, 1.07);
    ctx.fill();

    // 凹陷冷蓝暮雪脚印主体
    ctx.shadowColor = 'transparent';
    const depthGrad = ctx.createLinearGradient(-44, -85, 44, 85);
    depthGrad.addColorStop(0, 'rgba(63, 88, 130, 0.88)');
    depthGrad.addColorStop(0.52, 'rgba(89, 117, 160, 0.82)');
    depthGrad.addColorStop(1, 'rgba(128, 156, 194, 0.72)');
    traceSole(1, 1);
    ctx.fillStyle = depthGrad;
    ctx.fill();

    // 足弓分隔与鞋底防滑弧纹
    ctx.save();
    traceSole(0.95, 0.96);
    ctx.clip();

    ctx.fillStyle = 'rgba(202, 223, 248, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 26, 44, 14, -0.08, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = 'rgba(42, 60, 96, 0.42)';
    ctx.lineWidth = 4;
    for (let y = -68; y <= -16; y += 16) {
      ctx.beginPath();
      ctx.moveTo(-36, y);
      ctx.quadraticCurveTo(0, y - 8, 36, y + 3);
      ctx.stroke();
    }
    for (let y = 52; y <= 76; y += 14) {
      ctx.beginPath();
      ctx.moveTo(-30, y);
      ctx.quadraticCurveTo(0, y + 7, 30, y);
      ctx.stroke();
    }

    // 迎光雪沿高光
    ctx.strokeStyle = 'rgba(244, 250, 255, 0.78)';
    ctx.lineWidth = 5;
    ctx.translate(4, 5);
    traceSole(0.97, 0.97);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  });
}

function createLetterTexture() {
  return makeCanvasTexture(512, (ctx, s) => {
    // 暖羊皮纸底色
    const paper = ctx.createLinearGradient(0, 0, s, s);
    paper.addColorStop(0, '#fbf1dc');
    paper.addColorStop(0.55, '#f2e0be');
    paper.addColorStop(1, '#dfc398');
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, s, s);

    // 细密纸纹与边缘岁月微暗
    ctx.strokeStyle = 'rgba(155, 118, 76, 0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 42; i++) {
      const y = (i / 42) * s;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(s * 0.33, y + Math.sin(i) * 4, s * 0.66, y - Math.cos(i) * 4, s, y);
      ctx.stroke();
    }

    const edge = ctx.createRadialGradient(s * 0.5, s * 0.5, s * 0.24, s * 0.5, s * 0.5, s * 0.72);
    edge.addColorStop(0, 'rgba(140, 96, 54, 0)');
    edge.addColorStop(1, 'rgba(122, 78, 42, 0.28)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, s, s);

    // 金边花饰框
    ctx.strokeStyle = 'rgba(182, 134, 72, 0.42)';
    ctx.lineWidth = 4;
    ctx.strokeRect(22, 22, s - 44, s - 44);

    // 信封下折页与侧折页柔和阴影
    ctx.fillStyle = 'rgba(138, 96, 58, 0.12)';
    ctx.beginPath();
    ctx.moveTo(0, s);
    ctx.lineTo(s * 0.5, s * 0.46);
    ctx.lineTo(s, s);
    ctx.closePath();
    ctx.fill();

    // 顶部三角封口折页（曲线微弧）
    ctx.save();
    ctx.shadowColor = 'rgba(92, 56, 32, 0.28)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(s, 0);
    ctx.quadraticCurveTo(s * 0.72, s * 0.36, s * 0.5, s * 0.56);
    ctx.quadraticCurveTo(s * 0.28, s * 0.36, 0, 0);
    ctx.closePath();
    const flapGrad = ctx.createLinearGradient(0, 0, 0, s * 0.58);
    flapGrad.addColorStop(0, '#fdf5e5');
    flapGrad.addColorStop(1, '#ebd4ad');
    ctx.fillStyle = flapGrad;
    ctx.fill();
    ctx.restore();

    // 细手写墨迹装饰（宛若回信收件落款）
    ctx.strokeStyle = 'rgba(94, 62, 48, 0.38)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let row = 0; row < 2; row++) {
      const y = 78 + row * 24;
      ctx.beginPath();
      ctx.moveTo(156, y);
      for (let x = 166; x <= 354; x += 14) {
        ctx.quadraticCurveTo(x - 7, y + ((x + row * 7) % 3 === 0 ? -7 : 6), x, y);
      }
      ctx.stroke();
    }

    // 绯红金线束带
    ctx.strokeStyle = '#9e2638';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.56);
    ctx.quadraticCurveTo(s * 0.5, s * 0.52, s, s * 0.56);
    ctx.stroke();
    ctx.strokeStyle = '#f0c46c';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([12, 8]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 中央雪铃星纹火漆印
    drawSnowbellCrest(ctx, s * 0.5, s * 0.56, 76, { waxEdge: true });
  });
}

function createMailboxPanelTexture() {
  return makeCanvasTexture(512, (ctx, s) => {
    // 冬夜青釉珐琅底色
    const enamel = ctx.createLinearGradient(0, 0, 0, s);
    enamel.addColorStop(0, '#2c586d');
    enamel.addColorStop(0.55, '#1f4154');
    enamel.addColorStop(1, '#162d3d');
    ctx.fillStyle = enamel;
    ctx.fillRect(0, 0, s, s);

    // 柔和高光与两侧弧面立体渐变
    const sheen = ctx.createLinearGradient(0, 0, s, 0);
    sheen.addColorStop(0, 'rgba(10, 18, 28, 0.36)');
    sheen.addColorStop(0.35, 'rgba(146, 206, 232, 0.14)');
    sheen.addColorStop(0.65, 'rgba(146, 206, 232, 0.08)');
    sheen.addColorStop(1, 'rgba(10, 18, 28, 0.42)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, s, s);

    // 复古弧顶金箔边框
    ctx.strokeStyle = '#e6b25b';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(46, s - 38);
    ctx.lineTo(46, 150);
    ctx.quadraticCurveTo(46, 44, s * 0.5, 44);
    ctx.quadraticCurveTo(s - 46, 44, s - 46, 150);
    ctx.lineTo(s - 46, s - 38);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 232, 168, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(64, s - 54);
    ctx.lineTo(64, 156);
    ctx.quadraticCurveTo(64, 62, s * 0.5, 62);
    ctx.quadraticCurveTo(s - 64, 62, s - 64, 156);
    ctx.lineTo(s - 64, s - 54);
    ctx.closePath();
    ctx.stroke();

    // 四角卷草金纹
    ctx.strokeStyle = '#ecc06f';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const sx of [-1, 1]) {
      ctx.save();
      ctx.translate(s * 0.5 + sx * 155, s - 82);
      ctx.scale(sx, 1);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-24, 4, -44, -18, -32, -38);
      ctx.bezierCurveTo(-22, -52, -4, -44, -10, -28);
      ctx.stroke();
      ctx.restore();
    }

    // 底部微霜
    const frost = ctx.createLinearGradient(0, s - 90, 0, s);
    frost.addColorStop(0, 'rgba(226, 240, 255, 0)');
    frost.addColorStop(1, 'rgba(226, 240, 255, 0.24)');
    ctx.fillStyle = frost;
    ctx.fillRect(0, s - 90, s, 90);

    // 顶部星点拱饰
    ctx.fillStyle = '#f8d98b';
    for (let i = -2; i <= 2; i++) {
      const a = -PI / 2 + i * 0.24;
      ctx.beginPath();
      ctx.arc(s * 0.5 + Math.cos(a) * 140, 206 + Math.sin(a) * 112, i === 0 ? 7 : 4.5, 0, TAU);
      ctx.fill();
    }

    // 同款雪铃星纹珐琅徽章
    drawSnowbellCrest(ctx, s * 0.5, s * 0.56, 118, { waxEdge: false });
  });
}

function createGlowTexture() {
  return makeCanvasTexture(64, (ctx, s) => {
    const g = ctx.createRadialGradient(s * 0.5, s * 0.5, 0, s * 0.5, s * 0.5, s * 0.5);
    g.addColorStop(0, 'rgba(255, 248, 224, 1)');
    g.addColorStop(0.32, 'rgba(255, 208, 132, 0.65)');
    g.addColorStop(0.7, 'rgba(255, 162, 82, 0.16)');
    g.addColorStop(1, 'rgba(255, 140, 60, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

/**
 * 1) 蜿蜒雪地脚印（单次 InstancedMesh 绘制批次）
 */
function buildFootprints(footprintTex) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.15, 0, 15.2),
    new THREE.Vector3(2.25, 0, 13.5),
    new THREE.Vector3(2.82, 0, 11.2),
    new THREE.Vector3(3.52, 0, 9.25),
    new THREE.Vector3(4.15, 0, 7.82),
  ]);

  const count = 20;
  const geo = new THREE.PlaneGeometry(0.33, 0.56, 4, 6);
  geo.rotateX(-PI / 2);
  // 轻微下凹轮廓，让脚印自然贴合雪面
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / 0.165;
    const z = pos.getZ(i) / 0.28;
    const bowl = Math.max(0, 1 - (x * x + z * z));
    pos.setY(i, -bowl * 0.012);
  }
  geo.computeVertexNormals();

  const mat = new THREE.MeshBasicMaterial({
    map: footprintTex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = 'sharia-snow-letter-footprints';
  mesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const pt = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const tint = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    curve.getPointAt(t, pt);
    curve.getTangentAt(t, tangent);
    side.crossVectors(up, tangent).normalize();

    const stepSign = i % 2 === 0 ? 1 : -1;
    const strideOffset = 0.145 * stepSign;
    const yaw = Math.atan2(tangent.x, tangent.z) + stepSign * 0.14;
    const scale = 0.92 + 0.1 * Math.sin(i * 1.7);

    dummy.position.set(
      pt.x + side.x * strideOffset,
      0.022 + 0.002 * (i % 2),
      pt.z + side.z * strideOffset,
    );
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(stepSign * scale, 1, scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    // 越靠近跌落信件脚印越清晰深邃
    tint.setRGB(0.84 + 0.14 * t, 0.89 + 0.1 * t, 0.97 + 0.03 * t);
    mesh.setColorAt(i, tint);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}

/**
 * 2) 带雪铃星纹火漆印的跌落信件（含雪窝与柔光）
 */
function buildDroppedLetter(gradientMap, letterTex, glowTex) {
  const root = new THREE.Group();
  root.name = 'sharia-dropped-letter-site';
  root.position.copy(LETTER_POS);

  // 压陷的雪窝（即使拾起后仍保留淡淡痕迹）
  const nestProfile = [
    new THREE.Vector2(0.0, 0.006),
    new THREE.Vector2(0.16, 0.012),
    new THREE.Vector2(0.28, 0.068),
    new THREE.Vector2(0.38, 0.052),
    new THREE.Vector2(0.48, 0.0),
  ];
  const nestGeo = new THREE.LatheGeometry(nestProfile, 24);
  const nestPos = nestGeo.getAttribute('position');
  for (let i = 0; i < nestPos.count; i++) {
    const x = nestPos.getX(i);
    const z = nestPos.getZ(i);
    const a = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    if (r > 0.18) {
      nestPos.setY(i, nestPos.getY(i) * (0.85 + 0.28 * Math.sin(a * 3 + 0.7)));
    }
  }
  nestGeo.computeVertexNormals();
  const snowMat = new THREE.MeshToonMaterial({ color: 0xe6f2ff, gradientMap });
  const snowNest = new THREE.Mesh(nestGeo, snowMat);
  snowNest.name = 'sharia-letter-snow-nest';
  snowNest.receiveShadow = true;
  root.add(snowNest);

  // 可拾起的信件本体组
  const letterGroup = new THREE.Group();
  letterGroup.name = 'sharia-dropped-letter';
  letterGroup.position.set(0.01, 0.072, -0.01);
  letterGroup.rotation.set(-0.24, -0.68, 0.16);

  // 微卷曲的信封主体
  const envGeo = new THREE.PlaneGeometry(0.42, 0.3, 12, 8);
  envGeo.rotateX(-PI / 2);
  const envPos = envGeo.getAttribute('position');
  for (let i = 0; i < envPos.count; i++) {
    const x = envPos.getX(i);
    const z = envPos.getZ(i);
    const curl = Math.sin(x * 7.2) * 0.014 + (x * x + z * z) * 0.32;
    envPos.setY(i, curl);
  }
  envGeo.computeVertexNormals();

  const envMat = new THREE.MeshToonMaterial({
    map: letterTex,
    gradientMap,
    emissive: 0x3b2210,
    emissiveIntensity: 0.28,
    side: THREE.DoubleSide,
  });
  const envelope = new THREE.Mesh(envGeo, envMat);
  envelope.castShadow = true;
  envelope.receiveShadow = true;
  letterGroup.add(envelope);

  // 立体波浪边缘火漆印 + 飘动红丝带（合并为单个批次）
  const waxParts = [];
  const waxShape = new THREE.Shape();
  for (let i = 0; i <= 36; i++) {
    const a = (i / 36) * TAU;
    const rad = 0.044 * (1 + 0.12 * Math.sin(a * 9 + 0.3));
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) waxShape.moveTo(px, py);
    else waxShape.lineTo(px, py);
  }
  const waxGeo = new THREE.ExtrudeGeometry(waxShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  waxGeo.rotateX(-PI / 2);
  waxGeo.translate(0, 0.008, 0.018);
  waxParts.push(waxGeo);

  const ribbonA = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.01, 0.016, 0.02),
      new THREE.Vector3(0.07, 0.024, 0.06),
      new THREE.Vector3(0.13, 0.015, 0.105),
    ]),
    12,
    0.0055,
    5,
    false,
  );
  const ribbonB = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.01, 0.016, 0.02),
      new THREE.Vector3(-0.065, 0.028, 0.075),
      new THREE.Vector3(-0.11, 0.014, 0.12),
    ]),
    12,
    0.0055,
    5,
    false,
  );
  waxParts.push(ribbonA, ribbonB);

  const waxMat = new THREE.MeshToonMaterial({
    color: 0xc22d40,
    emissive: 0x6b121e,
    emissiveIntensity: 0.45,
    gradientMap,
  });
  const waxMesh = new THREE.Mesh(mergeGeometries(waxParts), waxMat);
  waxParts.forEach(g => g.dispose());
  waxMesh.castShadow = true;
  letterGroup.add(waxMesh);

  // 火漆印中央金色凸环
  const sealRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.028, 0.0042, 6, 20),
    new THREE.MeshToonMaterial({
      color: 0xf4c76e,
      emissive: 0xb87624,
      emissiveIntensity: 0.52,
      gradientMap,
    }),
  );
  sealRing.rotation.x = PI / 2;
  sealRing.position.set(0, 0.024, 0.018);
  letterGroup.add(sealRing);

  // 柔和暮色暖光晕（方便玩家在雪街暮色中察觉信件）
  const haloMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffb35c,
    transparent: true,
    opacity: 0.46,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.position.set(0, 0.24, 0);
  halo.scale.set(0.88, 0.88, 1);
  letterGroup.add(halo);

  root.add(letterGroup);

  return {
    root,
    letterGroup,
    halo,
    haloMat,
  };
}

/**
 * 3) 同纹曲线邮筒（车削底座 + 卷草铁艺托架 + 拱顶箱体 + 积雪帽 + 可动铜邮旗）
 */
function buildMailbox(gradientMap, panelTex, glowTex) {
  const root = new THREE.Group();
  root.name = 'sharia-snow-letter-mailbox';
  root.position.copy(MAILBOX_POS);
  root.rotation.y = MAILBOX_YAW;

  const ironParts = [];
  const brassParts = [];
  const snowParts = [];

  // A. 底部积雪丘
  const baseSnowProfile = [
    new THREE.Vector2(0.0, 0.14),
    new THREE.Vector2(0.22, 0.15),
    new THREE.Vector2(0.38, 0.11),
    new THREE.Vector2(0.52, 0.045),
    new THREE.Vector2(0.62, 0.0),
  ];
  const baseSnow = new THREE.LatheGeometry(baseSnowProfile, 22);
  const bPos = baseSnow.getAttribute('position');
  for (let i = 0; i < bPos.count; i++) {
    const a = Math.atan2(bPos.getZ(i), bPos.getX(i));
    bPos.setY(i, bPos.getY(i) * (0.86 + 0.2 * Math.sin(a * 3 + 1.1)));
  }
  baseSnow.computeVertexNormals();
  snowParts.push(baseSnow);

  // B. 车削铸铁雕花立柱
  const pedestalProfile = [
    new THREE.Vector2(0.29, 0.0),
    new THREE.Vector2(0.27, 0.08),
    new THREE.Vector2(0.21, 0.13),
    new THREE.Vector2(0.225, 0.18),
    new THREE.Vector2(0.15, 0.25),
    new THREE.Vector2(0.115, 0.34),
    new THREE.Vector2(0.092, 0.72),
    new THREE.Vector2(0.125, 0.8),
    new THREE.Vector2(0.105, 0.85),
    new THREE.Vector2(0.165, 0.92),
    new THREE.Vector2(0.21, 0.96),
  ];
  ironParts.push(new THREE.LatheGeometry(pedestalProfile, 22));

  // C. 左右对称 S 形熟铁卷草托架
  for (const sx of [-1, 1]) {
    const scrollCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.095, 0.62, 0),
      new THREE.Vector3(sx * 0.22, 0.68, 0),
      new THREE.Vector3(sx * 0.17, 0.8, 0),
      new THREE.Vector3(sx * 0.27, 0.9, 0),
      new THREE.Vector3(sx * 0.23, 0.99, 0),
    ]);
    ironParts.push(new THREE.TubeGeometry(scrollCurve, 18, 0.02, 7, false));

    const curlBall = new THREE.SphereGeometry(0.028, 8, 6);
    curlBall.translate(sx * 0.22, 0.68, 0);
    brassParts.push(curlBall);
  }

  // D. 拱顶弧面邮筒主体（无直角积木感）
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-0.25, 0);
  bodyShape.lineTo(-0.25, 0.44);
  bodyShape.bezierCurveTo(-0.25, 0.63, -0.14, 0.72, 0, 0.72);
  bodyShape.bezierCurveTo(0.14, 0.72, 0.25, 0.63, 0.25, 0.44);
  bodyShape.lineTo(0.25, 0);
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.036,
    bevelSize: 0.032,
    bevelSegments: 4,
    curveSegments: 16,
  });
  bodyGeo.translate(0, 0.95, -0.17);
  ironParts.push(bodyGeo);

  // E. 弧形防雪投信口雨檐
  const hoodProfile = new THREE.Shape();
  hoodProfile.moveTo(-0.19, 0);
  hoodProfile.quadraticCurveTo(0, 0.075, 0.19, 0);
  hoodProfile.lineTo(0.175, -0.026);
  hoodProfile.quadraticCurveTo(0, 0.036, -0.175, -0.026);
  hoodProfile.closePath();
  const hoodGeo = new THREE.ExtrudeGeometry(hoodProfile, {
    depth: 0.085,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  hoodGeo.translate(0, 1.49, 0.185);
  brassParts.push(hoodGeo);

  // 深色投信狭缝凹口
  const slotShape = new THREE.Shape();
  slotShape.moveTo(-0.145, -0.015);
  slotShape.quadraticCurveTo(0, 0.006, 0.145, -0.015);
  slotShape.lineTo(0.145, -0.044);
  slotShape.quadraticCurveTo(0, -0.028, -0.145, -0.044);
  slotShape.closePath();
  const slotGeo = new THREE.ExtrudeGeometry(slotShape, { depth: 0.02, bevelEnabled: false });
  slotGeo.translate(0, 1.485, 0.198);
  ironParts.push(slotGeo);

  // F. 穹顶花瓣檐与车削黄铜尖顶
  const cupolaProfile = [
    new THREE.Vector2(0.32, 1.62),
    new THREE.Vector2(0.285, 1.67),
    new THREE.Vector2(0.21, 1.75),
    new THREE.Vector2(0.11, 1.8),
    new THREE.Vector2(0.055, 1.83),
  ];
  const cupola = new THREE.LatheGeometry(cupolaProfile, 24);
  cupola.scale(1.06, 1, 0.88);
  ironParts.push(cupola);

  const finialProfile = [
    new THREE.Vector2(0.068, 1.815),
    new THREE.Vector2(0.042, 1.85),
    new THREE.Vector2(0.064, 1.9),
    new THREE.Vector2(0.048, 1.955),
    new THREE.Vector2(0.016, 2.01),
    new THREE.Vector2(0.0, 2.05),
  ];
  brassParts.push(new THREE.LatheGeometry(finialProfile, 16));

  // 立柱装饰铜环与正面徽章铜框
  for (const y of [0.34, 0.8, 0.96]) {
    const ring = new THREE.TorusGeometry(y > 0.9 ? 0.175 : 0.118, 0.016, 7, 22);
    ring.rotateX(PI / 2);
    ring.translate(0, y, 0);
    brassParts.push(ring);
  }
  const crestFrame = new THREE.TorusGeometry(0.132, 0.016, 8, 28);
  crestFrame.translate(0, 1.22, 0.214);
  brassParts.push(crestFrame);

  // G. 穹顶垂檐积雪帽（有机波浪边）
  const capSnowProfile = [
    new THREE.Vector2(0.05, 1.835),
    new THREE.Vector2(0.15, 1.805),
    new THREE.Vector2(0.25, 1.735),
    new THREE.Vector2(0.335, 1.65),
    new THREE.Vector2(0.315, 1.615),
    new THREE.Vector2(0.24, 1.655),
  ];
  const capSnow = new THREE.LatheGeometry(capSnowProfile, 24);
  capSnow.scale(1.09, 1, 0.91);
  const cPos = capSnow.getAttribute('position');
  for (let i = 0; i < cPos.count; i++) {
    const y = cPos.getY(i);
    if (y < 1.71) {
      const a = Math.atan2(cPos.getZ(i), cPos.getX(i));
      cPos.setY(i, y + 0.022 * Math.sin(a * 5 + 0.6));
    }
  }
  capSnow.computeVertexNormals();
  snowParts.push(capSnow);

  // 合并静态网格（3 个主绘制批次）
  const ironMat = new THREE.MeshToonMaterial({ color: 0x223b4d, gradientMap });
  const ironMesh = new THREE.Mesh(mergeGeometries(ironParts), ironMat);
  ironParts.forEach(g => g.dispose());
  ironMesh.castShadow = true;
  ironMesh.receiveShadow = true;
  root.add(ironMesh);

  const brassMat = new THREE.MeshToonMaterial({
    color: 0xe6af55,
    emissive: 0x6f4312,
    emissiveIntensity: 0.26,
    gradientMap,
  });
  const brassMesh = new THREE.Mesh(mergeGeometries(brassParts), brassMat);
  brassParts.forEach(g => g.dispose());
  brassMesh.castShadow = true;
  root.add(brassMesh);

  const snowMat = new THREE.MeshToonMaterial({ color: 0xeaf4ff, gradientMap });
  const snowMesh = new THREE.Mesh(mergeGeometries(snowParts), snowMat);
  snowParts.forEach(g => g.dispose());
  snowMesh.castShadow = true;
  snowMesh.receiveShadow = true;
  root.add(snowMesh);

  // H. 正面手绘同纹珐琅饰板（弯曲弧面贴合邮筒正面）
  const panelGeo = new THREE.PlaneGeometry(0.42, 0.56, 10, 8);
  const pPos = panelGeo.getAttribute('position');
  for (let i = 0; i < pPos.count; i++) {
    const x = pPos.getX(i);
    pPos.setZ(i, Math.cos((x / 0.21) * 0.55) * 0.018);
  }
  panelGeo.computeVertexNormals();
  const panelMat = new THREE.MeshToonMaterial({
    map: panelTex,
    emissiveMap: panelTex,
    emissive: 0xffb154,
    emissiveIntensity: 0.14,
    gradientMap,
  });
  const panelMesh = new THREE.Mesh(panelGeo, panelMat);
  panelMesh.position.set(0, 1.24, 0.194);
  root.add(panelMesh);

  // I. 可动黄铜燕尾邮旗（投递后扬起）
  const flagPivot = new THREE.Group();
  flagPivot.name = 'sharia-mailbox-flag';
  flagPivot.position.set(0.285, 1.25, 0.02);
  flagPivot.rotation.z = FLAG_DOWN;

  const flagParts = [];
  const rodGeo = new THREE.CylinderGeometry(0.011, 0.013, 0.34, 8);
  rodGeo.translate(0, 0.17, 0);
  flagParts.push(rodGeo);

  const knobGeo = new THREE.SphereGeometry(0.022, 8, 6);
  knobGeo.translate(0, 0.35, 0);
  flagParts.push(knobGeo);

  const pennantShape = new THREE.Shape();
  pennantShape.moveTo(0, 0.33);
  pennantShape.bezierCurveTo(0.06, 0.35, 0.13, 0.31, 0.2, 0.32);
  pennantShape.lineTo(0.155, 0.255);
  pennantShape.lineTo(0.2, 0.19);
  pennantShape.bezierCurveTo(0.13, 0.18, 0.06, 0.22, 0, 0.2);
  pennantShape.closePath();
  const pennantGeo = new THREE.ExtrudeGeometry(pennantShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  pennantGeo.translate(0.008, 0, -0.006);
  flagParts.push(pennantGeo);

  const flagMat = new THREE.MeshToonMaterial({
    color: 0xd43b4c,
    emissive: 0x8a1d2a,
    emissiveIntensity: 0.28,
    gradientMap,
  });
  const flagMesh = new THREE.Mesh(mergeGeometries(flagParts), flagMat);
  flagParts.forEach(g => g.dispose());
  flagMesh.castShadow = true;
  flagPivot.add(flagMesh);
  root.add(flagPivot);

  // J. 投递完成后微露于投信口的回信一角
  const tuckedGeo = new THREE.PlaneGeometry(0.17, 0.09, 6, 3);
  const tPos = tuckedGeo.getAttribute('position');
  for (let i = 0; i < tPos.count; i++) {
    tPos.setZ(i, Math.sin(tPos.getX(i) * 14) * 0.006);
  }
  tuckedGeo.computeVertexNormals();
  const tuckedLetter = new THREE.Mesh(
    tuckedGeo,
    new THREE.MeshToonMaterial({
      color: 0xf6e6c4,
      emissive: 0x5c3a18,
      emissiveIntensity: 0.24,
      gradientMap,
      side: THREE.DoubleSide,
    }),
  );
  tuckedLetter.position.set(0.01, 1.462, 0.228);
  tuckedLetter.rotation.set(-1.12, 0.06, -0.08);
  tuckedLetter.visible = false;
  root.add(tuckedLetter);

  // K. 邮筒徽章暖光晕（持信时温柔脉动引导，完成后保持暖金色）
  const haloMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffb352,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.position.set(0, 1.24, 0.34);
  halo.scale.set(0.95, 0.95, 1);
  root.add(halo);

  const obstacle = new THREE.Box3(
    new THREE.Vector3(MAILBOX_POS.x - 0.47, 0, MAILBOX_POS.z - 0.47),
    new THREE.Vector3(MAILBOX_POS.x + 0.47, 2.05, MAILBOX_POS.z + 0.47),
  );

  return {
    root,
    obstacle,
    panelMat,
    flagPivot,
    tuckedLetter,
    halo,
    haloMat,
  };
}

/**
 * 4) 轻盈微光星屑（单次 Points 绘制批次，兼顾待拾微光与拾取/投递反馈）
 */
function buildSparkles(glowTex) {
  const count = 18;
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    phases[i] = i / count;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    map: glowTex,
    color: 0xffdfa0,
    size: 0.16,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    sizeAttenuation: true,
  });

  const points = new THREE.Points(geo, mat);
  points.name = 'sharia-snow-letter-sparkles';
  points.frustumCulled = false;

  const anchor = new THREE.Vector3().copy(LETTER_POS);
  let burst = 0;

  function triggerBurst(origin) {
    anchor.copy(origin);
    burst = 1;
  }

  function update(dt, elapsed, mode) {
    if (burst > 0) {
      burst = Math.max(0, burst - dt * 0.95);
    } else if (mode === 'idle') {
      anchor.set(LETTER_POS.x, 0.12, LETTER_POS.z);
    } else if (mode === 'carrying') {
      anchor.set(MAILBOX_POS.x, 1.24, MAILBOX_POS.z);
    } else {
      anchor.set(MAILBOX_POS.x, 1.38, MAILBOX_POS.z);
    }

    const posAttr = geo.getAttribute('position');
    const active = burst > 0 || mode !== 'completed';
    points.visible = active;
    if (!active) return;

    const spread = burst > 0 ? 0.34 + (1 - burst) * 0.65 : mode === 'carrying' ? 0.48 : 0.34;
    const rise = burst > 0 ? 1.15 : mode === 'carrying' ? 0.72 : 0.55;

    for (let i = 0; i < count; i++) {
      const t = (elapsed * 0.42 + phases[i]) % 1;
      const angle = phases[i] * TAU * 2 + elapsed * (burst > 0 ? 2.4 : 0.85);
      const radius = spread * (0.35 + 0.65 * Math.sin(t * PI));
      posAttr.setXYZ(
        i,
        anchor.x + Math.cos(angle) * radius,
        anchor.y + t * rise + (burst > 0 ? (1 - burst) * 0.45 : 0),
        anchor.z + Math.sin(angle) * radius,
      );
    }
    posAttr.needsUpdate = true;
    mat.opacity = burst > 0 ? 0.92 * burst : mode === 'carrying' ? 0.58 : 0.48;
  }

  return { points, triggerBurst, update };
}

function distSqXZ(a, b) {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return dx * dx + dz * dz;
}

export function createSnowLetter({ obstacles, completed = false, carrying = false } = {}) {
  const group = new THREE.Group();
  group.name = 'sharia-snow-letter-quest';

  const gradientMap = createToonGradient();
  const footprintTex = createFootprintTexture();
  const letterTex = createLetterTexture();
  const panelTex = createMailboxPanelTexture();
  const glowTex = createGlowTexture();

  const footprints = buildFootprints(footprintTex);
  const dropped = buildDroppedLetter(gradientMap, letterTex, glowTex);
  const mailbox = buildMailbox(gradientMap, panelTex, glowTex);
  const sparkles = buildSparkles(glowTex);

  group.add(footprints, dropped.root, mailbox.root, sparkles.points);

  if (Array.isArray(obstacles)) {
    obstacles.push(mailbox.obstacle);
  }

  let isCompleted = Boolean(completed);
  let isCarrying = !isCompleted && Boolean(carrying);
  let elapsed = 0;
  let flagAngle = isCompleted ? FLAG_UP : FLAG_DOWN;

  function syncVisualState() {
    dropped.letterGroup.visible = !isCompleted && !isCarrying;
    mailbox.tuckedLetter.visible = isCompleted;
  }
  syncVisualState();

  function update(dt) {
    const step = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), 0.1) : 0;
    elapsed += step;

    // 1. 信件微光与轻柔呼吸
    if (dropped.letterGroup.visible) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.6);
      dropped.haloMat.opacity = 0.32 + 0.24 * pulse;
      const hs = 0.8 + 0.16 * pulse;
      dropped.halo.scale.set(hs, hs, 1);
    }

    // 2. 邮筒铜旗平滑抬起与徽章暖光
    const targetFlag = isCompleted ? FLAG_UP + Math.sin(elapsed * 2.2) * 0.035 : FLAG_DOWN;
    flagAngle += (targetFlag - flagAngle) * Math.min(1, step * 7.5);
    mailbox.flagPivot.rotation.z = flagAngle;

    if (isCompleted) {
      mailbox.panelMat.emissiveIntensity = 0.44 + 0.08 * Math.sin(elapsed * 1.8);
      mailbox.haloMat.opacity = 0.34 + 0.06 * Math.sin(elapsed * 1.8);
      mailbox.halo.scale.set(1.06, 1.06, 1);
    } else if (isCarrying) {
      const beckon = 0.5 + 0.5 * Math.sin(elapsed * 3.4);
      mailbox.panelMat.emissiveIntensity = 0.34 + 0.38 * beckon;
      mailbox.haloMat.opacity = 0.28 + 0.34 * beckon;
      const ms = 0.96 + 0.26 * beckon;
      mailbox.halo.scale.set(ms, ms, 1);
    } else {
      mailbox.panelMat.emissiveIntensity = 0.14 + 0.04 * Math.sin(elapsed * 1.6);
      mailbox.haloMat.opacity = 0.14 + 0.04 * Math.sin(elapsed * 1.6);
      mailbox.halo.scale.set(0.84, 0.84, 1);
    }

    const mode = isCompleted ? 'completed' : isCarrying ? 'carrying' : 'idle';
    sparkles.update(step, elapsed, mode);
  }

  const pickup = {
    id: 'snow-letter-picked', position: LETTER_POS, promptKey: 'letterPick', captionKey: 'letterPicked',
    onInteract() {
      isCarrying = true;
      syncVisualState();
      sparkles.triggerBurst(new THREE.Vector3(LETTER_POS.x, 0.16, LETTER_POS.z));
    },
  };
  const hint = {
    id: 'snow-letter-hint', position: MAILBOX_POS, promptKey: 'letterInspect', captionKey: 'letterHint',
  };
  const deliver = {
    id: 'snow-letter-delivered', position: MAILBOX_POS, promptKey: 'letterPost', captionKey: 'letterDelivered',
    onInteract() {
      isCompleted = true;
      isCarrying = false;
      syncVisualState();
      sparkles.triggerBurst(new THREE.Vector3(MAILBOX_POS.x, 1.32, MAILBOX_POS.z));
    },
  };

  function getTarget(position) {
    if (isCompleted) return null;
    if (!isCarrying && distSqXZ(position, LETTER_POS) <= PICKUP_RADIUS_SQ) return pickup;
    if (distSqXZ(position, MAILBOX_POS) <= DELIVER_RADIUS_SQ) return isCarrying ? deliver : hint;
    return null;
  }

  return { group, update, getTarget };
}
