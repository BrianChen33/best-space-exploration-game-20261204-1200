// The expedition: the mission clock, the cargo hold, the credit purse, the
// discovery log, docking and mining, upgrades at Harbor Light, rescue when
// the tank runs dry, and the debrief that ends the run. The flight model and
// the scanner do their own jobs; this file owns what the mission means.
import {
  CARGO, DISCOVERY_CREDITS, DOCK, FUEL, MISSION_SECONDS, ORES, RANKS, UPGRADES,
} from './config.js';
import { collideCircle, createShip, shipSpeed, stepShip } from './flight.js';
import { createScanner, fireScan, stepScanner } from './scan.js';
import { SHIP } from './config.js';

export const EVENT_DISCOVER = 1;
export const EVENT_DOCK = 2;
export const EVENT_SOLD = 4;
export const EVENT_ADRIFT = 8;
export const EVENT_OVER = 16;
export const EVENT_UPGRADE = 32;
export const EVENT_HIT = 64;

export function createExpedition(map) {
  const home = map.siteById('harbor');
  return {
    map,
    ship: createShip(home),
    scanner: createScanner(),
    clock: MISSION_SECONDS,
    credits: 0,
    cargo: [],
    log: [],
    discoveries: 0,
    docked: null,
    mining: 0,
    minedSite: null,
    navTarget: null,
    upgrades: { tank: false, scanner: false, cargo: false, engine: false },
    over: false,
    overReason: '',
    debrief: null,
    lowFuelWarned: false,
    time: 0,
  };
}

export function cargoUnits(exp) {
  return exp.cargo.length;
}

export function cargoCapacity(exp) {
  return CARGO.capacity + (exp.upgrades.cargo ? 6 : 0);
}

export function cargoValue(exp) {
  return exp.cargo.reduce((sum, ore) => sum + ORES[ore].credits, 0);
}

export function engineMultiplier(exp) {
  return exp.upgrades.engine ? 1.25 : 1;
}

