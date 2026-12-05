// The screenshot scenes behind ?shot=start|play|mine|end. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot that picks goals
// the way a player would — refuel when low, mine the nearest ore, chart what is
// left, bring the haul home — so the frame is what a real game looks like and the
// same seed always gives the same frame.
import { GAME, STEP } from './config.js';
import { SCREEN_LOSE, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 45;
const MINE_SECONDS = 90;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The goal the autopilot wants right now, from the state alone. */
function desiredGoal(state) {
  const ship = state.ship;
  if (state.docked) return { kind: 'wait' };
  if (ship.hull < 30 || ship.fuel < 55) {
    let best = null;
    let bestD = Infinity;
    for (const s of state.stations) {
      const d = dist(ship.x, ship.y, s.x, s.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return { kind: 'station', ref: best };
  }
  if (ship.ore < GAME.oreTarget) {
    // Nearest ore source wins, but a rich vein is worth a detour and a
    // derelict's salvage is fast: weight the distance by what it pays.
    let best = null;
    let bestScore = Infinity;
    const consider = (kind, ref, d) => {
      const score = d * (ref.rich ? 0.6 : ref.isDerelict ? 0.8 : 1);
      if (score < bestScore) { bestScore = score; best = { kind, ref }; }
    };
    for (const system of state.systems) {
      for (const p of system.planets) {
        if (p.ore <= 0) continue;
        consider('planet', p, dist(ship.x, ship.y, p.x, p.y));
      }
    }
    for (const wreck of state.derelicts) {
      if (wreck.ore <= 0) continue;
      consider('derelict', wreck, dist(ship.x, ship.y, wreck.x, wreck.y));
    }
    if (best) return best;
  }
  for (const system of state.systems) {
    if (!system.charted) {
      let best = null;
      let bestD = Infinity;
      for (const s of state.systems) {
        if (s.charted) continue;
        const d = dist(ship.x, ship.y, s.x, s.y);
        if (d < bestD) { bestD = d; best = s; }
      }
      return { kind: 'system', ref: best };
    }
  }
  const home = state.stations.find((s) => s.home);
  return { kind: 'station', ref: home };
}

function goalKey(goal) {
  if (!goal) return '';
  if (goal.kind === 'planet' || goal.kind === 'station' || goal.kind === 'system') return `${goal.kind}:${goal.ref.id ?? goal.ref.name}`;
  return goal.kind;
}

/** One control frame from the autopilot: a course when the goal changes or the
// ship is idle, a thrust to undock once refuelled, nothing while it waits. */
function autopilot(state, memory) {
  const goal = desiredGoal(state);
  if (state.docked) {
    // Undock once refuelled and repaired — or once there is no ore left to
    // pay for repairs, so a ship that docked broke and empty never waits
    // forever for a repair it cannot buy.
    const nothingToRepairWith = state.ship.ore <= 0.5;
    if (state.ship.fuel >= GAME.fuelMax - 0.5 && (state.ship.hull >= 99 || nothingToRepairWith)) {
      return { thrust: 1, turn: 0, brake: false, mine: false, setCourse: null, cancelCourse: false };
    }
    return { thrust: 0, turn: 0, brake: false, mine: false, setCourse: null, cancelCourse: false };
  }
  const key = goalKey(goal);
  const idle = !state.target && !state.mining && !state.autopilot;
  if ((goal.kind === 'planet' || goal.kind === 'derelict' || goal.kind === 'station' || goal.kind === 'system') && (key !== memory.lastKey || idle)) {
    memory.lastKey = key;
    return { thrust: 0, turn: 0, brake: false, mine: false, setCourse: goal, cancelCourse: false };
  }
  if (goal.kind === 'wait') return { thrust: 0, turn: 0, brake: false, mine: false, setCourse: null, cancelCourse: false };
  return { thrust: 0, turn: 0, brake: false, mine: false, setCourse: null, cancelCourse: false };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best haul to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'mine' && name !== 'end' && name !== 'cover') {
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) world.step(SAMPLE, {}, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const memory = { lastKey: '' };
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'cover' ? 300 : name === 'mine' ? MINE_SECONDS : PLAY_SECONDS;
  const minedAtStart = state.stats.mined;
  for (let i = 0; i < limit / SAMPLE; i += 1) {
    if (state.status === 'won') break;
    if (state.status === 'lost') break;
    world.step(SAMPLE, autopilot(state, memory), false);
    if (name === 'mine' && state.stats.mined - minedAtStart > 25 && state.mining) break;
    // Cover: a mid-game frame, not the first minute — several systems charted,
    // a real ore haul aboard, the ship mining, and a full discovery log.
    if (name === 'cover' && state.stats.mined >= 60 && state.stats.charted >= 3 && state.mining) break;
    if (name === 'play' && state.stats.mined > 20) break;
  }
  if (state.status === 'won') return { screen: SCREEN_WIN, best: Math.floor(state.ship.ore) };
  if (state.status === 'lost') return { screen: SCREEN_LOSE, best: Math.floor(state.ship.ore) };
  return { screen: SCREEN_PLAY, best: Math.floor(state.ship.ore) };
}
