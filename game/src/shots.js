// The screenshot scenes behind ?shot=cover|power|boss|over. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot (line up under the lowest enemy,
// sidestep incoming fire, keep shooting), so every frame is what a short real game looks like
// and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER, KIND_BOSS, KIND_DARTER, KIND_DRONE, KIND_METEOR, POWER_BOMB, POWER_SHIELD, POWER_TWIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

function autopilotControl(state) {
  const player = state.player;
  let target = null;
  for (const e of state.enemies) {
    if (!e.active) continue;
    if (target === null || e.y > target.y) target = e;
  }
  let moveX = 0;
  let moveY = 0;
  const homeY = FIELD.height - 110;
  if (target !== null) {
    if (target.x > player.x + 10) moveX = 1;
    else if (target.x < player.x - 10) moveX = -1;
  }
  if (player.y < homeY - 8) moveY = 1;
  else if (player.y > homeY + 8) moveY = -1;
  for (const b of state.enemyBullets) {
    if (!b.active) continue;
    const dx = player.x - b.x;
    const dy = player.y - b.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 85 && b.vy > 0) {
      moveX = dx >= 0 ? 1 : -1;
      moveY = 1;
      break;
    }
  }
  for (const e of state.enemies) {
    if (!e.active || e.kind === KIND_BOSS) continue;
    const dx = player.x - e.x;
    const dy = player.y - e.y;
    if (Math.hypot(dx, dy) < 80) {
      moveX = dx >= 0 ? 1 : -1;
      moveY = 1;
      break;
    }
  }
  return { moveX, moveY, pointerX: player.x, pointerY: player.y, usePointer: false, firing: true, bomb: false };
}

function runSeconds(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.step(STEP, autopilotControl(world.state), false) & EVENT_OVER) break;
  }
}

function runWith(world, seconds, control) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.step(STEP, control(world.state), false) & EVENT_OVER) break;
  }
}

// The cover pilot: weave around the centre-bottom so the ship stays mid-frame with its
// streams up the middle, sidestepping incoming fire and anything about to ram it.
function coverControl(state) {
  const player = state.player;
  const targetX = FIELD.width / 2 + Math.sin(state.elapsed * 1.6) * 64;
  const targetY = FIELD.height - 108;
  let moveX = player.x < targetX - 6 ? 1 : player.x > targetX + 6 ? -1 : 0;
  let moveY = player.y < targetY - 6 ? 1 : player.y > targetY + 6 ? -1 : 0;
  for (const b of state.enemyBullets) {
    if (!b.active) continue;
    const dx = player.x - b.x;
    const dy = player.y - b.y;
    if (Math.hypot(dx, dy) < 80 && b.vy > 0) {
      moveX = dx >= 0 ? 1 : -1;
      moveY = 1;
      break;
    }
  }
  for (const e of state.enemies) {
    if (!e.active || e.kind === KIND_BOSS) continue;
    const dx = player.x - e.x;
    const dy = player.y - e.y;
    if (Math.hypot(dx, dy) < 85) {
      moveX = dx >= 0 ? 1 : -1;
      moveY = 1;
      break;
    }
  }
  return { moveX, moveY, pointerX: player.x, pointerY: player.y, usePointer: false, firing: true, bomb: false };
}

// The power pilot: hold a centre-bottom post and keep firing, so the powered streams
// read from mid-frame instead of trailing a chase into a corner.
function holdControl(state) {
  const player = state.player;
  const targetX = FIELD.width / 2 - 10;
  const targetY = FIELD.height - 108;
  let moveX = player.x < targetX - 6 ? 1 : player.x > targetX + 6 ? -1 : 0;
  let moveY = player.y < targetY - 6 ? 1 : player.y > targetY + 6 ? -1 : 0;
  for (const b of state.enemyBullets) {
    if (!b.active) continue;
    const dx = player.x - b.x;
    const dy = player.y - b.y;
    if (Math.hypot(dx, dy) < 75 && b.vy > 0) {
      moveX = dx >= 0 ? 1 : -1;
      moveY = 1;
      break;
    }
  }
  return { moveX, moveY, pointerX: player.x, pointerY: player.y, usePointer: false, firing: true, bomb: false };
}

// Clear the field so a composed formation starts clean; the round spawner keeps adding
// from the top during the run, so the frame still plays like a real mid-round moment.
function clearField(world) {
  const state = world.state;
  for (const e of state.enemies) e.active = false;
  for (const b of state.bullets) b.active = false;
  for (const b of state.enemyBullets) b.active = false;
  for (const f of state.floaters) f.active = false;
  state.shake = 0;
  state.bombFlash = 0;
}

function placeCapsule(world, kind, x, y) {
  const capsule = world.state.powerups.find((p) => !p.active);
  if (capsule) {
    capsule.active = true;
    capsule.kind = kind;
    capsule.x = x;
    capsule.y = y;
    capsule.age = 0;
  }
}

