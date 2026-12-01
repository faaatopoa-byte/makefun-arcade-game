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

function stageCover(world) {
  world.beginRound(2);
  runSeconds(world, 9);
  const player = world.state.player;
  player.x = FIELD.width / 2 - 40;
  player.y = FIELD.height - 110;
  world.spawnEnemy(KIND_METEOR, 150, 150);
  world.spawnEnemy(KIND_DRONE, 330, 120);
  world.spawnEnemy(KIND_METEOR, 520, 190);
  world.spawnEnemy(KIND_DRONE, 690, 130);
  world.spawnEnemy(KIND_METEOR, 830, 210);
  world.spawnEnemy(KIND_DARTER, 440, 110);
  world.spawnEnemy(KIND_METEOR, 610, 90);
  runSeconds(world, 1.1);
  return { screen: SCREEN_PLAY, best: Math.max(world.state.score, 4200) };
}

function stagePower(world) {
  world.beginRound(2);
  runSeconds(world, 5);
  world.givePower(POWER_TWIN);
  world.givePower(POWER_TWIN);
  world.givePower(POWER_SHIELD);
  const capsule = world.state.powerups.find((p) => !p.active);
  if (capsule) {
    capsule.active = true;
    capsule.kind = POWER_BOMB;
    capsule.x = world.state.player.x + 130;
    capsule.y = world.state.player.y - 190;
    capsule.age = 0;
  }
  world.state.player.x = FIELD.width / 2 - 60;
  world.state.player.y = FIELD.height - 110;
  world.spawnEnemy(KIND_DRONE, world.state.player.x - 150, 170);
  world.spawnEnemy(KIND_METEOR, world.state.player.x + 190, 130);
  world.spawnEnemy(KIND_METEOR, world.state.player.x - 40, 110);
  world.spawnEnemy(KIND_DRONE, world.state.player.x + 300, 200);
  runSeconds(world, 1.4);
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
