import { JOURNAL_STATIONS } from '../data/journalStations.js';
import { JOURNAL_FLAVORS, JOURNAL_OBSERVATIONS } from '../data/journalDetails.js';
import { messages, onLangChange, renderBilingual, t } from '../i18n/index.js';
import { isEditing } from '../systems/input.js';
import { getJournalProgress } from '../systems/journalProgress.js';
import { load, onProgressChange, PROGRESS_STORAGE_KEY } from '../systems/save.js';
import { createJournalEntry } from './journalEntry.js';

const pageSize = 5;
const labels = messages.journal;
const categoryOrder = ['flavors', 'footprints', 'observations'];
const counterIcons = {
  flavors: '<path d="M3 13h26c-1 8-6 12-13 12S4 21 3 13Zm2 4h22M11 27h10M10 10c3-3-3-4 0-7m6 7c4-4-4-5 0-9m6 9c3-3-3-4 0-7"/>',
  footprints: '<g fill="currentColor" stroke="none"><path d="M6 17C4 13 2 6 6 3c4-3 8 3 7 8l-1 5zm1 2 5-1c2 5-4 7-5 1Zm19 5c2-4 4-11 0-14-4-3-8 3-7 8l1 5zm-1 2-5-1c-2 5 4 7 5 1Z"/></g>',
  observations: '<path d="M4 29C12 20 19 11 25 8M9 23C3 7 20 6 28 3c0 13-5 24-19 20Zm4-5 1-6m4 1 1-4m-6 9 8-1"/>',
};

// One transparent tile for both leaves, generated only on the first opening.
function makePaperGrain() {
  const canvas = document.createElement('canvas');
  const size = 384;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'none';
  const grain = ctx.createImageData(size, size);
  for (let i = 0; i < grain.data.length; i += 4) {
    const light = Math.random() > 0.5;
    grain.data[i] = light ? 255 : 98;
    grain.data[i + 1] = light ? 253 : 62;
    grain.data[i + 2] = light ? 226 : 27;
    grain.data[i + 3] = Math.random() * (light ? 54 : 25);
  }
  ctx.putImageData(grain, 0, 0);
  ctx.strokeStyle = 'rgba(109, 62, 17, 0.10)';
  ctx.lineWidth = 0.6;
  for (let i = 0; i < 2100; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.random() * 7 - 3.5, y + Math.random() * 4 - 2);
    ctx.stroke();
  }
  return `url(${canvas.toDataURL()})`;
}

