// ASTRA DRIFT — the world: one star system, its belt, its bodies, and the rules
// that move the ship through it. Pure state + step logic; nothing here touches
// the canvas or the DOM, so the screenshot stager can drive it headlessly.

import { BELT, DOCK_MAX_SPEED, DOCK_RANGE, FUEL_PER_CREDIT, FUEL_PRICE, GOAL_CREDITS, ORE, PLANETS, SCAN_BONUS_CREDITS, SCAN_TIME, SHIP, STAR, STATION, WORLD } from './config.js';
import { clamp, dist, makeRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

export const EVENT_NONE = 0;
export const EVENT_OVER = 1;
export const EVENT_WIN = 2;

/** Build a fresh system from the fixed seed: belt asteroids, stray rocks, starfield. */
export function createWorld() {
  const rng = makeRandom(WORLD.seed);
  const asteroids = [];
  const oreKinds = ['metal', 'metal', 'ice', 'ice', 'crystal'];
  for (let i = 0; i < BELT.count; i += 1) {
    const angle = rng.angle();
    const radius = rng.range(BELT.inner, BELT.outer);
    const x = STAR.x + Math.cos(angle) * radius;
    const y = STAR.y + Math.sin(angle) * radius * 0.86;
    asteroids.push(makeAsteroid(rng, x, y, oreKinds));
  }
  for (let i = 0; i < BELT.stray; i += 1) {
    const x = rng.range(180, WORLD.width - 180);
    const y = rng.range(180, WORLD.height - 180);
    if (dist(x, y, STAR.x, STAR.y) < BELT.inner - 120) continue;
    asteroids.push(makeAsteroid(rng, x, y, oreKinds));
  }
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    for (let i = 0; i < 130 - layer * 30; i += 1) {
      stars.push({ x: rng.range(0, WORLD.width), y: rng.range(0, WORLD.height), layer, size: rng.range(0.6, 1.6 + layer * 0.5), twinkle: rng.range(0, Math.PI * 2) });
    }
  }
  const nebulae = [];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({ x: rng.range(300, WORLD.width - 300), y: rng.range(300, WORLD.height - 300), r: rng.range(260, 520), hue: rng.pick([210, 265, 190, 320, 235]) });
  }
  return {
    time: 0,
    screen: SCREEN_TITLE,
    ship: { x: STATION.x - 260, y: STATION.y - 190, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    fuel: SHIP.fuel,
    hull: SHIP.hull,
    cargo: { ice: 0, metal: 0, crystal: 0 },
    credits: 0,
    discoveries: 0,
    scanned: {},
    foundOre: {},
    asteroids,
    stars,
    nebulae,
    particles: [],
    log: [],
    scanTarget: null,
    scanProgress: 0,
    docked: false,
    mapOpen: false,
    nav: null, // {x, y, label} set by clicking empty space
    message: '',
    messageAt: 0,
    laser: null, // {x, y} asteroid being mined, or null
    minedTotal: 0,
    soldTotal: 0,
    muted: false,
    best: 0,
  };
}

function makeAsteroid(rng, x, y, oreKinds) {
  const verts = [];
  const n = rng.int(7, 10);
  for (let i = 0; i < n; i += 1) verts.push(rng.range(0.72, 1.18));
  return {
    x, y,
    radius: rng.range(16, 42),
    ore: rng.pick(oreKinds),
    amount: rng.int(6, 14),
    verts,
    spin: rng.range(-0.25, 0.25),
    rot: rng.angle(),
    vx: rng.range(-6, 6),
    vy: rng.range(-6, 6),
    mined: 0,
  };
}

/** Push a line into the discovery log (newest first, capped). */
export function addLog(world, text) {
  world.log.unshift({ at: world.time, text });
  if (world.log.length > 40) world.log.length = 40;
}

/** Flash a short message under the HUD. */
export function flash(world, text) {
  world.message = text;
  world.messageAt = world.time;
}

/** The nearest planet within scan reach of the ship, or null. */
export function nearestScannable(world) {
  for (const planet of PLANETS) {
    const reach = planet.radius + 150;
    if (dist(world.ship.x, world.ship.y, planet.x, planet.y) < reach && !world.scanned[planet.id]) return planet;
  }
  return null;
}

/** Is the ship slow and close enough to dock at Haven Ring? */
export function canDock(world) {
  const speed = Math.hypot(world.ship.vx, world.ship.vy);
  return dist(world.ship.x, world.ship.y, STATION.x, STATION.y) < DOCK_RANGE && speed < DOCK_MAX_SPEED;
}

