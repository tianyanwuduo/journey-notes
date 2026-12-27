export const PROGRESS_STORAGE_KEY = 'mj.progress';
const languageKey = 'mj.lang';
const version = 1;
const listeners = new Set();
let sessionSave = null;

function validIds(ids) {
  return Array.isArray(ids) && ids.every((id) => typeof id === 'string' && id.trim().length > 0);
}

function uniqueIds(ids) {
  return validIds(ids) ? [...new Set(ids)] : [];
}

export function onProgressChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Replace the snapshot. Keep the original language key readable by older builds. */
export function save(data = {}) {
  const discovered = uniqueIds(data.discovered);
  const observed = validIds(data.observed)
    ? [...new Set(data.observed)]
    : discovered.filter(id => id.startsWith('observation-'));
  const snapshot = {
    ...data,
    version,
    discovered,
    observed,
    flavors: uniqueIds(data.flavors),
    visitedStations: uniqueIds(data.visitedStations),
    lang: data.lang === 'en' ? 'en' : 'zh',
  };
  const json = JSON.stringify(snapshot);
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, json);
    localStorage.setItem(languageKey, snapshot.lang);
    sessionSave = null;
  } catch {
    // Keep a separate snapshot across scene switches even if writes are blocked.
    sessionSave = json;
  }
  for (const listener of listeners) listener(snapshot);
  return snapshot;
}

export function load() {
  let lang = 'zh';
  let json = sessionSave;
  try {
    json ??= localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (localStorage.getItem(languageKey) === 'en') lang = 'en';
  } catch {
    // Storage may be unavailable in embedded pages.
  }
  if (json === null) return { version, discovered: [], observed: [], flavors: [], visitedStations: [], lang };

  try {
    const data = JSON.parse(json);
    if (data?.version === version && validIds(data.discovered)) {
      const legacyObserved = data.discovered.filter(id => id.startsWith('observation-'));
      const observed = validIds(data.observed) ? data.observed : [];
      const normalizedObserved = [...new Set([...observed, ...legacyObserved])];
      // Early v1 saves kept the language only in mj.lang.
      if (data.lang !== 'zh' && data.lang !== 'en') {
        return save({ ...data, lang, observed: normalizedObserved });
      }
      return {
        ...data,
        discovered: [...new Set(data.discovered)],
        observed: normalizedObserved,
        flavors: uniqueIds(data.flavors),
        visitedStations: uniqueIds(data.visitedStations),
      };
    }
  } catch {
    // Replace malformed JSON below so the next load can read it normally.
  }
  return save({ lang });
}

/** Shallow merge: leave fields owned by other systems intact. */
export function patch(changes) {
  return save({ ...load(), ...changes });
}
