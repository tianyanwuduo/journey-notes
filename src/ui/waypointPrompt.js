import { KELLY_SOUP } from '../data/shariaFlavors.js';
import { getLang, messages, onLangChange, renderBilingual, t } from '../i18n/index.js';
import { load, onProgressChange } from '../systems/save.js';

export function createWaypointPrompt(container) {
  const prompt = document.createElement('div');
  const promptText = document.createElement('span');
  const promptKey = document.createElement('kbd');
  const caption = document.createElement('div');
  const flash = document.createElement('div');
  const toast = document.createElement('div');
  prompt.className = 'waypoint-prompt';
  promptText.className = 'waypoint-prompt-text';
  promptKey.className = 'waypoint-prompt-key';
  caption.className = 'waypoint-caption';
  flash.className = 'interaction-flash';
  toast.className = 'observation-toast';
  prompt.setAttribute('aria-hidden', 'true');
  caption.setAttribute('aria-hidden', 'true');
  toast.setAttribute('aria-hidden', 'true');
  prompt.append(promptKey, promptText);
  container.append(prompt, caption, toast, flash);

  let current = null;
  let activeCaption = null;
  let captionSeparator;
  let flashTimer = null;
  let toastTimer = null;
  let activeToastProgress = null;
  let activeToastTemplate = messages.ui.observationRecorded;
  let trackedTarget = load().trackedTarget;

  function renderPrompt() {
    prompt.dataset.language = getLang();
    promptKey.textContent = t(messages.common.interactionKey);
    if (!current) return;
    const actionEntry = messages.prompts[current.promptKey];
    const labelEntry = current.labelKey && messages.observations[current.labelKey];
    const progress = current.progress ? ` ${current.progress}` : '';
    const entry = current.kind === 'observation'
      ? actionEntry
      : labelEntry
      ? {
        zh: `${actionEntry.zh} ${labelEntry.zh}${progress}`,
        en: `${actionEntry.en} ${labelEntry.en}${progress}`,
      }
      : actionEntry;
    renderBilingual(promptText, entry);
    if (current.promptKeyPosition === 'after') prompt.replaceChildren(promptText, promptKey);
    else prompt.replaceChildren(promptKey, promptText);
    prompt.title = t(labelEntry ?? messages.waypoints[current.id] ?? entry);
    const label = current.promptKeyPosition === 'after'
      ? `${t(entry)} ${promptKey.textContent}`
      : `${promptKey.textContent} ${t(entry)}`;
    prompt.setAttribute('aria-label', label);
  }

  function setWaypoint(next) {
    if (current?.id === next?.id) {
      if (current?.progress !== next?.progress) {
        current = next;
        renderPrompt();
      }
      return;
    }
    current = next;
    prompt.classList.toggle('is-visible', Boolean(next));
    prompt.setAttribute('aria-hidden', String(!next));
    if (next) renderPrompt();
  }

  function showCaption(waypoint) {
    // The player may leave this waypoint or approach another before the caption ends.
    activeCaption = messages.captions[waypoint.captionKey];
    captionSeparator = waypoint.captionSeparator;
    renderBilingual(caption, activeCaption, captionSeparator);
    caption.setAttribute('aria-hidden', 'false');
    caption.classList.add('is-visible');
  }

  function hideCaption() {
    activeCaption = null;
    caption.setAttribute('aria-hidden', 'true');
    caption.classList.remove('is-visible');
  }

  function showFlash(duration = 180) {
    const safeDuration = Math.min(250, Math.max(0, duration));
    clearTimeout(flashTimer);
    flash.style.setProperty('--flash-duration', `${safeDuration}ms`);
    flash.classList.remove('is-active');
    void flash.offsetWidth;
    flash.classList.add('is-active');
    flashTimer = setTimeout(() => flash.classList.remove('is-active'), safeDuration);
  }

  function renderToast() {
    if (!activeToastTemplate) return;
    if (activeToastProgress === null) {
      renderBilingual(toast, activeToastTemplate);
      return;
    }
    renderBilingual(toast, {
      zh: activeToastTemplate.zh.replace('{count}', activeToastProgress),
      en: activeToastTemplate.en.replace('{count}', activeToastProgress),
    });
  }

  function hideToast() {
    activeToastProgress = null;
    toast.setAttribute('aria-hidden', 'true');
    toast.classList.remove('is-visible');
  }

  function showProgressToast(template, progress) {
    activeToastTemplate = template;
    activeToastProgress = progress;
    renderToast();
    clearTimeout(toastTimer);
    toast.setAttribute('aria-hidden', 'false');
    toast.classList.remove('is-visible');
    void toast.offsetWidth;
    toast.classList.add('is-visible');
    toastTimer = setTimeout(hideToast, 2600);
  }

  function showObservationToast(progress) {
    showProgressToast(messages.ui.observationRecorded, progress);
  }

  function showFlavorToast(progress) {
    showProgressToast(messages.ui.flavorRecorded, progress);
  }

  function showTrackingToast(target) {
    showProgressToast(target === KELLY_SOUP.trackTarget ? messages.ui.shariaTableTracked : messages.ui.tableTracked, null);
  }

  renderPrompt();
  const unsubscribe = onLangChange(() => {
    renderPrompt();
    renderToast();
    if (activeCaption) renderBilingual(caption, activeCaption, captionSeparator);
  });
  const stopWatching = onProgressChange(snapshot => {
    if (snapshot.trackedTarget && snapshot.trackedTarget !== trackedTarget) showTrackingToast(snapshot.trackedTarget);
    trackedTarget = snapshot.trackedTarget;
  });

  return {
    setWaypoint,
    showCaption,
    hideCaption,
    flash: showFlash,
    showObservationToast,
    showFlavorToast,
    showTrackingToast,
    notifyUnlock() {
      container.dispatchEvent(new Event('journal-unlock'));
    },
    dispose() {
      unsubscribe();
      stopWatching();
      clearTimeout(flashTimer);
      clearTimeout(toastTimer);
      prompt.remove();
      caption.remove();
      toast.remove();
      flash.remove();
    },
  };
}
