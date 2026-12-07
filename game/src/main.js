// EMBER BELT — game loop, state machine and wiring. The loop runs on a
// fixed 60 Hz step; rendering follows the camera. `?shot=start|play|end`
// renders one deterministic screenshot state instead of playing.
import { BEST_KEY, SCAN, SHIP, STEP, VIEW } from './config.js';
import { bindInput, createInput } from './input.js';
import { draw } from './render.js';
import { buildShotState, flyTo } from './shots.js';
import { addLog, allScanned, computeScore, nearStation, stepMine, stepScan } from './scan.js';
import { createShip, stepShip } from './ship.js';
import { createWorld } from './world.js';
import {
  ensureAudio,
  playClick,
  playDiscovered,
  playDock,
  playScanTick,
  playThud,
  setThrust,
} from './audio.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function newState(seedValue) {
  const world = createWorld(seedValue);
  return {
    screen: 'title',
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
    best: Number(window.localStorage?.getItem(BEST_KEY) || 0),
    overReason: null,
  };
}

let state = shotName ? buildShotState(shotName, seed) : newState((Math.random() * 1e9) | 0);
const input = createInput();
let scanMouse = false;
let scanTickAt = 0;

function viewToWorld(px, py) {
  const rect = canvas.getBoundingClientRect();
  const vx = (px - rect.left) * (canvas.width / rect.width);
  const vy = (py - rect.top) * (canvas.height / rect.height);
  const camX = Math.max(0, Math.min(state.world.width - VIEW.width, state.ship.x - VIEW.width / 2));
  const camY = Math.max(0, Math.min(state.world.height - VIEW.height, state.ship.y - VIEW.height / 2));
  return { x: vx + camX, y: vy + camY };
}

function handleClick() {
  if (state.screen === 'title') {
    launch();
    return;
  }
  if (state.screen !== 'play' || !input.click) return;
  const w = viewToWorld(input.click.x, input.click.y);
  input.click = null;
  // Clicking near an unscanned site starts a scan while held; any other
  // click sets an autopilot course.
  const site = state.world.sites.find(
    (s) => !s.scanned && Math.hypot(s.x - w.x, s.y - w.y) - s.radius < SCAN.range,
  );
  if (site) {
    scanMouse = true;
    state.navTarget = { x: site.x + site.radius + 90, y: site.y };
  } else {
    state.navTarget = w;
    scanMouse = false;
  }
}

function launch() {
  ensureAudio();
  playClick();
  state.screen = 'play';
  addLog(state.log, 0, 'Launched from Meridian Station. Survey the belt.');
}

function restart() {
  const best = state.best;
  state = newState((Math.random() * 1e9) | 0);
  state.best = best;
  state.screen = 'play';
  addLog(state.log, 0, 'Launched from Meridian Station. Survey the belt.');
}

bindInput(input, canvas, () => ensureAudio());
window.addEventListener('pointerup', () => {
  scanMouse = false;
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyR' && (state.screen === 'over' || state.screen === 'complete')) restart();
  if (e.code === 'Enter' && state.screen === 'title') launch();
});

function collide(state, dt) {
  const ship = state.ship;
  // Asteroids: a fast hit costs hull and bounces the ship off.
  for (const a of state.world.asteroids) {
    const dx = ship.x - a.x;
    const dy = ship.y - a.y;
    const d = Math.hypot(dx, dy);
    const min = a.r + SHIP.radius;
    if (d < min && d > 0.01) {
      const nx = dx / d;
      const ny = dy / d;
      const into = ship.vx * nx + ship.vy * ny;
      ship.x = a.x + nx * min;
      ship.y = a.y + ny * min;
      if (into < 0) {
        ship.vx -= 1.6 * into * nx;
        ship.vy -= 1.6 * into * ny;
      }
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 130 && ship.invulnerable <= 0) {
        ship.hull -= 14;
        ship.invulnerable = 1.2;
        playThud();
        addLog(state.log, state.time, 'Hull strike on a rock — hull -14.');
      }
    }
  }
  // Planets and the star are solid: slide off, no damage.
  const solids = [
    ...state.world.sites.filter((s) => s.body !== 'belt' && s.body !== 'anomaly').map((s) => ({ x: s.x, y: s.y, r: s.radius })),
    { x: state.world.star.x, y: state.world.star.y, r: state.world.star.r },
  ];
  for (const s of solids) {
    const dx = ship.x - s.x;
    const dy = ship.y - s.y;
    const d = Math.hypot(dx, dy);
    const min = s.r + SHIP.radius;
    if (d < min && d > 0.01) {
      const nx = dx / d;
      const ny = dy / d;
      ship.x = s.x + nx * min;
      ship.y = s.y + ny * min;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= into * nx;
        ship.vy -= into * ny;
      }
    }
  }
}

function emitThrust(state, dt) {
  const ship = state.ship;
  if (!ship.thrusting) return;
  const bx = ship.x - Math.cos(ship.angle) * 16;
  const by = ship.y - Math.sin(ship.angle) * 16;
  for (let i = 0; i < 2; i++) {
    state.particles.push({
      x: bx + (Math.random() - 0.5) * 6,
      y: by + (Math.random() - 0.5) * 6,
      vx: -Math.cos(ship.angle) * 90 + (Math.random() - 0.5) * 40,
      vy: -Math.sin(ship.angle) * 90 + (Math.random() - 0.5) * 40,
      r: 2 + Math.random() * 2,
      life: 0.5,
      max: 0.5,
      color: Math.random() < 0.5 ? '#ff9a3c' : '#ffd27d',
    });
  }
  if (state.particles.length > 140) state.particles.splice(0, state.particles.length - 140);
}

