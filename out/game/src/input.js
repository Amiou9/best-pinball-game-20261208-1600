// Input: keyboard and mouse (and touch) for the flippers, the plunger and
// the menus. Left flipper: Z, Left Arrow or Shift. Right flipper: / , Right
// Arrow or Shift. Plunger: hold Space or Down, or hold the mouse on the
// plunger lane. Enter starts, R restarts, P pauses, M mutes.

export function makeInput(canvas, hooks) {
  const state = {
    leftFlipper: false,
    rightFlipper: false,
    plungerHeld: false,
    leftDownAt: 0,
    rightDownAt: 0,
  };
  const now = () => performance.now();

  function pressLeft(down) {
    if (down && !state.leftFlipper) state.leftDownAt = now();
    state.leftFlipper = down;
    if (down) hooks.onFlipper('left');
  }
  function pressRight(down) {
    if (down && !state.rightFlipper) state.rightDownAt = now();
    state.rightFlipper = down;
    if (down) hooks.onFlipper('right');
  }

  function onKeyDown(e) {
    if (e.repeat) {
      if (e.code === 'Space') e.preventDefault();
      return;
    }
    switch (e.code) {
      case 'KeyZ': case 'ArrowLeft': case 'ShiftLeft':
        pressLeft(true); e.preventDefault(); break;
      case 'Slash': case 'ArrowRight': case 'ShiftRight':
        pressRight(true); e.preventDefault(); break;
      case 'Space': case 'ArrowDown':
        state.plungerHeld = true; hooks.onPlungerDown(); e.preventDefault(); break;
      case 'Enter': hooks.onStart(); break;
      case 'KeyR': hooks.onRestart(); break;
      case 'KeyP': hooks.onPause(); break;
      case 'KeyM': hooks.onMute(); break;
      default: break;
    }
  }
  function onKeyUp(e) {
    switch (e.code) {
      case 'KeyZ': case 'ArrowLeft': case 'ShiftLeft': pressLeft(false); break;
      case 'Slash': case 'ArrowRight': case 'ShiftRight': pressRight(false); break;
      case 'Space': case 'ArrowDown':
        state.plungerHeld = false; hooks.onPlungerUp(); break;
      default: break;
    }
  }

  // Mouse: clicking the left or right half of the table fires that flipper;
  // holding on the plunger lane charges the plunger. Touch works the same.
  function tablePoint(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * (canvas.width / rect.width), y: (e.clientY - rect.top) * (canvas.height / rect.height) };
  }
  function onPointerDown(e) {
    hooks.onUnlockAudio();
    hooks.onCanvasClick();
    const p = tablePoint(e);
    // Table area in canvas pixels: x 340..940 (see render.js TABLE_PX).
    if (p.x >= 900 && p.y >= 500) {
      state.plungerHeld = true; hooks.onPlungerDown(); return;
    }
    if (p.x < 640) pressLeft(true);
    else pressRight(true);
  }
  function onPointerUp(e) {
    const p = tablePoint(e);
    if (state.plungerHeld) { state.plungerHeld = false; hooks.onPlungerUp(); }
    if (p.x < 640) pressLeft(false);
    else pressRight(false);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return state;
}
