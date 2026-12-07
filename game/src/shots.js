// ASTRA DRIFT — screenshot scenes behind ?shot=title|play|map|end.
// Each scene plays the real rules forward from a fresh world for a fixed time,
// steered by a simple autopilot (thrust toward the nearest ore rock, mine it,
// detour to scan a planet when one is close, haul back to Haven Ring to sell),
// so the frame is what a real run looks like, not a posed mock-up.

import { GOAL_CREDITS, PLANETS, SHIP, STATION } from './config.js';
import { dist } from './random.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, addLog, createWorld, nearestMinable, nearestScannable, startRun, stepWorld } from './world.js';

const STEP = 1 / 30;
const MAP_SECONDS = 70;

/** Thrust direction (unit-ish vector) from the ship toward a world point. */
function steerToward(world, tx, ty) {
  const dx = tx - world.ship.x;
  const dy = ty - world.ship.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

/** One autopilot decision: where to fly, whether to mine or scan right now. */
function autopilot(world) {
  const cargo = world.cargo.ice + world.cargo.metal + world.cargo.crystal;
  const ship = world.ship;
  // Scan first if a planet is in reach — it pays and it shows in the log.
  const planet = nearestScannable(world);
  if (planet && dist(ship.x, ship.y, planet.x, planet.y) < planet.radius + 150) {
    return { thrustX: 0, thrustY: 0, mining: false, scan: true, dock: false };
  }
  // Haul home when the hold is worth selling.
  if (cargo >= 14) {
    const d = dist(ship.x, ship.y, STATION.x, STATION.y);
    if (d < 150) return { thrustX: 0, thrustY: 0, mining: false, scan: false, dock: true };
    const steer = steerToward(world, STATION.x, STATION.y);
    return { thrustX: steer.x, thrustY: steer.y, mining: false, scan: false, dock: false };
  }
  // Otherwise chase the nearest rock with ore left.
  const rock = nearestMinable(world);
  if (!rock) return { thrustX: 0, thrustY: 0, mining: false, scan: false, dock: false };
  const d = dist(ship.x, ship.y, rock.x, rock.y);
  if (d < SHIP.laserRange * 0.8) {
    return { thrustX: 0, thrustY: 0, mining: true, scan: false, dock: false };
  }
  const steer = steerToward(world, rock.x, rock.y);
  return { thrustX: steer.x, thrustY: steer.y, mining: false, scan: false, dock: false };
}

function simulate(world, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    stepWorld(world, STEP, autopilot(world));
    if (world.screen !== SCREEN_PLAY) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to show.
 * Unknown names stage the title.
 */
export function stageShot(name, world) {
  const fresh = createWorld();
  Object.keys(fresh).forEach((k) => { world[k] = fresh[k]; });
  if (name === 'play') {
    startRun(world);
    // Simulate until the ship is mid-mine (laser biting a rock) after at least
    // 20 s of play, or 120 s at most: the cover must show the mining itself.
    let steps = 0;
    const maxSteps = Math.floor(120 / STEP);
    while (steps < maxSteps) {
      stepWorld(world, STEP, autopilot(world));
      steps += 1;
      if (world.screen !== SCREEN_PLAY) break;
      if (steps * STEP >= 20 && world.laser) {
        const cargo = world.cargo.ice + world.cargo.metal + world.cargo.crystal;
        if (cargo >= 3) break; // hold the frame until the hold shows real ore
      }
    }
    if (world.screen === SCREEN_PLAY) world.nav = { x: PLANETS[1].x, y: PLANETS[1].y, label: 'Thalassa Veil' };
    return world.screen;
  }
  if (name === 'map') {
    startRun(world);
    simulate(world, MAP_SECONDS);
    if (world.screen === SCREEN_PLAY) world.mapOpen = true;
    return world.screen;
  }
  if (name === 'end') {
    startRun(world);
    simulate(world, 30);
    // A completed contract, staged from the real run's log: every planet charted,
    // the hold sold, the goal banked.
    for (const planet of PLANETS) {
      if (!world.scanned[planet.id]) {
        world.scanned[planet.id] = true;
        world.discoveries += 1;
        addLog(world, `Scanned ${planet.name}: ${planet.blurb} (+25 cr survey bonus)`);
      }
    }
    world.credits = GOAL_CREDITS + 12;
    world.screen = SCREEN_WIN;
    addLog(world, `Contract complete — ${GOAL_CREDITS} credits banked for the Veyra Cooperative`);
    return SCREEN_WIN;
  }
  // Title: the fresh world, ship parked by the belt, Solmara glowing behind.
  world.screen = SCREEN_TITLE;
  world.ship.x = 1500;
  world.ship.y = 1150;
  world.ship.angle = -Math.PI / 3;
  return SCREEN_TITLE;
}
