// Keyboard and mouse for Voidrunner. Keys are read every frame; clicks are queued
// and handed to the loop as world coordinates, one at a time, so a click never
// fires twice and the simulation stays the only thing that decides what it means.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

export function createInput(canvas, toWorld) {
  const keys = new Set();
  let actions = 0;
  const clicks = [];

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.key);
    if (event.key === 'Enter' || event.key === ' ') actions |= ACTION_CONFIRM;
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') actions |= ACTION_PAUSE;
    if (event.key === 'm' || event.key === 'M') actions |= ACTION_MUTE;
    if (event.key === 'x' || event.key === 'X') clicks.push({ cancel: true });
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const sx = (event.clientX - rect.left) * (canvas.width / rect.width);
    const sy = (event.clientY - rect.top) * (canvas.height / rect.height);
    const world = toWorld(sx, sy);
    clicks.push({ x: world.x, y: world.y, button: event.button });
  });

  // The control frame the simulation reads: thrust, turn, brake, mine, one course.
  function control() {
    const thrust = keys.has('w') || keys.has('W') || keys.has('ArrowUp') ? 1 : 0;
    const turn = (keys.has('ArrowLeft') || keys.has('a') || keys.has('A') ? -1 : 0)
      + (keys.has('ArrowRight') || keys.has('d') || keys.has('D') ? 1 : 0);
    const brake = keys.has('s') || keys.has('S') || keys.has('ArrowDown');
    const mine = keys.has('e') || keys.has('E') || keys.has(' ');
    let setCourse = null;
    let cancelCourse = false;
    while (clicks.length > 0) {
      const click = clicks.shift();
      if (click.cancel) cancelCourse = true;
      else if (click.button === 2) cancelCourse = true;
      else setCourse = click;
    }
    return { thrust, turn, brake, mine, setCourse, cancelCourse };
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  return { control, takeActions };
}
