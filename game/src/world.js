// The game's rules and state, with no drawing and no browser in it: the ship, meteors, drones,
// darters and the boss core, bullets both ways, power-up capsules, the combo multiplier, graze
// bonuses, rounds and lives. step() advances one fixed step and returns what happened as bit
// flags, so the caller can react with sound and screens without the world knowing about them.
// Pools are allocated once at boot; nothing here allocates in the hot loop.
import { BOSS, COMBO, ENEMY, FIELD, PLAYER, POOLS, ROUND, WEAPON } from './config.js';
import { randomRange } from './random.js';

export const KIND_METEOR = 0;
export const KIND_DRONE = 1;
export const KIND_DARTER = 2;
export const KIND_BOSS = 3;

export const POWER_TWIN = 0;
export const POWER_SHIELD = 1;
export const POWER_BOMB = 2;

export const EVENT_SHOT = 1;
export const EVENT_ENEMY_HIT = 2;
export const EVENT_EXPLODE = 4;
export const EVENT_PLAYER_DOWN = 8;
export const EVENT_OVER = 16;
export const EVENT_POWERUP = 32;
export const EVENT_BOMB = 64;
export const EVENT_BOSS = 128;
export const EVENT_ROUND_CLEAR = 256;
export const EVENT_GRAZE = 512;
export const EVENT_BOSS_DOWN = 1024;

export const CAUSE_METEOR = 'Smashed by a meteor!';
export const CAUSE_DRONE_SHOT = 'Shot down by a drone!';
export const CAUSE_CRASH = 'Crashed into a drone!';
export const CAUSE_DARTER = 'Ram-attacked by a darter!';
export const CAUSE_BOSS_SHOT = 'Blasted by the boss core!';
export const CAUSE_BOSS_CRASH = 'Crushed by the boss core!';

