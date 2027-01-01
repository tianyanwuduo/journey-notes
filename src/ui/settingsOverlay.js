import { messages, onLangChange, renderBilingual, t } from '../i18n/index.js';
import { AUDIO_STORAGE_KEY } from '../systems/audio.js';
import { LIGHTING_PRESETS } from '../systems/lightingPresets.js';
import { load, PROGRESS_STORAGE_KEY } from '../systems/save.js';

function createShortcutList() {
  const { common: keys, shortcuts, ui } = messages;
  const section = document.createElement('section');
  section.className = 'settings-shortcuts';
  const heading = document.createElement('h3');
  const list = document.createElement('ul');
  const fallback = document.createElement('p');
  const rows = [
    [keys.cleanViewKey, shortcuts.cleanView],
    [keys.screenshotKey, shortcuts.screenshot],
    [keys.cameraKey, ui.cycleCamera, ui.cameraModes],
    [keys.moveKeys, shortcuts.move],
    [keys.runKey, shortcuts.run],
    [keys.interactionKey, shortcuts.interact],
    [keys.languageKey, shortcuts.language],
    [keys.journalKey, ui.topBar.journal],
    [keys.mapKey, ui.topBar.worldMap],
    [keys.settingsKey, ui.topBar.settings],
    [keys.closeKey, shortcuts.close],
    [keys.pageKeys, shortcuts.pages],
    [keys.arrowKeys, shortcuts.arrows],
    [keys.enterKey, shortcuts.enter],
  ].map(([key, action, detail]) => {
    const item = document.createElement('li');
    const keycap = document.createElement('kbd');
    const label = document.createElement('strong');
    item.append(keycap, label);
    const note = detail && document.createElement('p');
    if (note) {
      item.className = 'settings-camera-hint';
      item.appendChild(note);
    }
    list.appendChild(item);
    return () => {
      keycap.textContent = t(key);
      renderBilingual(label, action);
      if (note) renderBilingual(note, detail, '');
    };
  });
  section.append(heading, list, fallback);
  function render() {
    renderBilingual(heading, shortcuts.heading);
    for (const renderRow of rows) renderRow();
    renderBilingual(fallback, shortcuts.captureFallback, '');
  }
  return { section, render };
}

function createAudioControls(audio) {
  const section = document.createElement('section');
  section.className = 'settings-audio';
  const label = document.createElement('label');
  const volume = document.createElement('input');
  volume.type = 'range';
  volume.id = label.htmlFor = 'settings-volume';
  volume.min = '0';
  volume.max = '100';
  const amount = document.createElement('output');
  amount.setAttribute('for', volume.id);
  const mute = document.createElement('button');
  mute.type = 'button';
  mute.setAttribute('role', 'switch');
  section.append(label, amount, volume, mute);

  function render() {
    renderBilingual(label, messages.ui.masterVolume);
    volume.value = String(Math.round(audio.volume * 100));
    amount.textContent = `${volume.value}%`;
    renderBilingual(mute, audio.muted ? messages.ui.unmute : messages.ui.mute);
    mute.setAttribute('aria-label', t(messages.ui.mute));
    mute.setAttribute('aria-checked', String(audio.muted));
    mute.classList.toggle('is-muted', audio.muted);
  }
  volume.addEventListener('input', () => {
    audio.setVolume(Number(volume.value) / 100);
    amount.textContent = `${volume.value}%`;
  });
  mute.addEventListener('click', () => {
    audio.setMuted(!audio.muted);
    render();
  });
  return { section, render };
}

