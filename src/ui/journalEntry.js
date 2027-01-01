import {
  getCharacterNote,
  getJournalStation,
  getStationSummary,
  isCharacterUnlocked,
  JOURNAL_CHARACTERS,
} from '../data/journalDetails.js';
import { WORLD_REGIONS } from '../data/worldStops.js';
import { FOREST_MEMORY, hasForestMemory } from '../data/forestMemory.js';
import { messages, renderBilingual, t } from '../i18n/index.js';
import { trackJournalTable } from '../systems/journalProgress.js';

/** Right-page renderer. Selecting an entry previews it without recording a visit. */
export function createJournalEntry(container, { onTrack } = {}) {
  container.innerHTML = `
    <div class="journal-entry-meta">
      <span class="journal-region"></span>
      <span class="journal-visit"></span>
    </div>
    <div class="journal-landscape" aria-hidden="true"></div>
    <h3 id="journal-entry-title"></h3>
    <p class="journal-entry-summary"></p>
    <section class="journal-detail-block journal-memory" hidden>
      <h4></h4>
      <p></p>
    </section>
    <section class="journal-character-section" aria-labelledby="journal-character-heading">
      <h4 id="journal-character-heading" class="journal-section-heading"></h4>
      <div class="journal-character-tabs" role="tablist"></div>
      <div id="journal-character-note" class="journal-character-note">
        <strong class="journal-character-note-name"></strong>
        <p></p>
      </div>
    </section>
    <section class="journal-detail-flavor" hidden>
      <div class="journal-detail-block">
        <h4 class="journal-detail-anecdote-heading"></h4>
        <p class="journal-detail-anecdote"></p>
      </div>
      <div class="journal-detail-block journal-recipe-block">
        <h4 class="journal-detail-recipe-heading"></h4>
        <ol class="journal-recipe"></ol>
      </div>
      <div class="journal-taste-row">
        <div class="journal-detail-block">
          <h4 class="journal-detail-taste-heading"></h4>
          <p class="journal-detail-taste-place"></p>
        </div>
        <button type="button" class="journal-mark-table"></button>
      </div>
    </section>
    <section class="journal-detail-observation" hidden>
      <div class="journal-detail-block">
        <h4 class="journal-detail-location-heading"></h4>
        <p class="journal-detail-location"></p>
      </div>
      <div class="journal-detail-block">
        <h4 class="journal-detail-note-heading"></h4>
        <p class="journal-detail-note"></p>
      </div>
    </section>
    <div class="journal-flourish" aria-hidden="true"></div>`;

  const region = container.querySelector('.journal-region');
  const visit = container.querySelector('.journal-visit');
  const title = container.querySelector('h3');
  const summary = container.querySelector('.journal-entry-summary');
  const memory = container.querySelector('.journal-memory');
  const characterHeading = container.querySelector('#journal-character-heading');
  const characterTabs = container.querySelector('.journal-character-tabs');
  const characterNoteName = container.querySelector('.journal-character-note-name');
  const characterNote = container.querySelector('.journal-character-note p');
  const flavorSection = container.querySelector('.journal-detail-flavor');
  const flavorAnecdoteHeading = container.querySelector('.journal-detail-anecdote-heading');
  const flavorAnecdote = container.querySelector('.journal-detail-anecdote');
  const recipeHeading = container.querySelector('.journal-detail-recipe-heading');
  const recipeList = container.querySelector('.journal-recipe');
  const tasteHeading = container.querySelector('.journal-detail-taste-heading');
  const tastePlace = container.querySelector('.journal-detail-taste-place');
  const markTable = container.querySelector('.journal-mark-table');
  const observationSection = container.querySelector('.journal-detail-observation');
  const locationHeading = container.querySelector('.journal-detail-location-heading');
  const location = container.querySelector('.journal-detail-location');
  const noteHeading = container.querySelector('.journal-detail-note-heading');
  const note = container.querySelector('.journal-detail-note');
  const events = new AbortController();
  const { signal } = events;
  let activeCharacter = JOURNAL_CHARACTERS[0].id;
  let currentStation = null;
  let currentSnapshot = null;
  let currentTable = null;

  characterTabs.innerHTML = JOURNAL_CHARACTERS.map(character => `
    <button type="button" class="journal-character-tab" data-character="${character.id}"
      role="tab" aria-controls="journal-character-note" aria-selected="false">
      <span class="journal-character-title"></span>
      <small class="journal-character-owner"></small>
    </button>`).join('');

  const tabs = JOURNAL_CHARACTERS.map(character => ({
    character,
    button: characterTabs.querySelector(`[data-character="${character.id}"]`),
  }));

  function renderCharacter(station, snapshot) {
    const selected = JOURNAL_CHARACTERS.find(character => character.id === activeCharacter)
      ?? JOURNAL_CHARACTERS[0];
    characterHeading.textContent = '';
    renderBilingual(characterHeading, messages.journal.perspective, '');
    for (const { character, button } of tabs) {
      const unlocked = isCharacterUnlocked(character, station, snapshot);
      button.dataset.unlocked = String(unlocked);
      button.setAttribute('aria-selected', String(character.id === selected.id));
      button.setAttribute('aria-label', `${t(character.title)} · ${t(character.owner)}${unlocked ? '' : ` · ${t(messages.journal.locked)}`}`);
      button.title = button.getAttribute('aria-label');
      renderBilingual(button.querySelector('.journal-character-title'), character.title, '');
      renderBilingual(button.querySelector('.journal-character-owner'), character.owner, '');
    }
    const unlocked = isCharacterUnlocked(selected, station, snapshot);
    renderBilingual(characterNoteName, selected.owner, '');
    renderBilingual(characterNote, unlocked ? getCharacterNote(selected, station) : messages.journal.locked);
    characterNote.closest('.journal-character-note').dataset.character = selected.id;
  }

  function renderRecipe(recipe) {
    recipeList.replaceChildren();
    for (const step of recipe) {
      const item = document.createElement('li');
      renderBilingual(item, step, '');
      recipeList.append(item);
    }
  }

  function renderFlavorDetail(flavor, snapshot) {
    currentTable = flavor.trackTarget;
    const marked = snapshot.trackedTarget === flavor.trackTarget;
    const locked = flavor.requiresTaste && !snapshot.flavors.includes(flavor.id);
    renderBilingual(flavorAnecdoteHeading, messages.journal.anecdote, '');
    renderBilingual(flavorAnecdote, locked ? messages.journal.tasteToUnlock : flavor.anecdote, '');
    renderBilingual(recipeHeading, messages.journal.recipe, '');
    recipeHeading.closest('.journal-recipe-block').hidden = Boolean(locked);
    renderRecipe(locked ? [] : flavor.recipe);
    renderBilingual(tasteHeading, messages.journal.tastePlace, '');
    renderBilingual(tastePlace, flavor.tastePlace, '');
    renderBilingual(markTable, marked ? messages.journal.tableMarked : messages.journal.markTable, '');
    markTable.disabled = marked;
    markTable.setAttribute('aria-pressed', String(marked));
    markTable.title = t(marked ? messages.journal.tableMarked : messages.journal.markTable);
  }

  function renderObservationDetail(observation, recorded) {
    renderBilingual(locationHeading, messages.journal.location, '');
    renderBilingual(location, observation.location, '');
    renderBilingual(noteHeading, messages.journal.observationNote, '');
    const locked = observation.requiresObservation && !recorded;
    renderBilingual(note, locked ? messages.journal.observeToUnlock : observation.note, '');
  }

  function render(item, snapshot, category = 'footprints') {
    const station = category === 'footprints' ? item : getJournalStation(item.stationId);
    if (!station) return;
    currentStation = station;
    currentSnapshot = snapshot;
    const itemCollected = category === 'flavors'
      ? snapshot.flavors.includes(item.id)
      : category === 'observations'
      ? snapshot.observed.includes(item.id)
      : station.isVisited(snapshot);
    container.dataset.stopId = station.id;
    container.dataset.category = category;
    container.classList.toggle('is-visited', itemCollected);
    renderBilingual(region, WORLD_REGIONS[station.region]);
    renderBilingual(
      visit,
      category === 'flavors'
        ? itemCollected ? messages.journal.flavorCollected : messages.journal.flavorUncollected
        : category === 'observations'
        ? itemCollected ? messages.journal.observationRecorded : messages.journal.observationUnrecorded
        : itemCollected ? messages.journal.visited : messages.journal.unvisited,
    );
    renderBilingual(title, item.name);
    const hasSummary = category === 'footprints';
    summary.hidden = !hasSummary;
    if (hasSummary) renderBilingual(summary, getStationSummary(item, snapshot), '');
    const remembered = hasSummary && hasForestMemory(station, snapshot);
    container.classList.toggle('has-memory', remembered);
    memory.hidden = !remembered;
    if (remembered) {
      renderBilingual(memory.querySelector('h4'), FOREST_MEMORY.title);
      renderBilingual(memory.querySelector('p'), FOREST_MEMORY.note, '');
    }
    renderCharacter(station, snapshot);
    flavorSection.hidden = category !== 'flavors';
    observationSection.hidden = category !== 'observations';
    if (category === 'flavors') renderFlavorDetail(item, snapshot);
    if (category === 'observations') renderObservationDetail(item, itemCollected);
  }

  for (const { character, button } of tabs) {
    button.addEventListener('click', () => {
      activeCharacter = character.id;
      if (currentStation && currentSnapshot) renderCharacter(currentStation, currentSnapshot);
    }, { signal });
  }
  markTable.addEventListener('click', () => {
    trackJournalTable(currentTable);
    onTrack?.();
  }, { signal });

  return {
    render,
    dispose() {
      events.abort();
    },
  };
}
