import { WORLD_MAP_SIZE, WORLD_REGIONS, WORLD_STOPS } from '../data/worldStops.js';
import { hasForestMemory } from '../data/forestMemory.js';
import { getLang, messages, onLangChange, renderBilingual, t } from '../i18n/index.js';
import { getJournalProgress, trackStation } from '../systems/journalProgress.js';
import { load, onProgressChange, PROGRESS_STORAGE_KEY } from '../systems/save.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const MIN_ZOOM = 1;
const MAX_ZOOM = 3.2;

const MAP_SVG = `
  <svg class="world-map-art" viewBox="0 0 ${WORLD_MAP_SIZE.width} ${WORLD_MAP_SIZE.height}"
    role="img" aria-hidden="true" focusable="false">
    <defs>
      <filter id="map-rough-edge" x="-8%" y="-8%" width="116%" height="116%">
        <feTurbulence type="fractalNoise" baseFrequency="0.025" numOctaves="2" seed="7" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="3" />
      </filter>
      <g id="map-mountain-symbol">
        <path d="M0 25 18 0l14 25Z M18 0l10 25 M8 25l8-11 8 11" />
      </g>
      <g id="map-forest-symbol">
        <path d="M6 29V12m0 6L0 12m6 5 7-7M18 29V8m0 8-7-7m7 4 7-9" />
        <path d="M2 29h28" />
      </g>
      <pattern id="map-sea-lines" width="80" height="34" patternUnits="userSpaceOnUse">
        <path d="M4 12c12-7 23 7 35 0s23 7 37 0M-22 30c12-7 23 7 35 0s23 7 37 0" fill="none" stroke="#6c9d94" stroke-width="2" />
      </pattern>
    </defs>
    <rect class="map-sea" width="1200" height="760" />
    <rect class="map-sea-pattern" width="1200" height="760" />

    <g class="map-land map-land-heaven">
      <path d="M70 165c4-45 37-91 83-106 32-11 56-35 92-27 34 8 72 1 101 28 25 23 18 56 44 78-17 26-47 38-79 35-35-3-54 22-86 22-46 1-99 9-155-30Z" />
      <path class="map-coast-detail" d="M94 130c35-19 53-48 94-40 35 7 66-11 105 20m-177 48c32-15 58 2 88-10 33-13 60 10 90-2" />
    </g>
    <g class="map-land map-land-central">
      <path d="M260 184c57-36 106-23 154-48 54-28 109-13 154 18 41-7 93 13 123 50 24 30 74 52 69 91-5 36-49 50-43 89 7 42-24 84-66 99-41 15-78 1-118 22-41 21-90 13-122-20-37-38-91-34-125-67-28-27-63-41-66-83-3-34 18-57 14-93-3-24 4-45 26-58Z" />
      <path class="map-coast-detail" d="M284 227c53-25 87-8 131-30 47-24 88-9 126 15m-250 83c34-18 74-2 109-18 42-20 77-1 119 10m-196 118c33-18 68-6 100-17 39-14 75 8 111 17m-6-238c34 22 54 45 59 80m-119 34c-26 26-31 53-19 84" />
    </g>
    <g class="map-land map-land-demon">
      <path d="M50 289c35-37 83-29 118-53 31-21 69-10 95 14 26 24 57 31 70 65 15 39-10 66 2 101 15 45 1 82-32 106-32 23-38 66-79 77-42 11-73-23-111-18-45 7-81-20-86-59-6-39 24-63 15-101-9-37-18-75 8-102Z" />
      <path class="map-coast-detail" d="M77 340c32-20 61-4 94-22 27-15 60-1 86 16m-171 74c34-18 65-8 96-18 36-12 64 13 91 22m-151 82c31-16 58-5 87-16 30-11 58 5 77 22" />
    </g>
    <g class="map-land map-land-begaritt">
      <path d="M785 76c44-22 80 8 119-4 46-14 80 9 122 1 43-8 83 12 94 46 9 28-19 49-8 75 13 31-5 69-38 85-35 17-64 0-100 9-40 10-71-13-106-4-31 8-70-15-74-45-5-39 28-61 3-93-16-21-35-48-12-70Z" />
      <path class="map-coast-detail" d="M820 115c30-13 58 6 88-2 34-9 63 9 93 4m-143 58c34-13 62 3 94-5 34-8 70 11 103 0m-202 53c28-11 62 5 90-3 34-9 62 8 91 0" />
    </g>
    <g class="map-land map-land-millis">
      <path d="M755 433c36-28 79-14 113-27 41-15 82 2 112 26 39-5 75 15 91 47 16 31 55 37 65 72 11 40-23 62-39 91-19 34-61 42-95 28-33-14-57 6-92 2-40-4-62-33-98-37-38-5-68-29-70-64-2-30 30-45 18-77-12-31-30-43-5-61Z" />
      <path class="map-coast-detail" d="M785 474c31-15 58 2 89-9 35-12 64 10 95 6m-175 61c36-16 65 2 97-8 36-11 68 12 100 2m-169 59c31-13 57 4 88-5 37-11 67 7 98 1" />
    </g>

    <ellipse class="map-ring-sea" cx="590" cy="370" rx="183" ry="132" />
    <ellipse class="map-ring-inner" cx="590" cy="370" rx="161" ry="111" />
    <path class="map-route-line" d="M300 360c106-92 197-115 286-102 90 13 167 50 238 102 48 36 76 79 108 133" />
    <path class="map-route-line map-route-line-alt" d="M185 530c115-57 207-88 299-78 120 13 209 77 321 97" />
    <path class="map-route-highlight" d="" />

    <g class="map-mountain-symbols">
      <use href="#map-mountain-symbol" x="350" y="175" />
      <use href="#map-mountain-symbol" x="405" y="185" />
      <use href="#map-mountain-symbol" x="470" y="205" />
      <use href="#map-mountain-symbol" x="820" y="120" />
      <use href="#map-mountain-symbol" x="910" y="115" />
      <use href="#map-mountain-symbol" x="990" y="245" />
      <use href="#map-mountain-symbol" x="120" y="455" />
      <use href="#map-mountain-symbol" x="235" y="520" />
      <use href="#map-mountain-symbol" x="1010" y="580" />
    </g>
    <g class="map-forest-symbols">
      <use href="#map-forest-symbol" x="290" y="455" />
      <use href="#map-forest-symbol" x="350" y="480" />
      <use href="#map-forest-symbol" x="865" y="540" />
      <use href="#map-forest-symbol" x="970" y="570" />
      <use href="#map-forest-symbol" x="1020" y="450" />
      <use href="#map-forest-symbol" x="865" y="245" />
    </g>

    <g class="map-region-labels">
      <text class="map-region-label" data-map-label="heaven" x="205" y="78" />
      <text class="map-region-label" data-map-label="central" x="475" y="252" />
      <text class="map-region-label" data-map-label="demon" x="130" y="335" />
      <text class="map-region-label" data-map-label="begaritt" x="935" y="105" />
      <text class="map-region-label" data-map-label="millis" x="955" y="440" />
      <text class="map-sea-label" data-map-label="sea" x="590" y="367" />
    </g>

    <g class="map-compass">
      <circle cx="90" cy="665" r="43" />
      <path d="m90 615 10 50-10 50-10-50Z" />
      <path d="m40 665 50-10 50 10-50 10Z" />
      <path d="m90 625 4 40-4 40-4-40Z m-30 40 30-4 30 4-30 4Z" />
      <text x="90" y="606">N</text>
      <text x="145" y="670">E</text>
      <text x="90" y="725">S</text>
      <text x="35" y="670">W</text>
    </g>
    <path class="map-decoration-line" d="M42 48h238m640 0h238M42 712h238m640 0h238" />
  </svg>`;

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function bilingualCount(count) {
  const padded = String(count).padStart(2, '0');
  return {
    zh: messages.map.visited.zh.replace('{count}', padded),
    en: messages.map.visited.en.replace('{count}', padded),
  };
}

