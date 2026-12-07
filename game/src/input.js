// Keyboard and mouse state for Harbour Lights Cup.
// Movement is WASD or the arrow keys; Space or J passes, K or Shift
// shoots, the mouse click passes toward the pointer. The game reads
// only this module's snapshot, never raw DOM events.
const KEY_ALIASES = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'pass',
  KeyJ: 'pass',
  KeyK: 'shoot',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
  KeyR: 'restart',
  Enter: 'confirm',
  Escape: 'pause',
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const pointer = { x: 0, y: 0, clicked: false, clickedAt: { x: 0, y: 0 } };

  function actionForEvent(event) {
    return KEY_ALIASES[event.code] ?? null;
  }

  function onKeyDown(event) {
    const action = actionForEvent(event);
    if (!action) return;
    if (['up', 'down', 'left', 'right', 'pass', 'shoot'].includes(action)) {
      event.preventDefault();
    }
    if (!held.has(action)) pressed.add(action);
    held.add(action);
  }

  function onKeyUp(event) {
    const action = actionForEvent(event);
    if (action) held.delete(action);
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function onPointerMove(event) {
    const point = canvasPoint(event);
    pointer.x = point.x;
    pointer.y = point.y;
  }

  function onPointerDown(event) {
    const point = canvasPoint(event);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.clicked = true;
    pointer.clickedAt = point;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);

  return {
    isHeld(action) {
      return held.has(action);
    },
    wasPressed(action) {
      return pressed.has(action);
    },
    movementVector() {
      let x = 0;
      let y = 0;
      if (held.has('left')) x -= 1;
      if (held.has('right')) x += 1;
      if (held.has('up')) y -= 1;
      if (held.has('down')) y += 1;
      if (x !== 0 && y !== 0) {
        const length = Math.hypot(x, y);
        x /= length;
        y /= length;
      }
      return { x, y };
    },
    pointer,
    endFrame() {
      pressed.clear();
      pointer.clicked = false;
    },
  };
}
