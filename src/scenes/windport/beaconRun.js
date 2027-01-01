import * as THREE from "three";

const WATER_Y = 0.07;
const GATE_TOLERANCE = 2.7;
const BUOY_HALF_SPAN = 2.95;

const GATES = [
  { x: 3.55, z: -32.0 },
  { x: 5.2, z: -41.0 },
  { x: 2.4, z: -51.0 },
];

const COLOR_UNREACHED_WICK = new THREE.Color(0x1f3640);
const COLOR_UNREACHED_EMISSIVE = new THREE.Color(0x0c1a22);
const COLOR_TARGET_WICK = new THREE.Color(0xfff1c2);
const COLOR_TARGET_EMISSIVE = new THREE.Color(0xffbe42);
const COLOR_DONE_WICK = new THREE.Color(0xb8ffd8);
const COLOR_DONE_EMISSIVE = new THREE.Color(0x22e07a);

const COLOR_HALO_TARGET = new THREE.Color(0xffc44d);
const COLOR_HALO_DONE = new THREE.Color(0x28e684);
const COLOR_HALO_OFF = new THREE.Color(0x000000);

const COLOR_RIPPLE_IDLE = new THREE.Color(0x6db5c4);
const COLOR_RIPPLE_TARGET = new THREE.Color(0xf0c96b);
const COLOR_RIPPLE_DONE = new THREE.Color(0x52d998);