function update(dt) {
  if (state.screen === 'title') return;
  if (state.screen === 'over' || state.screen === 'complete') return;
  state.time += dt;
  const ship = state.ship;
  // Autopilot: a clicked course flies itself until arrival or override.
  if (state.navTarget) {
    const arrived = flyTo(state, state.navTarget.x, state.navTarget.y, dt);
    if (arrived) state.navTarget = null;
    if (input.up || input.left || input.right || input.down) {
      state.navTarget = null;
    }
  } else {
    stepShip(ship, input, dt);
  }
  for (const a of state.world.asteroids) a.rot += a.spin * dt;
  collide(state, dt);
  emitThrust(state, dt);
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  setThrust(ship.thrusting);
  // Scanning and mining share the E key (and a held mouse press).
  const wantScan = input.scanKey || scanMouse;
  const found = stepScan(state, wantScan, dt);
  if (found) {
    playDiscovered();
    state.score = computeScore(state);
  } else if (state.scan && state.time - scanTickAt > 0.5) {
    scanTickAt = state.time;
    playScanTick();
  }
  const mined = stepMine(state, wantScan, dt);
  if (mined) playDiscovered();
  // Docking refuels; a full survey ends the mission at the dock.
  if (nearStation(ship)) {
    if (ship.fuel < 100) {
      ship.fuel = Math.min(100, ship.fuel + 45 * dt);
      state.hint = 'Docked at Meridian — refuelling…';
    }
    if (allScanned(state.world)) {
      state.screen = 'complete';
      state.score = computeScore(state);
      state.best = Math.max(state.best, state.score);
      try {
        window.localStorage?.setItem(BEST_KEY, String(state.best));
      } catch {
        // Private mode: the score still shows.
      }
      addLog(state.log, state.time, 'Docked at Meridian Station — survey complete.');
      playDock();
      setThrust(false);
      return;
    }
    if (!state.hint) state.hint = 'Docked at Meridian — refuelling…';
  } else if (state.scanTarget && !state.scanTarget.scanned) {
    state.hint = `Hold E to scan ${state.scanTarget.name}`;
  } else if (state.mineTarget) {
    state.hint = 'Hold E to mine this ice rock (+26 fuel)';
  } else if (ship.fuel < 25) {
    state.hint = 'Fuel low — mine ice or dock at Meridian Station';
  } else if (allScanned(state.world)) {
    state.hint = 'All sites surveyed — return to Meridian Station';
  } else {
    state.hint = '';
  }
  state.score = computeScore(state);
  // Endings.
  if (ship.fuel <= 0) {
    state.screen = 'over';
    state.overReason = 'fuel';
    setThrust(false);
  } else if (ship.hull <= 0) {
    state.screen = 'over';
    state.overReason = 'hull';
    setThrust(false);
  }
}

// Self-test (?selftest=1): drives the real input path — thrust, turn,
// click-to-fly, scan — then reports the result in document.title so a
// headless run can read it. Development aid only, not part of the game.
const selftest = params.get('selftest') === '1';
let selftestDone = false;
let selftestT = 0;
let selftestClicked = false;
function selftestDrive(dt) {
  if (selftestDone) return;
  selftestT += dt;
  if (state.screen === 'title' && selftestT > 0.5) launch();
  if (state.screen !== 'play') return;
  if (selftestT < 2.5) input.up = true;
  else if (selftestT < 3.5) {
    input.up = false;
    input.left = true;
  } else if (selftestT < 5) {
    input.left = false;
    input.up = true;
  } else {
    input.up = false;
    if (!selftestClicked) {
      selftestClicked = true;
      const site = state.world.sites.find((s) => s.id === 'theros');
      const camX = Math.max(0, Math.min(state.world.width - VIEW.width, state.ship.x - VIEW.width / 2));
      const camY = Math.max(0, Math.min(state.world.height - VIEW.height, state.ship.y - VIEW.height / 2));
      input.click = { x: site.x - camX, y: site.y - camY };
    }
  }
  if (state.scanTarget && !state.scanTarget.scanned) input.scanKey = true;
  if (selftestT > 40 || state.discovered > 0) {
    selftestDone = true;
    document.title = `SELFTEST ${JSON.stringify({
      t: Math.round(selftestT * 10) / 10,
      x: Math.round(state.ship.x),
      y: Math.round(state.ship.y),
      fuel: Math.round(state.ship.fuel),
      hull: Math.round(state.ship.hull),
      discovered: state.discovered,
      log: state.log.length,
      screen: state.screen,
    })}`;
  }
}

// Fixed-step loop.
let last = performance.now();
let acc = 0;
function frame(now) {
  const dtMs = Math.min(100, now - last);
  last = now;
  if (!shotName) {
    acc += dtMs / 1000;
    while (acc >= STEP) {
      handleClick();
      update(STEP);
      if (selftest) selftestDrive(STEP);
      acc -= STEP;
    }
  }
  draw(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
