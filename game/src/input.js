// Keyboard and mouse input, kept apart from the game rules so the rules
// can be tested without a browser event in sight.
export function createInput(canvas, handlers) {
  const keys = new Set();
  const state = {
    keys,
    mouse: { x: 0, y: 0, down: false },
  };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    KeyE: 'scan',
    KeyR: 'restart',
    Enter: 'confirm',
    KeyM: 'mute',
  };

  function onKeyDown(event) {
    const action = KEYMAP[event.code];
    if (!action) return;
    if (['up', 'down', 'left', 'right'].includes(action)) event.preventDefault();
    if (!event.repeat) {
      keys.add(action);
      if (handlers.onAction) handlers.onAction(action);
    }
  }

  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action) keys.delete(action);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = event.clientX - rect.left;
    state.mouse.y = event.clientY - rect.top;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    state.mouse.down = true;
    if (handlers.onClick) handlers.onClick(state.mouse.x, state.mouse.y, event.button);
  }

  function onMouseUp() {
    state.mouse.down = false;
  }

  function onBlur() {
    keys.clear();
    state.mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return state;
}
