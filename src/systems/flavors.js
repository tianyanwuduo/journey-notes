import { BUENA_FLAVORS, FLAVOR_IDS, FLAVOR_TOTAL } from '../data/buenaFlavors.js';
import { load, patch } from './save.js';

function progressText() {
  const flavors = load().flavors;
  const found = FLAVOR_IDS.reduce((count, id) => count + (flavors.includes(id) ? 1 : 0), 0);
  return `${found}/${FLAVOR_TOTAL}`;
}

export function createFlavorProgress() {
  function tasteNext() {
    const saved = load().flavors;
    const next = BUENA_FLAVORS.find(({ id }) => !saved.includes(id));
    if (!next) return { captionKey: 'stewComplete', progress: progressText(), complete: true };
    const flavors = [...saved, next.id];
    patch({ flavors });
    return { captionKey: next.captionKey, progress: progressText(), id: next.id };
  }

  return {
    tasteNext,
    getProgress: progressText,
    getFlavors: () => load().flavors,
  };
}
