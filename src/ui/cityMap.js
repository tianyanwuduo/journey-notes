import { getLang, messages, onLangChange, renderBilingual, t } from '../i18n/index.js';
import { clearTrackedTarget, trackCityLandmark } from '../systems/journalProgress.js';
import { load, onProgressChange, PROGRESS_STORAGE_KEY } from '../systems/save.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const CITY_MAP_SIZE = Object.freeze({ width: 1100, height: 800 });
export const CITY_CENTER = Object.freeze({ x: 550, y: 400 });
const MIN_ZOOM = 0.6;
const MAX_ZOOM = 2.5;
const CITY_MARK_KEY = 'trackedCityLandmark';

const CITY_RINGS = Object.freeze([
  { id: 'royal', radius: 92, name: { zh: '王城区', en: 'Royal District' } },
  { id: 'noble', radius: 166, name: { zh: '贵族区', en: 'Noble District' } },
  { id: 'market', radius: 238, name: { zh: '商业区', en: 'Merchant District' } },
  { id: 'common', radius: 312, name: { zh: '平民区', en: 'Commoners’ District' } },
  { id: 'outer', radius: 376, name: { zh: '外环', en: 'Outer Ring' } },
]);

const CITY_FILTERS = Object.freeze(['all', 'market', 'workshop']);

export const CITY_LANDMARKS = Object.freeze([
  {
    id: 'silver-palace',
    category: 'royal',
    type: 'palace',
    position: { x: 550, y: 350 },
    name: { zh: '白银宫', en: 'Silver Palace' },
    description: {
      zh: '银白色尖顶立在王城区的中心，晨光会沿着宫墙一寸寸亮起来。',
      en: 'Silver spires rise at the heart of the Royal District, catching the morning light along the palace walls.',
    },
  },
  {
    id: 'guiba-market',
    category: 'market',
    type: 'market',
    position: { x: 690, y: 420 },
    name: { zh: '桂把集（集市）', en: 'Guiba Market' },
    description: {
      zh: '拱廊和布棚围成的集市，香料、纸张与远方商队的货物在这里交汇。',
      en: 'A market of arcades and bright awnings where spices, paper, and caravan goods meet.',
    },
  },
  {
    id: 'fragrant-flower-market',
    category: 'market',
    type: 'market',
    position: { x: 385, y: 430 },
    name: { zh: '香花集', en: 'Fragrant Flower Market' },
    description: {
      zh: '南侧街角常年摆满鲜花和香草，风把花香送到穿过城门的每一辆车上。',
      en: 'Flowers and herbs fill the southern stalls, sending their fragrance toward every coach at the gates.',
    },
  },
  {
    id: 'north-gate-tavern',
    category: 'common',
    type: 'tavern',
    position: { x: 550, y: 104 },
    name: { zh: '北门酒馆', en: 'North Gate Tavern' },
    description: {
      zh: '北门附近最早亮灯的酒馆，旅人能在这里听见雪原与王都之间的消息。',
      en: 'The first tavern to light its lamps by the North Gate, full of news from the roads beyond the capital.',
    },
  },
  {
    id: 'training-grounds',
    category: 'noble',
    type: 'training',
    position: { x: 704, y: 285 },
    name: { zh: '练兵场', en: 'Training Grounds' },
    description: {
      zh: '旗帜在高墙间猎猎作响，清晨的木剑声会沿着放射大道传到内城。',
      en: 'Banners snap above the high walls while wooden swords ring down the radial avenues at dawn.',
    },
  },
  {
    id: 'grand-arena',
    category: 'outer',
    type: 'arena',
    position: { x: 790, y: 565 },
    name: { zh: '大竞技场', en: 'Grand Arena' },
    description: {
      zh: '外环最大的圆形建筑，观光者可以从看台上俯瞰整座同心城。',
      en: 'The largest round building in the Outer Ring, with stands looking across the whole concentric city.',
    },
  },
  {
    id: 'south-gate',
    category: 'outer',
    type: 'gate',
    position: { x: 550, y: 748 },
    name: { zh: '南门', en: 'South Gate' },
    description: {
      zh: '通往南方大道的厚重城门，也是远行者第一次看见亚尔斯灯火的地方。',
      en: 'The heavy gate to the southern road, where travelers first see the lamps of Ars.',
    },
  },
  {
    id: 'craftsmen-street',
    category: 'outer',
    type: 'workshop',
    position: { x: 290, y: 548 },
    name: { zh: '工坊街', en: 'Craftsmen Street' },
    description: {
      zh: '铁匠、木匠和制皮匠的招牌沿街相连，整条街都带着木屑与金属的气味。',
      en: 'Signs for smiths, carpenters, and leatherworkers line a street scented with sawdust and warm metal.',
    },
  },
]);