function createRippleTexture() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  const half = (size - 1) * 0.5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const r = Math.sqrt(dx * dx + dy * dy);
      const ringA = Math.exp(-Math.pow((r - 0.76) / 0.11, 2));
      const ringB = Math.exp(-Math.pow((r - 0.48) / 0.08, 2)) * 0.35;
      const edgeFade = r < 1.0 ? 1.0 - Math.pow(r, 8) : 0.0;
      const alpha = Math.min(1.0, (ringA + ringB) * edgeFade);
      const idx = (y * size + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(alpha * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createLathe(points, segments = 20) {
  const vecs = points.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  geo.computeVertexNormals();
  return geo;
}

function createHaloMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0x000000) },
      uOpacity: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        float ndv = max(dot(normalize(vNormalView), normalize(vViewPos)), 0.0);
        float glow = pow(ndv, 2.3);
        gl_FragColor = vec4(uColor * glow, glow * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function createBeaconRun() {
  const group = new THREE.Group();
  group.name = "WindportBeaconRun";

  const buoys = [];
  for (let g = 0; g < GATES.length; g++) {
    const gate = GATES[g];
    buoys.push({
      gateIndex: g,
      side: -1,
      x: gate.x - BUOY_HALF_SPAN,
      z: gate.z,
      yaw: 0,
      phase: g * 2.13 + 0.35,
    });
    buoys.push({
      gateIndex: g,
      side: 1,
      x: gate.x + BUOY_HALF_SPAN,
      z: gate.z,
      yaw: Math.PI,
      phase: g * 2.13 + 1.92,
    });
  }
  const buoyCount = buoys.length;

  const tealEnamelMat = new THREE.MeshStandardMaterial({
    color: 0x0f4959,
    roughness: 0.24,
    metalness: 0.18,
  });

  const goldEnamelMat = new THREE.MeshStandardMaterial({
    color: 0xd9a84e,
    roughness: 0.26,
    metalness: 0.78,
  });

  const bronzeRingMat = new THREE.MeshStandardMaterial({
    color: 0x8f7348,
    roughness: 0.38,
    metalness: 0.86,
  });

  const hullGeo = createLathe(
    [
      [0.01, -0.44],
      [0.16, -0.36],
      [0.32, -0.18],
      [0.38, 0.02],
      [0.35, 0.19],
      [0.26, 0.42],
      [0.2, 0.68],
      [0.22, 0.92],
      [0.26, 1.06],
      [0.21, 1.13],
      [0.01, 1.13],
    ],
    22
  );

  const domeGeo = createLathe(
    [
      [0.22, 1.72],
      [0.2, 1.81],
      [0.15, 1.91],
      [0.075, 1.98],
      [0.01, 2.01],
    ],
    20
  );

  const waistBandGeo = createLathe(
    [
      [0.255, 0.37],
      [0.282, 0.42],
      [0.282, 0.47],
      [0.248, 0.51],
    ],
    20
  );

  const galleryGeo = createLathe(
    [
      [0.245, 1.05],
      [0.295, 1.11],
      [0.29, 1.16],
      [0.23, 1.2],
      [0.21, 1.23],
      [0.01, 1.23],
    ],
    20
  );

  const crownGeo = createLathe(
    [
      [0.205, 1.65],
      [0.265, 1.7],
      [0.235, 1.74],
      [0.21, 1.75],
    ],
    20
  );

  const finialGeo = createLathe(
    [
      [0.068, 1.98],
      [0.042, 2.04],
      [0.052, 2.09],
      [0.022, 2.16],
      [0.004, 2.26],
    ],
    14
  );

  const strutGeo = new THREE.CylinderGeometry(0.015, 0.019, 0.45, 6);
  const lugGeo = new THREE.CylinderGeometry(0.026, 0.032, 0.09, 8);
  lugGeo.rotateZ(Math.PI * 0.5);
  const ringGeo = new THREE.TorusGeometry(0.082, 0.017, 8, 18);

  const wickGeo = createLathe(
    [
      [0.01, 1.24],
      [0.072, 1.3],
      [0.094, 1.39],
      [0.072, 1.49],
      [0.032, 1.58],
      [0.004, 1.63],
    ],
    14
  );

  const haloGeo = new THREE.SphereGeometry(0.38, 14, 12);

  const rippleTex = createRippleTexture();
  const rippleGeo = new THREE.PlaneGeometry(1, 1);
  rippleGeo.rotateX(-Math.PI * 0.5);
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: rippleTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  function makeInstanced(geo, mat, count) {
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    group.add(mesh);
    return mesh;
  }

  const hullInst = makeInstanced(hullGeo, tealEnamelMat, buoyCount);
  const domeInst = makeInstanced(domeGeo, tealEnamelMat, buoyCount);
  const waistInst = makeInstanced(waistBandGeo, goldEnamelMat, buoyCount);
  const galleryInst = makeInstanced(galleryGeo, goldEnamelMat, buoyCount);
  const crownInst = makeInstanced(crownGeo, goldEnamelMat, buoyCount);
  const finialInst = makeInstanced(finialGeo, goldEnamelMat, buoyCount);
  const strutInst = makeInstanced(strutGeo, goldEnamelMat, buoyCount * 4);
  const lugInst = makeInstanced(lugGeo, goldEnamelMat, buoyCount * 2);
  const ringInst = makeInstanced(ringGeo, bronzeRingMat, buoyCount * 2);
  const rippleInst = makeInstanced(rippleGeo, rippleMat, buoyCount * 2);

  const gateWicks = [];
  const gateHalos = [];
  for (let g = 0; g < GATES.length; g++) {
    const wickMat = new THREE.MeshStandardMaterial({
      color: COLOR_UNREACHED_WICK.clone(),
      emissive: COLOR_UNREACHED_EMISSIVE.clone(),
      emissiveIntensity: 0.12,
      roughness: 0.25,
      metalness: 0.05,
    });
    const wickMesh = makeInstanced(wickGeo, wickMat, 2);
    gateWicks.push({ mesh: wickMesh, mat: wickMat });

    const haloMat = createHaloMaterial();
    const haloMesh = makeInstanced(haloGeo, haloMat, 2);
    gateHalos.push({ mesh: haloMesh, mat: haloMat });
  }

  const strutOffsets = [];
  const strutRadius = 0.175;
  for (let s = 0; s < 4; s++) {
    const a = (s * Math.PI) * 0.5 + Math.PI * 0.25;
    strutOffsets.push(
      new THREE.Matrix4().makeTranslation(
        Math.cos(a) * strutRadius,
        1.44,
        Math.sin(a) * strutRadius
      )
    );
  }

  const lugOffsets = [
    new THREE.Matrix4().makeTranslation(0.285, 0.44, 0),
    new THREE.Matrix4().makeTranslation(-0.285, 0.44, 0),
  ];

  const ringOffsets = [
    new THREE.Matrix4()
      .makeTranslation(0.345, 0.375, 0)
      .multiply(new THREE.Matrix4().makeRotationY(Math.PI * 0.5))
      .multiply(new THREE.Matrix4().makeRotationX(0.18)),
    new THREE.Matrix4()
      .makeTranslation(-0.345, 0.375, 0)
      .multiply(new THREE.Matrix4().makeRotationY(Math.PI * 0.5))
      .multiply(new THREE.Matrix4().makeRotationX(-0.18)),
  ];

  const haloOffset = new THREE.Matrix4().makeTranslation(0, 1.43, 0);

  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpEuler = new THREE.Euler(0, 0, 0, "YXZ");
  const tmpScale = new THREE.Vector3(1, 1, 1);
  const tmpBuoyMat = new THREE.Matrix4();
  const tmpPartMat = new THREE.Matrix4();
  const tmpRippleColor = new THREE.Color();

  let elapsed = 0;
  let wasBoarded = false;
  let active = false;
  let stage = 0;
  let completed = false;
  let hasPrev = false;
  let prevX = 0;
  let prevZ = 0;

  function getGateState(gateIndex) {
    if (completed || gateIndex < stage) return 2;
    if (active && gateIndex === stage) return 1;
    return 0;
  }

  function updateVisuals(time) {
    for (let g = 0; g < GATES.length; g++) {
      const state = getGateState(g);
      const { mat: wickMat } = gateWicks[g];
      const { mat: haloMat } = gateHalos[g];

      if (state === 1) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 3.8);
        wickMat.color.copy(COLOR_TARGET_WICK);
        wickMat.emissive.copy(COLOR_TARGET_EMISSIVE);
        wickMat.emissiveIntensity = 2.1 + pulse * 1.15;
        haloMat.uniforms.uColor.value.copy(COLOR_HALO_TARGET);
        haloMat.uniforms.uOpacity.value = 0.62 + pulse * 0.32;
      } else if (state === 2) {
        const calm = 0.5 + 0.5 * Math.sin(time * 1.8 + g);
        wickMat.color.copy(COLOR_DONE_WICK);
        wickMat.emissive.copy(COLOR_DONE_EMISSIVE);
        wickMat.emissiveIntensity = 1.45 + calm * 0.3;
        haloMat.uniforms.uColor.value.copy(COLOR_HALO_DONE);
        haloMat.uniforms.uOpacity.value = 0.42 + calm * 0.1;
      } else {
        wickMat.color.copy(COLOR_UNREACHED_WICK);
        wickMat.emissive.copy(COLOR_UNREACHED_EMISSIVE);
        wickMat.emissiveIntensity = 0.1;
        haloMat.uniforms.uColor.value.copy(COLOR_HALO_OFF);
        haloMat.uniforms.uOpacity.value = 0.0;
      }
    }

    for (let i = 0; i < buoyCount; i++) {
      const b = buoys[i];
      const bob =
        Math.sin(time * 1.65 + b.phase) * 0.055 +
        Math.sin(time * 0.92 + b.phase * 1.6) * 0.02;
      const tiltX = Math.sin(time * 1.2 + b.phase * 0.85) * 0.052;
      const tiltZ = Math.cos(time * 1.05 + b.phase * 1.3) * 0.058;

      tmpPos.set(b.x, WATER_Y + bob, b.z);
      tmpEuler.set(tiltX, b.yaw, tiltZ);
      tmpQuat.setFromEuler(tmpEuler);
      tmpScale.set(1, 1, 1);
      tmpBuoyMat.compose(tmpPos, tmpQuat, tmpScale);

      hullInst.setMatrixAt(i, tmpBuoyMat);
      domeInst.setMatrixAt(i, tmpBuoyMat);
      waistInst.setMatrixAt(i, tmpBuoyMat);
      galleryInst.setMatrixAt(i, tmpBuoyMat);
      crownInst.setMatrixAt(i, tmpBuoyMat);
      finialInst.setMatrixAt(i, tmpBuoyMat);

      for (let s = 0; s < 4; s++) {
        tmpPartMat.multiplyMatrices(tmpBuoyMat, strutOffsets[s]);
        strutInst.setMatrixAt(i * 4 + s, tmpPartMat);
      }

      for (let k = 0; k < 2; k++) {
        tmpPartMat.multiplyMatrices(tmpBuoyMat, lugOffsets[k]);
        lugInst.setMatrixAt(i * 2 + k, tmpPartMat);

        tmpPartMat.multiplyMatrices(tmpBuoyMat, ringOffsets[k]);
        ringInst.setMatrixAt(i * 2 + k, tmpPartMat);
      }

      const gateState = getGateState(b.gateIndex);
      const localIdx = b.side < 0 ? 0 : 1;
      gateWicks[b.gateIndex].mesh.setMatrixAt(localIdx, tmpBuoyMat);

      const haloScale =
        gateState === 1
          ? 1.12 + 0.16 * Math.sin(time * 3.8)
          : gateState === 2
          ? 0.92
          : 0.001;
      tmpPartMat.multiplyMatrices(tmpBuoyMat, haloOffset);
      tmpScale.set(haloScale, haloScale, haloScale);
      tmpPartMat.scale(tmpScale);
      gateHalos[b.gateIndex].mesh.setMatrixAt(localIdx, tmpPartMat);

      const baseRippleColor =
        gateState === 1
          ? COLOR_RIPPLE_TARGET
          : gateState === 2
          ? COLOR_RIPPLE_DONE
          : COLOR_RIPPLE_IDLE;

      for (let r = 0; r < 2; r++) {
        const cycle = (time * 0.38 + b.phase * 0.27 + r * 0.5) % 1.0;
        const radius = 0.92 + cycle * 1.45;
        const fade = Math.sin(cycle * Math.PI) * (1.0 - cycle * 0.45);
        const intensity = (gateState === 1 ? 0.65 : gateState === 2 ? 0.48 : 0.34) * fade;

        tmpPos.set(b.x, WATER_Y + 0.015 + r * 0.003, b.z);
        tmpQuat.identity();
        tmpScale.set(radius * 2, 1, radius * 2);
        tmpPartMat.compose(tmpPos, tmpQuat, tmpScale);
        rippleInst.setMatrixAt(i * 2 + r, tmpPartMat);

        tmpRippleColor.copy(baseRippleColor).multiplyScalar(intensity);
        rippleInst.setColorAt(i * 2 + r, tmpRippleColor);
      }
    }

    hullInst.instanceMatrix.needsUpdate = true;
    domeInst.instanceMatrix.needsUpdate = true;
    waistInst.instanceMatrix.needsUpdate = true;
    galleryInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    finialInst.instanceMatrix.needsUpdate = true;
    strutInst.instanceMatrix.needsUpdate = true;
    lugInst.instanceMatrix.needsUpdate = true;
    ringInst.instanceMatrix.needsUpdate = true;
    rippleInst.instanceMatrix.needsUpdate = true;
    if (rippleInst.instanceColor) rippleInst.instanceColor.needsUpdate = true;

    for (let g = 0; g < GATES.length; g++) {
      gateWicks[g].mesh.instanceMatrix.needsUpdate = true;
      gateHalos[g].mesh.instanceMatrix.needsUpdate = true;
    }
  }

  function update(dt, position, boarded) {
    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;
    elapsed += safeDt;

    const isBoarded = Boolean(boarded);
    const hasPos =
      position != null &&
      Number.isFinite(position.x) &&
      Number.isFinite(position.z);

    let event = null;

    if (!isBoarded) {
      if (wasBoarded) {
        wasBoarded = false;
        active = false;
        hasPrev = false;
        if (!completed) {
          stage = 0;
        }
      }
    } else if (!wasBoarded) {
      wasBoarded = true;
      if (hasPos) {
        prevX = position.x;
        prevZ = position.z;
        hasPrev = true;
      } else {
        hasPrev = false;
      }
      if (!completed) {
        active = true;
        stage = 0;
        event = "start";
      }
    } else if (active && !completed && hasPos) {
      const currX = position.x;
      const currZ = position.z;

      if (hasPrev && stage < GATES.length) {
        const gate = GATES[stage];
        if (prevZ > gate.z && currZ <= gate.z) {
          const t = (gate.z - prevZ) / (currZ - prevZ);
          const crossX = prevX + (currX - prevX) * t;
          if (Math.abs(crossX - gate.x) <= GATE_TOLERANCE) {
            stage += 1;
            if (stage === 1) {
              event = "first";
            } else if (stage === 2) {
              event = "second";
            } else if (stage === 3) {
              event = "finish";
              completed = true;
              active = false;
            }
          }
        }
      }

      prevX = currX;
      prevZ = currZ;
      hasPrev = true;
    } else if (hasPos) {
      prevX = position.x;
      prevZ = position.z;
      hasPrev = true;
    }

    updateVisuals(elapsed);
    return event;
  }

  updateVisuals(0);

  return { group, update };
}
