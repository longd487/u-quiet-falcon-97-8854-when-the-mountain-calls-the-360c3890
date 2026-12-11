// Keyboard input. Movement keys give a step; one-shot presses (confirm,
// choose, new run, wait) are handed to the caller as they happen, so a press
// between two frames is never lost and never counted twice.
const MOVES = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyK: [0, -1],
  KeyJ: [0, 1],
  KeyH: [-1, 0],
  KeyL: [1, 0],
  KeyQ: [-1, -1],
  KeyE: [1, -1],
  KeyZ: [-1, 1],
  KeyC: [1, 1],
};

export function createInput(handlers) {
  window.addEventListener('keydown', (event) => {
    if (MOVES[event.code]) {
      if (!event.repeat) handlers.move(MOVES[event.code][0], MOVES[event.code][1]);
      event.preventDefault();
      return;
    }
    if (event.code === 'Digit1' || event.code === 'Digit2' || event.code === 'Digit3') {
      if (!event.repeat) handlers.choose(event.code.slice(-1));
      event.preventDefault();
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      if (!event.repeat) handlers.confirm();
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyR') {
      if (!event.repeat) handlers.restart();
      return;
    }
    if (event.code === 'Period') {
      if (!event.repeat) handlers.wait();
      event.preventDefault();
    }
  });
}
