// Voidrunner — Starlight Salvage: everything on screen. A camera follows the ship
// across the sector; the HUD, the discovery log and the minimap are drawn over the
// canvas, and the title / pause / win / lose screens are overlays on the same view.
import { GAME, SHIP, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'won';
export const SCREEN_LOSE = 'lost';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const camera = { x: 0, y: 0 };

  function updateCamera(state) {
    const ship = state.ship;
    camera.x = clamp(ship.x - VIEW.width / 2, 0, WORLD.width - VIEW.width);
    camera.y = clamp(ship.y - VIEW.height / 2, 0, WORLD.height - VIEW.height);
  }

  function screenToWorld(sx, sy) {
    return { x: sx + camera.x, y: sy + camera.y };
  }

  function drawBackground(state) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, '#070b18');
    g.addColorStop(1, '#0d1024');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    for (const neb of state.nebulae) {
      const nx = neb.x - camera.x;
      const ny = neb.y - camera.y;
      if (nx < -neb.r || nx > VIEW.width + neb.r || ny < -neb.r || ny > VIEW.height + neb.r) continue;
      const rg = ctx.createRadialGradient(nx, ny, 0, nx, ny, neb.r);
      rg.addColorStop(0, neb.hue + '55');
      rg.addColorStop(1, neb.hue + '00');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(nx, ny, neb.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const star of state.stars) {
      const depth = 0.25 + star.layer * 0.25;
      const sx = star.x * depth + (1 - depth) * (VIEW.width / 2) - camera.x * depth;
      const sy = star.y * depth + (1 - depth) * (VIEW.height / 2) - camera.y * depth;
      if (sx < -4 || sx > VIEW.width + 4 || sy < -4 || sy > VIEW.height + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(state.time * 1.7 + star.twinkle);
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#dfe8ff';
      ctx.fillRect(sx, sy, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawSystem(system) {
    const sx = system.x - camera.x;
    const sy = system.y - camera.y;
    if (sx < -500 || sx > VIEW.width + 500 || sy < -500 || sy > VIEW.height + 500) return;
    // Orbit guides.
    ctx.strokeStyle = 'rgba(140,170,255,0.10)';
    ctx.lineWidth = 1;
    for (const planet of system.planets) {
      ctx.beginPath();
      ctx.arc(sx, sy, planet.orbitR, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Star glow and core.
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, system.starRadius * 3.2);
    glow.addColorStop(0, system.starColor + 'cc');
    glow.addColorStop(1, system.starColor + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, system.starRadius * 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = system.starColor;
    ctx.beginPath();
    ctx.arc(sx, sy, system.starRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff6dd';
    ctx.beginPath();
    ctx.arc(sx, sy, system.starRadius * 0.55, 0, Math.PI * 2);
    ctx.fill();
    // Name and charted tick.
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = system.charted ? '#9fe8b0' : 'rgba(223,232,255,0.85)';
    ctx.fillText(`${system.charted ? '✓ ' : ''}${system.name}`, sx, sy - system.starRadius - 12);
  }

  function drawPlanet(planet) {
    const px = planet.x - camera.x;
    const py = planet.y - camera.y;
    if (px < -80 || px > VIEW.width + 80 || py < -80 || py > VIEW.height + 80) return;
    if (planet.ring) {
      ctx.strokeStyle = 'rgba(200,210,240,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(px, py, planet.radius * 1.8, planet.radius * 0.55, -0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    const g = ctx.createRadialGradient(
      px - planet.radius * 0.35, py - planet.radius * 0.35, planet.radius * 0.1,
      px, py, planet.radius,
    );
    g.addColorStop(0, planet.color);
    g.addColorStop(1, '#101018');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, planet.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (planet.surveyed) {
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#dfe8ff';
      const label = planet.ore > 0 ? `${planet.name} · ${Math.ceil(planet.ore)} ore` : `${planet.name} · mined out`;
      ctx.fillText(label, px, py + planet.radius + 16);
    }
  }

  function drawStation(station) {
    const sx = station.x - camera.x;
    const sy = station.y - camera.y;
    if (sx < -80 || sx > VIEW.width + 80 || sy < -80 || sy > VIEW.height + 80) return;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(station.spin);
    ctx.strokeStyle = '#8fd0ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(-station.radius, -station.radius * 0.45, station.radius * 2, station.radius * 0.9);
    ctx.beginPath();
    ctx.arc(0, 0, station.radius * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#8fd0ff';
    ctx.beginPath();
    ctx.arc(sx, sy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = station.home ? '#ffd76a' : '#bfe3ff';
    ctx.fillText(station.home ? `⬡ ${station.name} — HOME` : `⬡ ${station.name}`, sx, sy - station.radius - 10);
  }

  function drawAsteroid(rock) {
    const rx = rock.x - camera.x;
    const ry = rock.y - camera.y;
    if (rx < -40 || rx > VIEW.width + 40 || ry < -40 || ry > VIEW.height + 40) return;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(rock.rot);
    ctx.fillStyle = '#6d6a72';
    ctx.strokeStyle = '#8f8b96';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const r = rock.r * (0.78 + 0.22 * Math.sin(i * 2.7 + rock.r));
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawCourse(state) {
    if (!state.target) return;
    const t = state.target;
    const tx = (t.kind === 'planet' ? t.ref.x : t.kind === 'station' ? t.ref.x : t.kind === 'system' ? t.ref.x : t.x) - camera.x;
    const ty = (t.kind === 'planet' ? t.ref.y : t.kind === 'station' ? t.ref.y : t.kind === 'system' ? t.ref.y : t.y) - camera.y;
    const sx = state.ship.x - camera.x;
    const sy = state.ship.y - camera.y;
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = 'rgba(143,208,255,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#8fd0ff';
    ctx.beginPath();
    ctx.arc(tx, ty, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(tx, ty, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#8fd0ff';
    ctx.fill();
  }

  function drawShip(state, thrusting) {
    const ship = state.ship;
    const sx = ship.x - camera.x;
    const sy = ship.y - camera.y;
    ctx.save();
    ctx.translate(sx, sy);
    if (state.invulnerable > 0 && Math.floor(state.time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
    if (thrusting && ship.fuel > 0) {
      const flick = 14 + Math.random() * 10;
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath();
      ctx.moveTo(-10, 7);
      ctx.lineTo(-10 - flick, 0);
      ctx.lineTo(-10, -7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.moveTo(-10, 4);
      ctx.lineTo(-10 - flick * 0.6, 0);
      ctx.lineTo(-10, -4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.rotate(ship.angle);
    ctx.fillStyle = '#e8ecff';
    ctx.strokeStyle = '#7fa8c9';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-11, 10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-11, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#57c8ff';
    ctx.beginPath();
    ctx.arc(4, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Mining beam.
    if (state.mining && state.miningTarget) {
      const p = state.miningTarget;
      ctx.strokeStyle = 'rgba(255,215,106,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(p.x - camera.x, p.y - camera.y);
      ctx.stroke();
    }
    for (const part of state.particles) {
      ctx.globalAlpha = Math.max(0, part.life / part.max);
      ctx.fillStyle = part.color;
      ctx.beginPath();
      ctx.arc(part.x - camera.x, part.y - camera.y, part.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function bar(x, y, w, h, frac, color, bg) {
    ctx.fillStyle = bg || 'rgba(255,255,255,0.14)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  }

  function drawHud(state, ui) {
    const ship = state.ship;
    // Top bar.
    ctx.fillStyle = 'rgba(5,8,20,0.72)';
    ctx.fillRect(0, 0, VIEW.width, 54);
    ctx.fillStyle = '#dfe8ff';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('VOIDRUNNER', 16, 23);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(223,232,255,0.65)';
    ctx.fillText('STARLIGHT SALVAGE', 16, 41);

    const fuelLow = ship.fuel < 25 && !state.docked;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = fuelLow && Math.floor(state.time * 3) % 2 === 0 ? '#ff6b5e' : '#dfe8ff';
    ctx.fillText('FUEL', 190, 22);
    bar(240, 12, 150, 14, ship.fuel / GAME.fuelMax, fuelLow ? '#ff6b5e' : '#57c8ff');
    ctx.fillStyle = '#dfe8ff';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(`${Math.ceil(ship.fuel)}`, 396, 24);

    ctx.fillStyle = '#dfe8ff';
    ctx.fillText('HULL', 440, 22);
    bar(490, 12, 110, 14, ship.hull / GAME.hullMax, ship.hull < 35 ? '#ff6b5e' : '#9fe8b0');
    ctx.fillText(`${Math.ceil(ship.hull)}`, 606, 24);

    ctx.fillStyle = '#ffd76a';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(`⛏ ORE ${Math.floor(ship.ore)} / ${GAME.oreTarget}`, 660, 24);
    ctx.fillStyle = '#dfe8ff';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(`SYSTEMS ${state.stats.charted}/${GAME.systems}`, 850, 24);
    ctx.fillText(`TIME ${fmtTime(state.time)}`, 1000, 24);
    if (ui.best > 0) {
      ctx.fillStyle = 'rgba(223,232,255,0.65)';
      ctx.fillText(`BEST HAUL ${ui.best}`, 1120, 24);
    }

    // Objective line (only while the run is live).
    if (state.status === 'playing') {
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(223,232,255,0.8)';
      ctx.textAlign = 'left';
      const objective = state.stats.charted >= GAME.systems
        ? (ship.ore >= GAME.oreTarget
          ? 'Return to Halcyon Gate and dock to deliver the haul.'
          : `Mine ${GAME.oreTarget - Math.floor(ship.ore)} more ore, then deliver it to Halcyon Gate.`)
        : `Chart ${GAME.systems - state.stats.charted} more system${GAME.systems - state.stats.charted === 1 ? '' : 's'} and haul ${GAME.oreTarget} ore home.`;
      ctx.fillText(`◈ ${objective}`, 16, 76);
    }

    if (state.docked) {
      ctx.fillStyle = '#9fe8b0';
      ctx.font = '600 14px system-ui, sans-serif';
      ctx.fillText(`⬡ DOCKED at ${state.docked.name} — refuelling${ship.hull < GAME.hullMax ? ' · repairing (1 ore / 6 hull)' : ''} · thrust to undock`, 16, 100);
    } else if (state.mining) {
      ctx.fillStyle = '#ffd76a';
      ctx.font = '600 14px system-ui, sans-serif';
      ctx.fillText(`⛏ Mining ${state.miningTarget.name}… ${Math.ceil(state.miningTarget.ore)} ore left`, 16, 100);
    } else if (state.target) {
      const t = state.target;
      const name = t.kind === 'planet' ? t.ref.name : t.kind === 'station' ? t.ref.name : t.kind === 'system' ? `${t.ref.name} system` : 'waypoint';
      ctx.fillStyle = '#8fd0ff';
      ctx.font = '600 14px system-ui, sans-serif';
      ctx.fillText(`➤ Course set: ${name} — autopilot engaged (X to cancel)`, 16, 100);
    }
    if (ship.fuel <= 0 && !state.docked) {
      ctx.fillStyle = '#ff6b5e';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillText(`⚠ OUT OF FUEL — adrift in ${(GAME.adriftSeconds - state.adrift).toFixed(1)}s`, 16, 122);
    }
    if (state.messageT > 0) {
      ctx.fillStyle = 'rgba(223,232,255,0.9)';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText(state.message, 16, 122);
    }

    drawLog(state);
    drawMinimap(state);
    if (ui.muted) {
      ctx.fillStyle = 'rgba(223,232,255,0.7)';
      ctx.font = '12px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('MUTED (M)', VIEW.width - 16, VIEW.height - 14);
    }
  }

  function drawLog(state) {
    const panelW = 330;
    const panelH = 196;
    const x = VIEW.width - panelW - 14;
    const y = 64;
    ctx.fillStyle = 'rgba(5,8,20,0.66)';
    ctx.fillRect(x, y, panelW, panelH);
    ctx.strokeStyle = 'rgba(143,208,255,0.35)';
    ctx.strokeRect(x + 0.5, y + 0.5, panelW, panelH);
    ctx.fillStyle = '#8fd0ff';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('▤ DISCOVERY LOG', x + 12, y + 18);
    ctx.font = '12px system-ui, sans-serif';
    const entries = state.log.slice(-7);
    entries.forEach((entry, i) => {
      ctx.fillStyle = i === entries.length - 1 ? '#ffffff' : 'rgba(223,232,255,0.75)';
      const line = `[${fmtTime(entry.t)}] ${entry.text}`;
      ctx.fillText(line.length > 52 ? `${line.slice(0, 51)}…` : line, x + 12, y + 40 + i * 21);
    });
    if (entries.length === 0) {
      ctx.fillStyle = 'rgba(223,232,255,0.6)';
      ctx.fillText('Nothing found yet. Fly out and explore.', x + 12, y + 40);
    }
  }

  function drawMinimap(state) {
    const mw = 220;
    const mh = 156;
    const x = 14;
    const y = VIEW.height - mh - 14;
    const mx = x + 4;
    const my = y + 18;
    const mw2 = mw - 8;
    const mh2 = mh - 24;
    const px = (wx) => mx + (wx / WORLD.width) * mw2;
    const py = (wy) => my + (wy / WORLD.height) * mh2;
    ctx.fillStyle = 'rgba(5,8,20,0.66)';
    ctx.fillRect(x, y, mw, mh);
    ctx.strokeStyle = 'rgba(143,208,255,0.35)';
    ctx.strokeRect(x + 0.5, y + 0.5, mw, mh);
    ctx.fillStyle = '#8fd0ff';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SECTOR MAP', x + 8, y + 14);
    for (const system of state.systems) {
      ctx.fillStyle = system.charted ? '#9fe8b0' : '#ffd9a0';
      ctx.beginPath();
      ctx.arc(px(system.x), py(system.y), system.charted ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
      for (const planet of system.planets) {
        ctx.fillStyle = planet.ore > 0 ? '#ffd76a' : 'rgba(223,232,255,0.5)';
        ctx.beginPath();
        ctx.arc(px(planet.x), py(planet.y), 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const station of state.stations) {
      ctx.strokeStyle = '#8fd0ff';
      ctx.strokeRect(px(station.x) - 3, py(station.y) - 3, 6, 6);
    }
    // Viewport and ship.
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.strokeRect(px(camera.x), py(camera.y), VIEW.width * (mw2 / WORLD.width), VIEW.height * (mh2 / WORLD.height));
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px(state.ship.x), py(state.ship.y), 3, 0, Math.PI * 2);
    ctx.fill();
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(4,6,16,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent || '#dfe8ff';
    ctx.font = '700 44px system-ui, sans-serif';
    ctx.fillText(title, VIEW.width / 2, 210);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#dfe8ff';
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW.width / 2, 258 + i * 28);
    });
  }

  function draw(state, screen, ui) {
    updateCamera(state);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 10 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 10 : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    drawBackground(state);
    for (const system of state.systems) drawSystem(system);
    for (const station of state.stations) drawStation(station);
    for (const system of state.systems) {
      for (const planet of system.planets) drawPlanet(planet);
    }
    for (const rock of state.asteroids) drawAsteroid(rock);
    drawCourse(state);
    drawShip(state, ui.thrusting);
    ctx.restore();

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, ui);

    if (screen === SCREEN_TITLE) {
      overlay('VOIDRUNNER', [
        '— Starlight Salvage —',
        '',
        'Chart all 8 systems of the sector and haul 150 ore back to Halcyon Gate.',
        'Fuel burns when you thrust. Stations refuel for free — and patch your hull for ore.',
        '',
        'W / ↑ thrust · A D / ← → steer · S / ↓ retro-burn · E or Space mine · P pause · M mute',
        'Click a planet to fly there and mine it · Click empty space to set a course · X cancels',
        '',
        'Press Enter or click to launch.',
      ], '#ffd76a');
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', [
        'The sector waits for you.',
        '',
        'Press P or Enter to keep flying.',
      ]);
    } else if (screen === SCREEN_WIN) {
      drawHud(state, ui);
      overlay('CONTRACT COMPLETE', [
        `All ${GAME.systems} systems charted. ${Math.floor(state.ship.ore)} ore delivered to Halcyon Gate.`,
        `Time ${fmtTime(state.time)} · ${Math.round(state.stats.flown / 100) / 10}k units flown · ${state.stats.surveyed} worlds surveyed.`,
        '',
        'The Voidrunner flies home a legend of the salvage lanes.',
        '',
        'Press Enter to fly again.',
      ], '#9fe8b0');
    } else if (screen === SCREEN_LOSE) {
      drawHud(state, ui);
      overlay('LOST IN THE VOID', [
        state.loseReason,
        `Ore hauled: ${Math.floor(state.ship.ore)} · Systems charted: ${state.stats.charted}/${GAME.systems} · Time ${fmtTime(state.time)}`,
        '',
        'Press Enter to try the run again.',
      ], '#ff6b5e');
    }
  }

  return { draw, screenToWorld };
}