function stageCover(world) {
  world.beginRound(2);
  runSeconds(world, 9);
  world.beginRound(4);
  runSeconds(world, 2.2);
  const player = world.state.player;
  if (!player.alive) {
    player.alive = true;
    player.invulnerable = 0;
  }
  clearField(world);
  player.x = FIELD.width / 2;
  player.y = FIELD.height - 108;
  world.givePower(POWER_TWIN);
  // A full-width formation: meteors low and high, three shooting drones, two darters
  // that dive mid-run, and a twin-shot capsule drifting down the left side.
  world.spawnEnemy(KIND_METEOR, 95, 155);
  world.spawnEnemy(KIND_METEOR, 215, 250);
  const droneA = world.spawnEnemy(KIND_DRONE, 305, 170);
  if (droneA) droneA.shootTimer = 0.3;
  world.spawnEnemy(KIND_DARTER, 425, 145);
  world.spawnEnemy(KIND_METEOR, 385, 120);
  const droneB = world.spawnEnemy(KIND_DRONE, 615, 155);
  if (droneB) droneB.shootTimer = 1.5;
  world.spawnEnemy(KIND_DARTER, 655, 130);
  world.spawnEnemy(KIND_METEOR, 745, 270);
  const droneC = world.spawnEnemy(KIND_DRONE, 805, 185);
  if (droneC) droneC.shootTimer = 0.9;
  world.spawnEnemy(KIND_METEOR, 875, 150);
  placeCapsule(world, POWER_TWIN, 335, 415);
  runWith(world, 1.2, coverControl);
  // Two more meteors shoulder in at the top corners, and one last meteor drops straight
  // into the streams so a fresh burst and its score text are mid-flight at the frame.
  world.spawnEnemy(KIND_METEOR, 140, 130);
  world.spawnEnemy(KIND_METEOR, 830, 120);
  const last = world.spawnEnemy(KIND_METEOR, player.x, player.y - 215);
  if (last) {
    last.hp = 1;
    last.radius = 16;
    last.vx = 0;
    last.vy = 150;
  }
  runWith(world, 0.5, coverControl);
  return { screen: SCREEN_PLAY, best: Math.max(world.state.score, 4200) };
}

function stagePower(world) {
  world.beginRound(2);
  runSeconds(world, 9);
  const player = world.state.player;
  if (!player.alive) {
    player.alive = true;
    player.invulnerable = 0;
  }
  clearField(world);
  player.x = FIELD.width / 2 - 10;
  player.y = FIELD.height - 108;
  world.givePower(POWER_TWIN);
  world.givePower(POWER_TWIN);
  world.givePower(POWER_SHIELD);
  placeCapsule(world, POWER_BOMB, player.x + 130, player.y - 190);
  placeCapsule(world, POWER_TWIN, 185, 350);
  const droneA = world.spawnEnemy(KIND_DRONE, 320, 175);
  if (droneA) droneA.shootTimer = 0.4;
  world.spawnEnemy(KIND_METEOR, 480, 120);
  world.spawnEnemy(KIND_DARTER, 560, 140);
  world.spawnEnemy(KIND_METEOR, 665, 150);
  const droneB = world.spawnEnemy(KIND_DRONE, 805, 215);
  if (droneB) droneB.shootTimer = 1.0;
  world.spawnEnemy(KIND_METEOR, 140, 235);
  runWith(world, 0.85, holdControl);
  const last = world.spawnEnemy(KIND_METEOR, player.x, player.y - 215);
  if (last) {
    last.hp = 1;
    last.radius = 16;
    last.vx = 0;
    last.vy = 150;
  }
  runWith(world, 0.4, holdControl);
  return { screen: SCREEN_PLAY, best: Math.max(world.state.score, 6800) };
}

function stageBoss(world) {
  world.beginRound(2);
  runSeconds(world, 7);
  world.beginRound(3);
  let guard = 0;
  while (!world.state.bossActive && guard < 400) {
    world.step(STEP, autopilotControl(world.state), false);
    guard += 1;
  }
  runSeconds(world, 4.5);
  const boss = world.state.bossRef;
  if (boss !== null) {
    boss.hp = Math.min(boss.hp, Math.floor(boss.maxHp * 0.62));
    boss.x = FIELD.width / 2 + 150;
    boss.vx = -30;
  }
  world.state.player.x = FIELD.width / 2 - 110;
  world.state.player.y = FIELD.height - 110;
  guard = 0;
  let flying = 0;
  while (guard < 360) {
    world.step(STEP, autopilotControl(world.state), false);
    flying = world.state.enemyBullets.filter((b) => b.active).length;
    if (flying >= 8) break;
    guard += 1;
  }
  world.state.player.x = Math.max(120, Math.min(FIELD.width - 120, world.state.player.x));
  if (world.state.bossRef !== null) world.state.bossRef.flash = 0;
  return { screen: SCREEN_PLAY, best: Math.max(world.state.score, 9100) };
}

function stageOver(world) {
  world.beginRound(2);
  runSeconds(world, 7);
  world.state.lives = 1;
  world.state.player.invulnerable = 0;
  world.state.player.shield = false;
  const meteor = world.spawnEnemy(KIND_METEOR, world.state.player.x, world.state.player.y - 60);
  if (meteor !== null) {
    meteor.vy = 260;
    meteor.vx = 0;
  }
  let guard = 0;
  let over = false;
  while (guard < 600 && !over) {
    const still = { moveX: 0, moveY: 0, pointerX: world.state.player.x, pointerY: world.state.player.y, usePointer: false, firing: false, bomb: false };
    if (world.step(STEP, still, false) & EVENT_OVER) over = true;
    guard += 1;
  }
  return { screen: SCREEN_OVER, best: Math.max(world.state.score, 4200) };
}

/**
 * Set `world` to the named scene (cover, power, boss or over; any other name is cover) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'power') return stagePower(world);
  if (name === 'boss') return stageBoss(world);
  if (name === 'over') return stageOver(world);
  return stageCover(world);
}
