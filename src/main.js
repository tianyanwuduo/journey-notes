import { BUENA_INTERIORS } from './data/buenaInteriors.js';
import { WORLD_STOPS } from './data/worldStops.js';
import { getLang, messages, mountLangToggle, onLangChange, t } from './i18n/index.js';
import { createBuenaVillage } from './scenes/buena/index.js';
import { createArs } from './scenes/ars/index.js';
import { createForestClearing } from './scenes/forest/index.js';
import { createInteriorScene } from './scenes/interiors/index.js';
import { createMagicRuins } from './scenes/ruins/index.js';
import { createSharia } from './scenes/sharia/index.js';
import { createTitleScene } from './scenes/title/index.js';
import { createWindPort } from './scenes/windport/index.js';
import { disposeSceneManager, getCurrent, isTransitioning, registerScene, requestCityMap, switchScene } from './scenes/sceneManager.js';
import { createAudioEngine } from './systems/audio.js';
import { createCleanView } from './systems/cleanView.js';
import { createKeyboardInput } from './systems/input.js';
import { getJournalUnlocks, recordStationVisit, trackJournalTable } from './systems/journalProgress.js';
import { updateLighting } from './systems/lightingPresets.js';
import { createRenderer } from './systems/renderer.js';
import { load, patch, save } from './systems/save.js';
import { createStationTime } from './systems/timeOfDay.js';
import { createJournalOverlay } from './ui/journalOverlay.js';
import { createCityMap } from './ui/cityMap.js';
import { createDirectionPrompt } from './ui/directionPrompt.js';
import { createMapOverlay } from './ui/mapOverlay.js';
import { bindOverlayKeys, isOverlayOpen, registerOverlay, toggleOverlay } from './ui/overlayManager.js';
import { createSettingsOverlay } from './ui/settingsOverlay.js';
import { createTopBar } from './ui/topBar.js';
import { createTitleScreen } from './ui/titleScreen.js';
import './styles.css';

const app = document.querySelector('#app');
const events = new AbortController();
const cleanups = [];
const audio = createAudioEngine();
const maxDelta = 0.1;
let titleActive = true;
const unavailable = () => document.hidden || isTransitioning();
const inputBlocked = code => titleActive || unavailable() || (code !== 'KeyH' && code !== 'KeyP' && isOverlayOpen());
let view;
let cleanView;
let keyboard;
let lastTime = null;
let lightingPaused = true;
let settings;
let frameId = null;
let resizeAt = Infinity;
let hasRendered = false;
let disposal;
let directionPrompt;
let titleScreen;

const playableStations = new Set([
  'buena_village',
  'wind_port',
  'ars',
  'sharia',
  'ancient_forest_clearing',
  'magic_ruins',
]);

function getContinueScene(snapshot) {
  const last = WORLD_STOPS.find(stop => stop.id === snapshot.lastStation);
  if (last?.isVisited(snapshot) && playableStations.has(last.id)) return last.id;
  // Older v1 snapshots only stored footprints, including legacy station IDs.
  for (const savedId of [...(snapshot.visitedStations ?? [])].reverse()) {
    const station = WORLD_STOPS.find(stop => stop.id === savedId || stop.legacyId === savedId);
    if (station && playableStations.has(station.id)) return station.id;
  }
  return 'buena_village';
}

