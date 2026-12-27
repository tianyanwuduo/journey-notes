import { BUENA_INTERIORS } from './data/buenaInteriors.js';
import { messages, mountLangToggle, onLangChange, t } from './i18n/index.js';
import { createBuenaVillage } from './scenes/buena/index.js';
import { createArs } from './scenes/ars/index.js';
import { createInteriorScene } from './scenes/interiors/index.js';
import { createWindPort } from './scenes/windport/index.js';
import { disposeSceneManager, getCurrent, isTransitioning, registerScene, requestCityMap, switchScene } from './scenes/sceneManager.js';
import { createKeyboardInput } from './systems/input.js';
import { getJournalUnlocks, recordStationVisit, trackJournalTable } from './systems/journalProgress.js';
import { createRenderer } from './systems/renderer.js';
import { load, patch } from './systems/save.js';
import { createJournalOverlay } from './ui/journalOverlay.js';
import { createCityMap } from './ui/cityMap.js';
import { createDirectionPrompt } from './ui/directionPrompt.js';
import { createMapOverlay } from './ui/mapOverlay.js';
import { bindOverlayKeys, isOverlayOpen, registerOverlay, toggleOverlay } from './ui/overlayManager.js';
import { createSettingsOverlay } from './ui/settingsOverlay.js';
import { createTopBar } from './ui/topBar.js';
import './styles.css';

const app = document.querySelector('#app');
const events = new AbortController();
const cleanups = [];
const maxDelta = 0.1;
const paused = () => document.hidden || isTransitioning() || isOverlayOpen();
let view;
let keyboard;
let lastTime = null;
let frameId = null;
let resizeAt = Infinity;
let hasRendered = false;
let disposal;
let directionPrompt;

function mountPageUI(container, notice) {
  function render() {
    document.title = t(messages.common.gameTitle);
    if (notice) notice.textContent = t(messages.ui.startupError);
  }
  function onPageHide(event) {
    if (event.persisted) stopLoop();
    else void dispose();
  }
  render();
  cleanups.push(mountLangToggle(container), onLangChange(render));
  // The error page also owns a language hotkey, after the game listeners are gone.
  window.addEventListener('pagehide', onPageHide);
  cleanups.push(() => window.removeEventListener('pagehide', onPageHide));
}

function mountDevJournalApi() {
  if (!import.meta.env.DEV || typeof window === 'undefined') return () => {};
  const api = Object.freeze({
    loadProgress: () => load(),
    patchProgress: changes => patch(changes),
    getJournalUnlocks: (stationId = 'buena_village') => getJournalUnlocks(stationId),
    recordStationVisit: id => {
      recordStationVisit(id);
      return load();
    },
    trackJournalTable: () => trackJournalTable(),
  });
  window.__JOURNEY_NOTES__ = api;
  return () => {
    if (window.__JOURNEY_NOTES__ === api) delete window.__JOURNEY_NOTES__;
  };
}

function draw(dt) {
  const current = getCurrent();
  if (!current) {
    directionPrompt?.update();
    return;
  }

  const isPaused = paused();
  const { playerController, cameraRig, interaction } = current;
  let player = playerController?.getState?.();
  const cameraYaw = cameraRig?.getYaw?.() ?? 0;
  if (!isPaused) {
    // Input is event-driven. Both movement and interaction use this frame's key state.
    const input = keyboard.state;
    player = playerController?.update(dt, input, cameraYaw);
    if (player) {
      cameraRig?.update(dt, player.position);
      interaction?.update(dt, player.position); // Also updates the waypoint markers.
    }
    current.update?.(dt, player);
  }
  directionPrompt?.update({ current, player, cameraYaw });
  view.renderer.render(current.scene, view.camera);
  hasRendered = true;
}

function frame(time) {
  frameId = null;
  if (document.hidden || disposal) return;
  const dt = lastTime === null ? 0 : Math.min(maxDelta, Math.max(0, (time - lastTime) / 1000));
  lastTime = time;
  try {
    if (time >= resizeAt) {
      resizeAt = Infinity;
      view.resize();
    }
    draw(dt);
  } catch (error) {
    if (hasRendered) throw error;
    void failStartup(error);
    return;
  }
  scheduleFrame();
}

