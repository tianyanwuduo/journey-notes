import { WORLD_STOPS } from '../data/worldStops.js';
import { KELLY_SOUP } from '../data/shariaFlavors.js';
import { JOURNAL_TABLE_TARGET, clearTrackedTarget } from '../systems/journalProgress.js';
import { load, onProgressChange } from '../systems/save.js';
import { CITY_CENTER, CITY_LANDMARKS } from './cityMap.js';
import { messages, onLangChange, renderBilingual, t } from '../i18n/index.js';

const CLEAR_DISTANCE = 6;
const WORLD_ROUTE_SCALE = 0.45;
const CITY_ROUTE_SCALE = 0.04;
const FADE_DURATION = 220;

function distanceBetween(from, to) {
  return Math.hypot(to.x - from.x, to.z - from.z);
}

function getScreenAngle(dx, dz, yaw) {
  const side = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  const forward = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
  return Math.atan2(side, forward) * 180 / Math.PI;
}

function getVillageRoutePosition(stop) {
  const origin = WORLD_STOPS[0];
  return {
    x: (stop.world.x - origin.world.x) * WORLD_ROUTE_SCALE,
    y: 0,
    z: (stop.world.y - origin.world.y) * WORLD_ROUTE_SCALE,
  };
}

function getTrackedTarget(snapshot, current) {
  if (!current) return null;

  if (snapshot.trackedTarget === KELLY_SOUP.trackTarget) {
    if (current.id !== KELLY_SOUP.stationId || !current.interactiveTable) return null;
    return {
      key: KELLY_SOUP.trackTarget,
      name: messages.waypoints[KELLY_SOUP.trackTarget],
      position: current.interactiveTable.position,
      canClear: true,
      clearDistance: current.interactiveTable.radius,
    };
  }

  if (snapshot.trackedTarget === JOURNAL_TABLE_TARGET) {
    if (current.id === 'north_cottage_interior' && current.interactiveTable?.position) {
      return {
        key: JOURNAL_TABLE_TARGET,
        name: messages.waypoints[JOURNAL_TABLE_TARGET],
        position: current.interactiveTable.position,
        canClear: true,
      };
    }
    if (current.id === 'buena_village') {
      const door = current.doors?.find(entry => entry.id === 'north-cottage-door');
      if (door) {
        return {
          key: JOURNAL_TABLE_TARGET,
          name: messages.waypoints[JOURNAL_TABLE_TARGET],
          position: door.position,
          canClear: false,
        };
      }
    }
    return null;
  }

  if (snapshot.trackedCityLandmark && current.id === 'buena_village') {
    const landmark = CITY_LANDMARKS.find(entry => entry.id === snapshot.trackedCityLandmark);
    const ars = WORLD_STOPS.find(entry => entry.id === 'ars');
    const origin = WORLD_STOPS[0];
    if (!landmark || !ars || !origin) return null;
    const route = getVillageRoutePosition(ars);
    return {
      key: snapshot.trackedCityLandmark,
      name: landmark.name,
      position: {
        x: route.x + (landmark.position.x - CITY_CENTER.x) * CITY_ROUTE_SCALE,
        y: 0,
        z: route.z + (landmark.position.y - CITY_CENTER.y) * CITY_ROUTE_SCALE,
      },
      canClear: true,
    };
  }

  if (snapshot.trackedStation && current.id === 'buena_village') {
    const stop = WORLD_STOPS.find(entry => entry.id === snapshot.trackedStation || entry.legacyId === snapshot.trackedStation);
    if (!stop) return null;
    return {
      key: stop.id,
      name: stop.name,
      position: getVillageRoutePosition(stop),
      canClear: true,
    };
  }

  return null;
}

export function createDirectionPrompt(container) {
  const prompt = document.createElement('aside');
  const arrow = document.createElement('span');
  const copy = document.createElement('span');
  const targetName = document.createElement('span');
  const distance = document.createElement('span');
  const clearButton = document.createElement('button');
  prompt.className = 'direction-prompt';
  arrow.className = 'direction-prompt-arrow';
  copy.className = 'direction-prompt-copy';
  targetName.className = 'direction-prompt-target';
  distance.className = 'direction-prompt-distance';
  clearButton.className = 'direction-prompt-clear';
  clearButton.type = 'button';
  arrow.textContent = '◆';
  clearButton.textContent = '×';
  prompt.setAttribute('role', 'status');
  prompt.setAttribute('aria-live', 'polite');
  prompt.setAttribute('aria-hidden', 'true');
  arrow.setAttribute('aria-hidden', 'true');
  copy.append(targetName, distance);
  prompt.append(arrow, copy, clearButton);
  container.appendChild(prompt);

  let snapshot = load();
  let context = null;
  let activeTargetKey = null;
  let fadeTimer = null;

  function hide() {
    clearTimeout(fadeTimer);
    fadeTimer = null;
    activeTargetKey = null;
    prompt.hidden = true;
    prompt.classList.remove('is-visible', 'is-fading');
    prompt.setAttribute('aria-hidden', 'true');
  }

  function cancelFade() {
    if (fadeTimer === null) return;
    clearTimeout(fadeTimer);
    fadeTimer = null;
    prompt.classList.remove('is-fading');
  }

  function render(target, meters, yaw) {
    cancelFade();
    activeTargetKey = target.key;
    prompt.hidden = false;
    prompt.setAttribute('aria-hidden', 'false');
    renderBilingual(targetName, target.name, ' ');
    renderBilingual(distance, {
      zh: `${Math.round(meters)} 米`,
      en: `${Math.round(meters)} m`,
    }, ' ');
    const angle = getScreenAngle(
      target.position.x - context.player.position.x,
      target.position.z - context.player.position.z,
      yaw,
    );
    arrow.style.transform = `rotate(${angle}deg)`;
    clearButton.title = t(messages.direction.clear);
    clearButton.setAttribute('aria-label', clearButton.title);
    prompt.classList.add('is-visible');
  }

  function fadeAndClear() {
    if (fadeTimer !== null) return;
    prompt.classList.remove('is-visible');
    prompt.classList.add('is-fading');
    fadeTimer = setTimeout(() => {
      fadeTimer = null;
      hide();
    }, FADE_DURATION);
    clearTrackedTarget();
  }

  function refresh() {
    if (!context?.player) {
      hide();
      return;
    }
    const target = getTrackedTarget(snapshot, context.current);
    if (!target) {
      if (fadeTimer === null) hide();
      return;
    }
    const meters = distanceBetween(context.player.position, target.position);
    if (target.canClear && meters <= (target.clearDistance ?? CLEAR_DISTANCE)) {
      fadeAndClear();
      return;
    }
    render(target, meters, context.cameraYaw);
  }

  function update({ current, player, cameraYaw = 0 } = {}) {
    context = current && player ? { current, player, cameraYaw } : null;
    refresh();
  }

  function clear() {
    if (!activeTargetKey) return;
    fadeAndClear();
  }

  clearButton.addEventListener('click', clear);
  const unsubscribeProgress = onProgressChange(saved => {
    snapshot = saved;
    if (saved.trackedStation || saved.trackedCityLandmark || saved.trackedTarget) refresh();
    else if (fadeTimer === null) hide();
  });
  const unsubscribeLang = onLangChange(refresh);

  return {
    update,
    clear,
    dispose() {
      clearTimeout(fadeTimer);
      unsubscribeProgress();
      unsubscribeLang();
      clearButton.removeEventListener('click', clear);
      prompt.remove();
    },
  };
}
