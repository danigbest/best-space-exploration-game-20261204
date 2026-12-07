// ASTRA DRIFT — configuration: every tunable number of the game lives here.
// The game is a 2D asteroid-belt mining run in the original star system "Veyra Reach".
// One canvas, one ship, keyboard thrust + mouse laser, fuel as the clock.

export const VIEW = { width: 1280, height: 800 };

export const WORLD = { width: 4200, height: 3000, seed: 20261204 };

export const SHIP = {
  radius: 14,
  thrust: 260, // px/s^2 while a thrust key is held
  drag: 0.55, // velocity damping per second (space dust drag keeps drift readable)
  maxSpeed: 340,
  fuelPerSecond: 1.1, // thrust fuel burn
  hull: 100,
  fuel: 100,
  laserRange: 330, // mining laser reach in px
  laserRate: 2.4, // ore units per second while the laser bites
};

export const GOAL_CREDITS = 600;
export const SCAN_BONUS_CREDITS = 25;
export const SCAN_TIME = 1.6; // seconds holding still near a planet to scan it
export const DOCK_RANGE = 150; // px from Haven Ring centre
export const DOCK_MAX_SPEED = 60;
export const FUEL_PRICE = 1; // 1 credit buys 2 fuel
export const FUEL_PER_CREDIT = 2;

// Ore kinds: what each body yields, what a unit sells for at Haven Ring.
export const ORE = {
  ice: { name: 'Ice', price: 2, color: '#8fd8ff' },
  metal: { name: 'Metal', price: 3, color: '#ffb347' },
  crystal: { name: 'Crystal', price: 6, color: '#d98cff' },
};

export const STAR = { x: 2100, y: 1500, name: 'Solmara', radius: 130 };

// Original planets of Veyra Reach. `ore` is the belt ore their region favours.
export const PLANETS = [
  { id: 'kestrel', name: 'Kestrel Prime', x: 640, y: 560, radius: 92, color: '#c96f3f', ring: false, ore: 'metal', blurb: 'iron-rich crust, old lava plains' },
  { id: 'thalassa', name: 'Thalassa Veil', x: 3560, y: 640, radius: 108, color: '#7fc4e8', ring: true, ore: 'ice', blurb: 'frozen ocean under a cracked shell' },
  { id: 'emberlyn', name: 'Emberlyn', x: 3340, y: 2460, radius: 82, color: '#b678e0', ring: false, ore: 'crystal', blurb: 'crystal spires sing in the wind' },
];

export const STATION = { name: 'Haven Ring', x: 2080, y: 2620, radius: 64 };

// The belt: a ring of asteroids around Solmara. Counts and spread are fixed by seed.
export const BELT = { inner: 640, outer: 1450, count: 64, stray: 26 };

export const COLORS = {
  space: '#05070f',
  hudPanel: 'rgba(8, 16, 32, 0.78)',
  hudBorder: 'rgba(120, 180, 255, 0.35)',
  hudText: '#dfeaff',
  hudDim: '#8fa3c4',
  accent: '#ffd166',
  danger: '#ff5d5d',
  ok: '#7dff9b',
};
