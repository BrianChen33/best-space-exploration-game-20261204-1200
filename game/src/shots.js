// The screenshot scenes behind ?shot=cover|scan|gleam|debrief. Each one plays
// the real rules forward from a fresh expedition for a fixed script, steered
// by a small autopilot (a velocity servo: aim for a speed toward the waypoint
// that shrinks as it closes, thrust along the velocity error, brake while
// turning around), so the frame is what a short game really looks like and
// the same seed always gives the same frame.
import { STEP } from './config.js';
import { isDockableSite, stepExpedition } from './expedition.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const MAX_STEPS = 20000;

/** Velocity-servo steering toward a point `standoff` px from a site's centre,
 * along the ship-to-site line: the ship stops on that ring instead of flying
 * into the planet. Returns turn/thrust/retro. */
function flyControl(exp, site, standoff = 0) {
  const ship = exp.ship;
  const dx = site.x - ship.x;
  const dy = site.y - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  const tx = site.x - (dx / dist) * standoff;
  const ty = site.y - (dy / dist) * standoff;
  const tdx = tx - ship.x;
  const tdy = ty - ship.y;
  const tdist = Math.hypot(tdx, tdy);
  const want = Math.min(70, tdist * 1.1);
  const dvx = (tdx / Math.max(1, tdist)) * want - ship.vx;
  const dvy = (tdy / Math.max(1, tdist)) * want - ship.vy;
  const err = Math.hypot(dvx, dvy);
  const desired = Math.atan2(dvy, dvx);
  let diff = desired - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const speed = Math.hypot(ship.vx, ship.vy);
  // Brake zone: close to the planet and still fast — shed speed outright
  // instead of steering into the rock while turning around.
  const braking = dist < site.radius + 80 && speed > 20;
  return {
    turn: diff > 0.15 ? 1 : diff < -0.15 ? -1 : 0,
    thrust: !braking && Math.abs(diff) < 0.7 && err > 12,
    retro: braking || (err > 12 && Math.abs(diff) > 2.2),
  };
}

/** Fly close to a site and slow down; done when near and slow. */
function flyTo(site) {
  return {
    update: (exp) => flyControl(exp, site, site.radius + 55),
    done(exp) {
      const ship = exp.ship;
      const dist = Math.hypot(site.x - ship.x, site.y - ship.y);
      return dist < site.radius + 70 && Math.hypot(ship.vx, ship.vy) < 45;
    },
  };
}

/** Fly to a bare point (a waypoint around a hazard); done when close and slow. */
function flyToPoint(x, y) {
  const point = { x, y, radius: 0 };
  return {
    update: (exp) => flyControl(exp, point, 0),
    done(exp) {
      const ship = exp.ship;
      const dist = Math.hypot(x - ship.x, y - ship.y);
      return dist < 30 && Math.hypot(ship.vx, ship.vy) < 45;
    },
  };
}

/** Fly in, press dock once when this place is dockable, retry after a short
 * pause. The approach point sits on the target's ring where the ship has the
 * most room: of twelve points around the ring, the one whose point and whose
 * flight path from the ship keep clearest of every other place. A wrong dock
 * launches again and retries. */
function landAt(site) {
  let pressedAt = -1;
  let approach = null;
  return {
    update(exp) {
      if (exp.docked === site) return {};
      if (exp.docked) return { confirm: true };
      if (!approach) {
        approach = bestApproach(exp, site);
      }
      if (isDockableSite(exp, site)) {
        if (pressedAt < 0) {
          pressedAt = exp.time;
          return { dock: true };
        }
        if (exp.time - pressedAt > 0.5) pressedAt = -1;
        return {};
      }
      return flyControl(exp, approach, 0);
    },
    done: (exp) => exp.docked === site,
  };
}

/** Distance from a point to a segment, for path clearance. */
function segmentDistance(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/** The ring point around `site` with the clearest point and flight path. */
function bestApproach(exp, site) {
  const ship = exp.ship;
  let best = null;
  let bestScore = -Infinity;
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    const px = site.x + Math.cos(angle) * (site.radius + 36);
    const py = site.y + Math.sin(angle) * (site.radius + 36);
    let score = Infinity;
    for (const other of exp.map.sites) {
      if (other === site || !other.revealed) continue;
      const clearance = Math.hypot(other.x - px, other.y - py) - other.radius - 19;
      const path = segmentDistance(other.x, other.y, ship.x, ship.y, px, py) - other.radius - 19;
      score = Math.min(score, clearance, path);
    }
    if (score > bestScore) {
      bestScore = score;
      best = { x: px, y: py, radius: 0 };
    }
  }
  return best;
}

/** Wait for mining to finish (immediate at Harbor Light, where there is none). */
function waitMining() {
  return {
    update: () => ({}),
    done: (exp) => exp.docked === null || exp.mining <= 0,
  };
}

