import { messages } from './messages.js';
import { load, patch } from '../systems/save.js';

export { messages };

const listeners = new Set();
let lang = load().lang;

export function t(entry) {
  return entry[lang];
}

export function getLang() {
  return lang;
}

/** Keep the selected language first, including in the accessibility tree. */
export function renderBilingual(element, entry, separator = t(messages.common.bilingualSeparator)) {
  const alternate = document.createElement('span');
  alternate.lang = lang === 'zh' ? 'en' : 'zh';
  alternate.textContent = entry[alternate.lang];
  element.lang = lang;
  element.replaceChildren(t(entry), separator, alternate);
}

export function setLang(next) {
  if (next === lang || (next !== 'zh' && next !== 'en')) return;

  lang = next;
  patch({ lang });
  for (const listener of listeners) listener(lang);
}

export function toggleLang() {
  setLang(lang === 'zh' ? 'en' : 'zh');
}

export function onLangChange(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function handleLangKey(event) {
  if (event.code !== 'KeyL' && event.key?.toUpperCase() !== t(messages.common.languageKey)) return;
  if (event.defaultPrevented || event.repeat || event.isComposing) return;
  if (event.ctrlKey || event.altKey || event.metaKey) return;

  const focused = document.activeElement;
  if (focused?.isContentEditable || focused?.matches('input, textarea, select, [role="textbox"]')) return;
  toggleLang();
}

export function mountLangToggle(container) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'lang-toggle';

  const zh = document.createElement('span');
  const en = document.createElement('span');
  zh.lang = 'zh';
  en.lang = 'en';
  zh.textContent = messages.common.languageShort.zh;
  en.textContent = messages.common.languageShort.en;

  function render() {
    document.documentElement.lang = lang;
    button.replaceChildren(zh, t(messages.common.languageSeparator), en);
    button.title = t(messages.ui.switchLanguage);
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-keyshortcuts', t(messages.common.languageKey));
  }

  function handleClick() {
    toggleLang();
    button.blur();
  }

  render();
  const unsubscribe = onLangChange(render);
  window.addEventListener('keydown', handleLangKey);
  button.addEventListener('click', handleClick);
  container.appendChild(button);

  return () => {
    unsubscribe();
    window.removeEventListener('keydown', handleLangKey);
    button.removeEventListener('click', handleClick);
    button.remove();
  };
}
