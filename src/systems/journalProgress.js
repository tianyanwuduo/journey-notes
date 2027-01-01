import { FLAVOR_IDS, FLAVOR_TOTAL } from '../data/buenaFlavors.js';
import { OBSERVATION_IDS, OBSERVATION_TOTAL } from '../data/buenaObservations.js';
import { getJournalStation, isCharacterUnlocked, JOURNAL_CHARACTERS } from '../data/journalDetails.js';
import { JOURNAL_STATIONS } from '../data/journalStations.js';
import { load, patch } from './save.js';

export function recordStationVisit(id) {
  if (!id) return;
  const station = JOURNAL_STATIONS.find(stop => stop.id === id || stop.legacyId === id);
  if (!station) return;
  const snapshot = load();
  // Footprints keep first-arrival order; continuing also needs to follow revisits.
  const visited = station.isVisited(snapshot);
  if (visited && snapshot.lastStation === station.id) return;
  const changes = { lastStation: station.id };
  if (!visited) changes.visitedStations = [...snapshot.visitedStations, station.id];
  patch(changes);
}

export function trackStation(id) {
  if (!id) return load();
  const station = JOURNAL_STATIONS.find(stop => stop.id === id || stop.legacyId === id);
  if (!station) return load();
  const snapshot = load();
  if (
    snapshot.trackedStation === station.id
    && !snapshot.trackedCityLandmark
    && !snapshot.trackedTarget
  ) return snapshot;
  return patch({ trackedStation: station.id, trackedCityLandmark: null, trackedTarget: null });
}

export const JOURNAL_TABLE_TARGET = 'inn-stew-table';

export function trackJournalTable(target = JOURNAL_TABLE_TARGET) {
  const snapshot = load();
  if (
    snapshot.trackedTarget === target
    && !snapshot.trackedStation
    && !snapshot.trackedCityLandmark
  ) return snapshot;
  return patch({ trackedTarget: target, trackedStation: null, trackedCityLandmark: null });
}

export function trackCityLandmark(id) {
  if (typeof id !== 'string' || !id) return load();
  const snapshot = load();
  if (
    snapshot.trackedCityLandmark === id
    && !snapshot.trackedStation
    && !snapshot.trackedTarget
  ) return snapshot;
  return patch({ trackedCityLandmark: id, trackedStation: null, trackedTarget: null });
}

export function clearTrackedTarget() {
  const snapshot = load();
  if (!snapshot.trackedStation && !snapshot.trackedCityLandmark && !snapshot.trackedTarget) return snapshot;
  return patch({ trackedStation: null, trackedCityLandmark: null, trackedTarget: null });
}

/** Pure snapshot view used by the journal and the development console helper. */
export function getJournalUnlocks(stationId = 'buena_village', snapshot = load()) {
  const station = getJournalStation(stationId);
  if (!station) return {};
  return Object.fromEntries(JOURNAL_CHARACTERS.map(character => [
    character.id,
    isCharacterUnlocked(character, station, snapshot),
  ]));
}

function fraction(count, total) {
  return `${String(count).padStart(2, '0')}/${total}`;
}

// Match the observation and flavor toasts: only count IDs in the published collections.
export function getJournalProgress(snapshot) {
  const { flavors, observed } = snapshot;
  const visited = new Set(JOURNAL_STATIONS.filter(stop => stop.isVisited(snapshot)).map(stop => stop.id));
  return {
    visited,
    flavors: fraction(FLAVOR_IDS.filter(id => flavors.includes(id)).length, FLAVOR_TOTAL),
    footprints: fraction(visited.size, JOURNAL_STATIONS.length),
    observations: fraction(OBSERVATION_IDS.filter(id => observed.includes(id)).length, OBSERVATION_TOTAL),
  };
}