const CITY_GATE_POSITIONS = Object.freeze([
  { id: 'north', x: CITY_CENTER.x, y: CITY_CENTER.y - 376 },
  { id: 'east', x: CITY_CENTER.x + 376, y: CITY_CENTER.y },
  { id: 'south', x: CITY_CENTER.x, y: CITY_CENTER.y + 376 },
  { id: 'west', x: CITY_CENTER.x - 376, y: CITY_CENTER.y },
]);

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function radialRoad(angle) {
  const radians = angle * Math.PI / 180;
  const x = CITY_CENTER.x + Math.cos(radians) * 382;
  const y = CITY_CENTER.y + Math.sin(radians) * 382;
  return `<path class="city-road city-road-radial" d="M ${CITY_CENTER.x} ${CITY_CENTER.y} L ${x.toFixed(1)} ${y.toFixed(1)}" />`;
}

function gateArt() {
  return CITY_GATE_POSITIONS.map(({ x, y }) => `
    <g class="city-gate" transform="translate(${x} ${y})">
      <path d="M-17 0h34M-12 -8v16M12 -8v16" />
      <circle cx="0" cy="0" r="5" />
    </g>`).join('');
}

const CITY_ART = `
  <svg class="city-map-art" viewBox="0 0 ${CITY_MAP_SIZE.width} ${CITY_MAP_SIZE.height}"
    role="img" aria-hidden="true" focusable="false">
    <defs>
      <pattern id="city-map-stone" width="34" height="18" patternUnits="userSpaceOnUse">
        <path d="M0 1h34M0 9h18m5 0h11M0 17h34" fill="none" stroke="#8c6b4c" stroke-width="1" opacity=".25" />
      </pattern>
      <pattern id="city-map-water" width="54" height="24" patternUnits="userSpaceOnUse">
        <path d="M0 8c8-5 16 5 27 0s19 5 27 0M0 20c8-5 16 5 27 0s19 5 27 0" fill="none" stroke="#4f898a" stroke-width="2" />
      </pattern>
    </defs>
    <rect class="city-map-ground" width="${CITY_MAP_SIZE.width}" height="${CITY_MAP_SIZE.height}" />
    <circle class="city-moat" cx="${CITY_CENTER.x}" cy="${CITY_CENTER.y}" r="397" />
    <circle class="city-moat-pattern" cx="${CITY_CENTER.x}" cy="${CITY_CENTER.y}" r="397" />
    ${CITY_RINGS.map(ring => `<circle class="city-district city-district-${ring.id}" cx="${CITY_CENTER.x}" cy="${CITY_CENTER.y}" r="${ring.radius}" />`).join('')}
    <g class="city-roads">
      ${CITY_RINGS.map(ring => `<circle class="city-road city-road-ring city-road-ring-${ring.id}" cx="${CITY_CENTER.x}" cy="${CITY_CENTER.y}" r="${ring.radius}" />`).join('')}
      ${[0, 45, 90, 135, 180, 225, 270, 315].map(radialRoad).join('')}
      <path class="city-road city-road-main" d="M ${CITY_CENTER.x} 24 V ${CITY_CENTER.y} H 926 M ${CITY_CENTER.x} ${CITY_CENTER.y} V 776" />
    </g>
    <g class="city-walls">
      ${CITY_RINGS.map(ring => `<circle class="city-wall city-wall-${ring.id}" cx="${CITY_CENTER.x}" cy="${CITY_CENTER.y}" r="${ring.radius}" />`).join('')}
      <circle class="city-wall city-wall-moat" cx="${CITY_CENTER.x}" cy="${CITY_CENTER.y}" r="397" />
    </g>
    <g class="city-gates">${gateArt()}</g>
    <g class="city-ring-labels">
      <text class="city-ring-label" data-city-ring-label="royal" x="550" y="330" />
      <text class="city-ring-label" data-city-ring-label="noble" x="550" y="255" />
      <text class="city-ring-label" data-city-ring-label="market" x="550" y="183" />
      <text class="city-ring-label" data-city-ring-label="common" x="550" y="110" />
      <text class="city-ring-label" data-city-ring-label="outer" x="550" y="40" />
    </g>
    <g class="city-map-compass" transform="translate(76 724)">
      <circle r="30" />
      <path d="M0-25 6 0 0 25-6 0Z" />
      <path d="M-25 0 0-6 25 0 0 6Z" />
      <text x="0" y="-34">N</text>
    </g>
  </svg>`;

