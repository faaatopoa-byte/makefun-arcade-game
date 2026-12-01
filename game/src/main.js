// Boot and the one loop: input is read every frame and answers in the same frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there. The game moves between
// title, play, paused and game over; restart is instant from R or a click. World events drive
// the synthesized sounds.
//
// ?seed=N fixes the starfall pattern. ?shot=cover|power|boss|over (with &seed=N) stages that
// screenshot scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BOMB, EVENT_BOSS, EVENT_BOSS_DOWN, EVENT_ENEMY_HIT, EVENT_EXPLODE, EVENT_GRAZE, EVENT_OVER, EVENT_PLAYER_DOWN, EVENT_POWERUP, EVENT_ROUND_CLEAR, EVENT_SHOT } from './world.js';
import { ACTION_AUTOFIRE, ACTION_BOMB, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createOverlayDrawer } from './hud.js';
import { createSoundBank } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const drawOverlays = createOverlayDrawer();
const sounds = createSoundBank();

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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function playEventSounds(events) {
  if (events & EVENT_SHOT) sounds.shoot();
  if (events & EVENT_ENEMY_HIT) sounds.enemyHit();
  if (events & EVENT_EXPLODE) sounds.explode();
  if (events & EVENT_BOSS_DOWN) sounds.bigExplode();
  if (events & EVENT_PLAYER_DOWN) sounds.playerDown();
  if (events & EVENT_GRAZE) sounds.graze();
  if (events & EVENT_POWERUP) sounds.powerup();
  if (events & EVENT_BOMB) sounds.bomb();
  if (events & EVENT_BOSS) sounds.bossAlarm();
  if (events & EVENT_ROUND_CLEAR) sounds.roundClear();
  if (events & EVENT_OVER) sounds.gameOver();
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, world.nearestThreat(), 3.25, (ctx, state, time) => {
      drawOverlays(ctx, state, scene.screen, scene.best, false, time);
    });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, FIELD);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let bombQueued = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    sounds.unlock();
    announce('Playing. Three lives. Shoot the falling stars, do not get hit.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. ${world.state.deathCause} Final score ${world.state.score}. Best ${best}. Press R to play again.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      sounds.unlock();
      announce(sounds.toggleMute() ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_AUTOFIRE && screen === SCREEN_PLAY) {
      world.state.autofire = !world.state.autofire;
      announce(world.state.autofire ? 'Auto-fire on.' : 'Auto-fire off.');
    }
    if (actions & ACTION_BOMB && screen === SCREEN_PLAY) bombQueued = true;
    if ((actions & (ACTION_RESTART | ACTION_CONFIRM)) && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function currentControl() {
    const usePointer = input.pointer.seen && !input.held.left && !input.held.right && !input.held.up && !input.held.down;
    const control = {
      moveX: (input.held.right ? 1 : 0) - (input.held.left ? 1 : 0),
      moveY: (input.held.down ? 1 : 0) - (input.held.up ? 1 : 0),
      pointerX: input.pointer.x,
      pointerY: input.pointer.y,
      usePointer,
      firing: input.held.fire || input.pointer.down,
      bomb: bombQueued,
    };
    bombQueued = false;
    return control;
  }

  function stepOnce() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, currentControl(), true);
      return;
    }
    const events = world.step(STEP, currentControl(), false);
    playEventSounds(events);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_PLAYER_DOWN) announce(`${world.state.deathCause} ${world.state.lives} lives left.`);
    else if (events & EVENT_BOSS) announce('Warning: boss core.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        stepOnce();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, world.nearestThreat(), now / 1000, (ctx, state, time) => {
      drawOverlays(ctx, state, screen, best, sounds.isMuted(), time);
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A small handle for automated play-testing: the live world and the current screen.
  window.__starfall = { world, getScreen: () => screen, startGame };

  announce('Bintang Jatuh Starfall Arcade. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
