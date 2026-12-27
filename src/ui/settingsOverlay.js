import { messages, onLangChange, renderBilingual, t } from '../i18n/index.js';

export function createSettingsOverlay(container, { openJournal } = {}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'settings-overlay';
  dialog.setAttribute('aria-labelledby', 'settings-notice');
  const notice = document.createElement('div');
  notice.id = 'settings-notice';
  const journalButton = document.createElement('button');
  journalButton.type = 'button';
  journalButton.className = 'settings-journal-button';

  const render = () => {
    renderBilingual(notice, messages.ui.settingsNotice, '');
    renderBilingual(journalButton, messages.journal.open, '');
    journalButton.title = t(messages.journal.open);
    journalButton.setAttribute('aria-label', journalButton.title);
  };
  render();
  const unsubscribe = onLangChange(render);
  dialog.append(notice, journalButton);
  container.appendChild(dialog);

  // The overlay blocks the canvas, but the language button must stay interactive.
  const open = () => dialog.show();
  const close = () => dialog.close();
  const isOpen = () => dialog.open;
  const openJournalFromSettings = event => {
    event.stopPropagation();
    close();
    openJournal?.();
  };
  dialog.addEventListener('click', close);
  journalButton.addEventListener('click', openJournalFromSettings);
  function dispose() {
    unsubscribe();
    dialog.removeEventListener('click', close);
    journalButton.removeEventListener('click', openJournalFromSettings);
    dialog.remove();
  }
  return { open, close, isOpen, toggle: () => isOpen() ? close() : open(), dispose };
}
