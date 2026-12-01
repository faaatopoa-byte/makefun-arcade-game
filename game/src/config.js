// Every tuning number and colour for Starfall Arcade in one place. The playfield is a fixed
// 960x640 logical area; the renderer scales it to the window, so no rule depends on screen size.

export const FIELD = { width: 960, height: 640, hudHeight: 88 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 14,
  speed: 440,
  fireInterval: 0.14,
  bulletSpeed: 720,
  invulnerableSeconds: 2,
  startLives: 3,
  startBombs: 1,
  maxBombs: 3,
  extraLifeEvery: 15000,
};

export const WEAPON = {
  powerSeconds: 14,
  shieldSeconds: 999,
};

export const COMBO = {
  windowSeconds: 2.5,
  maxMultiplier: 8,
  grazePoints: 25,
  grazeRadius: 30,
  closeKillRadius: 130,
};

export const ROUND = {
  baseQuota: 10,
  quotaPerRound: 4,
  clearBonus: 250,
  bannerSeconds: 1.7,
  bossEvery: 3,
};

export const ENEMY = {
  meteorPoints: 50,
  dronePoints: 100,
  darterPoints: 150,
  bossPoints: 2000,
  bulletSpeed: 240,
  powerDropChance: 0.16,
};

export const BOSS = {
  radius: 64,
  baseHp: 90,
  hpPerBossRound: 45,
  y: 205,
};

export const POOLS = { enemies: 48, bullets: 160, enemyBullets: 220, particles: 320, powerups: 16, floaters: 24 };

export const PALETTE = {
  spaceDeep: '#070b1e',
  spaceMid: '#0d1533',
  nebulaA: 'rgba(64, 40, 140, 0.35)',
  nebulaB: 'rgba(16, 90, 120, 0.30)',
  star: '#cfe6ff',
  hudPanel: 'rgba(6, 10, 28, 0.88)',
  hudLine: '#2b3f7d',
  text: '#eef4ff',
  muted: '#93a7d4',
  scoreGold: '#ffd94d',
  playerBody: '#37e2ff',
  playerTrim: '#eafcff',
  playerFlame: '#ffb03a',
  playerBullet: '#7df3ff',
  meteorRock: '#b0632f',
  meteorHot: '#ff9a3d',
  droneBody: '#ff4fd8',
  droneCore: '#ffe3fb',
  darterBody: '#ffe14d',
  bossBody: '#9b5cff',
  bossCore: '#ff5c7a',
  enemyBullet: '#ff5c8a',
  powerTwin: '#4dff9d',
  powerShield: '#4dc9ff',
  powerBomb: '#ffb03a',
  danger: '#ff5c5c',
  threatRing: '#ffffff',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_DISPLAY = '"Arial Black", "Trebuchet MS", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starfall-arcade.best';
