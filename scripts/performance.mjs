// Injected into Edge as a standalone function. Three resets info before the
// shadow pass, so calls and triangles include both shadows and the main view.
export function profileFrame(probe, renderer, scene, name) {
  const { scenes, entries, particles } = probe.stats ??= { scenes: {}, entries: {}, particles: {} };
  const { memory, render } = renderer.info;
  const { calls, triangles } = render;
  if (scene !== probe.scene) {
    (entries[name] ??= []).push(`${memory.geometries}/${memory.textures}`);
    if (!scenes[name]) {
      // Include off-camera objects and dormant particle pools. Renderer memory
      // only counts uploaded resources and also includes internal render targets.
      const geometries = new Set(), materials = new Set(), textures = new Set();
      const pools = {};
      function texture(value) {
        if (Array.isArray(value)) value.forEach(texture);
        else if (value?.isTexture) textures.add(value);
      }
      function material(value) {
        if (Array.isArray(value)) return value.forEach(material);
        if (!value || materials.has(value)) return;
        materials.add(value);
        Object.values(value).forEach(texture);
        for (const uniform of Object.values(value.uniforms ?? {})) texture(uniform.value);
      }
      texture(scene.background);
      texture(scene.environment);
      material(scene.overrideMaterial);
      scene.traverse(node => {
        if (node.geometry) geometries.add(node.geometry);
        material(node.material);
        material(node.customDepthMaterial);
        material(node.customDistanceMaterial);
        let id = node.name.replace(/-\d+$/, '');
        if (node.parent?.name === 'log-fire') {
          if (node.geometry?.type === 'SphereGeometry') id = 'hearth-sparks';
          if (node.geometry?.type === 'PlaneGeometry') id = 'hearth-flames';
        }
        if (node.isPoints || /^(ruins-(flames|embers)|hearth-(flames|sparks)|horse-breath-puff|sailboat-wake-particle|ars-fountain-droplet|stew-steam|kelly-soup-steam)$|chimney-smoke$/.test(id)) {
          const count = node.isPoints ? node.geometry.attributes.position.count : node.isInstancedMesh ? node.count : 1;
          pools[id] = (pools[id] ?? 0) + count;
        }
      });
      particles[name] = pools;
      scenes[name] = {
        geometries: geometries.size, textures: textures.size, materials: materials.size,
        calls, triangles, peakCalls: 0, peakTriangles: 0,
      };
      probe.capture?.(name);
    }
  }
  if (probe.captures && probe.captureNext) {
    probe.captures[probe.captureNext] = renderer.domElement.toDataURL('image/png');
    probe.captureNext = null;
  }
  const row = scenes[name];
  row.peakCalls = Math.max(row.peakCalls, calls);
  row.peakTriangles = Math.max(row.peakTriangles, triangles);
}