export function createSettingsOverlay(container, { audio, getTimeOfDay, openJournal, onReturnToTitle } = {}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'settings-overlay';
  dialog.setAttribute('aria-labelledby', 'settings-notice');
  const panel = document.createElement('section');
  panel.className = 'settings-panel';
  const notice = document.createElement('h2');
  notice.id = 'settings-notice';
  const dismiss = document.createElement('button');
  dismiss.type = 'button';
  dismiss.className = 'settings-close';
  dismiss.textContent = '×';
  const heading = document.createElement('h3');
  heading.id = 'settings-time-heading';
  const choices = document.createElement('div');
  choices.className = 'settings-times';
  choices.setAttribute('role', 'group');
  choices.setAttribute('aria-labelledby', heading.id);
  const buttons = Object.entries(LIGHTING_PRESETS).map(([id, preset]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'settings-time';
    button.setAttribute('data-preset', id);
    for (const stop of ['zenith', 'lowSky', 'fogColor']) {
      button.style.setProperty(`--${stop}`, `#${preset[stop].toString(16).padStart(6, '0')}`);
    }
    button.addEventListener('click', () => choose(id));
    choices.appendChild(button);
    return { id, button, label: preset.label };
  });
  const hint = document.createElement('p');
  hint.className = 'settings-time-hint';
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'settings-time-reset';
  const audioControls = audio && createAudioControls(audio);
  const shortcuts = createShortcutList();
  const journalButton = document.createElement('button');
  const titleButton = document.createElement('button');
  journalButton.type = 'button';
  titleButton.type = 'button';
  journalButton.className = 'settings-journal-button';
  titleButton.className = 'settings-title-button';

  function choose(id) {
    getTimeOfDay?.()?.select(id);
    renderTime();
  }
  function renderTime() {
    const time = getTimeOfDay?.();
    const active = time?.selected ?? time?.defaultId;
    for (const { id, button } of buttons) {
      button.setAttribute('aria-pressed', String(id === active));
    }
    reset.disabled = !time?.selected;
    renderBilingual(hint, !time?.defaultId ? messages.ui.timeRuins
      : time.indoor ? messages.ui.timeRoom : messages.ui.timeSaved, '');
  }
  const render = () => {
    renderBilingual(notice, messages.ui.topBar.settings);
    dismiss.setAttribute('aria-label', t(messages.ui.closeSettings));
    renderBilingual(heading, messages.ui.timeOfDay);
    for (const { button, label } of buttons) renderBilingual(button, label, '');
    renderBilingual(reset, messages.ui.resetTime);
    renderTime();
    audioControls?.render();
    shortcuts.render();
    renderBilingual(journalButton, messages.journal.open, '');
    journalButton.title = t(messages.journal.open);
    journalButton.setAttribute('aria-label', journalButton.title);
    renderBilingual(titleButton, messages.ui.returnToTitle, '');
    titleButton.title = t(messages.ui.returnToTitle);
    titleButton.setAttribute('aria-label', titleButton.title);
  };
  render();
  const unsubscribe = onLangChange(render);
  panel.append(notice, dismiss, heading, choices, hint, reset);
  if (audioControls) panel.appendChild(audioControls.section);
  panel.append(shortcuts.section, journalButton, titleButton);
  dialog.appendChild(panel);
  container.appendChild(dialog);

  // The overlay blocks the canvas, but the language button must stay interactive.
  const open = () => {
    renderTime();
    dialog.show();
    const time = getTimeOfDay?.();
    const active = time?.selected ?? time?.defaultId;
    buttons.find(({ id }) => id === active)?.button.focus();
  };
  const close = () => dialog.close();
  const isOpen = () => dialog.open;
  const openJournalFromSettings = event => {
    event.stopPropagation();
    close();
    openJournal?.();
  };
  const returnToTitleFromSettings = event => {
    event.stopPropagation();
    close();
    onReturnToTitle?.();
  };
  function onStorage(event) {
    if (audioControls && (event.key === AUDIO_STORAGE_KEY || event.key === null)) {
      audio.syncSettings();
      audioControls.render();
    }
    if (event.key !== PROGRESS_STORAGE_KEY && event.key !== null) return;
    getTimeOfDay?.()?.sync(load());
    if (isOpen()) renderTime();
  }
  function navigateTimes(event) {
    const index = buttons.findIndex(({ button }) => button === event.target);
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 }[event.code];
    if (index < 0 || !step) return;
    event.preventDefault();
    const next = buttons[(index + step + buttons.length) % buttons.length];
    next.button.focus();
    choose(next.id);
  }
  window.addEventListener('storage', onStorage);
  choices.addEventListener('keydown', navigateTimes);
  reset.addEventListener('click', () => choose(null));
  dismiss.addEventListener('click', close);
  const closeOutside = event => { if (event.target === dialog) close(); };
  dialog.addEventListener('click', closeOutside);
  journalButton.addEventListener('click', openJournalFromSettings);
  titleButton.addEventListener('click', returnToTitleFromSettings);
  function dispose() {
    unsubscribe();
    window.removeEventListener('storage', onStorage);
    choices.removeEventListener('keydown', navigateTimes);
    dialog.removeEventListener('click', closeOutside);
    journalButton.removeEventListener('click', openJournalFromSettings);
    titleButton.removeEventListener('click', returnToTitleFromSettings);
    dialog.remove();
  }
  return { open, close, isOpen, toggle: () => isOpen() ? close() : open(), dispose };
}
