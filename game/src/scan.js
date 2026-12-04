// The scanner: one pulse that answers. Firing costs fuel and starts a
// cooldown; the ring expands for a little over a second, and anything hidden
// inside its reach is revealed. A scan beside a known place answers its
// second discovery, so a scan changes the next move instead of just lighting
// the map.
import { DISCOVERY_CREDITS, SCAN } from './config.js';

export function createScanner() {
  return { cooldown: 0, pulse: null, range: SCAN.range };
}

export function stepScanner(scanner, dt) {
  if (scanner.cooldown > 0) scanner.cooldown -= dt;
  if (scanner.pulse) {
    scanner.pulse.age += dt;
    if (scanner.pulse.age >= SCAN.pulseSeconds) scanner.pulse = null;
  }
}

/**
 * Fire a scan from the ship. Returns 'fired' or the reason it cannot fire.
 * Discoveries and reveals are reported back through the `report` callback so
 * the expedition (which owns the log) can record them.
 */
export function fireScan(scanner, ship, map, report) {
  if (scanner.cooldown > 0) return 'cooling';
  if (ship.fuel < 2) return 'no-fuel';
  scanner.cooldown = SCAN.cooldown;
  scanner.pulse = { x: ship.x, y: ship.y, age: 0, max: scanner.range };
  const revealedBefore = new Set(map.sites.filter((s) => s.revealed).map((s) => s.id));
  let revealed = 0;
  for (const site of map.sites) {
    const dist = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (!site.revealed && dist - site.radius <= scanner.range) {
      site.revealed = true;
      revealed += 1;
      report('reveal', site);
    }
  }
  // Only places already on the chart before this pulse answer a second
  // discovery: a world this pulse just revealed keeps its second find for
  // a later scan or a landing.
  for (const site of map.sites) {
    if (!revealedBefore.has(site.id) || site.findsLogged >= 2) continue;
    const dist = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (dist <= SCAN.discoverRadius) {
      report('discover', site);
    }
  }
  report('scanned', { revealed });
  return 'fired';
}

export function scanProgress(scanner) {
  if (!scanner.pulse) return 0;
  return Math.min(1, scanner.pulse.age / SCAN.pulseSeconds);
}

export function discoveryBonus() {
  return DISCOVERY_CREDITS;
}
