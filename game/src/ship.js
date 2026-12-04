// The survey ship: thrust, drift, autopilot, fuel and hull.
// Physics live here; the game rules that spend fuel or damage hull live in game.js.
import { WORLD_WIDTH, WORLD_HEIGHT } from './world.js';

export const SHIP_RADIUS = 14;
const THRUST = 300;        // px/s^2
const MAX_SPEED = 340;     // px/s
const DRAG = 0.35;         // velocity kept per second while coasting
const TURN_RATE = 5.2;     // rad/s toward a waypoint
const FUEL_DRAIN = 3.2;    // per second of thrust

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,   // nose up
    fuel: 100,
    hull: 100,
    thrusting: false,
    waypoint: null,        // { x, y } in world coords, or null
    invulnerableUntil: 0,
    flame: 0,              // 0..1 flicker for the render
  };
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

function clampSpeed(ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
}

export function updateShip(ship, input, dt, now) {
  let thrustX = 0;
  let thrustY = 0;
  const manual = input.keys.has('up') || input.keys.has('down')
    || input.keys.has('left') || input.keys.has('right');

  if (manual) {
    // Any manual thrust cancels the autopilot: the pilot is flying now.
    ship.waypoint = null;
    if (input.keys.has('up')) thrustY -= 1;
    if (input.keys.has('down')) thrustY += 1;
    if (input.keys.has('left')) thrustX -= 1;
    if (input.keys.has('right')) thrustX += 1;
  } else if (ship.waypoint) {
    // Autopilot: turn toward the waypoint and burn until close.
    const dx = ship.waypoint.x - ship.x;
    const dy = ship.waypoint.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 36) {
      ship.waypoint = null;
    } else {
      const want = Math.atan2(dy, dx);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turn = Math.max(-TURN_RATE * dt, Math.min(TURN_RATE * dt, diff));
      ship.angle += turn;
      // Burn only while roughly lined up, so the ship arcs in, not sideways.
      if (Math.abs(diff) < 0.9) {
        thrustX = Math.cos(ship.angle);
        thrustY = Math.sin(ship.angle);
      }
    }
  }

  const mag = Math.hypot(thrustX, thrustY);
  ship.thrusting = mag > 0 && ship.fuel > 0;
  if (ship.thrusting) {
    thrustX /= mag;
    thrustY /= mag;
    ship.vx += thrustX * THRUST * dt;
    ship.vy += thrustY * THRUST * dt;
    ship.angle = Math.atan2(thrustY, thrustX);
    ship.fuel = Math.max(0, ship.fuel - FUEL_DRAIN * dt);
    ship.flame = 0.7 + Math.random() * 0.3;
  } else {
    ship.flame = Math.max(0, ship.flame - dt * 4);
  }

  // Gentle drag so the ship coasts instead of sliding forever.
  const keep = Math.pow(DRAG, dt);
  ship.vx *= keep;
  ship.vy *= keep;
  clampSpeed(ship);

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The sector has edges: bounce softly off them.
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_WIDTH - 20) { ship.x = WORLD_WIDTH - 20; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_HEIGHT - 20) { ship.y = WORLD_HEIGHT - 20; ship.vy = -Math.abs(ship.vy) * 0.5; }

  return now;
}