/** Sell all cargo at Haven Ring; returns credits earned (whole credits). */
export function sellCargo(world) {
  let earned = 0;
  for (const kind of Object.keys(world.cargo)) {
    earned += world.cargo[kind] * ORE[kind].price;
    world.cargo[kind] = 0;
  }
  earned = Math.round(earned);
  world.credits += earned;
  world.soldTotal += earned;
  return earned;
}

/** Buy as much fuel as the credits allow (1 credit = 2 fuel). */
export function buyFuel(world) {
  const missing = SHIP.fuel - world.fuel;
  if (missing <= 0.5) return 0;
  const affordable = Math.min(missing, world.credits * FUEL_PER_CREDIT);
  const cost = Math.ceil(affordable / FUEL_PER_CREDIT);
  const bought = Math.min(missing, cost * FUEL_PER_CREDIT);
  world.fuel += bought;
  world.credits -= cost;
  return bought;
}

/** Nearest asteroid with ore left inside the laser's reach. */
export function nearestMinable(world) {
  let best = null;
  let bestD = SHIP.laserRange;
  for (const rock of world.asteroids) {
    if (rock.amount - rock.mined <= 0) continue;
    const d = dist(world.ship.x, world.ship.y, rock.x, rock.y) - rock.radius;
    if (d < bestD) { bestD = d; best = rock; }
  }
  return best;
}

function spawnParticles(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    world.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.5, max: 1, color, size: 1.5 + Math.random() * 2 });
  }
  if (world.particles.length > 320) world.particles.splice(0, world.particles.length - 320);
}

/**
 * Advance the world one fixed step.
 * `input` = { thrustX, thrustY (-1..1), mining (bool), scan (bool), dock (bool) }.
 * Returns an event bitmask (EVENT_OVER / EVENT_WIN).
 */