export function logEntry(exp, text) {
  const left = Math.max(0, Math.ceil(exp.clock));
  const stamp = `T-${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  exp.log.unshift({ stamp, text });
  if (exp.log.length > 4) exp.log.length = 4;
}

function addDiscovery(exp, site) {
  if (site.findsLogged >= site.finds.length) return null;
  const find = site.finds[site.findsLogged];
  site.findsLogged += 1;
  exp.discoveries += 1;
  exp.credits += DISCOVERY_CREDITS;
  logEntry(exp, `${find.name} — ${find.text} (+${DISCOVERY_CREDITS}cr)`);
  if (find.bonus === 'scanner') {
    exp.scanner.range += 120;
    logEntry(exp, 'Scanner boosted: +120 range');
  } else if (find.bonus === 'fuel') {
    exp.ship.fuel = Math.min(exp.ship.maxFuel, exp.ship.fuel + 20);
    logEntry(exp, 'Fuel seep tapped: +20 fuel');
  } else if (find.bonus === 'reveal') {
    for (const other of exp.map.sites) other.revealed = true;
    logEntry(exp, 'Survey beacon: whole system charted');
  }
  return find;
}

function finishMining(exp) {
  const site = exp.minedSite;
  exp.minedSite = null;
  exp.mining = 0;
  if (!site || !site.yield) return 0;
  const room = cargoCapacity(exp) - cargoUnits(exp);
  const load = Math.min(room, site.yield.units, site.yieldLeft);
  for (let i = 0; i < load; i += 1) exp.cargo.push(site.yield.ore);
  site.yieldLeft -= load;
  if (load > 0) {
    logEntry(exp, `Mined ${load} ${ORES[site.yield.ore].name} at ${site.name}`);
  } else if (room === 0) {
    logEntry(exp, `Hold full — no room for ${site.name} ore`);
  } else {
    logEntry(exp, `${site.name} is mined out`);
  }
  return EVENT_DOCK;
}

function dockAt(exp, site) {
  exp.docked = site;
  exp.ship.vx = 0;
  exp.ship.vy = 0;
  const found = addDiscovery(exp, site);
  if (site.id === 'harbor') {
    const value = cargoValue(exp);
    if (value > 0) {
      exp.credits += value;
      exp.cargo = [];
      logEntry(exp, `Sold cargo at Harbor Light (+${value}cr)`);
    }
    exp.ship.fuel = exp.ship.maxFuel;
    return value > 0 || found ? (value > 0 ? EVENT_SOLD : EVENT_DISCOVER) : EVENT_DOCK;
  }
  if (site.yield && site.yieldLeft > 0 && cargoUnits(exp) < cargoCapacity(exp)) {
    exp.mining = DOCK.mineSeconds;
    exp.minedSite = site;
  }
  return found ? EVENT_DISCOVER : EVENT_DOCK;
}

function buyUpgrade(exp, id) {
  const upgrade = UPGRADES.find((u) => u.id === id);
  if (!upgrade || exp.upgrades[id] || exp.credits < upgrade.cost) return 0;
  if (!exp.docked || exp.docked.id !== 'harbor') return 0;
  exp.credits -= upgrade.cost;
  exp.upgrades[id] = true;
  if (id === 'tank') {
    exp.ship.maxFuel += 40;
    exp.ship.fuel = exp.ship.maxFuel;
  }
  logEntry(exp, `Bought ${upgrade.name} (−${upgrade.cost}cr)`);
  return EVENT_UPGRADE;
}

function endExpedition(exp, reason) {
  exp.over = true;
  exp.overReason = reason;
  if (reason === 'time') {
    const value = cargoValue(exp);
    if (value > 0) {
      const recovered = Math.floor(value / 2);
      exp.credits += recovered;
      exp.cargo = [];
      logEntry(exp, `Window closed — drones recovered cargo (+${recovered}cr)`);
    }
  }
  const rank = RANKS.find((r) => exp.credits >= r.min) ?? RANKS[RANKS.length - 1];
  exp.debrief = {
    reason,
    credits: exp.credits,
    discoveries: exp.discoveries,
    rank: rank.title,
  };
  return EVENT_OVER;
}

/** One fixed step of the mission. `input` carries turn/thrust/retro; `actions` the one-shots. */
export function stepExpedition(exp, dt, input, actions) {
  if (exp.over) return 0;
  let events = 0;
  exp.time += dt;
  exp.clock -= dt;
  if (exp.clock <= 0) {
    exp.clock = 0;
    return endExpedition(exp, 'time');
  }
  const ship = exp.ship;
  stepScanner(exp.scanner, dt);

  // The belt rocks drift on their own.
  for (const rock of exp.map.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += rock.spin * dt;
    const dx = rock.x - 390;
    const dy = rock.y - 395;
    const dist = Math.hypot(dx, dy);
    if (dist > 110) {
      rock.vx = -Math.sign(dx) * Math.abs(rock.vx);
      rock.vy = -Math.sign(dy) * Math.abs(rock.vy);
    }
  }

  if (exp.docked) {
    // Docked: mining ticks, launch on confirm or dock key.
    if (exp.mining > 0) {
      exp.mining -= dt;
      if (exp.mining <= 0) events |= finishMining(exp);
    }
    if (actions.confirm || actions.dock) {
      const site = exp.docked;
      exp.docked = null;
      ship.x = site.x + Math.cos(ship.angle) * (site.radius + 22);
      ship.y = site.y + Math.sin(ship.angle) * (site.radius + 22);
      ship.vx = Math.cos(ship.angle) * 40;
      ship.vy = Math.sin(ship.angle) * 40;
    }
    if (actions.upgrade) events |= buyUpgrade(exp, actions.upgrade);
    return events;
  }

  const burned = stepShip(ship, dt, {
    turn: input.turn(),
    thrust: input.thrust(),
    retro: input.retro(),
  }, engineMultiplier(exp));
  ship.fuel = Math.max(0, ship.fuel - burned);
  if (ship.fuel <= FUEL.lowWarning && !exp.lowFuelWarned) {
    exp.lowFuelWarned = true;
    logEntry(exp, 'Fuel low — head for Harbor Light');
  }
  if (ship.fuel > FUEL.lowWarning) exp.lowFuelWarned = false;

  // Collisions with planets and rocks.
  for (const obstacle of exp.map.obstacles()) {
    const damage = obstacle.radius >= 15 && obstacle.id ? SHIP.collisionDamage : SHIP.asteroidDamage;
    if (collideCircle(ship, obstacle, damage)) {
      events |= EVENT_HIT;
      logEntry(exp, `Hull scrape — ${ship.hull}% left`);
    }
  }
  if (ship.hull <= 0) return endExpedition(exp, 'hull');

  // Adrift: no fuel, no thrust — a rescue tug brings the ship home.
  if (ship.fuel <= 0 && shipSpeed(ship) < 5) {
    const home = exp.map.siteById('harbor');
    ship.x = home.x;
    ship.y = home.y + home.radius + 24;
    ship.vx = 0;
    ship.vy = 0;
    ship.fuel = FUEL.rescueFuel;
    exp.credits = Math.max(0, exp.credits - FUEL.rescueCost);
    exp.clock = Math.max(0, exp.clock - FUEL.rescueTime);
    logEntry(exp, `Rescued by tug (−${FUEL.rescueCost}cr, −${FUEL.rescueTime}s)`);
    events |= EVENT_ADRIFT;
    return events;
  }

  // Clicks first: a site sets the nav target; the on-screen buttons queue
  // the same actions the keys do, so both paths run exactly once below.
  for (const click of actions.clicks) {
    const site = exp.map.visibleSites().find((s) => Math.hypot(s.x - click.x, s.y - click.y) < s.radius + 10);
    if (site) {
      exp.navTarget = site.id;
      continue;
    }
    if (click.y >= 436 && click.y <= 466) {
      if (click.x >= 560 && click.x <= 650) actions.scan = true;
      else if (click.x >= 660 && click.x <= 750) actions.dock = true;
    }
  }

  // Scan.
  if (actions.scan) {
    const result = fireScan(exp.scanner, ship, exp.map, (kind, site) => {
      if (kind === 'reveal') {
        addDiscovery(exp, site);
        events |= EVENT_DISCOVER;
      } else if (kind === 'discover') {
        if (addDiscovery(exp, site)) events |= EVENT_DISCOVER;
      }
    });
    if (result === 'fired') logEntry(exp, 'Scan pulse sent');
    else if (result === 'no-fuel') logEntry(exp, 'Scan failed — no fuel');
  }

  // Docking: near a place and slow enough.
  if (actions.dock) {
    const near = dockableSite(exp);
    if (near) events |= dockAt(exp, near);
    else logEntry(exp, 'Too far or too fast to dock');
  }

  if (actions.upgrade && exp.docked) events |= buyUpgrade(exp, actions.upgrade);

  return events;
}

/** Whether the ship may land at this place right now. */
export function isDockableSite(exp, site) {
  const ship = exp.ship;
  const dist = Math.hypot(site.x - ship.x, site.y - ship.y);
  return dist < site.radius + DOCK.radiusPad && shipSpeed(ship) < DOCK.maxSpeed;
}

/** The nearest dockable place and whether the ship may land there. */
export function dockableSite(exp) {
  let best = null;
  let bestDist = Infinity;
  for (const site of exp.map.visibleSites()) {
    if (!isDockableSite(exp, site)) continue;
    const dist = Math.hypot(site.x - exp.ship.x, site.y - exp.ship.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = site;
    }
  }
  return best;
}
