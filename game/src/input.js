import { ARENA } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_DASH = 2;
export const ACTION_PAUSE = 4;
export const ACTION_RESTART = 8;
export const ACTION_MUTE = 16;

const MOVE_LEFT = new Set(['ArrowLeft', 'KeyA']);
const MOVE_RIGHT = new Set(['ArrowRight', 'KeyD']);
const MOVE_UP = new Set(['ArrowUp', 'KeyW']);
const MOVE_DOWN = new Set(['ArrowDown', 'KeyS']);

export function createInputController(canvas, viewportRef) {
  const held = { left: false, right: false, up: false, down: false };
  const state = {
    moveX: 0,
    moveY: 0,
    aimX: ARENA.width / 2,
    aimY: ARENA.height * 0.35,
    firing: false,
    autoFire: false,
  };
  let queuedActions = 0;

  function syncAxes() {
    state.moveX = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    state.moveY = (held.down ? 1 : 0) - (held.up ? 1 : 0);
  }

  function updateAimFromPointer(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const canvasX = (clientX - rect.left) * dpr;
    const canvasY = (clientY - rect.top) * dpr;
    const logicalX = (canvasX - viewportRef.x) / viewportRef.scale;
    const logicalY = (canvasY - viewportRef.y) / viewportRef.scale;
    state.aimX = Math.max(0, Math.min(ARENA.width, logicalX));
    state.aimY = Math.max(0, Math.min(ARENA.height, logicalY));
  }

  window.addEventListener('keydown', (event) => {
    const { code } = event;
    if (MOVE_LEFT.has(code)) held.left = true;
    else if (MOVE_RIGHT.has(code)) held.right = true;
    else if (MOVE_UP.has(code)) held.up = true;
    else if (MOVE_DOWN.has(code)) held.down = true;
    else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
      if (!event.repeat) queuedActions |= ACTION_DASH | (code === 'Space' ? ACTION_CONFIRM : 0);
    } else if (code === 'Enter') {
      if (!event.repeat) queuedActions |= ACTION_CONFIRM;
    } else if (code === 'KeyP' || code === 'Escape') {
      if (!event.repeat) queuedActions |= ACTION_PAUSE;
    } else if (code === 'KeyR') {
      if (!event.repeat) queuedActions |= ACTION_RESTART;
    } else if (code === 'KeyM') {
      if (!event.repeat) queuedActions |= ACTION_MUTE;
    } else if (code === 'KeyF') {
      if (!event.repeat) state.autoFire = !state.autoFire;
    } else {
      return;
    }
    syncAxes();
    event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    const { code } = event;
    if (MOVE_LEFT.has(code)) held.left = false;
    else if (MOVE_RIGHT.has(code)) held.right = false;
    else if (MOVE_UP.has(code)) held.up = false;
    else if (MOVE_DOWN.has(code)) held.down = false;
    syncAxes();
  });

  window.addEventListener('blur', () => {
    held.left = false;
    held.right = false;
    held.up = false;
    held.down = false;
    state.firing = false;
    syncAxes();
  });

  canvas.addEventListener('pointermove', (event) => {
    updateAimFromPointer(event.clientX, event.clientY);
  });

  canvas.addEventListener('pointerdown', (event) => {
    updateAimFromPointer(event.clientX, event.clientY);
    if (event.button === 2) {
      state.autoFire = !state.autoFire;
      return;
    }
    state.firing = true;
    queuedActions |= ACTION_CONFIRM;
  });

  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) state.firing = false;
  });

  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
  });

  return {
    getState() {
      return {
        moveX: state.moveX,
        moveY: state.moveY,
        aimX: state.aimX,
        aimY: state.aimY,
        firing: state.firing || state.autoFire,
        autoFire: state.autoFire,
      };
    },
    takeActions() {
      const copy = queuedActions;
      queuedActions = 0;
      return copy;
    },
    clearDashQueued() {
      queuedActions &= ~ACTION_DASH;
    },
  };
}
