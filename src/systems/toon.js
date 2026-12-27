import * as THREE from 'three';

// All toon materials share one linear, single-channel lighting ramp.
const levels = new Uint8Array([40, 132, 255]);
export const toonGradient = new THREE.DataTexture(levels, levels.length, 1, THREE.RedFormat);
toonGradient.minFilter = THREE.NearestFilter;
toonGradient.magFilter = THREE.NearestFilter;
toonGradient.generateMipmaps = false;
toonGradient.needsUpdate = true;

export const RIM_STRENGTH = Object.freeze({ character: 0.38, landmark: 0.2 });

class RimToonMaterial extends THREE.MeshToonMaterial {
  rimUniforms = {
    uRimColor: { value: new THREE.Color(0xffdba6) },
    uRimStrength: { value: RIM_STRENGTH.character },
    uRimPower: { value: 3 },
  };

  setRim({ strength, color, power }) {
    const uniforms = this.rimUniforms;
    if (strength !== undefined) uniforms.uRimStrength.value = Math.max(0, strength);
    if (color !== undefined) uniforms.uRimColor.value.set(color);
    if (power !== undefined) uniforms.uRimPower.value = Math.max(0.01, power);
    return this;
  }

  copy(source) {
    super.copy(source);
    this.rimUniforms = THREE.UniformsUtils.clone(source.rimUniforms);
    return this;
  }

  customProgramCacheKey() {
    return 'journey-toon-rim-v1';
  }

  onBeforeCompile(shader) {
    Object.assign(shader.uniforms, this.rimUniforms);
    // Keep Three's lighting and shadows, then add the rim in linear space before fog and ACES.
    shader.fragmentShader = /* glsl */ `
      uniform vec3 uRimColor;
      uniform float uRimStrength;
      uniform float uRimPower;
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
      float facing = clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0);
      float fresnel = pow(1.0 - facing, uRimPower);
      outgoingLight += uRimColor * uRimStrength * fresnel;
      #include <opaque_fragment>
    `);
  }
}

/** Use rim: true for the character preset, or pass a numeric strength. */
export function makeToonMaterial({ rim = false, rimColor, rimPower, ...options } = {}) {
  const parameters = { gradientMap: toonGradient, ...options };
  if (!rim) return new THREE.MeshToonMaterial(parameters);

  return new RimToonMaterial(parameters).setRim({
    strength: rim === true ? RIM_STRENGTH.character : rim,
    color: rimColor,
    power: rimPower,
  });
}
