// The survey ship: Newtonian drift on purpose. Thrust pushes, nothing
// stops you but drag and your own brake, so a route costs fuel and a
// careless approach costs hull.
import { SHIP, STATION, WORLD } from './config.js';

export function createShip() {
  return {
    x: STATION.x,
    y: STATION.y + STATION.radius + 60,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    thrusting: false,
    invulnerable: 0,
  };
}

export function stepShip(ship, input, dt) {
  ship.thrusting = false;
  if (ship.invulnerable > 0) ship.invulnerable -= dt;
  const turning = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  ship.angle += turning * SHIP.turn * dt;
  const wantThrust = input.up || input.autopilot;
  if (wantThrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    ship.thrusting = true;
  }
  if (input.down) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 0) {
      const k = Math.max(0, speed - SHIP.brake * dt) / speed;
      ship.vx *= k;
      ship.vy *= k;
    }
  }
  const dragK = Math.pow(1 - SHIP.drag, dt); // per second, not per step
  ship.vx *= dragK;
  ship.vy *= dragK;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The edge of the charted belt: soft push back, never a wall of text.
  const m = 40;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > WORLD.width - m) { ship.x = WORLD.width - m; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > WORLD.height - m) { ship.y = WORLD.height - m; ship.vy = -Math.abs(ship.vy) * 0.4; }
}

// Steer the nose at a point (autopilot). Returns true while turning.
export function steerToward(ship, tx, ty, dt) {
  const want = Math.atan2(ty - ship.y, tx - ship.x);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const turn = Math.max(-SHIP.turn * dt, Math.min(SHIP.turn * dt, diff));
  ship.angle += turn;
  return Math.abs(diff) > 0.08;
}
