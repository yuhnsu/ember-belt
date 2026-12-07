// Deterministic screenshot states: the same seed always renders the same
// frame. Each state is built by actually playing the game — the autopilot
// flies, the scans land, the log fills — then one frame is rendered by the
// same renderer the player sees. No staged images, no hand-drawn frames.
import { SCAN } from './config.js';
import { createShip, stepShip, steerToward } from './ship.js';
import { addLog, allScanned, computeScore, nearStation, stepMine, stepScan } from './scan.js';
import { createWorld } from './world.js';

function baseState(seed) {
  const world = createWorld(seed);
  return {
    screen: 'play',
    time: 0,
    world,
    ship: createShip(),
    resources: { ferrum: 0, helium: 0, ice: 0, crystal: 0, data: 0 },
    discovered: 0,
    log: [],
    scan: null,
    scanTarget: null,
    mine: null,
    mineTarget: null,
    navTarget: null,
    particles: [],
    hint: '',
    score: 0,
    best: 0,
    overReason: null,
  };
}

// Autopilot: turn toward the point, thrust while aligned and slow, brake
// when close and fast. Returns true once the ship is at the point.
export function flyTo(state, tx, ty, dt) {
  const ship = state.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  const input = { up: false, down: false, left: false, right: false, autopilot: false };
  if (dist > 60) {
    const turning = steerToward(ship, tx, ty, dt);
    const want = Math.atan2(dy, dx);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (!turning && Math.abs(diff) < 0.5 && speed < 430) input.up = true;
    if (dist < 320 && speed > 130) input.down = true;
  } else if (speed > 40) {
    input.down = true;
  }
  stepShip(ship, input, dt);
  return dist <= 60 && speed < 60;
}

function stepWorld(state, dt) {
  // Asteroids drift.
  for (const a of state.world.asteroids) a.rot += a.spin * dt;
  state.time += dt;
}

function scanSite(state, site, dt) {
  // Fly to just outside the site, then hold the scan until it lands.
  const tx = site.x + (site.radius + 90);
  const ty = site.y;
  if (!flyTo(state, tx, ty, dt)) {
    stepWorld(state, dt);
    return false;
  }
  stepWorld(state, dt);
  const found = stepScan(state, true, dt);
  if (found) return true;
  return false;
}

function refuelAtStation(state, dt) {
  const st = state.world.station;
  flyTo(state, st.x, st.y + st.radius + 90, dt);
  stepWorld(state, dt);
  if (nearStation(state.ship)) {
    state.ship.fuel = Math.min(100, state.ship.fuel + 60 * dt);
    return state.ship.fuel > 95;
  }
  return false;
}

function playMission(state, stopAt, dt) {
  // Survey sites in order; refuel at the station whenever fuel runs low.
  const order = ['theros', 'veyl', 'kargath', 'belt', 'halcyon', 'whisper'];
  let guard = 0;
  for (const id of order) {
    if (stopAt && state.discovered >= stopAt) break;
    const site = state.world.sites.find((s) => s.id === id);
    if (state.ship.fuel < 45) {
      while (!refuelAtStation(state, dt) && guard++ < 60000) {}
    }
    guard = 0;
    while (!scanSite(state, site, dt) && guard++ < 60000) {
      if (state.ship.fuel <= 0) return;
    }
    guard = 0;
  }
}

export function buildShotState(name, seed) {
  const state = baseState(seed);
  const dt = 1 / 60;
  if (name === 'start') {
    state.screen = 'title';
    state.best = 0;
    return state;
  }
  if (name === 'play') {
    // Two sites surveyed, a third scan halfway through: the frame shows
    // the ship, a scan ring, a filled log and a growing cargo.
    playMission(state, 2, dt);
    const belt = state.world.sites.find((s) => s.id === 'belt');
    let guard = 0;
    while (guard++ < 60000) {
      const tx = belt.x + belt.radius + 90;
      const ty = belt.y;
      if (flyTo(state, tx, ty, dt)) break;
      stepWorld(state, dt);
    }
    state.screen = 'play';
    state.navTarget = null;
    // Hold the scan to about 60%.
    let ticks = 0;
    while (ticks++ < 6000) {
      stepWorld(state, dt);
      stepScan(state, true, dt);
      if (state.scan && state.scan.progress >= 0.6) break;
      if (!state.scan) break;
    }
    state.hint = 'Hold E to scan The Shattered Belt';
    state.score = computeScore(state);
    return state;
  }
  // 'end': the whole mission, then docked home with the report.
  playMission(state, null, dt);
  let guard = 0;
  while (!refuelAtStation(state, dt) && guard++ < 60000) {}
  state.screen = 'complete';
  state.score = computeScore(state);
  addLog(state.log, state.time, 'Docked at Meridian Station — survey complete.');
  return state;
}
