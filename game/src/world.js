// Voidrunner — Starlight Salvage: the simulation. A procedurally generated sector of
// star systems, a ship that flies it, and the rules that decide winning and losing.
// Pure state in, fixed steps out: the same seed and the same inputs always replay the
// same run, which is what the screenshot scenes and the playtests rely on.
import { DERELICT_NAMES, GAME, PLANET_COLORS, PLANET_NAMES, PLANET_NOTES, SHIP, STAR_COLORS, SYSTEM_NAMES, WORLD } from './config.js';
import { createRandom } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_LOG = 1;
export const EVENT_MINE = 2;
export const EVENT_DOCK = 4;
export const EVENT_HIT = 8;
export const EVENT_WIN = 16;
export const EVENT_LOSE = 32;

const TAU = Math.PI * 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

export function createWorld(seed) {
  const rng = createRandom(seed);
  const particleRng = createRandom(seed ^ 0x9e3779b9);
  let state = null;

  function log(text) {
    state.log.push({ t: state.time, text });
    if (state.log.length > 40) state.log.shift();
    return EVENT_LOG;
  }

  function placeSystems() {
    const placed = [];
    let guard = 0;
    while (placed.length < GAME.systems && guard < 4000) {
      guard += 1;
      const x = rng.range(360, WORLD.width - 360);
      const y = rng.range(360, WORLD.height - 360);
      if (placed.every((s) => dist(x, y, s.x, s.y) > 780)) placed.push({ x, y });
    }
    // Fallback grid if rejection sampling ever stalls: still deterministic.
    while (placed.length < GAME.systems) {
      const i = placed.length;
      placed.push({ x: 500 + (i % 4) * 1050, y: 550 + Math.floor(i / 4) * 1500 });
    }
    return placed;
  }

  function build() {
    const spots = placeSystems();
    const planetNames = [...PLANET_NAMES];
    // Deterministic shuffle of the name deck.
    for (let i = planetNames.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng.next() * (i + 1));
      [planetNames[i], planetNames[j]] = [planetNames[j], planetNames[i]];
    }
    let nameAt = 0;
    const systems = spots.map((spot, index) => {
      const system = {
        id: index,
        name: SYSTEM_NAMES[index],
        x: spot.x,
        y: spot.y,
        starColor: STAR_COLORS[index % STAR_COLORS.length],
        starRadius: rng.range(26, 40),
        charted: false,
        planets: [],
      };
      const count = index === 0 ? 2 : rng.int(1, 3);
      let orbit = rng.range(150, 210);
      for (let p = 0; p < count; p += 1) {
        const hasOre = rng.next() < 0.78;
        const oreMax = hasOre ? rng.int(25, 60) : 0;
        const planet = {
          id: `${index}-${p}`,
          name: planetNames[nameAt++ % planetNames.length],
          systemId: index,
          orbitR: orbit,
          orbitAngle: rng.range(0, TAU),
          orbitSpeed: rng.range(0.02, 0.06) * (rng.next() < 0.5 ? 1 : -1),
          radius: rng.range(22, 38),
          color: PLANET_COLORS[Math.floor(rng.next() * PLANET_COLORS.length)],
          ring: rng.next() < 0.3,
          // A rich vein mines twice as fast: a discovery that changes the route.
          rich: hasOre && rng.next() < GAME.richChance,
          surface: rng.int(0, 1000000),
          ore: oreMax,
          oreMax,
          note: hasOre ? rng.pick(PLANET_NOTES) : 'Barren rock. Nothing to mine here.',
          surveyed: false,
          x: 0,
          y: 0,
        };
        planet.x = system.x + Math.cos(planet.orbitAngle) * planet.orbitR;
        planet.y = system.y + Math.sin(planet.orbitAngle) * planet.orbitR;
        system.planets.push(planet);
        orbit += rng.range(120, 190);
      }
      return system;
    });

    const stations = [
      { id: 'home', name: 'Halcyon Gate', systemId: 0, home: true, x: 0, y: 0, radius: 26, spin: 0 },
      { id: 's1', name: 'Kestrel Anchorage', systemId: 2, home: false, x: 0, y: 0, radius: 24, spin: 0 },
      { id: 's2', name: 'Perrin Depot', systemId: 5, home: false, x: 0, y: 0, radius: 24, spin: 0 },
    ];
    for (const station of stations) {
      const s = systems[station.systemId];
      const a = rng.range(0, TAU);
      station.x = s.x + Math.cos(a) * 300;
      station.y = s.y + Math.sin(a) * 300;
    }

    // Derelict freighters: dead ships worth finding, each holding salvage ore.
    // They sit well off the planet lanes of two far systems, so finding one is
    // a detour that pays for itself.
    const derelictNames = [...DERELICT_NAMES];
    for (let i = derelictNames.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng.next() * (i + 1));
      [derelictNames[i], derelictNames[j]] = [derelictNames[j], derelictNames[i]];
    }
    const derelicts = [];
    // Belt-free far systems only: systems 1, 3 and 6 hold asteroid belts, and
    // a salvage site inside a belt gets its pilot knocked about too much to
    // strip. Systems 4 and 7 are clear, so the detour is a choice, not a trap.
    const derelictSystems = [4, 7];
    for (let i = 0; i < GAME.derelicts; i += 1) {
      const s = systems[derelictSystems[i % derelictSystems.length]];
      const a = rng.range(0, TAU);
      const r = rng.range(430, 520);
      derelicts.push({
        id: `derelict-${i}`,
        name: derelictNames[i % derelictNames.length],
        systemId: s.id,
        x: s.x + Math.cos(a) * r,
        y: s.y + Math.sin(a) * r,
        radius: 16,
        ore: GAME.derelictOre,
        oreMax: GAME.derelictOre,
        note: 'A dead freighter, holds intact. Salvageable.',
        surveyed: false,
        isDerelict: true,
        rot: rng.range(0, TAU),
      });
    }

    const asteroids = [];
    for (const sysId of [1, 3, 6]) {
      const s = systems[sysId];
      for (let i = 0; i < 9; i += 1) {
        const a = rng.range(0, TAU);
        const r = rng.range(300, 560);
        const x = s.x + Math.cos(a) * r;
        const y = s.y + Math.sin(a) * r;
        const speed = rng.range(6, 18);
        asteroids.push({
          x, y,
          vx: -Math.sin(a) * speed,
          vy: Math.cos(a) * speed,
          r: rng.range(9, 22),
          rot: rng.range(0, TAU),
          rotSpeed: rng.range(-0.6, 0.6),
        });
      }
    }

    const stars = [];
    for (let i = 0; i < 560; i += 1) {
      stars.push({
        x: rng.range(0, WORLD.width),
        y: rng.range(0, WORLD.height),
        layer: rng.int(0, 2),
        size: rng.range(0.8, 2.8),
        twinkle: rng.range(0, TAU),
      });
    }
    const nebulae = [];
    for (let i = 0; i < 10; i += 1) {
      nebulae.push({
        x: rng.range(0, WORLD.width),
        y: rng.range(0, WORLD.height),
        r: rng.range(260, 520),
        hue: rng.pick(['#24365e', '#3a2350', '#1d4048', '#4a2b3d']),
      });
    }

    const home = stations[0];
    return {
      seed,
      time: 0,
      status: 'playing',
      loseReason: '',
      ship: {
        x: home.x + 70, y: home.y + 40, vx: 0, vy: 0, angle: -Math.PI / 2,
        fuel: GAME.startFuel, hull: GAME.hullMax, ore: GAME.startOre,
      },
      systems,
      stations,
      derelicts,
      asteroids,
      stars,
      nebulae,
      log: [],
      target: null,       // { kind: 'point'|'planet'|'station'|'system', x, y, ref }
      autopilot: false,
      mining: false,
      miningTarget: null,
      docked: null,       // station object while docked
      dockCooldown: 0,    // seconds after undocking during which docking is off
      homeTipLogged: false,
      invulnerable: 0,
      adrift: 0,
      shake: 0,
      particles: [],
      stats: { charted: 0, surveyed: 0, mined: 0, flown: 0, salvaged: 0 },
      message: '',
      messageT: 0,
    };
  }

  function reset() {
    state = build();
    log('Voidrunner clears Halcyon Gate. Chart 8 systems, haul 150 ore home.');
    log('Tip: click a planet to fly there and mine it. Stations refuel for free.');
  }

  function nearestStation(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const s of state.stations) {
      const d = dist(x, y, s.x, s.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return { station: best, d: bestD };
  }

  function step(dt, ctrl, attract) {
    let events = EVENT_NONE;
    if (state.status !== 'playing' && !attract) return events;
    state.time += dt;
    const ship = state.ship;

    // The sector keeps turning even on the title screen.
    for (const system of state.systems) {
      for (const planet of system.planets) {
        planet.orbitAngle += planet.orbitSpeed * dt;
        planet.x = system.x + Math.cos(planet.orbitAngle) * planet.orbitR;
        planet.y = system.y + Math.sin(planet.orbitAngle) * planet.orbitR;
      }
    }
    for (const station of state.stations) station.spin += dt * 0.4;
    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.rotSpeed * dt;
      if (rock.x < 0) rock.x += WORLD.width;
      if (rock.x > WORLD.width) rock.x -= WORLD.width;
      if (rock.y < 0) rock.y += WORLD.height;
      if (rock.y > WORLD.height) rock.y -= WORLD.height;
    }
    if (state.messageT > 0) state.messageT -= dt;
    if (state.dockCooldown > 0) state.dockCooldown -= dt;
    if (state.invulnerable > 0) state.invulnerable -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);

    if (attract) {
      updateParticles(dt);
      return events;
    }

    const speed = Math.hypot(ship.vx, ship.vy);

    // Docking: slow and close to a station docks the ship; thrusting undocks.
    // Right after undocking, docking stays off briefly so the ship actually
    // leaves instead of docking again on the next step.
    if (!state.docked && state.dockCooldown <= 0) {
      const { station, d } = nearestStation(ship.x, ship.y);
      if (d < SHIP.dockRange && speed < SHIP.dockSpeed) {
        state.docked = station;
        state.autopilot = false;
        state.target = null;
        state.mining = false;
        events |= EVENT_DOCK;
        // A dock only earns a log line when it does something: a ship that
        // docks full and undocks again a moment later is not news.
        if (ship.fuel < GAME.fuelMax - 1 || ship.hull < GAME.hullMax - 1) {
          events |= log(`Docked at ${station.name}. Refuelling and repairs underway.`);
        }
        if (station.home && !state.homeTipLogged) {
          state.homeTipLogged = true;
          events |= log('Halcyon Gate: deliver 150 ore here once every system is charted.');
        }
      }
    }
    if (state.docked) {
      const station = state.docked;
      if (ship.fuel < GAME.fuelMax) {
        ship.fuel = Math.min(GAME.fuelMax, ship.fuel + GAME.refuelRate * dt);
      }
      if (ship.hull < GAME.hullMax && ship.ore > 0) {
        const repair = Math.min(GAME.repairRate * dt, GAME.hullMax - ship.hull);
        const cost = repair / 6 * GAME.repairOreCost;
        if (ship.ore >= cost) {
          ship.hull += repair;
          ship.ore -= cost;
        }
      }
      ship.vx = 0;
      ship.vy = 0;
      if ((ctrl.thrust && ctrl.thrust > 0) || ctrl.cancelCourse) {
        state.docked = null;
        state.dockCooldown = 2;
        state.message = 'Undocked.';
        state.messageT = 2;
      }
    }

    // A new course from a click.
    if (ctrl.setCourse) {
      state.target = ctrl.setCourse;
      state.autopilot = true;
      state.docked = null;
      // Leaving by course, like leaving by thrust: a short cooldown so the
      // slow ship is not docked again on the next step, cancelling the course.
      state.dockCooldown = 2;
      state.mining = false;
      state.miningTarget = null;
    }
    if (ctrl.cancelCourse) {
      state.target = null;
      state.autopilot = false;
      state.mining = false;
      state.miningTarget = null;
    }

    // Steering: manual turn + thrust, or the autopilot's.
    let thrusting = false;
    if (!state.docked) {
      if (state.autopilot && state.target) {
        const t = state.target;
        const tx = t.kind === 'planet' || t.kind === 'derelict' ? t.ref.x : t.kind === 'station' ? t.ref.x : t.kind === 'system' ? t.ref.x : t.x;
        const ty = t.kind === 'planet' || t.kind === 'derelict' ? t.ref.y : t.kind === 'station' ? t.ref.y : t.kind === 'system' ? t.ref.y : t.y;
        const d = dist(ship.x, ship.y, tx, ty);
        const want = angleTo(ship.x, ship.y, tx, ty);
        const diff = wrapAngle(want - ship.angle);
        ship.angle += Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, diff));
        // Brake when close: thrust against velocity once inside stopping distance.
        // Near a planet or station, start braking earlier so the ship arrives slow
        // enough to mine or dock instead of blowing past and having to come back.
        // But a slow ship inside braking distance still creeps forward, or it
        // would stop just short of a drifting planet and never close the gap.
        const arriveDist = t.kind === 'planet' || t.kind === 'derelict' ? SHIP.mineRange
          : t.kind === 'station' ? 0
          : t.kind === 'system' ? 470 : 60;
        const stopDist = (speed * speed) / (2 * SHIP.accel * 0.7) + 30;
        const brakeDist = (t.kind === 'planet' || t.kind === 'derelict' || t.kind === 'station') ? Math.max(stopDist, 130) : stopDist;
        const aligned = Math.abs(wrapAngle(want - ship.angle)) < 0.7;
        if (d > 46 && aligned && (d > brakeDist || (d > arriveDist && speed < 30))) {
          thrusting = true;
        } else if (d <= brakeDist && speed > 35) {
          // Retro-burn: point along velocity and thrust against it.
          const retro = Math.atan2(-ship.vy, -ship.vx);
          const rdiff = wrapAngle(retro - ship.angle);
          ship.angle += Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, rdiff));
          if (Math.abs(rdiff) < 0.7) thrusting = true;
        }
        // Arrival: a planet is reached inside mining range, a system once the
        // ship is close enough to have charted it, a waypoint once slow and
        // close. A station is never "arrived" by distance — docking clears it,
        // so the autopilot keeps station-keeping until the ship is actually in.
        const arrived = t.kind === 'station' ? false
          : t.kind === 'point' ? (d <= arriveDist && speed < 40)
          : d <= arriveDist;
        if (arrived) {
          if (t.kind === 'planet' || t.kind === 'derelict') {
            state.miningTarget = t.ref;
            state.mining = true;
            state.autopilot = false;
            state.target = null;
          } else if (t.kind === 'station') {
            state.target = null;
            state.autopilot = false;
          } else {
            state.target = null;
            state.autopilot = false;
            state.message = 'Course complete.';
            state.messageT = 2;
          }
        }
      } else {
        if (ctrl.turn) ship.angle += ctrl.turn * SHIP.turnRate * dt;
        if (ctrl.thrust && ctrl.thrust > 0) thrusting = true;
        if (ctrl.brake) {
          // Retro burn: thrust against velocity.
          const retro = Math.atan2(-ship.vy, -ship.vx);
          const rdiff = wrapAngle(retro - ship.angle);
          ship.angle += Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, rdiff));
          if (Math.abs(rdiff) < 0.7 && speed > 20) thrusting = true;
        }
      }

      if (thrusting && ship.fuel > 0) {
        const burn = (state.autopilot ? SHIP.autoBurn : SHIP.fuelBurn) * dt;
        ship.fuel = Math.max(0, ship.fuel - burn);
        ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
        ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
        spawnThrust();
      }
      // Gentle damping so the ship eventually coasts to a stop.
      const damp = Math.max(0, 1 - SHIP.damping * dt);
      ship.vx *= damp;
      ship.vy *= damp;
      const sp = Math.hypot(ship.vx, ship.vy);
      if (sp > SHIP.maxSpeed) {
        ship.vx = (ship.vx / sp) * SHIP.maxSpeed;
        ship.vy = (ship.vy / sp) * SHIP.maxSpeed;
      }
      const prevX = ship.x;
      const prevY = ship.y;
      ship.x += ship.vx * dt;
      ship.y += ship.vy * dt;
      state.stats.flown += dist(prevX, prevY, ship.x, ship.y);
      if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.4; }
      if (ship.x > WORLD.width - 20) { ship.x = WORLD.width - 20; ship.vx = -Math.abs(ship.vx) * 0.4; }
      if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.4; }
      if (ship.y > WORLD.height - 20) { ship.y = WORLD.height - 20; ship.vy = -Math.abs(ship.vy) * 0.4; }
    }

    // Charting systems and surveying planets, first time only.
    for (const system of state.systems) {
      if (!system.charted && dist(ship.x, ship.y, system.x, system.y) < 520) {
        system.charted = true;
        state.stats.charted += 1;
        events |= log(`Charted the ${system.name} system (${state.stats.charted}/${GAME.systems}).`);
        events |= EVENT_LOG;
      }
      for (const planet of system.planets) {
        if (!planet.surveyed && dist(ship.x, ship.y, planet.x, planet.y) < 340) {
          planet.surveyed = true;
          state.stats.surveyed += 1;
          const rich = planet.rich ? ' Rich vein — mines twice as fast.' : '';
          events |= log(`Surveyed ${planet.name} (${system.name}): ${planet.oreMax > 0 ? `${planet.oreMax} ore.${rich} ${planet.note}` : planet.note}`);
        }
      }
    }
    for (const wreck of state.derelicts) {
      if (!wreck.surveyed && dist(ship.x, ship.y, wreck.x, wreck.y) < 340) {
        wreck.surveyed = true;
        events |= log(`Spotted derelict ${wreck.name}: ${wreck.oreMax} ore to salvage. ${wreck.note}`);
      }
    }

    // Mining planets and salvaging derelicts: hold E / Space, or the autopilot's
    // auto-mine after arriving. A rich vein mines twice as fast; a derelict
    // salvages at the salvage rate and is gone once stripped.
    const wantMine = ctrl.mine || state.mining;
    state.mining = false;
    if (wantMine && !state.docked) {
      let planet = state.miningTarget;
      if (!planet || planet.ore <= 0) {
        planet = null;
        let bestD = SHIP.mineRange;
        for (const system of state.systems) {
          for (const p of system.planets) {
            const d = dist(ship.x, ship.y, p.x, p.y);
            if (p.ore > 0 && d < bestD) { bestD = d; planet = p; }
          }
        }
        for (const wreck of state.derelicts) {
          const d = dist(ship.x, ship.y, wreck.x, wreck.y);
          if (wreck.ore > 0 && d < bestD) { bestD = d; planet = wreck; }
        }
      }
      if (planet && planet.ore > 0) {
        const d = dist(ship.x, ship.y, planet.x, planet.y);
        const sp = Math.hypot(ship.vx, ship.vy);
        if (d < SHIP.mineRange && sp < SHIP.mineSpeed) {
          state.mining = true;
          state.miningTarget = planet;
          const rate = planet.isDerelict ? GAME.salvageRate
            : planet.rich ? GAME.mineRate * GAME.richMineMult : GAME.mineRate;
          const got = Math.min(rate * dt, planet.ore);
          planet.ore -= got;
          ship.ore += got;
          state.stats.mined += got;
          events |= EVENT_MINE;
          spawnMine(planet);
          if (planet.ore <= 0) {
            if (planet.isDerelict) {
              state.stats.salvaged += 1;
              events |= log(`Salvaged ${planet.name}: +${planet.oreMax} ore. Nothing left but the hull.`);
            } else {
              events |= log(`${planet.name} is mined out.`);
            }
            state.miningTarget = null;
            state.mining = false;
          }
        } else if (state.miningTarget === planet && d >= SHIP.mineRange) {
          // Drifted out of range while auto-mining: hold position, do not chase.
          state.mining = false;
        }
      } else {
        state.miningTarget = null;
      }
    } else {
      state.miningTarget = null;
    }

    // Asteroid collisions. A docked ship is moored at a station and safe from
    // the belts — otherwise a ship that docks with no ore to pay for repairs
    // would be battered where it sits and could never leave.
    if (!state.docked && state.invulnerable <= 0) {
      for (const rock of state.asteroids) {
        if (dist(ship.x, ship.y, rock.x, rock.y) < rock.r + SHIP.radius - 2) {
          ship.hull -= GAME.asteroidDamage;
          state.invulnerable = 0.8;
          state.shake = 1;
          const a = angleTo(rock.x, rock.y, ship.x, ship.y);
          ship.vx += Math.cos(a) * 180;
          ship.vy += Math.sin(a) * 180;
          events |= EVENT_HIT;
          events |= log(`Hull hit by an asteroid! Hull ${Math.max(0, Math.round(ship.hull))}.`);
          break;
        }
      }
    }

    // Out of fuel, adrift: a few seconds of drift, then the run ends.
    if (ship.fuel <= 0 && !state.docked) {
      state.adrift += dt;
      if (state.adrift > GAME.adriftSeconds) {
        state.status = 'lost';
        state.loseReason = 'Out of fuel, adrift in the dark between the stars.';
        events |= EVENT_LOSE;
        events |= log('Out of fuel. The Voidrunner drifts, silent.');
      }
    } else {
      state.adrift = 0;
    }

    // Destroyed.
    if (ship.hull <= 0) {
      ship.hull = 0;
      state.status = 'lost';
      state.loseReason = 'Hull destroyed by asteroid impacts.';
      events |= EVENT_LOSE;
      events |= log('Hull destroyed. The Voidrunner breaks apart.');
    }

    // Win: every system charted, the ore target aboard, docked at home.
    if (
      state.status === 'playing'
      && state.stats.charted >= GAME.systems
      && ship.ore >= GAME.oreTarget
      && state.docked
      && state.docked.home
    ) {
      state.status = 'won';
      events |= EVENT_WIN;
      events |= log(`Haul delivered: ${Math.floor(ship.ore)} ore. The sector is charted. Contract complete!`);
    }

    updateParticles(dt);
    return events;
  }

  function spawnThrust() {
    const ship = state.ship;
    const bx = ship.x - Math.cos(ship.angle) * 16;
    const by = ship.y - Math.sin(ship.angle) * 16;
    state.particles.push({
      x: bx, y: by,
      vx: -Math.cos(ship.angle) * 120 + particleRng.range(-30, 30),
      vy: -Math.sin(ship.angle) * 120 + particleRng.range(-30, 30),
      life: 0.35, max: 0.35, size: particleRng.range(2, 4.5), color: '#ffb347',
    });
    if (state.particles.length > 220) state.particles.splice(0, state.particles.length - 220);
  }

  function spawnMine(planet) {
    const ship = state.ship;
    const a = angleTo(planet.x, planet.y, ship.x, ship.y);
    state.particles.push({
      x: planet.x + Math.cos(a) * planet.radius * 0.7,
      y: planet.y + Math.sin(a) * planet.radius * 0.7,
      vx: Math.cos(a) * 90 + particleRng.range(-25, 25),
      vy: Math.sin(a) * 90 + particleRng.range(-25, 25),
      life: 0.5, max: 0.5, size: particleRng.range(2, 4), color: '#ffd76a',
    });
    if (state.particles.length > 220) state.particles.splice(0, state.particles.length - 220);
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
  }

  reset();
  return { get state() { return state; }, reset, step };
}