export function createJournalOverlay(container, { onOpenChange, onPageTurn } = {}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'journal-overlay';
  dialog.setAttribute('aria-labelledby', 'journal-title');
  dialog.innerHTML = `
    <div class="journal-book" tabindex="-1" autofocus>
      <div class="journal-spread">
        <header class="journal-header">
          <div class="journal-heading">
            <div class="journal-ribbon" aria-hidden="true">
              <svg viewBox="0 0 48 48" fill="currentColor">
                <circle cx="24" cy="24" r="14" fill="none" stroke="currentColor"/>
                <path d="m24 1 3 19 14-13-11 15 17 2-17 2 11 15-14-12-3 18-3-18L7 41l11-15-17-2 17-2L7 7l14 13Z"/>
                <circle cx="24" cy="24" r="3" fill="#873627"/>
              </svg>
            </div>
            <h2 id="journal-title"></h2>
          </div>
          <div class="journal-stats" aria-live="polite">
            ${Object.entries(counterIcons).map(([name, drawing]) => `
              <div class="journal-stat" data-counter="${name}">
                <span class="journal-label"></span>
                <div><svg viewBox="0 0 32 32" aria-hidden="true">${drawing}</svg><b></b></div>
              </div>`).join('')}
          </div>
        </header>
        <section class="journal-itinerary" aria-labelledby="journal-stops">
          <h3 id="journal-stops"></h3>
          <div class="journal-categories" role="tablist"></div>
          <ol class="journal-list"></ol>
          <div class="journal-pagination">
            <button type="button" class="journal-prev"><svg viewBox="0 0 32 16" aria-hidden="true"><path d="M30 8H2l8-6M2 8l8 6"/></svg></button>
            <span aria-live="polite"></span>
            <button type="button" class="journal-next"><svg viewBox="0 0 32 16" aria-hidden="true"><path d="M2 8h28l-8-6m8 6-8 6"/></svg></button>
          </div>
        </section>
        <article id="journal-entry" class="journal-entry" aria-labelledby="journal-entry-title" aria-live="polite" aria-atomic="true"></article>
      </div>
      <button type="button" class="journal-close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19"/></svg></button>
    </div>`;

  const book = dialog.querySelector('.journal-book');
  const counters = dialog.querySelectorAll('.journal-stat');
  const list = dialog.querySelector('.journal-list');
  const categoryTabs = dialog.querySelector('.journal-categories');
  const pagination = dialog.querySelector('.journal-pagination span');
  const previous = dialog.querySelector('.journal-prev');
  const next = dialog.querySelector('.journal-next');
  const closeButton = dialog.querySelector('.journal-close');
  const entryPage = dialog.querySelector('.journal-entry');
  const entry = createJournalEntry(entryPage, { onTrack: close });
  const events = new AbortController();
  const { signal } = events;
  let page = 0;
  let selected = 0;
  let category = 'footprints';
  let snapshot;
  let turn;

  categoryTabs.innerHTML = categoryOrder.map(name => `
    <button type="button" class="journal-category-tab" data-category="${name}" role="tab" aria-selected="false">
      <span></span>
    </button>`).join('');
  const categoryButtons = categoryOrder.map(name => ({
    name,
    button: categoryTabs.querySelector(`[data-category="${name}"]`),
  }));

  function getItems() {
    if (category === 'flavors') return JOURNAL_FLAVORS;
    if (category === 'observations') return JOURNAL_OBSERVATIONS;
    return JOURNAL_STATIONS;
  }

  function isCollected(item) {
    if (category === 'flavors') return snapshot.flavors.includes(item.id);
    if (category === 'observations') return snapshot.observed.includes(item.id);
    return item.isVisited(snapshot);
  }

  function statusLabel(item) {
    if (category === 'flavors') return isCollected(item) ? labels.flavorCollected : labels.flavorUncollected;
    if (category === 'observations') return isCollected(item) ? labels.observationRecorded : labels.observationUnrecorded;
    return isCollected(item) ? labels.visited : labels.unvisited;
  }

  function getPageCount() {
    return Math.max(1, Math.ceil(getItems().length / pageSize));
  }

  // Reuse the five buttons so language and progress changes preserve keyboard focus.
  const rows = Array.from({ length: pageSize }, (_, index) => {
    const row = document.createElement('li');
    row.innerHTML = `
      <button type="button" class="journal-stop" aria-controls="journal-entry">
        <span class="journal-number"></span>
        <span class="journal-stop-name"></span>
        <span class="journal-stop-status"></span>
      </button>`;
    const button = row.querySelector('button');
    button.addEventListener('click', () => {
      selectRow(index);
      if (window.matchMedia('(max-width: 760px)').matches) entryPage.scrollIntoView({ block: 'nearest' });
    }, { signal });
    list.append(row);
    return {
      row, button,
      number: row.querySelector('.journal-number'),
      name: row.querySelector('.journal-stop-name'),
      status: row.querySelector('.journal-stop-status'),
    };
  });

  function selectRow(index) {
    selected = index;
    const item = getItems()[page * pageSize + selected];
    if (!item) return;
    rows.forEach(({ button }, i) => button.setAttribute('aria-pressed', String(i === selected)));
    entry.render(item, snapshot, category);
  }

  function renderPage() {
    const items = getItems();
    const pageCount = getPageCount();
    if (page >= pageCount) page = pageCount - 1;
    const start = page * pageSize;
    list.start = start + 1;
    rows.forEach(({ row, button, number, name, status }, index) => {
      const item = items[start + index];
      row.hidden = !item;
      if (!item) return;
      const collected = isCollected(item);
      row.classList.toggle('is-visited', collected);
      button.dataset.stopId = item.id;
      number.textContent = category === 'footprints' ? item.number : String(start + index + 1).padStart(2, '0');
      renderBilingual(name, item.name, ' ');
      renderBilingual(status, statusLabel(item), ' ');
    });
    selectRow(selected);
    previous.disabled = page === 0;
    next.disabled = page === pageCount - 1;
    pagination.textContent = `${page + 1} / ${pageCount}`;
  }

  function renderProgress(saved) {
    snapshot = saved;
    const progress = getJournalProgress(snapshot);
    for (const counter of counters) counter.querySelector('b').textContent = progress[counter.dataset.counter];
    renderPage();
  }

  function renderLabels() {
    renderBilingual(dialog.querySelector('#journal-title'), labels.title, '');
    renderBilingual(dialog.querySelector('#journal-stops'), labels.contents);
    for (const counter of counters) {
      renderBilingual(counter.querySelector('.journal-label'), labels[counter.dataset.counter], ' ');
    }
    for (const { name, button } of categoryButtons) {
      renderBilingual(button.querySelector('span'), labels.categories[name], '');
      button.setAttribute('aria-selected', String(category === name));
      button.setAttribute('aria-label', t(labels.categories[name]));
      button.title = t(labels.categories[name]);
    }
    for (const [button, label] of [[previous, labels.previous], [next, labels.next], [closeButton, labels.close]]) {
      button.title = t(label);
      button.setAttribute('aria-label', t(label));
    }
  }

  function turnPage(direction) {
    if (page + direction < 0 || page + direction >= getPageCount()) return;
    page += direction;
    selected = 0;
    renderPage();
    onPageTurn?.(direction);
    if (list.contains(document.activeElement)) rows[0].button.focus({ preventScroll: true });
    turn?.cancel();
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      turn = list.animate([
        { transform: `perspective(850px) rotateY(${direction * -48}deg)`, opacity: 0.2, filter: 'brightness(0.8)' },
        { transform: 'perspective(850px) rotateY(0deg)', opacity: 1, filter: 'brightness(1)' },
      ], { duration: 250, easing: 'ease-out' });
    }
  }

  function selectCategory(next) {
    if (!categoryOrder.includes(next) || category === next) return;
    category = next;
    page = 0;
    selected = 0;
    renderLabels();
    renderPage();
  }

  function onPageKey(event) {
    if (!dialog.open || event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    if (container.classList.contains('is-clean-view')) return;
    if (isEditing(event.target)) return;
    const backward = event.code === 'ArrowLeft' || event.code === 'PageUp';
    const forward = event.code === 'ArrowRight' || event.code === 'PageDown';
    if (!backward && !forward && event.code !== 'ArrowUp' && event.code !== 'ArrowDown') return;
    event.preventDefault();
    if (event.repeat) return;
    if (backward || forward) return turnPage(backward ? -1 : 1);
    const index = selected + (event.code === 'ArrowUp' ? -1 : 1);
    if (rows[index] && !rows[index].row.hidden) selectRow(index);
    rows[selected].button.focus();
  }

  function showBook() {
    if (!book.style.getPropertyValue('--paper-grain')) book.style.setProperty('--paper-grain', makePaperGrain());
    renderLabels();
    renderProgress(load());
    if (!dialog.open) {
      dialog.show();
      onOpenChange?.(true);
    }
  }

  function open() {
    if (!dialog.open) showBook();
  }

  function openStation(stationId) {
    const index = JOURNAL_STATIONS.findIndex(stop => stop.id === stationId || stop.legacyId === stationId);
    if (index < 0) return false;
    category = 'footprints';
    page = Math.floor(index / pageSize);
    selected = index % pageSize;
    showBook();
    rows[selected]?.button.focus({ preventScroll: true });
    return true;
  }

  function close() {
    if (!dialog.open) return;
    turn?.cancel();
    dialog.close();
    onOpenChange?.(false);
  }

  previous.addEventListener('click', () => turnPage(-1), { signal });
  next.addEventListener('click', () => turnPage(1), { signal });
  for (const { name, button } of categoryButtons) {
    button.addEventListener('click', () => selectCategory(name), { signal });
  }
  closeButton.addEventListener('click', close, { signal });
  window.addEventListener('keydown', onPageKey, { signal });
  window.addEventListener('storage', event => {
    if (dialog.open && (event.key === PROGRESS_STORAGE_KEY || event.key === null)) renderProgress(load());
  }, { signal });
  const unsubscribe = onLangChange(() => {
    if (dialog.open) {
      renderLabels();
      renderPage();
    }
  });
  const stopWatching = onProgressChange(snapshot => {
    if (dialog.open) renderProgress(snapshot);
  });
  container.appendChild(dialog);

  function dispose() {
    if (dialog.open) close();
    events.abort();
    unsubscribe();
    stopWatching();
    entry.dispose();
    dialog.remove();
  }

  return { open, openStation, close, isOpen: () => dialog.open, toggle: () => dialog.open ? close() : open(), dispose };
}
