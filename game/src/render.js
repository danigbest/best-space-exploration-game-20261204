// ASTRA DRIFT — rendering: everything the player sees is drawn here on one
// canvas, from code only. No images, no fonts from the network: the art is
// gradients, polygons and text in the canvas's own font stack.

import { COLORS, GOAL_CREDITS, ORE, PLANETS, SHIP, STAR, STATION, VIEW, WORLD } from './config.js';
import { clamp, dist, formatTime } from './random.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './world.js';

const LOG_PANEL = { x: 1012, y: 64, w: 252, h: 218 };
const MINIMAP = { x: 1012, y: 636, w: 252, h: 148 };

/** Camera: follows the ship, clamped so the view never leaves the system. */
export function cameraFor(world) {
  return {
    x: clamp(world.ship.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
    y: clamp(world.ship.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, bg) {
  ctx.fillStyle = bg || 'rgba(255,255,255,0.12)';
  roundRect(ctx, x, y, w, h, 3);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = color;
    roundRect(ctx, x, y, Math.max(4, w * clamp(frac, 0, 1)), h, 3);
    ctx.fill();
  }
}

function drawStarfield(ctx, world, cam) {
  ctx.fillStyle = COLORS.space;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Nebulae first: big soft colour washes, fixed in the world.
  for (const neb of world.nebulae) {
    const sx = neb.x - cam.x;
    const sy = neb.y - cam.y;
    if (sx < -neb.r || sx > VIEW.width + neb.r || sy < -neb.r || sy > VIEW.height + neb.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.r);
    g.addColorStop(0, `hsla(${neb.hue}, 70%, 45%, 0.16)`);
    g.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - neb.r, sy - neb.r, neb.r * 2, neb.r * 2);
  }
  // Stars: three parallax layers drift slower than the world.
  for (const star of world.stars) {
    const depth = 0.25 + star.layer * 0.25;
    const sx = ((star.x - cam.x * depth) % WORLD.width + WORLD.width) % WORLD.width;
    const sy = ((star.y - cam.y * depth) % WORLD.height + WORLD.height) % WORLD.height;
    if (sx > VIEW.width || sy > VIEW.height) continue;
    const tw = 0.55 + 0.45 * Math.sin(world.time * 1.4 + star.twinkle);
    ctx.globalAlpha = tw * (0.5 + star.layer * 0.25);
    ctx.fillStyle = star.layer === 2 ? '#cfe4ff' : '#ffffff';
    ctx.fillRect(sx, sy, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, cam) {
  const sx = STAR.x - cam.x;
  const sy = STAR.y - cam.y;
  const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, STAR.radius * 3.2);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.85)');
  glow.addColorStop(0.25, 'rgba(255, 170, 60, 0.35)');
  glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - STAR.radius * 3.2, sy - STAR.radius * 3.2, STAR.radius * 6.4, STAR.radius * 6.4);
  const body = ctx.createRadialGradient(sx - 30, sy - 30, 10, sx, sy, STAR.radius);
  body.addColorStop(0, '#fff6d8');
  body.addColorStop(0.55, '#ffcf6e');
  body.addColorStop(1, '#ff8a2a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, STAR.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 200, 0.9)';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SOLMARA`, sx, sy + STAR.radius + 20);
}

function drawPlanet(ctx, planet, cam, world) {
  const sx = planet.x - cam.x;
  const sy = planet.y - cam.y;
  if (sx < -220 || sx > VIEW.width + 220 || sy < -220 || sy > VIEW.height + 220) return;
  if (planet.ring) {
    ctx.strokeStyle = 'rgba(190, 220, 255, 0.5)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(sx, sy, planet.radius * 1.7, planet.radius * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  const g = ctx.createRadialGradient(sx - planet.radius * 0.35, sy - planet.radius * 0.4, planet.radius * 0.1, sx, sy, planet.radius);
  g.addColorStop(0, lighten(planet.color, 70));
  g.addColorStop(0.55, planet.color);
  g.addColorStop(1, darken(planet.color, 55));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, planet.radius, 0, Math.PI * 2);
  ctx.fill();
  // Craters / surface marks, fixed per planet.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  const marks = [[-0.3, 0.1, 0.16], [0.25, -0.25, 0.12], [0.05, 0.35, 0.1], [0.4, 0.2, 0.08]];
  for (const [mx, my, mr] of marks) {
    ctx.beginPath();
    ctx.arc(sx + mx * planet.radius, sy + my * planet.radius, mr * planet.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  const scanned = world.scanned[planet.id];
  ctx.fillStyle = scanned ? '#7dff9b' : '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${planet.name}${scanned ? ' ✓' : ''}`, sx, sy + planet.radius + 22);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(scanned ? 'charted' : 'press E nearby to scan', sx, sy + planet.radius + 38);
}

