import { isEditing } from '../systems/input.js';

const overlays = new Map();
const shortcuts = new Map([['Tab', 'settings'], ['KeyM', 'map'], ['KeyJ', 'journal']]);

export function registerOverlay(id, overlay) {
  const previous = overlays.get(id);
  if (previous?.isOpen()) previous.close();
  overlays.set(id, overlay);
  return () => {
    if (overlays.get(id) !== overlay) return;
    if (overlay.isOpen()) overlay.close();
    overlays.delete(id);
  };
}

export function isOverlayOpen() {
  for (const overlay of overlays.values()) {
    if (overlay.isOpen()) return true;
  }
  return false;
}

export function closeAll(reason = 'close') {
  for (const overlay of overlays.values()) {
    if (overlay.isOpen()) overlay.close(reason);
  }
}

export function toggleOverlay(id) {
  const overlay = overlays.get(id);
  if (!overlay) return;
  const wasOpen = overlay.isOpen();
  if (!wasOpen) closeAll('switch');
  if (overlay.toggle) overlay.toggle();
  else if (wasOpen) overlay.close();
  else overlay.open();
}

export function bindOverlayKeys(isBlocked = () => false, beforeToggle) {
  function onKeyDown(event) {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
    if (isEditing(event.target)) return;
    if (isBlocked()) return;
    const id = shortcuts.get(event.code);
    const escape = event.code === 'Escape';
    if (escape ? !isOverlayOpen() : !overlays.has(id)) return;
    event.preventDefault();
    if (event.repeat) return;
    beforeToggle?.();
    if (escape) closeAll('escape');
    else toggleOverlay(id);
  }

  window.addEventListener('keydown', onKeyDown);
  return () => window.removeEventListener('keydown', onKeyDown);
}
