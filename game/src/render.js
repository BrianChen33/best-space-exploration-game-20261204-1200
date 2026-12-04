// Every pixel the game draws: the starfield and nebulae, the twelve places
// (each kind reads as a place in one frame), the ship with its thrust flame
// and trail, the scan pulse, the HUD band, the discovery log, the buttons,
// and the title, pause and debrief screens. Logical canvas is 768x480.
import { DOCK, FIELD, FONT, ORES, PALETTE, UPGRADES } from './config.js';
import { cargoCapacity, cargoUnits, dockableSite } from './expedition.js';
import { scanProgress } from './scan.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** On-screen buttons, in logical coordinates. Shared with the click handling. */
export const BUTTONS = {
  scan: { x: 560, y: 436, w: 90, h: 30, label: 'SCAN [E]' },
  dock: { x: 660, y: 436, w: 90, h: 30, label: 'LAND [H]' },
  launch: { x: 284, y: 330, w: 200, h: 44, label: 'LAUNCH' },
  again: { x: 284, y: 392, w: 200, h: 44, label: 'FLY AGAIN' },
};

export function hitButton(x, y, screen, exp) {
  if (screen === SCREEN_TITLE) {
    const b = BUTTONS.launch;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return 'launch';
    return null;
  }
  if (screen === SCREEN_OVER) {
    const b = BUTTONS.again;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return 'again';
    return null;
  }
  if (screen !== SCREEN_PLAY || !exp) return null;
  if (exp.docked && exp.docked.id === 'harbor') {
    for (let i = 0; i < UPGRADES.length; i += 1) {
      const bx = 94 + i * 150;
      if (x >= bx && x <= bx + 140 && y >= 268 && y <= 308) return `upgrade:${UPGRADES[i].id}`;
    }
  }
  for (const key of ['scan', 'dock']) {
    const b = BUTTONS[key];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return key;
  }
  return null;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function resize() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = FIELD.width * scale;
    canvas.height = FIELD.height * scale;
    canvas.style.width = `${FIELD.width * scale}px`;
    canvas.style.height = `${FIELD.height * scale}px`;
  }
  window.addEventListener('resize', resize);
  resize();

  function drawBackground(map, time) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, '#0a0f22');
    g.addColorStop(1, PALETTE.space);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const neb of map.nebulae) {
      const rg = ctx.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.r);
      rg.addColorStop(0, neb.colour);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(neb.x, neb.y, neb.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const star of map.stars) {
      const tw = 0.55 + 0.45 * Math.sin(time * 2 + star.twinkle);
      ctx.globalAlpha = tw * star.depth;
      ctx.fillStyle = star.colour;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSite(site, time) {
    const { x, y, radius: r } = site;
    ctx.save();
    ctx.translate(x, y);
    if (site.kind === 'station') {
      ctx.fillStyle = '#2a2f3a';
      ctx.fillRect(-r, -6, r * 2, 12);
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(-r - 6, -10, 8, 20);
      ctx.fillRect(r - 2, -10, 8, 20);
      ctx.fillStyle = '#fff3c4';
      for (let i = -2; i <= 2; i += 1) {
        ctx.fillRect(i * 9 - 2, -3, 4, 6);
      }
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.5)';
      ctx.beginPath();
      ctx.arc(0, 0, r + 8, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
      g.addColorStop(0, site.colour);
      g.addColorStop(1, shade(site.colour, -60));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();
      if (site.kind === 'lava' || site.kind === 'volcanic') {
        ctx.strokeStyle = 'rgba(255, 220, 120, 0.9)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-r * 0.6, -r * 0.2);
        ctx.quadraticCurveTo(0, r * 0.25, r * 0.6, -r * 0.35);
        ctx.moveTo(-r * 0.4, r * 0.4);
        ctx.quadraticCurveTo(r * 0.1, r * 0.1, r * 0.5, r * 0.45);
        ctx.stroke();
      } else if (site.kind === 'ocean' || site.kind === 'water') {
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.62, 0.3, Math.PI * 0.9);
        ctx.arc(0, 0, r * 0.35, Math.PI * 1.1, Math.PI * 1.7);
        ctx.stroke();
      } else if (site.kind === 'giant') {
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 3;
        for (const band of [-0.45, 0, 0.45]) {
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.8, Math.PI * (0.15 + band * 0.2), Math.PI * (0.85 - band * 0.2));
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(238, 241, 245, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.5, r * 0.32, -0.25, 0, Math.PI * 2);
        ctx.stroke();
      } else if (site.kind === 'ice') {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(0, -r * 0.55, r * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(r * 0.3, r * 0.5, r * 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (site.kind === 'desert') {
        ctx.strokeStyle = 'rgba(120, 72, 20, 0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, r * 0.4, r * 0.7, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      } else if (site.kind === 'crystal') {
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        for (const [cx, cy, h] of [[-0.4, -0.1, 0.9], [0.1, 0.2, 1.1], [0.45, -0.3, 0.7]]) {
          ctx.beginPath();
          ctx.moveTo(cx * r - 3, cy * r);
          ctx.lineTo(cx * r, cy * r - h * r * 0.7);
          ctx.lineTo(cx * r + 3, cy * r);
          ctx.closePath();
          ctx.fill();
        }
      } else if (site.kind === 'belt') {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        for (const [cx, cy, cr] of [[-0.4, 0.2, 0.25], [0.3, -0.35, 0.2], [0.1, 0.45, 0.18]]) {
          ctx.beginPath();
          ctx.arc(cx * r, cy * r, cr * r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (site.kind === 'derelict') {
        ctx.strokeStyle = '#e8e0cc';
        ctx.lineWidth = 2;
        ctx.strokeRect(-r * 0.6, -r * 0.25, r * 1.2, r * 0.5);
        ctx.beginPath();
        ctx.moveTo(-r * 0.6, -r * 0.25);
        ctx.lineTo(-r * 0.9, -r * 0.6);
        ctx.moveTo(r * 0.6, r * 0.25);
        ctx.lineTo(r * 0.9, r * 0.55);
        ctx.stroke();
      } else if (site.kind === 'nebula') {
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.6, time * 0.4, time * 0.4 + Math.PI * 1.4);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.3, time * 0.4 + Math.PI, time * 0.4 + Math.PI * 2.2);
        ctx.stroke();
      }
    }
    ctx.restore();
    // Label: name above, ore below (only while there is ore left to mine).
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText(site.name, x, y - r - 16);
    if (site.yield && site.yieldLeft > 0) {
      const ore = ORES[site.yield.ore];
      ctx.fillStyle = ore.colour;
      ctx.font = `600 10px ${FONT}`;
      ctx.fillText(`${ore.short} ×${site.yieldLeft}`, x, y + r + 12);
    } else if (site.id === 'harbor') {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `600 10px ${FONT}`;
      ctx.fillText('FUEL · SELL · UPGRADES', x, y + r + 12);
    }
  }

  function drawShip(ship, time) {
    // Trail.
    for (const dot of ship.trail) {
      ctx.globalAlpha = Math.max(0, dot.life * 1.6);
      ctx.fillStyle = PALETTE.trail;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (ship.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.4;
    if (ship.thrusting) {
      const flick = 10 + Math.random() * 8;
      ctx.fillStyle = '#ffb454';
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-8 - flick, 0);
      ctx.lineTo(-8, 4);
      ctx.closePath();
      ctx.fill();
    }
    // Dart silhouette: white body, orange nose stripe, twin fins.
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-9, -7);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-9, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.shipTrim;
    ctx.fillRect(6, -2, 6, 4);
    ctx.fillStyle = '#7dd8ff';
    ctx.fillRect(-1, -2.5, 5, 5);
    ctx.restore();
  }

  function shade(hex, amount) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, (n >> 16) + amount));
    const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amount));
    const b = Math.max(0, Math.min(255, (n & 0xff) + amount));
    return `rgb(${r},${g},${b})`;
  }

  return { draw, resize };

  function draw(exp, screen, best) {
    const scale = canvas.width / FIELD.width;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const time = exp.time;
    const map = exp.map;
    drawBackground(map, time);
    if (screen !== SCREEN_TITLE) {
      // Nav line to the chosen target.
      if (exp.navTarget) {
        const target = map.siteById(exp.navTarget);
        if (target && target.revealed) {
          ctx.strokeStyle = 'rgba(238, 241, 245, 0.5)';
          ctx.setLineDash([4, 6]);
          ctx.beginPath();
          ctx.moveTo(exp.ship.x, exp.ship.y);
          ctx.lineTo(target.x, target.y);
          ctx.stroke();
          ctx.setLineDash([]);
          const dist = Math.hypot(target.x - exp.ship.x, target.y - exp.ship.y);
          const fuel = Math.ceil((dist / 230) * 2.0 * 2.2);
          ctx.textAlign = 'left';
          ctx.fillStyle = PALETTE.muted;
          ctx.font = `600 11px ${FONT}`;
          ctx.fillText(`${target.name}  ${Math.round(dist)}px  ~${fuel} fuel`, 14, 452);
        }
      }
      for (const site of map.visibleSites()) drawSite(site, time);
      for (const rock of map.asteroids) {
        ctx.fillStyle = '#8d7d6b';
        ctx.beginPath();
        ctx.arc(rock.x, rock.y, rock.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.arc(rock.x - rock.radius * 0.3, rock.y - rock.radius * 0.3, rock.radius * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Scan pulse.
      if (exp.scanner.pulse) {
        const p = scanProgress(exp.scanner);
        ctx.strokeStyle = `rgba(110, 231, 255, ${1 - p})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(exp.scanner.pulse.x, exp.scanner.pulse.y, p * exp.scanner.pulse.max, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (!exp.docked) drawShip(exp.ship, time);
      else drawDockedShip(exp);
      drawHud(exp);
      drawLog(exp);
      drawButtons(exp);
      const dockable = dockableSite(exp);
      if (dockable && !exp.docked && screen === SCREEN_PLAY) {
        ctx.textAlign = 'center';
        ctx.fillStyle = PALETTE.gold;
        ctx.font = `700 13px ${FONT}`;
        ctx.fillText(`Press H or LAND to dock at ${dockable.name}`, FIELD.width / 2, 420);
      }
      // On the debrief screen the docked panel stays hidden: its upgrade
      // buttons would otherwise poke out past the debrief card's edges.
      if (exp.docked && screen !== SCREEN_OVER) drawDockedPanel(exp);
    }
    if (screen === SCREEN_TITLE) drawTitle(best);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawDebrief(exp);
  }

  function drawDockedShip(exp) {
    const site = exp.docked;
    const ship = exp.ship;
    ship.x = site.x;
    ship.y = site.y - site.radius - 12;
    ship.angle = -Math.PI / 2;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-9, -7);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-9, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.8)';
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.arc(site.x, site.y, site.radius + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawHud(exp) {
    ctx.fillStyle = PALETTE.hud;
    ctx.fillRect(0, 0, FIELD.width, FIELD.hudHeight);
    ctx.fillStyle = PALETTE.hudEdge;
    ctx.fillRect(0, FIELD.hudHeight - 1, FIELD.width, 1);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText('CREDITS', 22, 20);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 28px ${FONT}`;
    ctx.fillText(String(exp.credits), 22, 50);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText('CARGO', 150, 20);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 28px ${FONT}`;
    const cargoText = `${cargoUnits(exp)}/${cargoCapacity(exp)}`;
    ctx.fillText(cargoText, 150, 50);
    const ores = exp.cargo.slice(0, 6).map((o) => ORES[o].short).join(' ');
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 10px ${FONT}`;
    ctx.fillText(ores, 150, 62);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 11px ${FONT}`;
    const left = Math.max(0, Math.ceil(exp.clock));
    const clockText = `T-${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    ctx.fillText('MISSION CLOCK', 384, 20);
    ctx.fillStyle = left <= 60 ? '#ff9a7a' : PALETTE.text;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(clockText, 384, 50);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText('DISCOVERIES', 500, 20);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(`${exp.discoveries}/24`, 500, 50);
    // Fuel bar + hull, right aligned.
    const fuelFrac = exp.ship.fuel / exp.ship.maxFuel;
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText('FUEL', 746, 20);
    ctx.fillStyle = fuelFrac <= 0.2 ? PALETTE.danger : PALETTE.ok;
    ctx.fillRect(626, 28, 120 * fuelFrac, 10);
    ctx.strokeStyle = PALETTE.hudEdge;
    ctx.strokeRect(626, 28, 120, 10);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(String(Math.ceil(exp.ship.fuel)), 746, 52);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText(`HULL ${Math.ceil(exp.ship.hull)}%`, 746, 62);
  }

  function drawLog(exp) {
    ctx.fillStyle = PALETTE.panel;
    const lines = exp.log.length;
    const h = 14 + lines * 16;
    ctx.fillRect(10, 470 - h, 330, h);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText('DISCOVERY LOG', 18, 470 - h + 12);
    ctx.fillStyle = PALETTE.logLine;
    ctx.font = `11px ${FONT}`;
    exp.log.forEach((entry, i) => {
      ctx.fillText(`${entry.stamp}  ${entry.text}`, 18, 470 - h + 28 + i * 16);
    });
  }

  function drawButtons(exp) {
    for (const key of ['scan', 'dock']) {
      const b = BUTTONS[key];
      const cooling = key === 'scan' && exp.scanner.cooldown > 0;
      ctx.fillStyle = cooling ? '#1a2334' : '#16233a';
      ctx.strokeStyle = cooling ? PALETTE.hudEdge : PALETTE.gold;
      ctx.lineWidth = 1;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.textAlign = 'center';
      ctx.fillStyle = cooling ? PALETTE.muted : PALETTE.text;
      ctx.font = `700 12px ${FONT}`;
      ctx.fillText(cooling ? `SCAN ${Math.ceil(exp.scanner.cooldown)}s` : b.label, b.x + b.w / 2, b.y + 20);
    }
  }

  function drawDockedPanel(exp) {
    const site = exp.docked;
    // The panel is only as tall as its state needs: a finished survey is two
    // lines, so it stays a small card and leaves the map visible.
    const panelH = site.id === 'harbor' ? 150 : exp.mining > 0 ? 130 : 90;
    const panelY = 180 + (150 - panelH) / 2;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(94, panelY, 580, panelH);
    ctx.strokeStyle = PALETTE.hudEdge;
    ctx.strokeRect(94, panelY, 580, panelH);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText(`DOCKED — ${site.name}`, 110, panelY + 26);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `13px ${FONT}`;
    if (site.id === 'harbor') {
      ctx.fillText('Fuel topped up. Cargo sold. Buy an upgrade, then launch.', 110, panelY + 48);
      for (let i = 0; i < UPGRADES.length; i += 1) {
        const u = UPGRADES[i];
        const bx = 94 + i * 150;
        const owned = exp.upgrades[u.id];
        const afford = exp.credits >= u.cost;
        ctx.fillStyle = owned ? '#1d2f24' : afford ? '#16233a' : '#1a1a22';
        ctx.strokeStyle = owned ? PALETTE.ok : afford ? PALETTE.gold : PALETTE.hudEdge;
        ctx.fillRect(bx, panelY + 88, 140, 40);
        ctx.strokeRect(bx, panelY + 88, 140, 40);
        ctx.textAlign = 'center';
        ctx.fillStyle = owned ? PALETTE.ok : PALETTE.text;
        ctx.font = `700 12px ${FONT}`;
        ctx.fillText(owned ? `${u.name} ✓` : `${u.name} — ${u.cost}cr`, bx + 70, panelY + 104);
        ctx.fillStyle = PALETTE.muted;
        ctx.font = `11px ${FONT}`;
        ctx.fillText(`[${u.key}] ${u.desc}`, bx + 70, panelY + 120);
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `12px ${FONT}`;
      ctx.fillText('Press SPACE or click LAUNCH to undock.', 110, panelY + 142);
    } else if (exp.mining > 0) {
      ctx.fillText('Mining… hold steady.', 110, panelY + 48);
      ctx.fillStyle = '#16233a';
      ctx.fillRect(110, panelY + 68, 400, 12);
      ctx.fillStyle = PALETTE.gold;
      const frac = 1 - exp.mining / DOCK.mineSeconds;
      ctx.fillRect(110, panelY + 68, 400 * frac, 12);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `12px ${FONT}`;
      ctx.fillText('Press SPACE to launch when done.', 110, panelY + 108);
    } else {
      ctx.fillText(site.yieldLeft > 0 ? 'Survey complete. Ore loaded.' : 'This place is mined out.', 110, panelY + 48);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `12px ${FONT}`;
      ctx.fillText('Press SPACE or click LAND again to launch.', 110, panelY + 72);
    }
  }

  function drawTitle(best) {
    ctx.fillStyle = 'rgba(5, 7, 15, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 44px ${FONT}`;
    ctx.fillText('STARFALL', FIELD.width / 2, 130);
    ctx.fillText('PROSPECTOR', FIELD.width / 2, 178);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Chart 12 worlds · mine 3 ores · log 24 discoveries — fuel is the question.', FIELD.width / 2, 212);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText('W / ↑ thrust · A D / ← → steer · S / ↓ retro-brake · E scan · H dock', FIELD.width / 2, 246);
    ctx.fillText('Click a planet to set a course · click SCAN and LAND · 1–4 buy upgrades at Harbor Light', FIELD.width / 2, 266);
    ctx.fillText('5:00 on the clock. Sell at Harbor Light. Come home before the window closes.', FIELD.width / 2, 286);
    if (best > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `700 13px ${FONT}`;
      ctx.fillText(`Best haul: ${best} credits`, FIELD.width / 2, 312);
    }
    const b = BUTTONS.launch;
    ctx.fillStyle = '#16233a';
    ctx.strokeStyle = PALETTE.gold;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 29);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText('or press SPACE', FIELD.width / 2, 396);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(5, 7, 15, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 32px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, 230);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText('Press P or click to keep flying.', FIELD.width / 2, 260);
  }

  function drawDebrief(exp) {
    ctx.fillStyle = 'rgba(5, 7, 15, 0.66)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Nearly solid: the docked panel behind it (upgrades, launch hint) must
    // not show through and clutter the final numbers.
    ctx.fillStyle = 'rgba(10, 16, 30, 0.96)';
    ctx.fillRect(114, 90, 540, 280);
    ctx.strokeStyle = PALETTE.hudEdge;
    ctx.strokeRect(114, 90, 540, 280);
    const d = exp.debrief;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(d.reason === 'time' ? 'MISSION COMPLETE' : 'MISSION ENDED', 384, 132);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText(`${d.credits} credits  ·  ${d.discoveries}/24 discoveries`, 384, 168);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText(d.rank, 384, 196);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText(
      d.reason === 'time'
        ? 'The window closed. The drones brought home what they could.'
        : 'Hull gone. The tug brought the Kestrel home.',
      384, 220,
    );
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.logLine;
    ctx.font = `12px ${FONT}`;
    exp.log.forEach((entry, i) => {
      ctx.fillText(`${entry.stamp}  ${entry.text}`, 134, 248 + i * 18);
    });
    const b = BUTTONS.again;
    ctx.fillStyle = '#16233a';
    ctx.strokeStyle = PALETTE.gold;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 29);
  }
}
