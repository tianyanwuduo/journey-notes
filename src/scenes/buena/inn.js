import { AnimationMixer, Box3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VILLAGE_LAYOUT } from '../../data/village.js';
import { getTerrainHeight } from './terrain.js';

const inn = VILLAGE_LAYOUT.cottages.find(spec => spec.role === 'inn');
const { x, z } = inn.position;
// The village inn faces south. Its local left wall is the street frontage.
const halfWidth = inn.size.depth / 2;
const halfDepth = inn.size.width / 2;

export function resolveInnCollision(position, velocity) {
  const dx = position.x - x;
  const dz = position.z - z;
  const overlapX = halfWidth + 0.32 - Math.abs(dx);
  const overlapZ = halfDepth + 0.32 - Math.abs(dz);
  if (overlapX <= 0 || overlapZ <= 0) return;
  const axis = overlapX < overlapZ ? 'x' : 'z';
  const sign = Math.sign(axis === 'x' ? dx : dz) || 1;
  position[axis] += sign * Math.min(overlapX, overlapZ);
  if (velocity && velocity[axis] * sign < 0) velocity[axis] = 0;
}

export async function loadInnModels() {
  const loader = new GLTFLoader();
  async function load(name) {
    try {
      const model = await loader.loadAsync(import.meta.env.BASE_URL + 'models/' + name + '.glb');
      model.scene.traverse(node => {
        if (node.isMesh) node.castShadow = node.receiveShadow = true;
      });
      return model;
    } catch (error) {
      console.warn('Village asset unavailable:', name, error);
      return null;
    }
  }
  const [house, donkey, dog] = await Promise.all(['WaysideInn', '45', '46'].map(load));
  return { house, donkey, dog };
}

export function addInnAnimals(group, models) {
  const mixers = [];
  function place(model, name, height, action, px, pz, yaw) {
    if (!model) return;
    const object = model.scene;
    object.name = name;
    const bounds = new Box3().setFromObject(object, true);
    object.scale.setScalar(height / (bounds.max.y - bounds.min.y));
    object.rotation.y = yaw;
    const floor = bounds.min.y * object.scale.y;
    const move = (a, b) => object.position.set(a, getTerrainHeight(a, b) - floor, b);
    move(px, pz);
    group.add(object);
    const mixer = new AnimationMixer(object);
    const clip = model.animations.find(item => item.name === action);
    if (clip) mixer.clipAction(clip).play();
    mixers.push(mixer);
    return move;
  }
  place(models.donkey, 'inn-donkey', 1.58, 'Idle', x - 4, z + 4.5, 1.2);
  const moveDog = place(models.dog, 'inn-dog', 0.72, 'Walk', x + 3, z + 6, 0);
  let angle = 0;
  return dt => {
    angle += dt * 0.72;
    if (moveDog) {
      moveDog(x + 3 + Math.sin(angle) * 1.25, z + 6 + Math.cos(angle) * 0.9);
      models.dog.scene.rotation.y = Math.atan2(1.25 * Math.cos(angle), -0.9 * Math.sin(angle));
    }
    for (const mixer of mixers) mixer.update(dt);
  };
}
