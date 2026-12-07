// Scanning, mining and the discovery log: the things that turn flying
// into surveying. A site is discovered once, by holding a scan near it;
// an ice rock is mined once, for fuel.
import { RESOURCE_NAMES, SCAN, SCORE, STATION } from './config.js';
import { nearestIceRock, nearestSite, siteById } from './world.js';

export function createLog() {
  return [];
}

export function addLog(log, time, text) {
  log.unshift({ t: time, text });
  if (log.length > 7) log.pop();
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// One scan step. `wantScan` is true while the player holds the scan key or
// the scan button. Returns 'discovered' with the site when a scan lands.
export function stepScan(state, wantScan, dt) {
  const { ship, world } = state;
  const site = nearestSite(world, ship.x, ship.y, SCAN.range);
  state.scanTarget = site;
  if (!site || site.scanned || !wantScan) {
    state.scan = null;
    return null;
  }
  if (!state.scan || state.scan.siteId !== site.id) {
    state.scan = { siteId: site.id, progress: 0 };
  }
  state.scan.progress += dt / SCAN.seconds;
  if (state.scan.progress >= 1) {
    site.scanned = true;
    state.scan = null;
    const res = site.resource;
    state.resources[res] = (state.resources[res] || 0) + site.yield;
    state.discovered += 1;
    addLog(
      state.log,
      state.time,
      `Scanned ${site.name} — ${RESOURCE_NAMES[res]} +${site.yield}. ${site.blurb}`,
    );
    return { type: 'discovered', site };
  }
  return null;
}

// One mining step near an ice rock. Returns the rock when it is mined out.
export function stepMine(state, wantMine, dt) {
  const { ship, world } = state;
  const rock = nearestIceRock(world, ship.x, ship.y, SCAN.mineRange);
  state.mineTarget = rock;
  if (!rock || !wantMine) {
    state.mine = null;
    return null;
  }
  if (!state.mine || state.mine.rock !== rock) {
    state.mine = { rock, progress: 0 };
  }
  state.mine.progress += dt / SCAN.mineSeconds;
  if (state.mine.progress >= 1) {
    rock.mined = true;
    state.mine = null;
    ship.fuel = Math.min(100, ship.fuel + 26);
    addLog(state.log, state.time, `Mined ice rock — fuel +26.`);
    return { type: 'mined', rock };
  }
  return null;
}

export function nearStation(ship) {
  return Math.hypot(ship.x - STATION.x, ship.y - STATION.y) < STATION.radius + SCAN.dockRange;
}

export function allScanned(world) {
  return world.sites.every((s) => s.scanned);
}

export function resourceTotal(resources) {
  return Object.values(resources).reduce((a, b) => a + b, 0);
}

export function computeScore(state) {
  const res = resourceTotal(state.resources);
  const timeBonus = Math.max(0, SCORE.parSeconds - state.time) * SCORE.timeBonusPerSecond;
  return Math.round(
    state.discovered * SCORE.perSite + res * SCORE.perResource + timeBonus + state.ship.fuel * SCORE.fuelBonusPerUnit,
  );
}

export function siteHint(site) {
  if (!site) return null;
  return site.scanned ? `${site.name} — surveyed` : `${site.name} — hold E to scan`;
}
