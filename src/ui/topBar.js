import { messages, onLangChange, renderBilingual, t } from '../i18n/index.js';
import { toggleOverlay } from './overlayManager.js';

const entries = [
  { id: 'map', message: () => messages.ui.topBar.worldMap, shortcut: 'M' },
  { id: 'journal', message: () => messages.ui.topBar.journal, shortcut: 'J' },
  { id: 'settings', message: () => messages.ui.topBar.settings, shortcut: 'Tab' },
];

export function createTopBar(container, overlays) {
  const nav = document.createElement('nav');
  const group = document.createElement('div');
  nav.className = 'top-bar';
  group.className = 'top-bar-group';
  nav.appendChild(group);

  const buttons = entries.map(entry => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'top-bar-button';
    button.dataset.overlay = entry.id;
    button.setAttribute('aria-keyshortcuts', entry.shortcut);
    button.addEventListener('click', () => {
      toggleOverlay(entry.id);
      button.blur();
      render();
    });
    group.appendChild(button);
    return { entry, button };
  });

  function render() {
    nav.setAttribute('aria-label', t(messages.ui.topBar.navigation));
    for (const { entry, button } of buttons) {
      const label = entry.message();
      const active = Boolean(overlays?.[entry.id]?.isOpen?.());
      renderBilingual(button, label);
      button.title = t(label);
      button.setAttribute('aria-label', t(label));
      button.setAttribute('aria-pressed', String(active));
      button.classList.toggle('is-active', active);
    }
  }

  render();
  const unsubscribe = onLangChange(render);
  let observer;
  if (typeof MutationObserver !== 'undefined') {
    observer = new MutationObserver(render);
    observer.observe(container, { subtree: true, attributes: true, attributeFilter: ['open'] });
  }
  container.appendChild(nav);

  return () => {
    observer?.disconnect();
    unsubscribe();
    nav.remove();
  };
}
