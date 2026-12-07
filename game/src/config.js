// EMBER BELT — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, and the camera follows the ship across a larger world.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 4200, height: 3200 };
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  thrust: 260, // acceleration, units / s^2
  turn: 3.4, // radians / s
  drag: 0.35, // velocity decays by this share per second while coasting
  brake: 220,
  fuelMax: 100,
  fuelBurn: 2.2, // per second of thrust
  hullMax: 100,
};

export const SCAN = {
  range: 170, // must be this close to a site to scan it
  seconds: 2.0, // holding scan this long discovers the site
  dockRange: 120, // docking range at Meridian Station
  mineRange: 130, // mining range for ice asteroids
  mineSeconds: 1.2,
};

export const ASTEROID = {
  count: 46,
  minRadius: 10,
  maxRadius: 34,
  damageSpeed: 130, // impact above this speed hurts the hull
  damage: 14,
  iceChance: 0.35, // share of asteroids that are mineable ice
  iceFuel: 26, // fuel gained per mined ice rock
};

// Points for the mission score.
export const SCORE = {
  perSite: 120,
  perResource: 2, // per unit of resource value
  timeBonusPerSecond: 3, // bonus for finishing under the par time
  parSeconds: 420,
  fuelBonusPerUnit: 1, // leftover fuel at completion
};

// Original names for this fiction: a dying orange star, Solace, and the
// shattered belt around it. Nothing here copies a commercial game.
export const SITES = [
  {
    id: 'theros',
    name: 'Theros',
    kind: 'planet',
    body: 'rock',
    color: '#c96f4a',
    radius: 52,
    x: 1180,
    y: 940,
    resource: 'ferrum',
    yield: 34,
    blurb: 'Ferrum-rich crust, old mining cuts still visible.',
  },
  {
    id: 'veyl',
    name: 'Veyl',
    kind: 'moon',
    body: 'ice',
    color: '#9fd8e8',
    radius: 34,
    x: 2960,
    y: 760,
    resource: 'ice',
    yield: 30,
    blurb: 'A frozen moon. Its ice is drinking water and fuel.',
  },
  {
    id: 'kargath',
    name: 'Kargath',
    kind: 'planet',
    body: 'gas',
    color: '#d9a441',
    radius: 84,
    x: 3300,
    y: 2140,
    resource: 'helium',
    yield: 42,
    blurb: 'A banded gas giant. Skim Helium-3 from its clouds.',
  },
  {
    id: 'belt',
    name: 'The Shattered Belt',
    kind: 'field',
    body: 'belt',
    color: '#b8a7e6',
    radius: 150,
    x: 1250,
    y: 2150,
    resource: 'crystal',
    yield: 38,
    blurb: 'A dead world, broken. Crystals grow in its shards.',
  },
  {
    id: 'halcyon',
    name: 'SS Halcyon',
    kind: 'wreck',
    body: 'wreck',
    color: '#8fa3b8',
    radius: 40,
    x: 900,
    y: 2380,
    resource: 'data',
    yield: 26,
    blurb: 'A derelict survey ship, adrift for forty years.',
  },
  {
    id: 'whisper',
    name: 'The Whisper',
    kind: 'anomaly',
    body: 'anomaly',
    color: '#e86fb0',
    radius: 44,
    x: 3560,
    y: 1320,
    resource: 'data',
    yield: 30,
    blurb: 'A signal that answers back. Nobody knows why.',
  },
];

export const STATION = {
  name: 'Meridian Station',
  x: 2100,
  y: 480,
  radius: 46,
};

export const RESOURCE_NAMES = {
  ferrum: 'Ferrum',
  helium: 'Helium-3',
  ice: 'Ice',
  crystal: 'Crystal',
  data: 'Data',
};

export const PALETTE = {
  space: '#070a12',
  space2: '#0b1020',
  star: '#ffb347',
  starCore: '#ffe9b0',
  panel: 'rgba(10, 16, 30, 0.82)',
  panelEdge: 'rgba(140, 170, 220, 0.35)',
  text: '#e8eef7',
  muted: '#93a1b8',
  accent: '#6fd3e7',
  gold: '#f2c94c',
  danger: '#e5534b',
  good: '#7ddc8a',
  ship: '#dfe9f5',
  shipLight: '#f2f6fb',
  shipMid: '#c3d2e2',
  shipDark: '#7d92a8',
  shipLine: '#54687e',
  canopy: '#8fdcf2',
  canopyDeep: '#2b7ea6',
  flameCore: '#ffe9a8',
  flameMid: '#ff9a3c',
  flameEdge: '#ff5a2a',
  stationHull: '#c9d6e6',
  stationDark: '#33445e',
  stationPanel: '#274b7a',
  stationPanelLine: '#4d7ab5',
  rockLit: '#8a7a68',
  rockDark: '#37312b',
  iceLit: '#cfeef8',
  iceDark: '#3d6a7a',
  spaceDeep: '#04060d',
  spaceMid: '#0d1626',
  flame: '#ff9a3c',
  scan: '#6fd3e7',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

export const BEST_KEY = 'ember-belt.best';