// Map the playable section of the schematic using its two real landmarks.
// World +Z points south; the SVG arrow points north at zero degrees.
function projectPlayer({ position, yaw }, { palace, arena }) {
  const origin = CITY_LANDMARKS.find(entry => entry.id === 'silver-palace').position;
  const destination = CITY_LANDMARKS.find(entry => entry.id === 'grand-arena').position;
  const scaleX = (destination.x - origin.x) / (arena.x - palace.x);
  const scaleY = (destination.y - origin.y) / (arena.z - palace.z);
  return {
    x: origin.x + (position.x - palace.x) * scaleX,
    y: origin.y + (position.z - palace.z) * scaleY,
    yaw: Math.atan2(Math.sin(yaw) * scaleX, -Math.cos(yaw) * scaleY),
  };
}

function renderSvgBilingual(element, entry) {
  if (!element || !entry) return;
  const lang = getLang();
  const alternateLang = lang === 'zh' ? 'en' : 'zh';
  const primary = document.createElementNS(SVG_NS, 'tspan');
  primary.classList.add('city-text-primary');
  primary.setAttribute('lang', lang);
  primary.setAttribute('x', element.getAttribute('x'));
  primary.textContent = entry[lang];
  const alternate = document.createElementNS(SVG_NS, 'tspan');
  alternate.classList.add('city-text-secondary');
  alternate.setAttribute('lang', alternateLang);
  alternate.setAttribute('x', element.getAttribute('x'));
  alternate.setAttribute('dy', '1.22em');
  alternate.textContent = entry[alternateLang];
  element.replaceChildren(primary, alternate);
}

