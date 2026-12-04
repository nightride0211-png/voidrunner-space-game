// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play, paused,
// won and lost.
//
// ?seed=N fixes the sector. ?shot=start|play|mine|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DOCK, EVENT_HIT, EVENT_LOG, EVENT_LOSE, EVENT_MINE, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_LOSE, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best haul then lasts this visit only.
  }
}

/** Turn a world click into a course: a planet, a derelict, a station, a system star, or open space. */
function pickCourse(x, y) {
  const state = world.state;
  for (const system of state.systems) {
    for (const planet of system.planets) {
      if (Math.hypot(x - planet.x, y - planet.y) < planet.radius + 26) return { kind: 'planet', ref: planet };
    }
  }
  for (const wreck of state.derelicts) {
    if (Math.hypot(x - wreck.x, y - wreck.y) < wreck.radius + 26) return { kind: 'derelict', ref: wreck };
  }
  for (const station of state.stations) {
    if (Math.hypot(x - station.x, y - station.y) < station.radius + 26) return { kind: 'station', ref: station };
  }
  for (const system of state.systems) {
    if (Math.hypot(x - system.x, y - system.y) < system.starRadius + 30) return { kind: 'system', ref: system };
  }
  return { kind: 'point', x, y };
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { best: scene.best, thrusting: false, muted: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (sx, sy) => renderer.screenToWorld(sx, sy));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let muted = false;
  let accumulator = 0;
  let last = performance.now();
  let lastMineSound = 0;
  let thrustingNow = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Chart 8 systems and haul 150 ore to Halcyon Gate.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_LOSE;
    const hauled = Math.floor(world.state.ship.ore);
    if (hauled > best) {
      best = hauled;
      saveBest(best);
    }
    if (won) audio.win();
    else audio.lose();
    announce(won
      ? `Contract complete. ${hauled} ore delivered.`
      : `Lost. ${world.state.loseReason} Ore hauled ${hauled}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_WIN || screen === SCREEN_LOSE)) {
      audio.unlock();
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(false);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, {}, true);
      return;
    }
    const raw = input.control();
    const ctrl = {
      thrust: raw.thrust,
      turn: raw.turn,
      brake: raw.brake,
      mine: raw.mine,
      setCourse: null,
      cancelCourse: raw.cancelCourse,
    };
    if (raw.setCourse) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_WIN || screen === SCREEN_LOSE) {
        startGame();
        return;
      }
      ctrl.setCourse = pickCourse(raw.setCourse.x, raw.setCourse.y);
    }
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP, ctrl, false);
    const now = performance.now();
    if (events & EVENT_LOG) audio.log();
    if (events & EVENT_MINE && now - lastMineSound > 150) {
      lastMineSound = now;
      audio.mine();
    }
    if (events & EVENT_DOCK) audio.dock();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_LOSE) endGame(false);
    thrustingNow = (Boolean(raw.thrust) || Boolean(world.state.autopilot && world.state.target))
      && world.state.ship.fuel > 0 && !world.state.docked;
    audio.setThrust(thrustingNow);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, {
      best,
      thrusting: thrustingNow,
      muted,
    });
  }

  // Leaving the tab pauses a running game rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(false);
      announce('Paused.');
    }
  });

  announce('Voidrunner: Starlight Salvage. Press Enter or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
