import { getLang, messages, onLangChange, t } from '../i18n/index.js';
import { load, onProgressChange } from '../systems/save.js';

function hasJourneySave(snapshot) {
  return [snapshot.discovered, snapshot.observed, snapshot.flavors, snapshot.visitedStations]
    .some(ids => Array.isArray(ids) && ids.length > 0);
}

function renderStacked(element, entry, primaryClass = 'title-bilingual-primary', secondaryClass = 'title-bilingual-secondary') {
  const language = getLang();
  const primary = document.createElement('span');
  const secondary = document.createElement('span');
  primary.className = primaryClass;
  secondary.className = secondaryClass;
  primary.lang = language;
  secondary.lang = language === 'zh' ? 'en' : 'zh';
  primary.textContent = entry[language];
  secondary.textContent = entry[secondary.lang];
  element.replaceChildren(primary, secondary);
}

function wait(milliseconds) {
  return new Promise(resolve => window.setTimeout(resolve, milliseconds));
}

export function createTitleScreen(container, { onStart, onContinue }) {
  const root = document.createElement('section');
  const content = document.createElement('div');
  const ornament = document.createElement('div');
  const title = document.createElement('h1');
  const subtitle = document.createElement('p');
  const rule = document.createElement('div');
  const actions = document.createElement('div');
  const startButton = document.createElement('button');
  const continueButton = document.createElement('button');
  let snapshot = load();
  let busy = false;
  let disposed = false;

  root.className = 'title-screen';
  root.setAttribute('aria-labelledby', 'journey-title-heading');
  content.className = 'title-content';
  ornament.className = 'title-ornament';
  title.className = 'title-screen-heading';
  title.id = 'journey-title-heading';
  subtitle.className = 'title-screen-subtitle';
  rule.className = 'title-rule';
  actions.className = 'title-actions';
  startButton.className = 'title-action title-action-primary';
  continueButton.className = 'title-action title-action-secondary';
  startButton.type = continueButton.type = 'button';
  ornament.setAttribute('aria-hidden', 'true');
  rule.setAttribute('aria-hidden', 'true');
  ornament.textContent = '✦';
  actions.append(startButton, continueButton);
  content.append(ornament, title, subtitle, rule, actions);
  root.appendChild(content);
  container.appendChild(root);
  container.classList.add('is-title-screen');

  function render() {
    if (disposed) return;
    renderStacked(title, messages.common.gameTitle);
    renderStacked(subtitle, messages.title.subtitle);
    renderStacked(startButton, messages.title.start, 'title-action-primary-copy', 'title-action-secondary-copy');
    renderStacked(continueButton, messages.title.continue, 'title-action-primary-copy', 'title-action-secondary-copy');
    const available = hasJourneySave(snapshot);
    startButton.disabled = busy;
    continueButton.disabled = busy || !available;
    startButton.setAttribute('aria-label', t(messages.title.start));
    continueButton.setAttribute('aria-label', t(messages.title.continue));
    continueButton.title = available ? t(messages.title.continue) : t(messages.title.continueUnavailable);
    root.setAttribute('aria-label', t(messages.common.gameTitle));
    actions.setAttribute('aria-label', t(messages.title.actions));
  }

  async function choose(callback) {
    if (disposed || busy) return;
    busy = true;
    root.classList.add('is-leaving');
    render();
    try {
      await wait(540);
      await callback();
      dispose();
    } catch (error) {
      console.error(error);
      if (!disposed) {
        busy = false;
        root.classList.remove('is-leaving');
        render();
      }
    }
  }

  function handleStart() {
    void choose(onStart);
  }

  function handleContinue() {
    if (!hasJourneySave(snapshot)) return;
    void choose(onContinue);
  }

  function handleEnter(event) {
    if (event.code !== 'Enter' && event.code !== 'NumpadEnter') return;
    if (event.defaultPrevented || event.repeat || event.isComposing) return;
    if (event.ctrlKey || event.altKey || event.metaKey || document.activeElement?.classList.contains('lang-toggle')) return;
    event.preventDefault();
    if (hasJourneySave(snapshot)) handleContinue();
    else handleStart();
  }

  startButton.addEventListener('click', handleStart);
  continueButton.addEventListener('click', handleContinue);
  window.addEventListener('keydown', handleEnter);
  const unsubscribeLang = onLangChange(render);
  const unsubscribeProgress = onProgressChange(saved => {
    snapshot = saved;
    render();
  });
  render();

  function dispose() {
    if (disposed) return;
    disposed = true;
    unsubscribeLang();
    unsubscribeProgress();
    startButton.removeEventListener('click', handleStart);
    continueButton.removeEventListener('click', handleContinue);
    window.removeEventListener('keydown', handleEnter);
    root.remove();
    container.classList.remove('is-title-screen');
  }

  return { dispose };
}
