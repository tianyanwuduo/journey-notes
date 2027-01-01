const movementKeys = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight',
  'ShiftLeft', 'ShiftRight',
]);
const controlKeys = new Set([...movementKeys, 'KeyE']);

export function isEditing(target) {
  return target?.isContentEditable || target?.matches?.('input:not([type="range"]), textarea, select, [role="textbox"]');
}

export function createKeyboardInput(isBlocked = () => false, { onCycleCamera, onToggleUI, onScreenshot } = {}) {
  const state = Object.create(null);
  const shortcuts = new Map([['KeyC', onCycleCamera], ['KeyH', onToggleUI], ['KeyP', onScreenshot]]);

  function clear() {
    for (const code of controlKeys) state[code] = false;
  }

  function keyDown(event) {
    const action = shortcuts.get(event.code);
    if (!action && !controlKeys.has(event.code)) return;
    if (event.defaultPrevented || event.isComposing || isBlocked(event.code)) return;
    if (event.ctrlKey || event.metaKey || event.altKey || isEditing(event.target)) return;
    if (action) {
      if (!event.repeat) action();
      return;
    }
    if (event.code.startsWith('Arrow')) event.preventDefault();
    state[event.code] = true;
  }

  function keyUp(event) {
    if (controlKeys.has(event.code)) state[event.code] = false;
  }

  function focusIn(event) {
    if (isEditing(event.target)) clear();
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', clear);
  document.addEventListener('focusin', focusIn);

  function dispose() {
    window.removeEventListener('keydown', keyDown);
    window.removeEventListener('keyup', keyUp);
    window.removeEventListener('blur', clear);
    document.removeEventListener('visibilitychange', clear);
    document.removeEventListener('focusin', focusIn);
    clear();
  }

  return { state, clear, dispose };
}
