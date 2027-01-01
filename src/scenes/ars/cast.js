import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { batchStaticParts } from '../../systems/staticParts.js';
import { portrait } from './portrait.js';

export async function loadCourt() {
  const loader = new GLTFLoader();
  async function load(file) {
    try {
      return (await loader.loadAsync(import.meta.env.BASE_URL + 'models/' + file + '.glb')).scene;
    } catch (error) {
      console.warn('Court asset unavailable', file, error);
      return null;
    }
  }
  const [ranger, lady, lord, roses, manor] = await Promise.all([
    '40_Male_Ranger', '37_Female_Peasant', '38_Male_Peasant', '48_Bush_Flowers', 'Manor'
  ].map(load));
  return { ranger, lady, lord, roses, manor };
}

// Apply each swing in the model's bind axes, independent of the bone roll.
function joint(model, name) {
  const bone = model.getObjectByName(name);
  const rest = bone.quaternion.clone();
  const basis = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  const inverse = basis.clone().invert();
  const delta = new THREE.Quaternion();
  const rotation = new THREE.Euler();
  return (pitch, yaw, roll) => {
    bone.quaternion.copy(inverse)
      .multiply(delta.setFromEuler(rotation.set(pitch, yaw, roll)))
      .multiply(basis).multiply(rest);
  };
}

export function dress(template, { height = 1.72, palette, accessories = [] } = {}) {
  const group = new THREE.Group();
  group.name = 'root';
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(.31, 32),
    new THREE.MeshBasicMaterial({ color: 0x351930, transparent: true, opacity: .21, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.y = .58;
  group.add(shadow);
  const model = clone(template);
  group.add(model);
  model.getObjectByName('root').name = 'rig-root';
  model.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return;
    mesh.visible = !mesh.name.includes('Hood');
    mesh.castShadow = true;
    const tint = palette && mesh.name.includes('Body') ? new THREE.Color(palette.vest).lerp(new THREE.Color(0xffffff), .23) : 0xffffff;
    mesh.material = new THREE.MeshToonMaterial({ map: mesh.material.map, color: tint });
  });
  const head = portrait({
    hair: palette?.hair ?? 0x713728, longHair: palette?.bottomStyle === 'skirt',
    hero: !palette, hat: accessories.includes('hat') ? palette.hat : null
  });
  batchStaticParts(head);
  const socket = model.getObjectByName('Head');
  head.quaternion.copy(socket.getWorldQuaternion(new THREE.Quaternion())).invert();
  head.position.set(0, -.037, .019).applyQuaternion(head.quaternion);
  socket.add(head);
  const nod = joint(model, 'Head');
  const torso = joint(model, 'spine_02');
  for (const side of ['l', 'r']) {
    for (const finger of ['index', 'middle', 'ring', 'pinky']) {
      joint(model, finger + '_02_' + side)(0, side === 'l' ? -.48 : .48, 0);
    }
  }
  const limbs = ['l','r'].map(side => ({
    side: side === 'l' ? 1 : -1,
    arm: joint(model,'upperarm_' + side), elbow: joint(model,'lowerarm_' + side),
    thigh: joint(model,'thigh_' + side), knee: joint(model,'calf_' + side),
    foot: joint(model,'foot_' + side)
  }));
  model.scale.setScalar(height / (socket.getWorldPosition(new THREE.Vector3()).y + .27));
  let time = 0;
  let phase = 0;
  let speed = 0;
  function update(dt, mode) {
    time += dt;
    const run = mode === 'run';
    speed = THREE.MathUtils.damp(speed, run ? 1.5 : mode === 'walk' ? 1 : 0, 14, dt);
    phase += dt * (palette ? 4 : run ? 13 : 9);
    const stride = Math.sin(phase) * speed;
    const { x, z } = group.position;
    const courtyard = Math.abs(x) < 14.5 && z < -14.8 && z > -29.8;
    shadow.position.y = courtyard ? .294 : .124;
    model.position.y = shadow.position.y + .015 * speed * Math.abs(Math.sin(phase));
    torso(.065*speed, .09*stride, .012*Math.sin(time*2));
    nod(.018*Math.sin(time*2)-.05*speed, .08*Math.sin(time)-.06*stride, 0);
    for (const limb of limbs) {
      const step = limb.side * stride;
      const bend = Math.max(0, Math.cos(phase)*limb.side) * speed * .56;
      const lift = (palette ? .22 : .46)*step + bend*.43;
      limb.thigh(-lift,0,0);
      limb.knee(bend,0,0);
      limb.foot(lift-bend,0,0);
      limb.arm(.09 + step*.32,0,-limb.side*1.35);
      limb.elbow(-.19 - speed*.17,0,-limb.side*.12);
    }
  }
  update(0, 'idle');
  return { group, update };
}
