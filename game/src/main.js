// Boot and the one loop: input is read every frame, the expedition advances
// in fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and debrief.
//
// ?seed=N fixes the map. ?shot=cover|scan|gleam|debrief (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createStarMap } from './starMap.js';
import { createExpedition, EVENT_DISCOVER, EVENT_HIT, EVENT_OVER, stepExpedition } from './expedition.js';
import {
  ACTION_CONFIRM, ACTION_DOCK, ACTION_MUTE, ACTION_PAUSE, ACTION_SCAN, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import {
  createRenderer, hitButton, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const map = createStarMap(createRandom(seed));
const exp = createExpedition(map);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best haul then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, exp);
  let painted = 0;
  function paint() {
    renderer.draw(exp, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let alarmAt = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    const fresh = createExpedition(createStarMap(createRandom(seed)));
    Object.assign(exp, fresh);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Expedition started. 5 minutes on the clock.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (exp.credits > best) {
      best = exp.credits;
      saveBest(best);
    }
    audio.over();
    announce(`Mission over. ${exp.credits} credits, ${exp.discoveries} discoveries.`);
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      audio.unlock();
      const hit = hitButton(click.x, click.y, screen, exp);
      if (hit === 'launch' && screen === SCREEN_TITLE) startGame();
      else if (hit === 'again' && screen === SCREEN_OVER) startGame();
      else if (hit === 'scan' && screen === SCREEN_PLAY) queue.scan = true;
      else if (hit === 'dock' && screen === SCREEN_PLAY) queue.dock = true;
      else if (hit && hit.startsWith('upgrade:') && screen === SCREEN_PLAY) queue.upgrade = hit.slice(8);
      else if (screen === SCREEN_PLAY) queue.clicks.push(click);
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
  }

  const queue = { scan: false, dock: false, upgrade: null, clicks: [] };

  function handleActions(bits) {
    if (bits & ACTION_MUTE) audio.toggleMute();
    if (bits & ACTION_CONFIRM && screen === SCREEN_TITLE) startGame();
    else if (bits & ACTION_CONFIRM && screen === SCREEN_OVER) startGame();
    else if (bits & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (bits & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (bits & ACTION_SCAN) queue.scan = true;
    if (bits & ACTION_DOCK) queue.dock = true;
  }

  function takeQueue() {
    const q = { ...queue, clicks: queue.clicks };
    queue.scan = false;
    queue.dock = false;
    queue.upgrade = null;
    queue.clicks = [];
    return q;
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    const bits = input.takeActions();
    handleActions(bits);
    handleClicks();
    const actions = takeQueue();
    // Upgrade keys 1-4 while docked at Harbor Light.
    for (let i = 1; i <= 4; i += 1) {
      if (input.upgradeKey(i)) actions.upgrade = ['tank', 'scanner', 'cargo', 'engine'][i - 1];
    }
    const events = stepExpedition(exp, STEP, input, actions);
    audio.engine(exp.ship.thrusting, Math.hypot(exp.ship.vx, exp.ship.vy), exp.time);
    if (events & EVENT_DISCOVER) audio.discover();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_OVER) endGame();
    if (exp.ship.fuel <= 20 && exp.time - alarmAt > 4) {
      alarmAt = exp.time;
      audio.alarm();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (accumulator >= STEP && screen === SCREEN_PLAY) {
      step();
      accumulator -= STEP;
    }
    if (screen !== SCREEN_PLAY) {
      accumulator = 0;
      const bits = input.takeActions();
      handleActions(bits);
      handleClicks();
    }
    renderer.draw(exp, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starfall Prospector. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