function lighten(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, (n >> 16) + amt);
  const g = Math.min(255, ((n >> 8) & 255) + amt);
  const b = Math.min(255, (n & 255) + amt);
  return `rgb(${r},${g},${b})`;
}
function darken(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, (n >> 16) - amt);
  const g = Math.max(0, ((n >> 8) & 255) - amt);
  const b = Math.max(0, (n & 255) - amt);
  return `rgb(${r},${g},${b})`;
}

function drawStation(ctx, cam, world) {
  const sx = STATION.x - cam.x;
  const sy = STATION.y - cam.y;
  if (sx < -160 || sx > VIEW.width + 160 || sy < -160 || sy > VIEW.height + 160) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(world.time * 0.15);
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, STATION.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, STATION.radius * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(STATION.radius * 0.55, 0);
    ctx.lineTo(STATION.radius, 0);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#dfeaff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(STATION.name, sx, sy + STATION.radius + 22);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(world.docked ? 'DOCKED — press F to trade' : 'dock slow & close to trade', sx, sy + STATION.radius + 38);
}

function drawAsteroid(ctx, rock, cam) {
  const sx = rock.x - cam.x;
  const sy = rock.y - cam.y;
  if (sx < -80 || sx > VIEW.width + 80 || sy < -80 || sy > VIEW.height + 80) return;
  const left = rock.amount - rock.mined;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(rock.rot);
  ctx.beginPath();
  const n = rock.verts.length;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const r = rock.radius * rock.verts[i];
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = left <= 0 ? '#3a4152' : '#6b6f7d';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Ore glints: the colour tells the miner what the rock holds.
  if (left > 0) {
    ctx.fillStyle = ORE[rock.ore].color;
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2 + 0.6;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rock.radius * 0.45, Math.sin(a) * rock.radius * 0.45, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  if (left > 0 && left < rock.amount) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.ceil(left)} left`, sx, sy - rock.radius - 6);
  }
}

function drawShip(ctx, world, cam) {
  const ship = world.ship;
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle + Math.PI / 2);
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 12;
    const flame = ctx.createLinearGradient(0, 12, 0, 12 + flick + 14);
    flame.addColorStop(0, '#ffe08a');
    flame.addColorStop(0.5, '#ff9a3d');
    flame.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(0, 12 + flick + 12);
    ctx.lineTo(6, 12);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a dart silhouette you can pick out at a glance.
  ctx.fillStyle = '#e8eefc';
  ctx.strokeStyle = '#5d7ea8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(11, 12);
  ctx.lineTo(4, 8);
  ctx.lineTo(-4, 8);
  ctx.lineTo(-11, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#57c8ff';
  ctx.beginPath();
  ctx.arc(0, -4, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Docking / scan rings around the ship.
  if (world.docked) {
    ctx.strokeStyle = 'rgba(125, 255, 155, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (world.scanTarget) {
    ctx.strokeStyle = 'rgba(125, 255, 155, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (world.scanProgress / 1.6));
    ctx.stroke();
  }
}

function drawLaser(ctx, world, cam) {
  if (!world.laser) return;
  const sx = world.ship.x - cam.x;
  const sy = world.ship.y - cam.y;
  const tx = world.laser.x - cam.x;
  const ty = world.laser.y - cam.y;
  ctx.strokeStyle = 'rgba(255, 210, 90, 0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(tx + (Math.random() - 0.5) * 6, ty + (Math.random() - 0.5) * 6);
  ctx.stroke();
  ctx.fillStyle = '#ffe08a';
  ctx.beginPath();
  ctx.arc(tx, ty, 5 + Math.random() * 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, world, cam) {
  for (const p of world.particles) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - cam.x - p.size / 2, p.y - cam.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawNav(ctx, world, cam) {
  if (!world.nav) return;
  const sx = world.nav.x - cam.x;
  const sy = world.nav.y - cam.y;
  const onScreen = sx > 20 && sx < VIEW.width - 20 && sy > 20 && sy < VIEW.height - 20;
  const px = clamp(sx, 30, VIEW.width - 30);
  const py = clamp(sy, 30, VIEW.height - 30);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  if (onScreen) {
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx, sy - 18);
    ctx.lineTo(sx, sy + 18);
    ctx.moveTo(sx - 18, sy);
    ctx.lineTo(sx + 18, sy);
    ctx.stroke();
    ctx.fillText(world.nav.label, sx, sy - 22);
  } else {
    // Off-screen marker: an arrow on the view edge pointing the way.
    const ang = Math.atan2(sy - world.ship.y + cam.y, sx - world.ship.x + cam.x);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    const d = Math.round(dist(world.ship.x, world.ship.y, world.nav.x, world.nav.y));
    ctx.fillText(`${world.nav.label} ${d}m`, clamp(px, 90, VIEW.width - 90), py - 14);
  }
}

function drawHud(ctx, world) {
  panel(ctx, 16, 12, 620, 44);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // Fuel + hull bars.
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('FUEL', 30, 30);
  bar(ctx, 72, 20, 110, 12, world.fuel / SHIP.fuel, world.fuel < 25 ? COLORS.danger : '#57c8ff');
  ctx.fillStyle = world.fuel < 25 ? COLORS.danger : COLORS.hudText;
  ctx.fillText(`${Math.round(world.fuel)}`, 188, 30);
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText('HULL', 228, 30);
  bar(ctx, 270, 20, 110, 12, world.hull / SHIP.hull, world.hull < 30 ? COLORS.danger : COLORS.ok);
  ctx.fillText(`${Math.round(world.hull)}`, 386, 30);
  // Cargo counts.
  let cx = 430;
  for (const kind of ['ice', 'metal', 'crystal']) {
    ctx.fillStyle = ORE[kind].color;
    ctx.beginPath();
    ctx.arc(cx, 26, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`${Math.floor(world.cargo[kind])}`, cx + 9, 30);
    cx += 62;
  }
  // Credits + goal.
  panel(ctx, 652, 12, 240, 44);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`◈ ${Math.floor(world.credits)} cr`, 668, 31);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`/ ${GOAL_CREDITS} goal`, 748, 31);
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText(`⏱ ${formatTime(world.time)}`, 668, 48 - 14 + 15);
  // Discoveries counter.
  panel(ctx, 908, 12, 88, 44);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`✦ ${world.discoveries}`, 922, 31);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText('found', 922, 45);

  // Objective line under the HUD (hidden under the full map).
  if (!world.mapOpen) {
    ctx.fillStyle = 'rgba(223, 234, 255, 0.9)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const objective = world.credits >= GOAL_CREDITS
      ? 'Contract complete!'
      : `Mine ore, scan planets, sell at Haven Ring — bank ${GOAL_CREDITS} credits before the fuel runs dry.`;
    ctx.fillText(objective, VIEW.width / 2, 76);
  }

  // Flash message (hidden under the full map).
  if (world.message && world.time - world.messageAt < 4 && !world.mapOpen) {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(world.message, VIEW.width / 2, 100);
  }
}

function drawLog(ctx, world) {
  panel(ctx, LOG_PANEL.x, LOG_PANEL.y, LOG_PANEL.w, LOG_PANEL.h);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', LOG_PANEL.x + 12, LOG_PANEL.y + 20);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '11px system-ui, sans-serif';
  let y = LOG_PANEL.y + 40;
  const bottom = LOG_PANEL.y + LOG_PANEL.h - 10;
  const shown = world.log.slice(0, 7);
  if (shown.length === 0) {
    ctx.fillText('Nothing found yet.', LOG_PANEL.x + 12, y);
    ctx.fillText('Mine a rock, scan a planet.', LOG_PANEL.x + 12, y + 16);
  }
  for (const entry of shown) {
    const lines = wrapLines(ctx, entry.text, LOG_PANEL.w - 78);
    if (y + lines.length * 13 > bottom) break;
    const stamp = `T+${formatTime(entry.at)}`;
    ctx.fillStyle = COLORS.accent;
    ctx.fillText(stamp, LOG_PANEL.x + 12, y);
    ctx.fillStyle = COLORS.hudText;
    lines.forEach((line, i) => ctx.fillText(line, LOG_PANEL.x + 66, y + i * 13));
    y += lines.length * 13 + 8;
  }
}

/** Split text into lines that fit maxWidth; returns the lines (no drawing). */
function wrapLines(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawMinimap(ctx, world) {
  panel(ctx, MINIMAP.x, MINIMAP.y, MINIMAP.w, MINIMAP.h);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SYSTEM MAP — VEYRA REACH', MINIMAP.x + 10, MINIMAP.y + 16);
  const sx = (x) => MINIMAP.x + 10 + (x / WORLD.width) * (MINIMAP.w - 20);
  const sy = (y) => MINIMAP.y + 24 + (y / WORLD.height) * (MINIMAP.h - 34);
  // Star + belt ring.
  ctx.fillStyle = '#ffcf6e';
  ctx.beginPath();
  ctx.arc(sx(STAR.x), sy(STAR.y), 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.arc(sx(STAR.x), sy(STAR.y), 34, 0, Math.PI * 2);
  ctx.stroke();
  for (const planet of PLANETS) {
    ctx.fillStyle = planet.color;
    ctx.beginPath();
    ctx.arc(sx(planet.x), sy(planet.y), world.scanned[planet.id] ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '9px system-ui, sans-serif';
    // Labels flip to the left of the dot when they would run off the panel.
    if (sx(planet.x) < MINIMAP.x + MINIMAP.w - 70) {
      ctx.textAlign = 'left';
      ctx.fillText(planet.name, sx(planet.x) + 7, sy(planet.y) + 3);
    } else {
      ctx.textAlign = 'right';
      ctx.fillText(planet.name, sx(planet.x) - 7, sy(planet.y) + 3);
    }
    ctx.textAlign = 'left';
  }
  ctx.fillStyle = '#9fd8ff';
  ctx.fillRect(sx(STATION.x) - 4, sy(STATION.y) - 4, 8, 8);
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText('Haven Ring', sx(STATION.x) + 7, sy(STATION.y) + 3);
  // Ship.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx(world.ship.x), sy(world.ship.y), 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx(world.ship.x), sy(world.ship.y), 6, 0, Math.PI * 2);
  ctx.stroke();
  if (world.nav) {
    ctx.fillStyle = COLORS.accent;
    ctx.beginPath();
    ctx.arc(sx(world.nav.x), sy(world.nav.y), 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText('M — full map', MINIMAP.x + 10, MINIMAP.y + MINIMAP.h - 6);
}

function drawControlsHint(ctx) {
  ctx.fillStyle = 'rgba(223, 234, 255, 0.75)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD / arrows — thrust    Mouse hold — mining laser    Click — set nav marker    E — scan    F — dock & trade    M — map    P — pause    U — mute', 16, VIEW.height - 14);
}

function drawFullMap(ctx, world) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.94)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VEYRA REACH — SYSTEM MAP', VIEW.width / 2, 104);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Click a planet or the station to set a nav marker. Press M to close.', VIEW.width / 2, 128);
  const pad = 90;
  const sx = (x) => pad + (x / WORLD.width) * (VIEW.width - pad * 2);
  const sy = (y) => 160 + (y / WORLD.height) * (VIEW.height - 240);
  // Belt ring.
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.arc(sx(STAR.x), sy(STAR.y), 190, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffcf6e';
  ctx.beginPath();
  ctx.arc(sx(STAR.x), sy(STAR.y), 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('SOLMARA', sx(STAR.x), sy(STAR.y) + 32);
  for (const planet of PLANETS) {
    ctx.fillStyle = planet.color;
    ctx.beginPath();
    ctx.arc(sx(planet.x), sy(planet.y), 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`${planet.name}${world.scanned[planet.id] ? ' ✓ charted' : ''}`, sx(planet.x), sy(planet.y) + 40);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`rich in ${ORE[planet.ore].name.toLowerCase()} nearby`, sx(planet.x), sy(planet.y) + 58);
  }
  ctx.fillStyle = '#9fd8ff';
  ctx.fillRect(sx(STATION.x) - 12, sy(STATION.y) - 12, 24, 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('HAVEN RING — trade & fuel', sx(STATION.x), sy(STATION.y) + 40);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx(world.ship.x), sy(world.ship.y), 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('YOU', sx(world.ship.x), sy(world.ship.y) - 14);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('ASTRA DRIFT', VIEW.width / 2, 210);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('— PENAMBANG SABUK ASTEROID · VEYRA REACH —', VIEW.width / 2, 248);
  ctx.fillStyle = '#dfeaff';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Mine the belt. Chart three worlds. Sell the ore at Haven Ring.', VIEW.width / 2, 292);
  ctx.fillText(`Bank ${GOAL_CREDITS} credits before your fuel runs dry.`, VIEW.width / 2, 318);
  panel(ctx, VIEW.width / 2 - 260, 360, 520, 148);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '14px system-ui, sans-serif';
  const lines = [
    'WASD / arrows — thrust (fuel burns while you thrust)',
    'Hold mouse / Space — mining laser (nearest rock in range)',
    'Click empty space — set a nav marker · E — scan a planet',
    'F — dock at Haven Ring: sell ore, buy fuel · M — system map',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 388 + i * 26));
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('▶  PRESS ENTER OR CLICK TO LAUNCH', VIEW.width / 2, 570);
  if (world.best > 0) {
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`Best run: ${world.best} credits`, VIEW.width / 2, 604);
  }
}

function drawEnd(ctx, world, won) {
  ctx.fillStyle = won ? 'rgba(6, 24, 12, 0.72)' : 'rgba(24, 8, 8, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? COLORS.ok : COLORS.danger;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(won ? 'CONTRACT COMPLETE' : 'DRIFT LOST', VIEW.width / 2, 200);
  ctx.fillStyle = '#ffffff';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(
    won
      ? `You banked ${Math.floor(world.credits)} credits for the Veyra Cooperative.`
      : world.hull <= 0
        ? 'Your hull gave out among the rocks.'
        : 'Fuel dry — the rescue beacon is lit, the contract unpaid.',
    VIEW.width / 2,
    244,
  );
  panel(ctx, VIEW.width / 2 - 240, 290, 480, 190);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 15px system-ui, sans-serif';
  const rows = [
    ['Credits banked', `${Math.floor(world.credits)} cr`],
    ['Ore mined', `${Math.floor(world.minedTotal)} units`],
    ['Ore sold', `${world.soldTotal} cr`],
    ['Worlds charted', `${Object.keys(world.scanned).length} / ${PLANETS.length}`],
    ['Discoveries', `${world.discoveries}`],
    ['Time', formatTime(world.time)],
  ];
  rows.forEach(([label, value], i) => {
    const y = 322 + i * 26;
    ctx.textAlign = 'left';
    ctx.fillText(label, VIEW.width / 2 - 210, y);
    ctx.textAlign = 'right';
    ctx.fillText(value, VIEW.width / 2 + 210, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO FLY AGAIN', VIEW.width / 2, 540);
}

/** Draw one frame. `input` is only used for the pause hint; everything else comes from `world`. */
export function render(ctx, world, input) {
  const cam = cameraFor(world);
  drawStarfield(ctx, world, cam);
  if (world.screen !== SCREEN_TITLE) {
    drawStar(ctx, cam);
    for (const planet of PLANETS) drawPlanet(ctx, planet, cam, world);
    drawStation(ctx, cam, world);
    for (const rock of world.asteroids) drawAsteroid(ctx, rock, cam);
    drawParticles(ctx, world, cam);
    drawLaser(ctx, world, cam);
    drawShip(ctx, world, cam);
    drawNav(ctx, world, cam);
  } else {
    // Title backdrop: the belt and Solmara behind the title card.
    drawStar(ctx, cam);
    for (const planet of PLANETS) drawPlanet(ctx, planet, cam, world);
    drawStation(ctx, cam, world);
    for (const rock of world.asteroids) drawAsteroid(ctx, rock, cam);
    drawShip(ctx, world, cam);
  }
  if (world.screen === SCREEN_PLAY || world.screen === SCREEN_OVER || world.screen === SCREEN_WIN) {
    drawHud(ctx, world);
    if (!world.mapOpen) {
      drawLog(ctx, world);
      drawMinimap(ctx, world);
      drawControlsHint(ctx);
    }
    if (world.mapOpen) drawFullMap(ctx, world);
    if (input && input.keys.has('p')) {
      ctx.fillStyle = 'rgba(3,6,14,0.6)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 40px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED — press P to resume', VIEW.width / 2, VIEW.height / 2);
    }
  }
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  if (world.screen === SCREEN_OVER) drawEnd(ctx, world, false);
  if (world.screen === SCREEN_WIN) drawEnd(ctx, world, true);
}
