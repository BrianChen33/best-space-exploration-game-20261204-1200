// The star map: twelve places from config, a seeded starfield, two nebula
// clouds, and the drifting rocks of the Hollow belt. Hidden places stay
// unrevealed until a scan finds them; a site's yield is mined out one landing
// at a time (rich sites take two visits to empty).
import { ASTEROIDS, FIELD, SITES } from './config.js';

export function createStarMap(random) {
  const stars = [];
  for (let i = 0; i < 170; i += 1) {
    stars.push({
      x: random.range(0, FIELD.width),
      y: random.range(FIELD.hudHeight, FIELD.height),
      r: random.range(0.5, 1.8),
      depth: random.pick([0.4, 0.7, 1]),
      twinkle: random.range(0, Math.PI * 2),
      colour: random.pick(['#ffffff', '#cfe8ff', '#ffe9c9', '#d8c9ff']),
    });
  }
  const nebulae = [
    { x: 620, y: 210, r: 130, colour: 'rgba(45, 27, 78, 0.55)' },
    { x: 170, y: 430, r: 110, colour: 'rgba(15, 58, 74, 0.5)' },
    { x: 430, y: 240, r: 90, colour: 'rgba(181, 23, 158, 0.28)' },
  ];
  const sites = SITES.map((site) => ({
    ...site,
    revealed: !site.hidden,
    findsLogged: 0,
    yieldLeft: site.yield ? site.yield.units * 2 : 0,
  }));
  const asteroids = [];
  for (let i = 0; i < ASTEROIDS.count; i += 1) {
    const angle = random.range(0, Math.PI * 2);
    const dist = random.range(30, 95);
    asteroids.push({
      x: 390 + Math.cos(angle) * dist,
      y: 395 + Math.sin(angle) * dist * 0.7,
      vx: random.range(ASTEROIDS.minSpeed, ASTEROIDS.maxSpeed) * (random.next() < 0.5 ? -1 : 1),
      vy: random.range(ASTEROIDS.minSpeed, ASTEROIDS.maxSpeed) * (random.next() < 0.5 ? -1 : 1),
      radius: random.range(ASTEROIDS.minRadius, ASTEROIDS.maxRadius),
      spin: random.range(-1.5, 1.5),
      angle: random.range(0, Math.PI * 2),
    });
  }
  return {
    stars,
    nebulae,
    sites,
    asteroids,
    siteById(id) {
      return sites.find((site) => site.id === id);
    },
    visibleSites() {
      return sites.filter((site) => site.revealed);
    },
    /** Everything the ship can hit: revealed sites plus the belt rocks. */
    obstacles() {
      return sites.filter((site) => site.revealed).concat(asteroids);
    },
  };
}