function circleHit(ax, ay, ar, bx, by, br) {
  const dx = ax - bx;
  const dy = ay - by;
  const rr = ar + br;
  return dx * dx + dy * dy < rr * rr;
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2,
    y: FIELD.height - 90,
    radius: PLAYER.radius,
    alive: true,
    invulnerable: 0,
    fireTimer: 0,
    weaponLevel: 1,
    weaponTimer: 0,
    shield: false,
    shieldTimer: 0,
    bombs: PLAYER.startBombs,
    tilt: 0,
  };

  const enemies = [];
  for (let i = 0; i < POOLS.enemies; i += 1) {
    enemies.push({ active: false, kind: KIND_METEOR, x: 0, y: 0, vx: 0, vy: 0, radius: 16, hp: 1, maxHp: 1, age: 0, shootTimer: 0, phase: 0, spin: 0, seed: 0, flash: 0 });
  }
  const bullets = [];
  for (let i = 0; i < POOLS.bullets; i += 1) bullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0 });
  const enemyBullets = [];
  for (let i = 0; i < POOLS.enemyBullets; i += 1) enemyBullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, grazed: false, fromBoss: false });
  const powerups = [];
  for (let i = 0; i < POOLS.powerups; i += 1) powerups.push({ active: false, kind: POWER_TWIN, x: 0, y: 0, age: 0 });
  const particles = [];
  for (let i = 0; i < POOLS.particles; i += 1) particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#ffffff' });
  const floaters = [];
  for (let i = 0; i < POOLS.floaters; i += 1) floaters.push({ active: false, x: 0, y: 0, life: 0, text: '', color: '#ffffff', size: 18 });

  const state = {
    player,
    enemies,
    bullets,
    enemyBullets,
    powerups,
    particles,
    floaters,
    score: 0,
    lives: PLAYER.startLives,
    round: 1,
    elapsed: 0,
    quotaLeft: 0,
    spawnedThisRound: 0,
    spawnTimer: 0,
    combo: 1,
    comboTimer: 0,
    comboKills: 0,
    grazeCount: 0,
    kills: 0,
    nextExtraLifeAt: PLAYER.extraLifeEvery,
    bannerText: '',
    bannerTimer: 0,
    deathCause: '',
    deathTimer: 0,
    deathX: 0,
    deathY: 0,
    shake: 0,
    bombFlash: 0,
    bossActive: false,
    bossRef: null,
    roundState: 'banner',
    autofire: false,
  };

  function freeSlot(pool) {
    for (let i = 0; i < pool.length; i += 1) if (!pool[i].active) return pool[i];
    return null;
  }

  // Floating score text must never slide under the HUD panels (the combo meter hangs below
  // the top bar, the boss bar below that), so its centre is kept at least this far down and
  // this far in from the sides. The HUD also draws it last, with a dark outline.
  function floaterFloorY() {
    return state.bossActive ? FIELD.hudHeight + 80 : FIELD.hudHeight + 68;
  }

  function addFloater(x, y, text, color, size = 18) {
    const f = freeSlot(floaters);
    if (f === null) return;
    f.active = true;
    f.x = Math.max(88, Math.min(FIELD.width - 88, x));
    f.y = Math.max(floaterFloorY(), y);
    // Two kills in the same spot must not print their score text on top of each other:
    // stack the new one above any floater it would overlap.
    for (const other of floaters) {
      if (!other.active || other === f) continue;
      if (Math.abs(other.x - f.x) < 70 && Math.abs(other.y - f.y) < 30) {
        f.y = Math.max(floaterFloorY(), other.y - 34);
      }
    }
    f.life = 0.95;
    f.text = text;
    f.color = color;
    f.size = size;
  }

  function burst(x, y, count, color, speed, size) {
    for (let n = 0; n < count; n += 1) {
      const p = freeSlot(particles);
      if (p === null) return;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.3 + random() * 0.9);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v;
      p.maxLife = 0.35 + random() * 0.55;
      p.life = p.maxLife;
      p.size = size * (0.6 + random() * 0.9);
      p.color = color;
    }
  }

  function roundQuota(round) {
    return ROUND.baseQuota + (round - 1) * ROUND.quotaPerRound;
  }

  function isBossRound(round) {
    return round % ROUND.bossEvery === 0;
  }

  function spawnInterval() {
    return Math.max(0.32, 0.95 - state.round * 0.07);
  }

  function speedScale() {
    return 1 + (state.round - 1) * 0.09;
  }

  function spawnEnemy(kind, x, y) {
    const e = freeSlot(enemies);
    if (e === null) return null;
    e.active = true;
    e.kind = kind;
    e.x = x;
    e.y = y;
    e.age = 0;
    e.flash = 0;
    e.phase = random() * Math.PI * 2;
    e.spin = randomRange(random, -1.6, 1.6);
    e.seed = random() * 1000;
    const scale = speedScale();
    if (kind === KIND_METEOR) {
      const big = random() < 0.28;
      e.radius = big ? 26 : 16;
      e.hp = big ? 3 : 1;
      e.vx = randomRange(random, -35, 35);
      e.vy = randomRange(random, 105, 165) * scale;
    } else if (kind === KIND_DRONE) {
      e.radius = 17;
      e.hp = 2 + (state.round >= 5 ? 1 : 0);
      e.vx = 0;
      e.vy = randomRange(random, 62, 84) * scale;
      e.shootTimer = randomRange(random, 1.2, 2.4);
    } else if (kind === KIND_DARTER) {
      e.radius = 14;
      e.hp = 1;
      e.vx = 0;
      e.vy = 70 * scale;
      e.shootTimer = randomRange(random, 0.9, 1.5);
    } else {
      e.radius = BOSS.radius;
      const bossIndex = Math.floor(state.round / ROUND.bossEvery);
      e.hp = BOSS.baseHp + (bossIndex - 1) * BOSS.hpPerBossRound;
      e.vx = 60;
      e.vy = 0;
      e.shootTimer = 1.4;
    }
    e.maxHp = e.hp;
    return e;
  }

  function spawnFromTop() {
    const roll = random();
    const x = randomRange(random, 40, FIELD.width - 40);
    let kind = KIND_METEOR;
    if (state.round >= 4 && roll < 0.16) kind = KIND_DARTER;
    else if (state.round >= 2 && roll < 0.42) kind = KIND_DRONE;
    else if (state.round === 1 && roll < 0.18) kind = KIND_DRONE;
    spawnEnemy(kind, x, -30);
    state.spawnedThisRound += 1;
  }

  function startBoss() {
    const boss = spawnEnemy(KIND_BOSS, FIELD.width / 2, BOSS.y);
    state.bossActive = boss !== null;
    state.bossRef = boss;
    state.bannerText = 'WARNING: BOSS CORE';
    state.bannerTimer = ROUND.bannerSeconds;
    return boss;
  }

  function beginRound(round) {
    state.round = round;
    state.spawnedThisRound = 0;
    state.spawnTimer = 0.4;
    state.roundState = 'banner';
    state.bannerTimer = ROUND.bannerSeconds;
    if (isBossRound(round)) {
      state.quotaLeft = 0;
      state.bannerText = `ROUND ${round}: BOSS CORE`;
    } else {
      state.quotaLeft = roundQuota(round);
      state.bannerText = `ROUND ${round}`;
    }
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height - 90;
    player.alive = true;
    player.invulnerable = 0;
    player.fireTimer = 0;
    player.weaponLevel = 1;
    player.weaponTimer = 0;
    player.shield = false;
    player.shieldTimer = 0;
    player.bombs = PLAYER.startBombs;
    player.tilt = 0;
    for (const pool of [enemies, bullets, enemyBullets, powerups, particles, floaters]) {
      for (const item of pool) item.active = false;
    }
    state.score = 0;
    state.lives = PLAYER.startLives;
    state.elapsed = 0;
    state.combo = 1;
    state.comboTimer = 0;
    state.comboKills = 0;
    state.grazeCount = 0;
    state.kills = 0;
    state.nextExtraLifeAt = PLAYER.extraLifeEvery;
    state.deathCause = '';
    state.deathTimer = 0;
    state.shake = 0;
    state.bombFlash = 0;
    state.bossActive = false;
    state.bossRef = null;
    beginRound(1);
  }

  function addScore(points, x, y, label) {
    const gained = points * state.combo;
    state.score += gained;
    if (label) addFloater(x, y, label, '#ffd94d', 19);
    if (state.score >= state.nextExtraLifeAt) {
      state.nextExtraLifeAt += PLAYER.extraLifeEvery;
      state.lives += 1;
      addFloater(player.x, player.y - 34, '1UP!', '#4dff9d', 26);
    }
    return gained;
  }

  function registerKill() {
    state.kills += 1;
    state.comboKills += 1;
    state.comboTimer = COMBO.windowSeconds;
    state.combo = Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.comboKills / 4));
  }

  function dropPowerup(x, y) {
    if (random() >= ENEMY.powerDropChance) return;
    const p = freeSlot(powerups);
    if (p === null) return;
    const roll = random();
    p.kind = roll < 0.5 ? POWER_TWIN : roll < 0.8 ? POWER_SHIELD : POWER_BOMB;
    p.active = true;
    p.x = x;
    p.y = y;
    p.age = 0;
  }

  function killEnemy(e, byBomb) {
    e.active = false;
    registerKill();
    const dist = Math.hypot(e.x - player.x, e.y - player.y);
    const close = dist < COMBO.closeKillRadius && player.alive;
    let points = ENEMY.meteorPoints;
    let color = '#ff9a3d';
    if (e.kind === KIND_DRONE) { points = ENEMY.dronePoints; color = '#ff4fd8'; }
    if (e.kind === KIND_DARTER) { points = ENEMY.darterPoints; color = '#ffe14d'; }
    if (e.kind === KIND_BOSS) { points = ENEMY.bossPoints; color = '#9b5cff'; }
    if (close) points *= 2;
    const gained = addScore(points, e.x, e.y - 10, close ? `CLOSE +${points * state.combo}` : `+${points * state.combo}`);
    void gained;
    burst(e.x, e.y, e.kind === KIND_BOSS ? 70 : 16, color, e.kind === KIND_BOSS ? 320 : 210, e.kind === KIND_BOSS ? 5 : 3.4);
    burst(e.x, e.y, 8, '#ffffff', 130, 2.2);
    if (e.kind === KIND_BOSS) {
      state.bossActive = false;
      state.bossRef = null;
      state.shake = Math.max(state.shake, 0.55);
      for (const b of enemyBullets) b.active = false;
    } else if (!byBomb) {
      dropPowerup(e.x, e.y);
    }
    if (!isBossRound(state.round) && state.quotaLeft > 0) state.quotaLeft -= 1;
  }

  function firePlayerBullets() {
    const offsets = player.weaponLevel >= 3 ? [-16, 0, 16] : player.weaponLevel === 2 ? [-11, 11] : [0];
    const angles = player.weaponLevel >= 3 ? [-0.09, 0, 0.09] : [0, 0];
    for (let i = 0; i < offsets.length; i += 1) {
      const b = freeSlot(bullets);
      if (b === null) return;
      const angle = angles[i] ?? 0;
      b.active = true;
      b.x = player.x + offsets[i];
      b.y = player.y - 20;
      b.vx = Math.sin(angle) * PLAYER.bulletSpeed;
      b.vy = -Math.cos(angle) * PLAYER.bulletSpeed;
    }
    burst(player.x, player.y - 22, 2, '#7df3ff', 60, 2);
  }

  function fireEnemyBullet(x, y, angle, speed, fromBoss) {
    const b = freeSlot(enemyBullets);
    if (b === null) return;
    b.active = true;
    b.x = x;
    b.y = y;
    b.vx = Math.cos(angle) * speed;
    b.vy = Math.sin(angle) * speed;
    b.grazed = false;
    b.fromBoss = fromBoss;
  }

  function aimAngle(fromX, fromY) {
    return Math.atan2(player.y - fromY, player.x - fromX);
  }

  function updateBoss(e, dt) {
    e.x += e.vx * dt;
    if (e.x < 130) { e.x = 130; e.vx = Math.abs(e.vx); }
    if (e.x > FIELD.width - 130) { e.x = FIELD.width - 130; e.vx = -Math.abs(e.vx); }
    e.y = BOSS.y + Math.sin(e.age * 0.8) * 16;
    e.shootTimer -= dt;
    if (e.shootTimer > 0 || !player.alive) return;
    const cycle = Math.floor(e.age / 3.2) % 3;
    const speed = ENEMY.bulletSpeed * (1 + (state.round - 3) * 0.05);
    if (cycle === 0) {
      const base = e.age * 0.7;
      for (let i = 0; i < 14; i += 1) fireEnemyBullet(e.x, e.y, base + (i / 14) * Math.PI * 2, speed * 0.72, true);
      e.shootTimer = 1.15;
    } else if (cycle === 1) {
      const aim = aimAngle(e.x, e.y);
      for (let i = -2; i <= 2; i += 1) fireEnemyBullet(e.x, e.y + 20, aim + i * 0.13, speed, true);
      e.shootTimer = 0.85;
    } else {
      spawnEnemy(KIND_DRONE, e.x - 90, e.y + 30);
      spawnEnemy(KIND_DRONE, e.x + 90, e.y + 30);
      const aim = aimAngle(e.x, e.y);
      fireEnemyBullet(e.x, e.y + 20, aim, speed * 1.05, true);
      e.shootTimer = 1.5;
    }
  }

  function updateEnemy(e, dt) {
    e.age += dt;
    if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 6);
    if (e.kind === KIND_BOSS) {
      updateBoss(e, dt);
      return;
    }
    if (e.kind === KIND_DRONE) {
      e.x += Math.sin(e.age * 2.4 + e.phase) * 95 * dt;
      e.y += e.vy * dt;
      e.shootTimer -= dt;
      if (e.shootTimer <= 0 && player.alive && e.y > 40 && e.y < FIELD.height - 220) {
        fireEnemyBullet(e.x, e.y + 14, aimAngle(e.x, e.y), ENEMY.bulletSpeed * speedScale() * 0.92, false);
        e.shootTimer = randomRange(random, 1.9, 2.8) / speedScale();
      }
    } else if (e.kind === KIND_DARTER) {
      if (e.age < 0.8) {
        e.y += e.vy * dt;
      } else if (e.age < 1.15) {
        e.x += Math.sin(e.age * 30) * 26 * dt;
      } else if (e.vy < 200) {
        const aim = aimAngle(e.x, e.y);
        const dashSpeed = 330 * speedScale();
        e.vx = Math.cos(aim) * dashSpeed;
        e.vy = Math.sin(aim) * dashSpeed;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      } else {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      }
    } else {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
    }
    if (e.y > FIELD.height + 50 || e.x < -70 || e.x > FIELD.width + 70) e.active = false;
  }

  function killPlayer(cause) {
    if (!player.alive) return 0;
    if (player.shield) {
      player.shield = false;
      player.invulnerable = 1.4;
      burst(player.x, player.y, 22, '#4dc9ff', 240, 3);
      addFloater(player.x, player.y - 30, 'SHIELD SAVED YOU!', '#4dc9ff', 20);
      return EVENT_ENEMY_HIT;
    }
    player.alive = false;
    state.deathCause = cause;
    state.deathX = player.x;
    state.deathY = player.y;
    state.deathTimer = 1.1;
    state.lives -= 1;
    state.combo = 1;
    state.comboKills = 0;
    state.comboTimer = 0;
    state.shake = Math.max(state.shake, 0.5);
    burst(player.x, player.y, 42, '#37e2ff', 300, 4);
    burst(player.x, player.y, 20, '#ffb03a', 200, 3.4);
    return EVENT_PLAYER_DOWN;
  }

  function respawnPlayer() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height - 90;
    player.alive = true;
    player.invulnerable = PLAYER.invulnerableSeconds;
    player.weaponLevel = 1;
    player.weaponTimer = 0;
    for (const b of enemyBullets) {
      if (Math.hypot(b.x - player.x, b.y - player.y) < 190) b.active = false;
    }
  }

  function useBomb() {
    if (!player.alive || player.bombs <= 0) return 0;
    player.bombs -= 1;
    state.bombFlash = 0.45;
    state.shake = Math.max(state.shake, 0.6);
    for (const b of enemyBullets) b.active = false;
    for (const e of enemies) {
      if (!e.active) continue;
      if (e.kind === KIND_BOSS) {
        e.hp -= 18;
        e.flash = 1;
        burst(e.x, e.y, 30, '#ffb03a', 280, 4);
        if (e.hp <= 0) killEnemy(e, true);
      } else {
        killEnemy(e, true);
      }
    }
    return EVENT_BOMB;
  }

  function givePower(kind) {
    if (kind === POWER_TWIN) {
      player.weaponLevel = Math.min(3, player.weaponLevel + 1);
      player.weaponTimer = WEAPON.powerSeconds;
      addFloater(player.x, player.y - 32, player.weaponLevel >= 3 ? 'TRIPLE SHOT!' : 'TWIN SHOT!', '#4dff9d', 22);
    } else if (kind === POWER_SHIELD) {
      player.shield = true;
      player.shieldTimer = WEAPON.shieldSeconds;
      addFloater(player.x, player.y - 32, 'SHIELD UP!', '#4dc9ff', 22);
    } else {
      player.bombs = Math.min(PLAYER.maxBombs, player.bombs + 1);
      addFloater(player.x, player.y - 32, 'BOMB +1 (X)', '#ffb03a', 22);
    }
    burst(player.x, player.y, 14, '#ffffff', 160, 2.6);
    return EVENT_POWERUP;
  }

  function activeEnemyCount() {
    let n = 0;
    for (const e of enemies) if (e.active) n += 1;
    return n;
  }

  function nearestThreat() {
    let best = null;
    let bestDist = Infinity;
    for (const e of enemies) {
      if (!e.active) continue;
      const d = Math.hypot(e.x - player.x, e.y - player.y);
      if (d < bestDist) { bestDist = d; best = e; }
    }
    for (const b of enemyBullets) {
      if (!b.active) continue;
      const d = Math.hypot(b.x - player.x, b.y - player.y);
      if (d < bestDist) { bestDist = d; best = b; }
    }
    return best;
  }

  /**
   * One fixed step. `control` is { moveX, moveY, pointerX, pointerY, usePointer, firing, bomb }
   * from input or from a screenshot autopilot. With `harmless` set (the title backdrop) the
   * starfall drifts but nothing touches the ship and nothing scores.
   */
  function step(dt, control, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 1.6);
    if (state.bombFlash > 0) state.bombFlash = Math.max(0, state.bombFlash - dt * 1.8);
    if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);

    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
      p.vy *= 0.985;
    }
    for (const f of floaters) {
      if (!f.active) continue;
      f.life -= dt;
      f.y -= 42 * dt;
      if (f.y < floaterFloorY()) f.y = floaterFloorY();
      if (f.life <= 0) f.active = false;
    }

    if (harmless) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        spawnEnemy(random() < 0.6 ? KIND_METEOR : KIND_DRONE, randomRange(random, 40, FIELD.width - 40), -30);
        state.spawnTimer = 0.8;
      }
      for (const e of enemies) if (e.active) updateEnemy(e, dt);
      return events;
    }

    if (state.roundState === 'banner') {
      if (state.bannerTimer <= 0) {
        state.roundState = 'fight';
        if (isBossRound(state.round) && !state.bossActive) {
          startBoss();
          events |= EVENT_BOSS;
        }
      }
    } else if (state.roundState === 'fight') {
      if (isBossRound(state.round)) {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0 && state.bossActive) {
          spawnEnemy(KIND_METEOR, randomRange(random, 40, FIELD.width - 40), -30);
          state.spawnTimer = 2.6;
        }
        if (!state.bossActive && activeEnemyCount() === 0) {
          addScore(ROUND.clearBonus * state.round, FIELD.width / 2, FIELD.height / 2 + 88, `ROUND CLEAR +${ROUND.clearBonus * state.round * state.combo}`);
          beginRound(state.round + 1);
          events |= EVENT_ROUND_CLEAR;
        }
      } else {
        if (state.spawnedThisRound < roundQuota(state.round)) {
          state.spawnTimer -= dt;
          if (state.spawnTimer <= 0) {
            spawnFromTop();
            state.spawnTimer = spawnInterval() * randomRange(random, 0.7, 1.25);
          }
        } else if (activeEnemyCount() === 0) {
          addScore(ROUND.clearBonus * state.round, FIELD.width / 2, FIELD.height / 2 + 88, `ROUND CLEAR +${ROUND.clearBonus * state.round * state.combo}`);
          beginRound(state.round + 1);
          events |= EVENT_ROUND_CLEAR;
        }
      }
    }

    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 1;
        state.comboKills = 0;
      }
    }

    if (!player.alive) {
      state.deathTimer -= dt;
      for (const e of enemies) if (e.active) updateEnemy(e, dt);
      for (const b of bullets) {
        if (!b.active) continue;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y < -20) b.active = false;
      }
      for (const b of enemyBullets) {
        if (!b.active) continue;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y > FIELD.height + 20 || b.y < -20 || b.x < -20 || b.x > FIELD.width + 20) b.active = false;
      }
      if (state.deathTimer <= 0) {
        if (state.lives <= 0) return events | EVENT_OVER;
        respawnPlayer();
      }
      return events;
    }

    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.weaponTimer > 0) {
      player.weaponTimer -= dt;
      if (player.weaponTimer <= 0) player.weaponLevel = 1;
    }
    if (player.shieldTimer > 0 && player.shield) {
      player.shieldTimer -= dt;
      if (player.shieldTimer <= 0) player.shield = false;
    }

    if (control.usePointer) {
      const dx = control.pointerX - player.x;
      const dy = control.pointerY - player.y;
      const dist = Math.hypot(dx, dy);
      const maxStep = PLAYER.speed * 1.35 * dt;
      if (dist > 2) {
        const stepLen = Math.min(dist, maxStep);
        player.x += (dx / dist) * stepLen;
        player.y += (dy / dist) * stepLen;
      }
      player.tilt = Math.max(-0.4, Math.min(0.4, dx * 0.004));
    } else {
      const len = Math.hypot(control.moveX, control.moveY) || 1;
      player.x += (control.moveX / len) * PLAYER.speed * dt * (control.moveX !== 0 || control.moveY !== 0 ? 1 : 0);
      player.y += (control.moveY / len) * PLAYER.speed * dt * (control.moveX !== 0 || control.moveY !== 0 ? 1 : 0);
      player.tilt = control.moveX * 0.32;
    }
    player.x = Math.max(24, Math.min(FIELD.width - 24, player.x));
    player.y = Math.max(FIELD.hudHeight + 26, Math.min(FIELD.height - 24, player.y));

    if (control.bomb) events |= useBomb();

    player.fireTimer -= dt;
    if ((control.firing || state.autofire) && player.fireTimer <= 0) {
      firePlayerBullets();
      player.fireTimer = PLAYER.fireInterval;
      events |= EVENT_SHOT;
    }

    for (const b of bullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.x < -20 || b.x > FIELD.width + 20) b.active = false;
    }
    for (const e of enemies) if (e.active) updateEnemy(e, dt);

    for (const b of bullets) {
      if (!b.active) continue;
      for (const e of enemies) {
        if (!e.active) continue;
        if (!circleHit(b.x, b.y, 5, e.x, e.y, e.radius)) continue;
        b.active = false;
        e.hp -= 1;
        e.flash = 1;
        burst(b.x, b.y, 3, '#ffffff', 120, 2);
        events |= EVENT_ENEMY_HIT;
        if (e.hp <= 0) {
          const wasBoss = e.kind === KIND_BOSS;
          killEnemy(e, false);
          events |= EVENT_EXPLODE;
          if (wasBoss) events |= EVENT_BOSS_DOWN;
        }
        break;
      }
    }

    for (const b of enemyBullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y > FIELD.height + 20 || b.y < -20 || b.x < -20 || b.x > FIELD.width + 20) { b.active = false; continue; }
      const dist = Math.hypot(b.x - player.x, b.y - player.y);
      if (player.invulnerable <= 0 && dist < player.radius + 5) {
        b.active = false;
        events |= killPlayer(b.fromBoss ? CAUSE_BOSS_SHOT : CAUSE_DRONE_SHOT);
        if (!player.alive) return events;
        continue;
      }
      if (!b.grazed && dist < COMBO.grazeRadius + player.radius && dist >= player.radius + 5) {
        b.grazed = true;
        state.grazeCount += 1;
        addScore(COMBO.grazePoints, player.x + 18, player.y - 16, `GRAZE +${COMBO.grazePoints * state.combo}`);
        burst(b.x, b.y, 4, '#ffd94d', 90, 2);
        events |= EVENT_GRAZE;
      }
    }

    if (player.invulnerable <= 0) {
      for (const e of enemies) {
        if (!e.active) continue;
        if (!circleHit(player.x, player.y, player.radius, e.x, e.y, e.radius - 2)) continue;
        const cause = e.kind === KIND_METEOR ? CAUSE_METEOR : e.kind === KIND_DARTER ? CAUSE_DARTER : e.kind === KIND_BOSS ? CAUSE_BOSS_CRASH : CAUSE_CRASH;
        if (e.kind !== KIND_BOSS) killEnemy(e, true);
        events |= killPlayer(cause);
        if (!player.alive) return events;
        break;
      }
    }

    for (const p of powerups) {
      if (!p.active) continue;
      p.age += dt;
      p.y += 110 * dt;
      p.x += Math.sin(p.age * 3) * 24 * dt;
      if (p.y > FIELD.height + 24) { p.active = false; continue; }
      if (circleHit(player.x, player.y, player.radius + 6, p.x, p.y, 15)) {
        p.active = false;
        events |= givePower(p.kind);
      }
    }

    return events;
  }

  reset();
  return { state, reset, step, spawnEnemy, startBoss, givePower, killPlayer, beginRound, nearestThreat, activeEnemyCount, isBossRound, roundQuota };
}