function mountPageUI(container, notice) {
  function render() {
    document.title = t(messages.common.gameTitle);
    if (notice) notice.textContent = t(messages.ui.startupError);
  }
  function onPageHide(event) {
    if (!event.persisted) return void dispose();
    audio.setPaused(true);
    stopLoop();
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

function draw(elapsed) {
  const current = getCurrent();
  if (!current) {
    lightingPaused = true;
    directionPrompt?.update();
    return;
  }

  const overlayOpen = isOverlayOpen();
  const isPaused = unavailable() || overlayOpen;
  audio.setScene(titleActive ? 'title' : current.id);
  // Keep the actual listening level while adjusting volume in settings.
  audio.setDucked(overlayOpen && !settings.isOpen());
  const { playerController, cameraRig, interaction } = current;
  let player = playerController?.getState?.();
  if (!isPaused) {
    const dt = Math.min(maxDelta, elapsed);
    // Input is event-driven. Both movement and interaction use this frame's key state.
    const input = keyboard.state;
    player = playerController?.update(dt, input, cameraRig?.getYaw?.() ?? 0);
    if (player) {
      cameraRig?.update(dt, player.position, elapsed);
      interaction?.update(dt, player.position); // Also updates the waypoint markers.
    }
    current.update?.(dt, player);
  }
  directionPrompt?.update({ current, player, cameraYaw: cameraRig?.getYaw?.() ?? 0 });
  // Preview lighting in settings without advancing movement or scene clocks.
  const freezeLighting = isPaused && (!settings.isOpen() || isTransitioning());
  updateLighting(current.scene, freezeLighting || lightingPaused ? 0 : elapsed, view.renderer);
  lightingPaused = freezeLighting;
  view.renderer.render(current.scene, view.camera);
  if (cleanView.afterRender(view.renderer.domElement) === false) {
    console.info(t(messages.shortcuts.captureFallback));
  }
  hasRendered = true;
}

function frame(time) {
  frameId = null;
  if (document.hidden || disposal) return;
  const elapsed = lastTime === null ? 0 : Math.max(0, (time - lastTime) / 1000);
  lastTime = time;
  try {
    if (time >= resizeAt) {
      resizeAt = Infinity;
      view.resize();
    }
    draw(elapsed);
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
  // Closing overlays as part of teardown should not play their exit cues.
  const audioClosed = audio.dispose();
  // The startup error view can mount its own language controls after game teardown.
  while (cleanups.length) cleanups.pop()();
  if (disposal) return disposal;
  stopLoop();
  events.abort();
  disposal = Promise.all([disposeSceneManager(), audioClosed]).finally(() => {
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
  if (!playableStations.has(destinationId)) return false;
  const current = getCurrent();
  if (current?.id === destinationId) {
    recordStationVisit(destinationId);
    return true;
  }
  const destination = await switchScene(destinationId, { fadeMs: 250 });
  recordStationVisit(destination?.id);
  return destination?.id === destinationId;
}

function bindAudio(signal) {
  function unlockAudio(event) {
    if (!event.isTrusted || event.repeat || document.hidden) return;
    if (event.type === 'pointerdown' && event.pointerType !== 'mouse') return;
    audio.unlock();
  }
  for (const type of ['pointerdown', 'click', 'keydown']) {
    window.addEventListener(type, unlockAudio, { capture: true, signal });
  }

  function buttonSound(event) {
    if (titleActive || unavailable() || app.classList.contains('is-clean-view')) return;
    const button = event.target.closest('button');
    if (!button || button.matches(':disabled, [aria-disabled="true"]')) return;
    const hover = event.type === 'pointerover';
    if (hover && (event.pointerType === 'touch' || button.contains(event.relatedTarget))) return;
    audio.playButton(hover);
  }
  app.addEventListener('pointerover', buttonSound, { signal });
  app.addEventListener('click', buttonSound, { capture: true, signal });
  app.addEventListener('journal-unlock', audio.playUnlock, { signal });
}

async function start() {
  mountPageUI(app);
  const { signal } = events;
  bindAudio(signal);
  settings = createSettingsOverlay(app, {
    audio,
    getTimeOfDay: () => getCurrent()?.timeOfDay,
    openJournal: () => toggleOverlay('journal'),
    onReturnToTitle: () => { void returnToTitle(); },
  });
  cleanups.push(() => {
    settings.dispose();
    settings = null;
  }, registerOverlay('settings', settings));
  const journal = createJournalOverlay(app, { onOpenChange: audio.playJournal, onPageTurn: audio.playPageTurn });
  cleanups.push(
    journal.dispose,
    registerOverlay('journal', journal),
    bindOverlayKeys(() => titleActive || unavailable(), () => cleanView.restore()),
  );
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
      // The map pauses movement, so one snapshot per opening is sufficient.
      const current = getCurrent();
      cityMap.setPlayerPosition(current?.id === 'ars' ? current.playerController.getState() : null, current?.cityMapAnchors);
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
  cleanView = createCleanView(app, view.camera);
  cleanups.push(cleanView.restore);
  keyboard = createKeyboardInput(inputBlocked, {
    onToggleUI: cleanView.toggle,
    onScreenshot: cleanView.requestScreenshot,
    onCycleCamera() {
      if (app.matches('.is-watching-arena, .is-sharia-closeup, .is-forest-reunion')) return;
      getCurrent()?.cameraRig?.cycleMode?.();
    },
  });
  cleanups.push(keyboard.dispose);
  cleanups.push(() => {
    titleScreen?.dispose();
    titleScreen = null;
    titleActive = true;
  });
  const shared = { app, camera: view.camera, canvas: view.renderer.domElement, keyboard };
  registerScene('title', () => createTitleScene({ camera: view.camera }));
  function registerStation(id, factory, room) {
    registerScene(id, async returnPoint => {
      const entry = await factory({ ...shared, ...room, returnPoint });
      entry.timeOfDay = createStationTime(room ? 'buena_village' : id, entry.scene, Boolean(room));
      return entry;
    });
  }
  registerStation('buena_village', createBuenaVillage);
  registerStation('wind_port', createWindPort);
  registerStation('ars', createArs);
  registerStation('sharia', createSharia);
  registerStation('ancient_forest_clearing', createForestClearing);
  registerStation('magic_ruins', createMagicRuins);
  for (const room of BUENA_INTERIORS) {
    registerStation(room.id, createInteriorScene, room);
  }

  async function enterJourney(mode) {
    keyboard.clear();
    if (mode === 'start') save({ lang: getLang() });
    const destinationId = mode === 'continue' ? getContinueScene(load()) : 'buena_village';
    const destination = await switchScene(destinationId, { fadeMs: 420 });
    recordStationVisit(destination?.id);
    titleActive = false;
  }

  function mountTitleScreen() {
    titleActive = true;
    titleScreen = createTitleScreen(app, {
      onStart: () => enterJourney('start'),
      onContinue: () => enterJourney('continue'),
    });
  }

  async function returnToTitle() {
    if (titleActive || isTransitioning()) return;
    titleActive = true;
    audio.setScene('title');
    cleanView.restore();
    keyboard.clear();
    titleScreen?.dispose();
    titleScreen = null;
    try {
      await switchScene('title', { fadeMs: 420 });
      mountTitleScreen();
    } catch (error) {
      console.error(error);
      titleActive = false;
    }
  }

  mountTitleScreen();
  await switchScene('title', { fadeMs: 0 });

  // Debounce into the existing frame rather than scheduling another render.
  window.addEventListener('resize', () => {
    resizeAt = performance.now() + 100;
  }, { signal });
  function syncVisibility() {
    audio.setPaused(document.hidden);
    if (document.hidden) stopLoop();
    else scheduleFrame();
  }
  document.addEventListener('visibilitychange', syncVisibility, { signal });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) syncVisibility();
  }, { signal });
  syncVisibility();
}

import.meta.hot?.dispose(dispose);
await start().catch(failStartup);
