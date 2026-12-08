// Harbour Lights Cup — keyboard and pointer state, with edge detection
// (pressed this frame) so one tap is one pass, one shot, one restart.

const GAME_KEYS = [
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'Space', 'KeyK', 'KeyJ', 'KeyR', 'ShiftLeft', 'ShiftRight', 'Escape', 'Enter',
  'Tab',
];

export function makeInput(canvas) {
  const down = new Set();
  const pressed = new Set();
  let pointer = { x: 0, y: 0, inside: false };
  let clicked = null;
  let lastActivity = 0;

  function noteActivity() {
    lastActivity = performance.now();
  }

  function onKeyDown(e) {
    if (!GAME_KEYS.includes(e.code)) return;
    e.preventDefault();
    noteActivity();
    if (!down.has(e.code)) pressed.add(e.code);
    down.add(e.code);
  }

  function onKeyUp(e) {
    down.delete(e.code);
  }

  function onMove(e) {
    const rect = canvas.getBoundingClientRect();
    pointer = {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
      inside: true,
    };
  }

  function onDown(e) {
    noteActivity();
    onMove(e);
    clicked = { x: pointer.x, y: pointer.y };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerleave', () => { pointer.inside = false; });

  return {
    // Movement axis, -1..1 on each axis, from WASD or the arrow keys.
    axis() {
      const x = (down.has('KeyD') || down.has('ArrowRight') ? 1 : 0)
        - (down.has('KeyA') || down.has('ArrowLeft') ? 1 : 0);
      const y = (down.has('KeyS') || down.has('ArrowDown') ? 1 : 0)
        - (down.has('KeyW') || down.has('ArrowUp') ? 1 : 0);
      return { x, y };
    },
    sprinting() {
      return down.has('ShiftLeft') || down.has('ShiftRight');
    },
    // True only on the frame the key went down.
    wasPressed(code) {
      return pressed.has(code);
    },
    anyKeyPressed() {
      return pressed.size > 0 || clicked !== null;
    },
    pointer() {
      return pointer;
    },
    // The last click position, if one happened this frame.
    takeClick() {
      const c = clicked;
      clicked = null;
      return c;
    },
    idleSeconds() {
      return (performance.now() - lastActivity) / 1000;
    },
    // Call at the end of each frame: edges live for exactly one frame.
    endFrame() {
      pressed.clear();
    },
  };
}