/** Launch from a dock; done once the ship is free. */
function launch() {
  return {
    update: () => ({ confirm: true }),
    done: (exp) => exp.docked === null,
  };
}

/** Fire one scan; done once a fresh pulse is flying (a stale cooldown from
 * an earlier scan does not count — the step keeps pressing until it fires). */
function scan() {
  let started = null;
  let startTime = 0;
  let armed = false;
  return {
    update(exp) {
      if (!armed) {
        started = exp.scanner.pulse;
        startTime = exp.time;
        armed = true;
      }
      return { scan: true };
    },
    done(exp) {
      return (exp.scanner.pulse !== null && exp.scanner.pulse !== started)
        || (armed && exp.time - startTime > 8);
    },
  };
}

/** Hold still (or keep flying, with `control`) until the predicate is true. */
function holdUntil(predicate, control) {
  return {
    update: control || (() => ({})),
    done: predicate,
  };
}

function makePilot(script) {
  let index = 0;
  return {
    done: () => index >= script.length,
    control(exp) {
      while (index < script.length && script[index].done(exp)) index += 1;
      const step = script[index];
      if (!step) return { turn: 0, thrust: false, retro: false };
      return step.update(exp) || {};
    },
  };
}

function runScript(exp, script) {
  const pilot = makePilot(script);
  for (let i = 0; i < MAX_STEPS && !pilot.done(); i += 1) {
    const c = pilot.control(exp);
    stepExpedition(exp, STEP, {
      turn: () => c.turn || 0,
      thrust: () => !!c.thrust,
      retro: () => !!c.retro,
    }, {
      scan: !!c.scan,
      dock: !!c.dock,
      confirm: !!c.confirm,
      upgrade: c.upgrade || null,
      clicks: [],
    });
  }
  return exp;
}

function site(exp, id) {
  return exp.map.siteById(id);
}

/**
 * Set `exp` to the named scene and return the screen to draw over it.
 * cover: three landings, then mid-flight toward Dune with a full log.
 * scan: fly to the Veil and fire the pulse that reveals it.
 * gleam: four landings out to Gleam, frozen while mining the crystal world.
 * debrief: a whole run home, then the clock runs out at Harbor Light.
 */
export function stageShot(name, exp) {
  if (name === 'scan') {
    const veil = site(exp, 'veil');
    runScript(exp, [
      // North of Tide's shallow seas, then in to the Veil.
      flyToPoint(280, 230),
      flyTo(veil),
      scan(),
      holdUntil((e) => e.scanner.pulse !== null && e.scanner.pulse.age >= 0.45),
    ]);
    return { screen: SCREEN_PLAY, best: exp.credits };
  }
  if (name === 'gleam') {
    runScript(exp, [
      landAt(site(exp, 'cinder')), waitMining(), launch(),
      landAt(site(exp, 'verdant')), waitMining(), launch(),
      landAt(site(exp, 'ember')), waitMining(), launch(),
      landAt(site(exp, 'gleam')), waitMining(),
    ]);
    return { screen: SCREEN_PLAY, best: exp.credits };
  }
  if (name === 'debrief') {
    runScript(exp, [
      flyTo(site(exp, 'cinder')), scan(),
      landAt(site(exp, 'cinder')), waitMining(), launch(),
      flyTo(site(exp, 'verdant')), scan(),
      landAt(site(exp, 'verdant')), waitMining(), launch(),
      // Down the east lane to Gleam, threading east of the Veil and clear
      // of Tempest. (Clearances verified: the long leg keeps 8+ px off the
      // Veil's shell; every other leg keeps 10+ px.)
      flyToPoint(376, 168),
      flyToPoint(408, 184),
      flyToPoint(440, 200),
      flyToPoint(664, 424),
      flyToPoint(696, 472),
      flyToPoint(728, 456),
      landAt(site(exp, 'gleam')), waitMining(), launch(),
      // Home by the charted lane: north of Gleam, past Ember and the Veil,
      // then down the west side to Harbor Light. (Clearances verified: every
      // leg keeps 10+ px off every world and 100+ px off the Hollow belt.)
      flyToPoint(744, 408),
      flyToPoint(712, 376),
      flyToPoint(536, 376),
      flyToPoint(450, 190),
      flyToPoint(264, 200),
      flyToPoint(104, 360),
      landAt(site(exp, 'harbor')), waitMining(),
      holdUntil((e) => e.over),
    ]);
    return { screen: SCREEN_OVER, best: exp.credits };
  }
  // cover (default)
  runScript(exp, [
    landAt(site(exp, 'rust')), waitMining(), launch(),
    landAt(site(exp, 'cinder')), waitMining(), launch(),
    landAt(site(exp, 'verdant')), waitMining(), launch(),
    holdUntil((e) => e.time >= 42, (e) => flyControl(e, site(e, 'dune'), site(e, 'dune').radius + 40)),
  ]);
  return { screen: SCREEN_PLAY, best: exp.credits };
}