export function stepWorld(world, dt, input) {
  if (world.screen !== SCREEN_PLAY) return EVENT_NONE;
  world.time += dt;
  const ship = world.ship;

  // --- thrust: fuel is the clock; no fuel, no thrust, only drift ---
  const wantThrust = (input.thrustX !== 0 || input.thrustY !== 0) && world.fuel > 0;
  ship.thrusting = wantThrust;
  if (wantThrust) {
    const len = Math.hypot(input.thrustX, input.thrustY) || 1;
    ship.vx += (input.thrustX / len) * SHIP.thrust * dt;
    ship.vy += (input.thrustY / len) * SHIP.thrust * dt;
    ship.angle = Math.atan2(input.thrustY, input.thrustX);
    world.fuel = Math.max(0, world.fuel - SHIP.fuelPerSecond * dt);
    if (Math.random() < dt * 22) {
      world.particles.push({
        x: ship.x - Math.cos(ship.angle) * 16, y: ship.y - Math.sin(ship.angle) * 16,
        vx: -Math.cos(ship.angle) * 90 + (Math.random() - 0.5) * 40,
        vy: -Math.sin(ship.angle) * 90 + (Math.random() - 0.5) * 40,
        life: 0.35, max: 0.35, color: '#ffb347', size: 2.5,
      });
    }
  }
  const drag = Math.exp(-SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) { ship.vx *= SHIP.maxSpeed / speed; ship.vy *= SHIP.maxSpeed / speed; }
  ship.x = clamp(ship.x + ship.vx * dt, 60, WORLD.width - 60);
  ship.y = clamp(ship.y + ship.vy * dt, 60, WORLD.height - 60);

  // --- asteroids drift and spin ---
  for (const rock of world.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.spin * dt;
    if (rock.x < 40 || rock.x > WORLD.width - 40) rock.vx *= -1;
    if (rock.y < 40 || rock.y > WORLD.height - 40) rock.vy *= -1;
  }

  // --- collisions: hard hits cost hull ---
  for (const rock of world.asteroids) {
    const d = dist(ship.x, ship.y, rock.x, rock.y);
    if (d < rock.radius + SHIP.radius) {
      const hitSpeed = Math.hypot(ship.vx - rock.vx, ship.vy - rock.vy);
      if (hitSpeed > 90) {
        const damage = Math.round((hitSpeed - 90) / 14);
        world.hull = Math.max(0, world.hull - damage);
        flash(world, `Hull hit! -${damage} hull — slow down near rocks`);
        spawnParticles(world, ship.x, ship.y, '#ff8a5d', 10, 120);
        // bounce the ship off the rock
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        ship.vx = nx * 120;
        ship.vy = ny * 120;
        ship.x = rock.x + nx * (rock.radius + SHIP.radius + 2);
        ship.y = rock.y + ny * (rock.radius + SHIP.radius + 2);
      }
    }
  }

  // --- mining laser: hold mouse / Space, nearest rock in range is bitten ---
  world.laser = null;
  if (input.mining && world.fuel > 0) {
    const rock = nearestMinable(world);
    if (rock) {
      world.laser = { x: rock.x, y: rock.y };
      const bite = SHIP.laserRate * dt;
      const take = Math.min(bite, rock.amount - rock.mined);
      rock.mined += take;
      world.cargo[rock.ore] += take;
      world.minedTotal += take;
      if (!world.foundOre[rock.ore]) {
        world.foundOre[rock.ore] = true;
        world.discoveries += 1;
        addLog(world, `First ${ORE[rock.ore].name.toLowerCase()} ore struck — ${ORE[rock.ore].name} vein in the belt`);
      }
      if (Math.random() < dt * 18) spawnParticles(world, rock.x, rock.y, ORE[rock.ore].color, 2, 70);
      if (rock.amount - rock.mined <= 0.01) {
        addLog(world, `Asteroid depleted — ${ORE[rock.ore].name} vein worked out`);
        flash(world, 'Asteroid depleted — find the next rock');
      }
    }
  }

  // --- scanning: hold E near an unscanned planet ---
  const target = nearestScannable(world);
  world.scanTarget = target;
  if (target && input.scan) {
    world.scanProgress += dt;
    if (world.scanProgress >= SCAN_TIME) {
      world.scanned[target.id] = true;
      world.discoveries += 1;
      world.credits += SCAN_BONUS_CREDITS;
      world.scanProgress = 0;
      addLog(world, `Scanned ${target.name}: ${target.blurb} (+${SCAN_BONUS_CREDITS} cr survey bonus)`);
      flash(world, `${target.name} charted! +${SCAN_BONUS_CREDITS} credits`);
      spawnParticles(world, target.x, target.y, '#7dff9b', 24, 160);
    }
  } else {
    world.scanProgress = Math.max(0, world.scanProgress - dt * 2);
  }

  // --- docking: press F slow and close to Haven Ring ---
  world.docked = canDock(world);
  if (input.dock && world.docked) {
    const earned = sellCargo(world);
    const bought = buyFuel(world);
    if (earned > 0 || bought > 0) {
      addLog(world, `Docked at Haven Ring — sold ore for ${earned} cr, refuelled +${Math.round(bought)}`);
      flash(world, `Haven Ring: sold ${earned} cr of ore, fuel +${Math.round(bought)}`);
    } else if (world.fuel < SHIP.fuel - 0.5 && world.credits <= 0) {
      flash(world, 'Haven Ring: no ore to sell, no credits for fuel — mine first!');
    } else {
      flash(world, 'Haven Ring: tanks full, hold empty — nothing to trade');
    }
  }

  // --- particles age ---
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }

  // --- endings ---
  if (world.credits >= GOAL_CREDITS) {
    world.screen = SCREEN_WIN;
    world.best = Math.max(world.best, world.credits);
    addLog(world, `Contract complete — ${GOAL_CREDITS} credits banked for the Veyra Cooperative`);
    return EVENT_WIN;
  }
  if (world.hull <= 0) {
    world.screen = SCREEN_OVER;
    addLog(world, 'Hull breached — the drift ends among the rocks');
    return EVENT_OVER;
  }
  if (world.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 12 && !world.docked) {
    world.screen = SCREEN_OVER;
    addLog(world, 'Fuel dry, adrift — rescue beacon lit, contract failed');
    return EVENT_OVER;
  }
  return EVENT_NONE;
}

/** Start a fresh run from the title screen. */
export function startRun(world) {
  const fresh = createWorld();
  fresh.screen = SCREEN_PLAY;
  fresh.best = world.best;
  Object.keys(fresh).forEach((k) => { world[k] = fresh[k]; });
  addLog(world, 'Contract accepted — mine the belt, chart the planets, bank 600 cr');
  addLog(world, 'Haven Ring buys ore and sells fuel. Fuel is your clock.');
}
