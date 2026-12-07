// ASTRA DRIFT — entry point: the loop, the screens, and the wiring between
// input, world and render. The game runs from static files only: no fetch, no
// network, no storage. `?shot=title|play|map|end` stages a screenshot scene
// instead of the title screen (the scene is played forward by the real rules).

import { PLANETS, STATION, VIEW, WORLD } from './config.js';
import { clamp, dist } from './random.js';
import { consumePressed, createInput, thrustVector, wasPressed } from './input.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, createWorld, startRun, stepWorld } from './world.js';
import { cameraFor, render } from './render.js';
import { ensureAudio, playAlarm, playDiscovered, playDock, playMine, playWin, setMuted } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const world = createWorld();
const input = createInput(canvas);
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
let paused = false;
let lastDiscoveries = 0;
let lastCredits = 0;
let lastAlarmAt = 0;

if (shot) {
  // Screenshot mode: stage the scene, then keep rendering it every frame.
  stageShot(shot, world);
  lastDiscoveries = world.discoveries;
  lastCredits = world.credits;
} else {
  world.screen = SCREEN_TITLE;
}

/** Convert a screen click to world coordinates with the current camera. */
function screenToWorld(sx, sy) {
  const cam = cameraFor(world);
  return { x: sx + cam.x, y: sy + cam.y };
}

/** In the full map, a click snaps to the nearest named body; elsewhere it is a raw marker. */
function setNavFromClick(sx, sy) {
  if (world.mapOpen) {
    const pad = 90;
    const toWorldX = (px) => ((px - pad) / (VIEW.width - pad * 2)) * WORLD.width;
    const toWorldY = (py) => ((py - 160) / (VIEW.height - 240)) * WORLD.height;
    const wx = toWorldX(sx);
    const wy = toWorldY(sy);
    let best = null;
    let bestD = 320;
    const bodies = [...PLANETS.map((p) => ({ x: p.x, y: p.y, label: p.name })), { x: STATION.x, y: STATION.y, label: STATION.name }];
    for (const body of bodies) {
      const d = dist(wx, wy, body.x, body.y);
      if (d < bestD) { bestD = d; best = body; }
    }
    if (best) {
      world.nav = { x: best.x, y: best.y, label: best.label };
      return;
    }
  }
  const w = screenToWorld(sx, sy);
  world.nav = { x: w.x, y: w.y, label: 'Nav marker' };
}

function handleClick() {
  if (!input.clicked) return;
  const { x, y } = input.clicked;
  ensureAudio();
  if (world.screen === SCREEN_TITLE) {
    startRun(world);
    return;
  }
  if (world.screen === SCREEN_OVER || world.screen === SCREEN_WIN) {
    startRun(world);
    return;
  }
  if (world.screen === SCREEN_PLAY) setNavFromClick(x, y);
}

function handleKeys() {
  if (wasPressed(input, 'enter')) {
    ensureAudio();
    if (world.screen === SCREEN_TITLE || world.screen === SCREEN_OVER || world.screen === SCREEN_WIN) startRun(world);
  }
  if (wasPressed(input, 'm') && world.screen === SCREEN_PLAY) world.mapOpen = !world.mapOpen;
  if (wasPressed(input, 'p') && world.screen === SCREEN_PLAY) paused = !paused;
  if (wasPressed(input, 'u')) {
    world.muted = !world.muted;
    setMuted(world.muted);
  }
}

/** Sound cues for what changed this frame (throttled where it repeats). */
function playCues() {
  if (world.discoveries > lastDiscoveries) playDiscovered();
  lastDiscoveries = world.discoveries;
  if (world.credits > lastCredits && world.screen === SCREEN_PLAY) playDock();
  if (world.screen === SCREEN_WIN && lastCredits < 600) playWin();
  lastCredits = world.credits;
  if (world.laser) playMine();
  if (world.screen === SCREEN_PLAY && (world.fuel < 25 || world.hull < 30) && world.time - lastAlarmAt > 3) {
    playAlarm();
    lastAlarmAt = world.time;
  }
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 1 / 20);
  last = now;
  handleKeys();
  handleClick();
  if (!shot && world.screen === SCREEN_PLAY && !paused && !world.mapOpen) {
    const thrust = thrustVector(input);
    const before = world.screen;
    stepWorld(world, dt, {
      thrustX: thrust.x,
      thrustY: thrust.y,
      mining: input.mouseDown || input.keys.has(' '),
      scan: input.keys.has('e'),
      dock: wasPressed(input, 'f'),
    });
    if (before === SCREEN_PLAY && world.screen !== SCREEN_PLAY) paused = false;
    playCues();
  } else if (!shot && world.screen === SCREEN_PLAY && world.mapOpen) {
    // The map freezes the ship; time still passes on the mission clock only when flying.
    playCues();
  }
  // In screenshot mode the world is already staged; just draw it.
  render(ctx, world, paused ? { keys: new Set(['p']) } : input);
  consumePressed(input);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Auto-pause when the tab is hidden, so a run never dies while the player
// looks away; and a tiny debug handle for play-testing from the console.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && world.screen === SCREEN_PLAY) paused = true;
});
window.addEventListener('blur', () => { input.keys.clear(); });
window.__astra = { world, input, startRun: () => startRun(world) };
