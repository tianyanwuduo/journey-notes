import * as THREE from 'three';

export function decoratePalace(group, kit, materials) {
  if (!kit) return;
  const parts = new Map();
  for (const part of kit.children) {
    part.traverse(mesh => {
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (mesh.material.name === 'MI_WindowGlass') {
        mesh.material = new THREE.MeshBasicMaterial({ color: 0xffd997, side: THREE.DoubleSide });
      }
    });
    const bounds = new THREE.Box3().setFromObject(part);
    const center = bounds.getCenter(new THREE.Vector3());
    part.position.set(-center.x, -bounds.min.y, -center.z);
    const pivot = new THREE.Group();
    pivot.add(part.clone());
    parts.set(part.name, pivot);
  }
  function place(id, x, y, z, sx = 1, sy = sx, sz = sx, rotation = 0) {
    const part = parts.get('part' + id).clone();
    part.position.set(x,y,z);
    part.scale.set(sx,sy,sz);
    part.rotation.y = rotation;
    group.add(part);
  }
  const stone = new THREE.BoxGeometry();
  function trim(x,y,z,w,h,d,material = materials.arch) {
    const mesh = new THREE.Mesh(stone, material);
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    mesh.castShadow = true;
    group.add(mesh);
  }
  function windowBay(x,y,z, balcony = false) {
    place(55, x,y,z+.12,1.12,1.23,1);
    trim(x,y-.07,z+.18,2,.15,.57);
    if (balcony) {
      trim(x,y-.24,z+.52,2.66,.22,1.15,materials.wallShade);
      place(59,x,y-.13,z+1.05,1.28,.76,1);
      for (const side of [-1,1]) place(59,x+side*1.24,y-.13,z+.54,.51,.76,1,Math.PI/2);
    } else {
      place(56,x,y,z+.27,1.12,1.23,1);
    }
  }
  // Recess the timber panels behind the frames and overhang both wings.
  for (const side of [-1,1]) {
    const wing = side*12.1;
    for (const base of [0,3.2]) {
      for (const offset of [-1.04,1.04]) place(58,wing+offset,base,-27.4,1.04,1.03,1);
      windowBay(wing,base+.62,-27.25,base > 0);
      trim(wing,base+3.15,-27.26,4.6,.24,.64,materials.wallShade);
    }
    place(60,wing,6.22,-32.2,1,1,1.91);
    for (const x of [3.4,6.1,8.8]) {
      windowBay(x*side,1.11,-31.7);
      windowBay(x*side,4.96,-31.7,x === 6.1);
      trim((x-1.34)*side,4.12,-31.56,.19,8.24,.36,materials.palaceShade);
    }
    windowBay(1.58*side,9.35,-33.2);
    trim(wing,3.26,-32.2,4.45,.21,9.7,materials.wallShade);
    for (const z of [-29.3,-32.3,-35.3]) {
      for (const y of [.82,3.98]) place(55,side*9.91,y,z,1,1,1,-side*Math.PI/2);
    }
  }
  for (const y of [4.12,8.32]) {
    trim(0,y,-31.55,20.6,.29,.71,materials.wallShade);
    trim(0,y+.19,-31.5,20.6,.09,.79,materials.flagLight);
  }
  trim(0,12.45,-36.1,9.35,.32,6.25,materials.wallShade);
  place(52,0,.1,-31.26,1.52);
  place(53,0,.1,-31.29,1.52);
  windowBay(0,4.96,-31.7,true);
  for (const x of [-13.15,13.15]) {
    trim(x,4.28,-22.5,1.56,.26,12.8,materials.wallShade);
    trim(x,4.47,-22.5,1.72,.13,13,materials.flagLight);
  }
  // The low wall is at eye level in the tea scene.
  trim(0,1.63,-29.3,29,.16,1.18);
  trim(0,.46,-28.79,29,.26,.17,materials.wallShade);
  for (let x=-9; x<=9; x+=3) {
    trim(x,1.02,-28.72,.42,1.64,.37);
    trim(x,1.86,-28.72,.58,.13,.55,materials.bronze);
    trim(x,2.11,-28.72,.26,.44,.26,materials.lampGlow);
    trim(x,2.37,-28.72,.44,.09,.44,materials.iron);
  }
  for (let x=-14; x<=14; x++) trim(x,.291,-22.3,.014,.001,15,materials.palaceShade);
  for (let z=-29; z<=-15; z++) trim(0,.291,z,29,.001,.014,materials.palaceShade);
}
