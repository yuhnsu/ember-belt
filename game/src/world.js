// The world: one star, one home station, six survey sites, an asteroid
// field and the background stars. Built once from a seed, never changed
// during a run except for what the player mines or discovers.
import { ASTEROID, SITES, STATION, WORLD } from './config.js';
import { makeRng, range } from './random.js';

export function createWorld(seed) {
  const rng = makeRng(seed);
  const stars = [];
  for (let i = 0; i < 340; i++) {
    stars.push({
      x: rng() * WORLD.width,
      y: rng() * WORLD.height,
      r: range(rng, 0.6, 2.1),
      tw: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.22,
      // Parallax layer, derived from the index so the rng stream — and
      // therefore every later world value — stays exactly the same.
      layer: i % 3 === 0 ? 0.25 : i % 3 === 1 ? 0.5 : 1,
    });
  }
  const nebula = [];
  for (let i = 0; i < 9; i++) {
    nebula.push({
      x: range(rng, 0, WORLD.width),
      y: range(rng, 0, WORLD.height),
      r: range(rng, 240, 520),
      hue: Math.floor(range(rng, 200, 290)),
      a: range(rng, 0.04, 0.09),
    });
  }
  const sites = SITES.map((s) => ({
    ...s,
    scanned: false,
    ring: s.body === 'gas',
    craters: s.body === 'rock' ? 5 : 0,
  }));
  const asteroids = [];
  for (let i = 0; i < ASTEROID.count; i++) {
    // Keep the launch lane near the station clear.
    let x = range(rng, 150, WORLD.width - 150);
    let y = range(rng, 150, WORLD.height - 150);
    if (Math.hypot(x - STATION.x, y - STATION.y) < 260) {
      y += 420;
    }
    const ice = rng() < ASTEROID.iceChance;
    asteroids.push({
      x,
      y,
      r: range(rng, ASTEROID.minRadius, ASTEROID.maxRadius),
      rot: range(rng, 0, Math.PI * 2),
      spin: range(rng, -0.25, 0.25),
      ice,
      mined: false,
      verts: Array.from({ length: 9 }, () => range(rng, 0.72, 1.18)),
    });
  }
  return {
    seed,
    width: WORLD.width,
    height: WORLD.height,
    star: { x: WORLD.width / 2, y: WORLD.height / 2, r: 150 },
    station: { ...STATION },
    sites,
    asteroids,
    stars,
    nebula,
  };
}

export function siteById(world, id) {
  return world.sites.find((s) => s.id === id);
}

export function nearestSite(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const s of world.sites) {
    const d = Math.hypot(s.x - x, s.y - y) - s.radius;
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

export function nearestIceRock(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const a of world.asteroids) {
    if (!a.ice || a.mined) continue;
    const d = Math.hypot(a.x - x, a.y - y) - a.r;
    if (d < bestD) {
      bestD = d;
      best = a;
    }
  }
  return best;
}
