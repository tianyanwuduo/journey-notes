import { BUENA_FLAVORS, FLAVOR_IDS, FLAVOR_TOTAL } from '../data/buenaFlavors.js';
import { load, patch } from './save.js';

function progressText() {
  const flavors = load().flavors;
  const found = FLAVOR_IDS.reduce((count, id) => count + (flavors.includes(id) ? 1 : 0), 0);
  return `${found}/${FLAVOR_TOTAL}`;
}

export function createFlavorProgress() {
  function taste({ id, captionKey }) {
    const saved = load().flavors;
    const unlocked = !saved.includes(id);
    if (unlocked) patch({ flavors: [...saved, id] });
    return { captionKey, progress: progressText(), id, unlocked };
  }

  function tasteNext() {
    const saved = load().flavors;
    const next = BUENA_FLAVORS.find(({ id }) => !saved.includes(id));
    if (!next) return { captionKey: 'stewComplete', progress: progressText(), complete: true };
    return taste(next);
  }

  return {
    taste,
    tasteNext,
    getProgress: progressText,
    getFlavors: () => load().flavors,
  };
}