function renderSvgBilingual(element, entry) {
  const lang = getLang();
  const alternateLang = lang === 'zh' ? 'en' : 'zh';
  const primary = document.createElementNS(SVG_NS, 'tspan');
  primary.classList.add('map-text-primary');
  primary.setAttribute('lang', lang);
  primary.setAttribute('x', element.getAttribute('x'));
  primary.setAttribute('dy', '0');
  primary.textContent = entry[lang];
  const alternate = document.createElementNS(SVG_NS, 'tspan');
  alternate.classList.add('map-text-secondary');
  alternate.setAttribute('lang', alternateLang);
  alternate.setAttribute('x', element.getAttribute('x'));
  alternate.setAttribute('dy', '1.25em');
  alternate.textContent = entry[alternateLang];
  element.replaceChildren(primary, alternate);
}

export function createMapOverlay(container, {
  onTravel = async () => false,
  onOpenJournal = () => false,
  requestCityMap = async () => false,
} = {}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'map-overlay';
  dialog.setAttribute('aria-labelledby', 'map-title');
  dialog.innerHTML = `
    <div class="map-shell" tabindex="-1">
      <header class="map-header">
        <div class="map-heading">
          <div class="map-heading-mark" aria-hidden="true">✦</div>
          <div>
            <h2 id="map-title"></h2>
            <p class="map-subtitle"></p>
          </div>
        </div>
        <div class="map-count" aria-live="polite"></div>
        <div class="map-toolbar">
          <button type="button" class="map-zoom-out">−</button>
          <button type="button" class="map-zoom-reset">1:1</button>
          <button type="button" class="map-zoom-in">+</button>
          <button type="button" class="map-close"><span aria-hidden="true">×</span></button>
        </div>
      </header>
      <div class="map-layout">
        <div class="map-viewport" tabindex="0">
          <div class="map-stage">
            ${MAP_SVG}
            <div class="map-pins" role="list"></div>
          </div>
        </div>
        <aside class="map-info-card" id="map-info-card" aria-live="polite">
          <div class="map-card-heading"></div>
          <div class="map-card-region"></div>
          <h3 class="map-card-title"></h3>
          <div class="map-card-status"></div>
          <p class="map-card-description"></p>
          <div class="map-card-actions">
            <button type="button" class="map-action map-action-travel"></button>
            <button type="button" class="map-action map-action-track"></button>
            <button type="button" class="map-action map-action-memory"></button>
            <button type="button" class="map-action map-action-city"></button>
          </div>
          <div class="map-action-notice" role="status" aria-live="polite" hidden></div>
          <div class="map-legend">
            <div><i class="map-legend-dot is-visited"></i><span class="map-legend-visited"></span></div>
            <div><i class="map-legend-dot"></i><span class="map-legend-unvisited"></span></div>
          </div>
        </aside>
      </div>
      <footer class="map-footer">
        <span class="map-hint"></span>
        <span class="map-footer-ornament" aria-hidden="true">⌁ ❧ ⌁</span>
      </footer>
    </div>`;

  const shell = dialog.querySelector('.map-shell');
  const viewport = dialog.querySelector('.map-viewport');
  const stage = dialog.querySelector('.map-stage');
  const pinContainer = dialog.querySelector('.map-pins');
  const count = dialog.querySelector('.map-count');
  const cardHeading = dialog.querySelector('.map-card-heading');
  const cardRegion = dialog.querySelector('.map-card-region');
  const cardTitle = dialog.querySelector('.map-card-title');
  const cardStatus = dialog.querySelector('.map-card-status');
  const cardDescription = dialog.querySelector('.map-card-description');
  const routeHighlight = dialog.querySelector('.map-route-highlight');
  const travelButton = dialog.querySelector('.map-action-travel');
  const trackButton = dialog.querySelector('.map-action-track');
  const memoryButton = dialog.querySelector('.map-action-memory');
  const cityButton = dialog.querySelector('.map-action-city');
  const actionNotice = dialog.querySelector('.map-action-notice');
  const closeButton = dialog.querySelector('.map-close');
  const zoomOut = dialog.querySelector('.map-zoom-out');
  const zoomReset = dialog.querySelector('.map-zoom-reset');
  const zoomIn = dialog.querySelector('.map-zoom-in');
  const svgLabels = new Map(
    [...dialog.querySelectorAll('[data-map-label]')].map(element => [element.dataset.mapLabel, element]),
  );
  const pins = new Map();
  const events = new AbortController();
  const { signal } = events;
  let snapshot = load();
  let selectedId = WORLD_STOPS[0]?.id;
  let fitScale = 1;
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let drag = null;
  let resizeObserver;
  let activeNotice = null;
  let noticeTimer = null;

  for (const stop of WORLD_STOPS) {
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'map-pin';
    pin.style.left = `${(stop.world.x / WORLD_MAP_SIZE.width) * 100}%`;
    pin.style.top = `${(stop.world.y / WORLD_MAP_SIZE.height) * 100}%`;
    pin.dataset.stopId = stop.id;
    pin.setAttribute('aria-controls', 'map-info-card');
    pin.setAttribute('aria-pressed', 'false');
    pin.innerHTML = `<span class="map-pin-number">${stop.number}</span><span class="map-pin-dot" aria-hidden="true"></span>`;
    pin.addEventListener('click', () => selectStop(stop.id), { signal });
    pin.addEventListener('focus', () => selectStop(stop.id), { signal });
    pinContainer.append(pin);
    pins.set(stop.id, pin);
  }

  function getScale() {
    return fitScale * zoom;
  }

  function clampPan() {
    const scale = getScale();
    const maxX = Math.max(0, (WORLD_MAP_SIZE.width * scale - viewport.clientWidth) / 2);
    const maxY = Math.max(0, (WORLD_MAP_SIZE.height * scale - viewport.clientHeight) / 2);
    panX = clamp(panX, -maxX, maxX);
    panY = clamp(panY, -maxY, maxY);
  }

  function renderTransform() {
    clampPan();
    stage.style.transform = `translate(calc(-50% + ${panX}px), calc(-50% + ${panY}px)) scale(${getScale()})`;
  }

  function fitMap() {
    const width = viewport.clientWidth || 800;
    const height = viewport.clientHeight || 520;
    fitScale = Math.min(width / WORLD_MAP_SIZE.width, height / WORLD_MAP_SIZE.height) * 0.96;
    zoom = 1;
    panX = 0;
    panY = 0;
    renderTransform();
  }

  function setZoom(nextZoom, cursorX = viewport.clientWidth / 2, cursorY = viewport.clientHeight / 2) {
    const oldScale = getScale();
    zoom = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM);
    const newScale = getScale();
    if (oldScale > 0 && newScale !== oldScale) {
      const centerX = cursorX - viewport.clientWidth / 2;
      const centerY = cursorY - viewport.clientHeight / 2;
      panX = centerX - (centerX - panX) * newScale / oldScale;
      panY = centerY - (centerY - panY) * newScale / oldScale;
    }
    renderTransform();
  }

  function renderLabels() {
    renderBilingual(dialog.querySelector('#map-title'), messages.map.title, '');
    renderBilingual(dialog.querySelector('.map-subtitle'), messages.map.subtitle, '');
    renderBilingual(cardHeading, messages.map.stationCard, '');
    renderBilingual(dialog.querySelector('.map-hint'), messages.map.dragHint, '');
    renderBilingual(dialog.querySelector('.map-legend-visited'), messages.map.visitedPoint, '');
    renderBilingual(dialog.querySelector('.map-legend-unvisited'), messages.map.unvisitedPoint, '');
    renderBilingual(travelButton, messages.map.travelHere, '');
    renderBilingual(trackButton, messages.map.trackRoute, '');
    renderBilingual(memoryButton, messages.map.findMemory, '');
    renderBilingual(cityButton, messages.map.cityMap, '');
    if (activeNotice) renderBilingual(actionNotice, activeNotice, '');
    for (const [button, label] of [
      [zoomOut, messages.map.zoomOut],
      [zoomReset, messages.map.resetZoom],
      [zoomIn, messages.map.zoomIn],
      [closeButton, messages.map.close],
    ]) {
      button.title = t(label);
      button.setAttribute('aria-label', t(label));
    }
    for (const region of Object.keys(WORLD_REGIONS)) {
      renderSvgBilingual(svgLabels.get(region), WORLD_REGIONS[region]);
    }
    renderSvgBilingual(svgLabels.get('sea'), messages.map.ringDragonSea);
  }

  function stationStatus(stop) {
    if (hasForestMemory(stop, snapshot)) return messages.map.memoryLit;
    return stop.isVisited(snapshot) ? messages.map.visitedPoint : messages.map.unvisitedPoint;
  }

  function renderCard(stop, trackedStop) {
    if (!stop) return;
    const visited = stop.isVisited(snapshot);
    const tracked = stop === trackedStop;
    cardStatus.closest('.map-info-card').classList.toggle('is-visited', visited);
    renderBilingual(cardRegion, WORLD_REGIONS[stop.region], '');
    renderBilingual(cardTitle, stop.name, '');
    renderBilingual(cardStatus, stationStatus(stop), '');
    renderBilingual(cardDescription, stop.description, '');
    renderBilingual(travelButton, messages.map.travelHere, '');
    renderBilingual(trackButton, tracked ? messages.map.routeMarked : messages.map.trackRoute, '');
    renderBilingual(memoryButton, messages.map.findMemory, '');
    renderBilingual(cityButton, messages.map.cityMap, '');
    travelButton.title = t(messages.map.travelHere);
    travelButton.setAttribute('aria-label', travelButton.title);
    trackButton.disabled = tracked;
    trackButton.title = t(tracked ? messages.map.routeMarked : messages.map.trackRoute);
    trackButton.setAttribute('aria-label', trackButton.title);
    memoryButton.title = t(messages.map.findMemory);
    memoryButton.setAttribute('aria-label', memoryButton.title);
    cityButton.disabled = stop.id !== 'ars';
    cityButton.title = t(stop.id === 'ars' ? messages.map.cityMap : messages.map.cityMapOnlyArs);
    cityButton.setAttribute('aria-label', cityButton.title);
  }

  function getRoutePath(stop) {
    const origin = WORLD_STOPS[0];
    if (!origin || !stop || origin.id === stop.id) return '';
    const dx = stop.world.x - origin.world.x;
    const dy = stop.world.y - origin.world.y;
    const controlX = origin.world.x + dx * 0.5 - dy * 0.18;
    const controlY = origin.world.y + dy * 0.5 + dx * 0.18;
    return `M ${origin.world.x} ${origin.world.y} Q ${controlX} ${controlY} ${stop.world.x} ${stop.world.y}`;
  }

  function renderProgress(saved) {
    snapshot = saved;
    const progress = getJournalProgress(snapshot);
    renderBilingual(count, bilingualCount(progress.visited.size));
    // A cleared target is null, as is Buena's legacy ID.
    const trackedStop = snapshot.trackedStation && WORLD_STOPS.find(stop =>
      stop.id === snapshot.trackedStation || stop.legacyId === snapshot.trackedStation);
    for (const stop of WORLD_STOPS) {
      const pin = pins.get(stop.id);
      const visited = stop.isVisited(snapshot);
      const selected = stop.id === selectedId;
      pin.classList.toggle('is-visited', visited);
      pin.classList.toggle('is-lit', hasForestMemory(stop, snapshot));
      pin.classList.toggle('is-selected', selected);
      pin.classList.toggle('is-tracked', stop === trackedStop);
      pin.setAttribute('aria-pressed', String(selected));
      pin.setAttribute('aria-label', `${t(stop.name)} · ${t(stationStatus(stop))}`);
      pin.title = t(stop.name);
    }
    routeHighlight.setAttribute('d', getRoutePath(trackedStop));
    routeHighlight.classList.toggle('is-active', Boolean(trackedStop && trackedStop.id !== WORLD_STOPS[0]?.id));
    renderCard(WORLD_STOPS.find(stop => stop.id === selectedId) ?? WORLD_STOPS[0], trackedStop);
  }

  function selectStop(id) {
    if (!pins.has(id)) return;
    if (id !== selectedId) hideNotice();
    selectedId = id;
    renderProgress(snapshot);
  }

  function hideNotice() {
    clearTimeout(noticeTimer);
    actionNotice.classList.remove('is-visible');
    actionNotice.hidden = true;
    activeNotice = null;
  }

  function showNotice(entry) {
    activeNotice = entry;
    renderBilingual(actionNotice, entry, '');
    actionNotice.hidden = false;
    actionNotice.classList.remove('is-visible');
    void actionNotice.offsetWidth;
    actionNotice.classList.add('is-visible');
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(hideNotice, 2400);
  }

  function getSelectedStop() {
    return WORLD_STOPS.find(stop => stop.id === selectedId) ?? WORLD_STOPS[0];
  }

  function handleTrack() {
    const stop = getSelectedStop();
    if (!stop) return;
    renderProgress(trackStation(stop.id));
    showNotice(messages.map.routeNotice);
  }

  async function handleTravel() {
    const stop = getSelectedStop();
    if (!stop) return;
    try {
      if (await onTravel(stop)) close();
      else showNotice(messages.map.notOpen);
    } catch (error) {
      console.error(error);
      showNotice(messages.map.notOpen);
    }
  }

  function handleMemory() {
    const stop = getSelectedStop();
    if (!stop) return;
    if (onOpenJournal(stop) !== false) close();
  }

  async function handleCityMap() {
    const stop = getSelectedStop();
    if (!stop || stop.id !== 'ars') return;
    try {
      if (await requestCityMap(stop.id)) close();
      else showNotice(messages.map.notOpen);
    } catch (error) {
      console.error(error);
      showNotice(messages.map.notOpen);
    }
  }

  function onWheel(event) {
    event.preventDefault();
    const rect = viewport.getBoundingClientRect();
    const cursorX = event.clientX - rect.left;
    const cursorY = event.clientY - rect.top;
    setZoom(zoom * (event.deltaY < 0 ? 1.16 : 1 / 1.16), cursorX, cursorY);
  }

  function onPointerDown(event) {
    if (event.button !== 0 || event.target?.closest?.('button')) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: panX, startY: panY };
    viewport.setPointerCapture(event.pointerId);
    viewport.classList.add('is-dragging');
  }

  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.id) return;
    panX = drag.startX + event.clientX - drag.x;
    panY = drag.startY + event.clientY - drag.y;
    renderTransform();
  }

  function endPointerDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
    viewport.classList.remove('is-dragging');
    drag = null;
  }

  function open() {
    if (dialog.open) return;
    renderLabels();
    renderProgress(load());
    dialog.show();
    fitMap();
    shell.focus({ preventScroll: true });
  }

  function close() {
    hideNotice();
    if (dialog.open) dialog.close();
  }

  zoomOut.addEventListener('click', () => setZoom(zoom / 1.25), { signal });
  zoomReset.addEventListener('click', fitMap, { signal });
  zoomIn.addEventListener('click', () => setZoom(zoom * 1.25), { signal });
  closeButton.addEventListener('click', close, { signal });
  travelButton.addEventListener('click', () => void handleTravel(), { signal });
  trackButton.addEventListener('click', handleTrack, { signal });
  memoryButton.addEventListener('click', handleMemory, { signal });
  cityButton.addEventListener('click', () => void handleCityMap(), { signal });
  viewport.addEventListener('wheel', onWheel, { signal, passive: false });
  viewport.addEventListener('pointerdown', onPointerDown, { signal });
  viewport.addEventListener('pointermove', onPointerMove, { signal });
  viewport.addEventListener('pointerup', endPointerDrag, { signal });
  viewport.addEventListener('pointercancel', endPointerDrag, { signal });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    close();
  }, { signal });
  window.addEventListener('resize', () => {
    if (dialog.open) fitMap();
  }, { signal });
  window.addEventListener('storage', event => {
    if (dialog.open && (event.key === PROGRESS_STORAGE_KEY || event.key === null)) renderProgress(load());
  }, { signal });
  const unsubscribe = onLangChange(() => {
    renderLabels();
    if (dialog.open) renderProgress(snapshot);
  });
  const stopWatching = onProgressChange(saved => {
    if (dialog.open) renderProgress(saved);
  });
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (dialog.open) fitMap();
    });
    resizeObserver.observe(viewport);
  }
  container.appendChild(dialog);

  function dispose() {
    if (dialog.open) close();
    resizeObserver?.disconnect();
    events.abort();
    unsubscribe();
    stopWatching();
    clearTimeout(noticeTimer);
    dialog.remove();
  }

  return { open, close, isOpen: () => dialog.open, toggle: () => dialog.open ? close() : open(), dispose };
}
