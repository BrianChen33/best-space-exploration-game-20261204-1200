// Keyboard and mouse, read once a frame. Keys set held flags; mouse clicks are
// queued with their logical (768x480) position so the world can answer them.
// Buttons on the page are plain rectangles the renderer draws; this file only
// reports where a click landed.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_DOCK = 8;
export const ACTION_MUTE = 16;

export function createInput(canvas) {
  const held = new Set();
  const actions = { bits: 0 };
  const clicks = [];

  function logical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 768,
      y: ((event.clientY - rect.top) / rect.height) * 480,
    };
  }

  function onKeyDown(event) {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (event.repeat) return;
    held.add(key);
    if (key === ' ' || key === 'enter') actions.bits |= ACTION_CONFIRM;
    if (key === 'p' || key === 'escape') actions.bits |= ACTION_PAUSE;
    if (key === 'e') actions.bits |= ACTION_SCAN;
    if (key === 'h') actions.bits |= ACTION_DOCK;
    if (key === 'm') actions.bits |= ACTION_MUTE;
  }

  function onKeyUp(event) {
    held.delete(event.key.toLowerCase());
  }

  function onPointerDown(event) {
    clicks.push(logical(event));
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);

  return {
    /** -1, 0 or 1: which way the ship turns this frame. */
    turn() {
      const left = held.has('a') || held.has('arrowleft');
      const right = held.has('d') || held.has('arrowright');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    thrust() {
      return held.has('w') || held.has('arrowup');
    },
    retro() {
      return held.has('s') || held.has('arrowdown');
    },
    /** One-shot actions since the last read; reading clears them. */
    takeActions() {
      const bits = actions.bits;
      actions.bits = 0;
      return bits;
    },
    /** Clicks since the last read, in logical coordinates; reading clears them. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    /** True while the named upgrade key (1-4) is held; used once per press. */
    upgradeKey(index) {
      return held.has(String(index));
    },
  };
}
