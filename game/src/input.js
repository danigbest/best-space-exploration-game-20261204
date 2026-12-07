// ASTRA DRIFT — keyboard + mouse input. One object holds the live state; the
// game loop reads it each frame. Mouse position is kept in screen pixels and
// converted to world pixels by the caller (it knows the camera).

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    clicked: null, // {x, y} of the last click, consumed by the game loop
    pressed: new Set(), // keys pressed since last consume (edge-triggered actions)
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (!event.repeat) input.pressed.add(event.key.toLowerCase());
    input.keys.add(event.key.toLowerCase());
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouseDown = false;
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (event) => {
    input.mouseDown = true;
    const rect = canvas.getBoundingClientRect();
    input.clicked = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
      button: event.button,
    };
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return input;
}

/** Thrust vector from WASD / arrow keys, -1..1 per axis. */
export function thrustVector(input) {
  const k = input.keys;
  let x = 0;
  let y = 0;
  if (k.has('a') || k.has('arrowleft')) x -= 1;
  if (k.has('d') || k.has('arrowright')) x += 1;
  if (k.has('w') || k.has('arrowup')) y -= 1;
  if (k.has('s') || k.has('arrowdown')) y += 1;
  return { x, y };
}

/** True if the key was pressed since the last call to consumePressed. */
export function wasPressed(input, key) {
  return input.pressed.has(key.toLowerCase());
}

/** Clear the edge-triggered set (call once per frame, after the loop reads it). */
export function consumePressed(input) {
  input.pressed.clear();
  input.clicked = null;
}