function scheduleFrame() {
  if (frameId === null && !document.hidden && !disposal) frameId = requestAnimationFrame(frame);
}

function stopLoop() {
  if (frameId !== null) cancelAnimationFrame(frameId);
  frameId = null;
  lastTime = null;
}

export function dispose() {
  // The startup error view can mount its own language controls after game teardown.
  while (cleanups.length) cleanups.pop()();
  if (disposal) return disposal;
  stopLoop();
  events.abort();
  disposal = disposeSceneManager().finally(() => {
    view?.dispose();
    view = null;
    keyboard = null;
  });
  return disposal;
}

async function failStartup(error) {
  console.error(error);
  await dispose();
  const notice = document.createElement('p');
  notice.className = 'startup-error';
  notice.setAttribute('role', 'alert');
  const container = app ?? document.body;
  container.replaceChildren(notice);
  cleanups.push(() => notice.remove());
  mountPageUI(container, notice);
}

async function travelToStation(stop) {
  const destinationId = stop?.id;
  if (destinationId !== 'buena_village' && destinationId !== 'wind_port' && destinationId !== 'ars') return false;
  const current = getCurrent();
  if (current?.id === destinationId) {
    recordStationVisit(destinationId);
    return true;
  }
  const destination = await switchScene(destinationId, { fadeMs: 250 });
  recordStationVisit(destination?.id);
  return destination?.id === destinationId;
}

async function start() {
  mountPageUI(app);
  const settings = createSettingsOverlay(app, { openJournal: () => toggleOverlay('journal') });
  cleanups.push(settings.dispose, registerOverlay('settings', settings));
  const journal = createJournalOverlay(app);
  cleanups.push(journal.dispose, registerOverlay('journal', journal), bindOverlayKeys());
  const openJournalAtStation = station => {
    toggleOverlay('journal');
    return journal.openStation(station.id);
  };
  const cityMap = createCityMap(app, {
    onBack: () => {
      map.open();
      return true;
    },
  });
  const openCityMap = async stationId => {
    if (stationId === 'ars') {
      cityMap.open();
      return true;
    }
    return requestCityMap(stationId);
  };
  const map = createMapOverlay(app, {
    onTravel: travelToStation,
    onOpenJournal: openJournalAtStation,
    requestCityMap: openCityMap,
  });
  cleanups.push(map.dispose, registerOverlay('map', map));
  // Keep the city map after the world map in closeAll's order so Escape can return to it.
  cleanups.push(cityMap.dispose, registerOverlay('city-map', cityMap));
  directionPrompt = createDirectionPrompt(app);
  cleanups.push(() => {
    directionPrompt?.dispose();
    directionPrompt = null;
  });
  cleanups.push(createTopBar(app, { map, journal, settings }), mountDevJournalApi());

  view = createRenderer(app);
  keyboard = createKeyboardInput(paused);
  cleanups.push(keyboard.dispose);
  const shared = { app, camera: view.camera, canvas: view.renderer.domElement, keyboard };
  registerScene('buena_village', returnPoint => createBuenaVillage({ ...shared, returnPoint }));
  registerScene('wind_port', returnPoint => createWindPort({ ...shared, returnPoint }));
  registerScene('ars', returnPoint => createArs({ ...shared, returnPoint }));
  for (const room of BUENA_INTERIORS) {
    registerScene(room.id, returnPoint => createInteriorScene({ ...shared, ...room, returnPoint }));
  }
  const village = await switchScene('buena_village', { fadeMs: 0 });
  recordStationVisit(village?.id);

  const { signal } = events;
  // Debounce into the existing frame rather than scheduling another render.
  window.addEventListener('resize', () => {
    resizeAt = performance.now() + 100;
  }, { signal });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
    else scheduleFrame();
  }, { signal });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) scheduleFrame();
  }, { signal });
  scheduleFrame();
}

import.meta.hot?.dispose(dispose);
await start().catch(failStartup);
