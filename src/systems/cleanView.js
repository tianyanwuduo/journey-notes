// Scene hints occupy their own layer. H never overrides an object's visibility
// (e.g. the arena show can hide its medallion independently).
export const HINT_LAYER = 1;

export function createCleanView(app, camera) {
  let hidden = false;
  let capturePending = false;
  camera.layers.enable(HINT_LAYER);

  function setHidden(next) {
    hidden = next;
    app.classList.toggle('is-clean-view', hidden);
    if (hidden || capturePending) camera.layers.disable(HINT_LAYER);
    else camera.layers.enable(HINT_LAYER);
  }

  function requestScreenshot() {
    capturePending = true;
    camera.layers.disable(HINT_LAYER);
  }

  // Read immediately after WebGL renders, before the browser clears its buffer.
  // The canvas contains no DOM, so even a one-off capture can leave menus open.
  function afterRender(canvas) {
    if (!capturePending) return;
    capturePending = false;
    if (!hidden) camera.layers.enable(HINT_LAYER);
    try {
      const png = canvas.toDataURL('image/png');
      if (!png.startsWith('data:image/png')) return false;
      const link = document.createElement('a');
      link.download = `Journey-Notes-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
      link.href = png;
      link.click();
    } catch {
      return false;
    }
  }

  return {
    toggle: () => setHidden(!hidden),
    restore: () => setHidden(false),
    requestScreenshot,
    afterRender,
  };
}
