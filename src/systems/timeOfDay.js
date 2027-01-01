import { applyPreset, LIGHTING_PRESETS } from './lightingPresets.js';
import { load, patch } from './save.js';

function preferences(snapshot) {
  const data = snapshot.timeOfDayByStation;
  return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
}

// Capture the factory's default before applying any saved choice. A room and
// its village share a station key; the ruins have no outdoor preset at all.
export function createStationTime(stationId, scene, indoor = false) {
  const defaultId = scene.userData.lightingPreset ?? null;
  let selected;
  function sync(snapshot, duration) {
    const saved = preferences(snapshot)[stationId];
    const next = typeof saved === 'string' && Object.hasOwn(LIGHTING_PRESETS, saved) ? saved : null;
    if (selected === next) return;
    selected = next;
    applyPreset(scene, selected ?? defaultId, { duration });
  }
  function select(id) {
    if (id !== null && !Object.hasOwn(LIGHTING_PRESETS, id)) return;
    const times = { ...preferences(load()) };
    if (id === null) delete times[stationId];
    else times[stationId] = id;
    sync(patch({ timeOfDayByStation: times }));
  }
  sync(load(), 0);
  return { defaultId, indoor, get selected() { return selected; }, select, sync };
}
