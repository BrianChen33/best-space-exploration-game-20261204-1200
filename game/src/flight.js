// The ship: Newtonian drift on purpose. Thrust accelerates along the nose,
// retro brakes against the velocity, and a gentle drag keeps a slide from
// lasting forever. Collisions bounce off planets and rocks and cost hull;
// the ship is briefly invulnerable after a hit so one rock cannot end a run.
import { FUEL, SHIP } from './config.js';

export function createShip(home) {
  return {
    x: home.x,
    y: home.y + home.radius + 44,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 4,
    fuel: FUEL.max,
    maxFuel: FUEL.max,
    hull: SHIP.hull,
    invulnerable: 0,
    thrusting: false,
    braking: false,
    trail: [],
  };
}

/**
 * Advance the ship one fixed step. `engine` is the thrust multiplier from
 * upgrades. Returns the fuel burned this step (the expedition owns the tank).
 */
export function stepShip(ship, dt, input, engine) {
  ship.angle += input.turn * SHIP.turnSpeed * dt;
  ship.thrusting = false;
  ship.braking = false;
  let burned = 0;
  if (ship.fuel > 0) {
    if (input.thrust) {
      const accel = SHIP.thrustAccel * engine;
      ship.vx += Math.cos(ship.angle) * accel * dt;
      ship.vy += Math.sin(ship.angle) * accel * dt;
      ship.thrusting = true;
      burned = FUEL.thrustBurn * dt;
    } else if (input.retro) {
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 1) {
        const cut = Math.min(speed, SHIP.retroDecel * dt);
        ship.vx -= (ship.vx / speed) * cut;
        ship.vy -= (ship.vy / speed) * cut;
        ship.braking = true;
        burned = FUEL.retroBurn * dt;
      }
    }
  }
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The map's edges are a soft wall: bounce, do not trap.
  const margin = 14;
  if (ship.x < margin) { ship.x = margin; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > 768 - margin) { ship.x = 768 - margin; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 64 + margin) { ship.y = 64 + margin; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > 480 - margin) { ship.y = 480 - margin; ship.vy = -Math.abs(ship.vy) * 0.5; }
  if (ship.invulnerable > 0) ship.invulnerable -= dt;
  if (ship.thrusting) {
    ship.trail.push({ x: ship.x - Math.cos(ship.angle) * 12, y: ship.y - Math.sin(ship.angle) * 12, life: 0.5 });
  }
  for (let i = ship.trail.length - 1; i >= 0; i -= 1) {
    ship.trail[i].life -= dt;
    if (ship.trail[i].life <= 0) ship.trail.splice(i, 1);
  }
  if (ship.trail.length > 60) ship.trail.splice(0, ship.trail.length - 60);
  return burned;
}

/** Bounce the ship off a circle (a planet or a rock). Returns true on a hit. */
export function collideCircle(ship, circle, damage) {
  const dx = ship.x - circle.x;
  const dy = ship.y - circle.y;
  const dist = Math.hypot(dx, dy);
  const min = circle.radius + SHIP.radius;
  if (dist >= min || dist === 0) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  ship.x = circle.x + nx * min;
  ship.y = circle.y + ny * min;
  const into = ship.vx * nx + ship.vy * ny;
  if (into < 0) {
    ship.vx -= 1.6 * into * nx;
    ship.vy -= 1.6 * into * ny;
  }
  if (ship.invulnerable <= 0) {
    ship.hull = Math.max(0, ship.hull - damage);
    ship.invulnerable = SHIP.invulnerable;
    return true;
  }
  return false;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