export function createCityMap(container, { onBack = () => false, player } = {}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'city-map-overlay';
  dialog.setAttribute('aria-labelledby', 'city-map-title');
  dialog.innerHTML = `
    <div class="city-map-shell" tabindex="-1">
      <header class="city-map-header">
        <div class="city-map-heading">
          <div class="city-map-heading-mark" aria-hidden="true">✦</div>
          <div>
            <h2 id="city-map-title"></h2>
            <p class="city-map-subtitle"></p>
          </div>
        </div>
        <div class="city-map-toolbar">
          <button type="button" class="city-map-zoom-out">−</button>
          <button type="button" class="city-map-zoom-reset">1:1</button>
          <button type="button" class="city-map-zoom-in">+</button>
          <button type="button" class="city-map-center-player"></button>
          <button type="button" class="city-map-close"><span aria-hidden="true">×</span></button>
        </div>
      </header>
      <div class="city-map-layout">
        <section class="city-map-panel" data-city-map-area>
          <div class="city-map-filters" role="tablist"></div>
          <div class="city-map-viewport" tabindex="0">
            <div class="city-map-stage">
              ${CITY_ART}
              <div class="city-map-pins" role="list"></div>
              <svg class="city-player-layer" viewBox="0 0 ${CITY_MAP_SIZE.width} ${CITY_MAP_SIZE.height}" aria-hidden="true">
                <g class="city-player-marker" data-city-player-marker>
                  <circle class="city-player-halo" r="25" />
                  <path class="city-player-arrow" d="M0-25 11 9 0 4-11 9Z" />
                  <circle class="city-player-dot" r="6" />
                </g>
              </svg>
            </div>
          </div>
        </section>
        <aside class="city-map-card" id="city-map-card" aria-live="polite">
          <div class="city-map-card-heading"></div>
          <h3 class="city-map-card-title"></h3>
          <div class="city-map-card-district"></div>
          <p class="city-map-card-description"></p>
          <div class="city-map-card-navigation">
            <button type="button" class="city-map-previous"></button>
            <button type="button" class="city-map-next"></button>
          </div>
          <button type="button" class="city-map-mark-button"></button>
          <div class="city-map-legend">
            <div><i class="city-map-legend-player"></i><span class="city-map-legend-current"></span></div>
            <div><i class="city-map-legend-marked">◆</i><span class="city-map-legend-marked-label"></span></div>
          </div>
        </aside>
      </div>
      <footer class="city-map-footer">
        <button type="button" class="city-map-back"></button>
        <span class="city-map-hint"></span>
        <span class="city-map-footer-ornament" aria-hidden="true">⌁ ❧ ⌁</span>
      </footer>
    </div>`;

  const shell = dialog.querySelector('.city-map-shell');
  const viewport = dialog.querySelector('.city-map-viewport');
  const stage = dialog.querySelector('.city-map-stage');
  const pinContainer = dialog.querySelector('.city-map-pins');
  const filters = dialog.querySelector('.city-map-filters');
  const title = dialog.querySelector('#city-map-title');
  const subtitle = dialog.querySelector('.city-map-subtitle');
  const cardHeading = dialog.querySelector('.city-map-card-heading');
  const cardTitle = dialog.querySelector('.city-map-card-title');
  const cardDistrict = dialog.querySelector('.city-map-card-district');
  const cardDescription = dialog.querySelector('.city-map-card-description');
  const previousButton = dialog.querySelector('.city-map-previous');
  const nextButton = dialog.querySelector('.city-map-next');
  const markButton = dialog.querySelector('.city-map-mark-button');
  const legendCurrent = dialog.querySelector('.city-map-legend-current');
  const legendMarked = dialog.querySelector('.city-map-legend-marked-label');
  const hint = dialog.querySelector('.city-map-hint');
  const backButton = dialog.querySelector('.city-map-back');
  const closeButton = dialog.querySelector('.city-map-close');
  const zoomOut = dialog.querySelector('.city-map-zoom-out');
  const zoomReset = dialog.querySelector('.city-map-zoom-reset');
  const zoomIn = dialog.querySelector('.city-map-zoom-in');
  const centerPlayerButton = dialog.querySelector('.city-map-center-player');
  const mapArea = dialog.querySelector('[data-city-map-area]');
  const playerMarker = dialog.querySelector('[data-city-player-marker]');
  const ringLabels = new Map(
    [...dialog.querySelectorAll('[data-city-ring-label]')].map(element => [element.dataset.cityRingLabel, element]),
  );
  const pins = new Map();
  const filterButtons = new Map();
  const events = new AbortController();
  const { signal } = events;
  let snapshot = load();
  let selectedId = CITY_LANDMARKS[0]?.id;
  let activeFilter = 'all';
  let fitScale = 1;
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let drag = null;
  let resizeObserver;
  let currentPlayer = { x: 550, y: 748, yaw: 0, ...player };

  for (const filter of CITY_FILTERS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'city-map-filter';
    button.dataset.filter = filter;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-selected', String(filter === activeFilter));
    const label = document.createElement('span');
    label.className = 'city-map-filter-label';
    button.append(label);
    button.addEventListener('click', () => setFilter(filter), { signal });
    filters.append(button);
    filterButtons.set(filter, { button, label });
  }

  for (const landmark of CITY_LANDMARKS) {
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'city-map-pin';
    pin.style.left = `${(landmark.position.x / CITY_MAP_SIZE.width) * 100}%`;
    pin.style.top = `${(landmark.position.y / CITY_MAP_SIZE.height) * 100}%`;
    pin.dataset.landmarkId = landmark.id;
    pin.setAttribute('role', 'listitem');
    pin.setAttribute('aria-controls', 'city-map-card');
    pin.setAttribute('aria-pressed', 'false');
    pin.innerHTML = '<span class="city-map-pin-symbol" aria-hidden="true">◆</span><span class="city-map-pin-label"></span>';
    pin.addEventListener('click', () => selectLandmark(landmark.id), { signal });
    pin.addEventListener('focus', () => selectLandmark(landmark.id), { signal });
    pinContainer.append(pin);
    pins.set(landmark.id, pin);
  }

  function getScale() {
    return fitScale * zoom;
  }

  function clampPan() {
    const scale = getScale();
    const maxX = Math.max(0, (CITY_MAP_SIZE.width * scale - viewport.clientWidth) / 2);
    const maxY = Math.max(0, (CITY_MAP_SIZE.height * scale - viewport.clientHeight) / 2);
    panX = clamp(panX, -maxX, maxX);
    panY = clamp(panY, -maxY, maxY);
  }

  function renderTransform() {
    clampPan();
    stage.style.transform = `translate(calc(-50% + ${panX}px), calc(-50% + ${panY}px)) scale(${getScale()})`;
  }

  function fitMap() {
    const width = viewport.clientWidth || 760;
    const height = viewport.clientHeight || 500;
    fitScale = Math.min(width / CITY_MAP_SIZE.width, height / CITY_MAP_SIZE.height) * 0.96;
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
    renderBilingual(title, messages.cityMap.title, '');
    renderBilingual(subtitle, messages.cityMap.subtitle, '');
    renderBilingual(cardHeading, messages.cityMap.landmarkCard, '');
    renderBilingual(legendCurrent, messages.cityMap.currentPosition, '');
    renderBilingual(legendMarked, messages.cityMap.markedLegend, '');
    renderBilingual(hint, messages.cityMap.dragHint, '');
    renderBilingual(backButton, messages.cityMap.backToWorld, '');
    mapArea.setAttribute('aria-label', t(messages.cityMap.mapArea));
    renderBilingual(previousButton, messages.cityMap.previousLandmark, '');
    renderBilingual(nextButton, messages.cityMap.nextLandmark, '');
    renderBilingual(centerPlayerButton, messages.cityMap.centerOnPlayer, '');
    centerPlayerButton.title = t(messages.cityMap.centerOnPlayer);
    centerPlayerButton.setAttribute('aria-label', centerPlayerButton.title);
    for (const landmark of CITY_LANDMARKS) {
      renderBilingual(pins.get(landmark.id).querySelector('.city-map-pin-label'), landmark.name, '');
    }
    for (const [filter, { label, button }] of filterButtons) {
      renderBilingual(label, messages.cityMap.filters[filter], '');
      button.setAttribute('aria-label', t(messages.cityMap.filters[filter]));
    }
    for (const ring of CITY_RINGS) renderSvgBilingual(ringLabels.get(ring.id), ring.name);
    for (const [button, label] of [
      [zoomOut, messages.cityMap.zoomOut],
      [zoomReset, messages.cityMap.resetZoom],
      [zoomIn, messages.cityMap.zoomIn],
      [closeButton, messages.cityMap.close],
    ]) {
      button.title = t(label);
      button.setAttribute('aria-label', button.title);
    }
    renderCard(CITY_LANDMARKS.find(landmark => landmark.id === selectedId));
  }

  function renderPlayer() {
    centerPlayerButton.disabled = !currentPlayer;
    playerMarker.style.display = currentPlayer ? '' : 'none';
    legendCurrent.parentElement.hidden = !currentPlayer;
    if (!currentPlayer) return;
    const { x, y, yaw } = currentPlayer;
    const degrees = yaw * 180 / Math.PI;
    playerMarker.setAttribute('transform', `translate(${x} ${y}) rotate(${degrees})`);
  }

  function isVisible(landmark) {
    return activeFilter === 'all' || landmark.type === activeFilter;
  }

  function getVisibleLandmarks() {
    return CITY_LANDMARKS.filter(isVisible);
  }

  function renderCard(landmark) {
    if (!landmark) return;
    const ring = CITY_RINGS.find(entry => entry.id === landmark.category);
    const marked = snapshot[CITY_MARK_KEY] === landmark.id;
    renderBilingual(cardTitle, landmark.name, '');
    renderBilingual(cardDistrict, ring?.name ?? CITY_RINGS[0].name, '');
    renderBilingual(cardDescription, landmark.description, '');
    renderBilingual(markButton, marked ? messages.cityMap.unmark : messages.cityMap.mark, '');
    markButton.classList.toggle('is-marked', marked);
    markButton.title = t(marked ? messages.cityMap.unmark : messages.cityMap.mark);
    markButton.setAttribute('aria-label', markButton.title);
    cardTitle.classList.toggle('is-marked', marked);
  }

  function renderProgress(saved) {
    snapshot = saved;
    for (const landmark of CITY_LANDMARKS) {
      const pin = pins.get(landmark.id);
      const selected = landmark.id === selectedId;
      const marked = snapshot[CITY_MARK_KEY] === landmark.id;
      pin.hidden = !isVisible(landmark);
      pin.classList.toggle('is-selected', selected);
      pin.classList.toggle('is-marked', marked);
      pin.setAttribute('aria-pressed', String(selected));
      pin.setAttribute('aria-label', `${t(landmark.name)} · ${t(CITY_RINGS.find(ring => ring.id === landmark.category)?.name ?? CITY_RINGS[0].name)}`);
      pin.title = t(landmark.name);
    }
    renderCard(CITY_LANDMARKS.find(landmark => landmark.id === selectedId));
  }

  function selectLandmark(id) {
    const landmark = CITY_LANDMARKS.find(entry => entry.id === id);
    if (!landmark || !isVisible(landmark)) return;
    selectedId = id;
    renderProgress(snapshot);
  }

  function setFilter(filter) {
    if (!CITY_FILTERS.includes(filter)) return;
    activeFilter = filter;
    for (const [id, { button }] of filterButtons) button.setAttribute('aria-selected', String(id === activeFilter));
    const selected = CITY_LANDMARKS.find(landmark => landmark.id === selectedId);
    if (!selected || !isVisible(selected)) {
      selectedId = CITY_LANDMARKS.find(isVisible)?.id ?? CITY_LANDMARKS[0]?.id;
    }
    renderProgress(snapshot);
  }

  function cycleLandmark(direction) {
    const visibleLandmarks = getVisibleLandmarks();
    if (!visibleLandmarks.length) return;
    const currentIndex = visibleLandmarks.findIndex(landmark => landmark.id === selectedId);
    const start = currentIndex < 0 ? 0 : currentIndex;
    const nextIndex = (start + direction + visibleLandmarks.length) % visibleLandmarks.length;
    selectedId = visibleLandmarks[nextIndex].id;
    renderProgress(snapshot);
  }

  function centerOnPlayer() {
    const scale = getScale();
    panX = -(currentPlayer.x - CITY_CENTER.x) * scale;
    panY = -(currentPlayer.y - CITY_CENTER.y) * scale;
    renderTransform();
  }

  function handleMark() {
    const landmark = CITY_LANDMARKS.find(entry => entry.id === selectedId);
    if (!landmark) return;
    const next = snapshot[CITY_MARK_KEY] === landmark.id ? null : landmark.id;
    snapshot = next ? trackCityLandmark(next) : clearTrackedTarget();
    renderProgress(snapshot);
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
    renderPlayer();
    renderProgress(load());
    dialog.show();
    fitMap();
    shell.focus({ preventScroll: true });
  }

  function close(reason = 'close') {
    if (!dialog.open) return;
    dialog.close();
    if (reason === 'escape') void onBack();
  }

  function setPlayerPosition(nextPosition = {}, anchors) {
    if (!nextPosition) currentPlayer = null;
    else if (anchors) currentPlayer = projectPlayer(nextPosition, anchors);
    else currentPlayer = { ...currentPlayer, ...nextPosition };
    renderPlayer();
  }

  zoomOut.addEventListener('click', () => setZoom(zoom / 1.25), { signal });
  zoomReset.addEventListener('click', fitMap, { signal });
  zoomIn.addEventListener('click', () => setZoom(zoom * 1.25), { signal });
  centerPlayerButton.addEventListener('click', centerOnPlayer, { signal });
  closeButton.addEventListener('click', close, { signal });
  previousButton.addEventListener('click', () => cycleLandmark(-1), { signal });
  nextButton.addEventListener('click', () => cycleLandmark(1), { signal });
  markButton.addEventListener('click', handleMark, { signal });
  backButton.addEventListener('click', () => {
    close();
    void onBack();
  }, { signal });
  viewport.addEventListener('wheel', onWheel, { signal, passive: false });
  viewport.addEventListener('pointerdown', onPointerDown, { signal });
  viewport.addEventListener('pointermove', onPointerMove, { signal });
  viewport.addEventListener('pointerup', endPointerDrag, { signal });
  viewport.addEventListener('pointercancel', endPointerDrag, { signal });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    close('escape');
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
    dialog.remove();
  }

  return {
    open,
    close,
    isOpen: () => dialog.open,
    toggle: () => dialog.open ? close() : open(),
    setPlayerPosition,
    dispose,
  };
}
