// Drawing the world: a layered parallax starfield with nebula glow, bold neon sprites for the
// ship, meteors, drones, darters and the boss core, bullets, particles and power-up capsules.
// The threat nearest the ship gets a pulsing white ring so the eye lands on the danger first.
import { FIELD, PALETTE } from './config.js';
import { KIND_BOSS, KIND_DARTER, KIND_DRONE, KIND_METEOR, POWER_BOMB, POWER_SHIELD, POWER_TWIN } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function makeStarLayer(count, seedSalt) {
  const stars = [];
  let s = seedSalt;
  const rnd = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  for (let i = 0; i < count; i += 1) {
    stars.push({ x: rnd() * FIELD.width, y: rnd() * FIELD.height, r: 0.8 + rnd() * 1.9, tw: rnd() * Math.PI * 2 });
  }
  return stars;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const layers = [
    { stars: makeStarLayer(88, 12345), speed: 14, alpha: 0.5 },
    { stars: makeStarLayer(62, 67890), speed: 34, alpha: 0.75 },
    { stars: makeStarLayer(36, 24680), speed: 68, alpha: 1 },
  ];

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function drawBackdrop(time) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.spaceMid);
    grad.addColorStop(0.55, PALETTE.spaceDeep);
    grad.addColorStop(1, '#05081a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    const nebA = ctx.createRadialGradient(180, 150, 10, 180, 150, 300);
    nebA.addColorStop(0, PALETTE.nebulaA);
    nebA.addColorStop(1, 'rgba(64,40,140,0)');
    ctx.fillStyle = nebA;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const nebB = ctx.createRadialGradient(800, 470, 10, 800, 470, 340);
    nebB.addColorStop(0, PALETTE.nebulaB);
    nebB.addColorStop(1, 'rgba(16,90,120,0)');
    ctx.fillStyle = nebB;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const nebC = ctx.createRadialGradient(150, 470, 10, 150, 470, 300);
    nebC.addColorStop(0, 'rgba(30,110,140,0.22)');
    nebC.addColorStop(1, 'rgba(30,110,140,0)');
    ctx.fillStyle = nebC;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    for (const layer of layers) {
      ctx.fillStyle = PALETTE.star;
      for (const star of layer.stars) {
        const y = (star.y + time * layer.speed) % FIELD.height;
        const tw = 0.65 + 0.35 * Math.sin(time * 2 + star.tw);
        ctx.globalAlpha = layer.alpha * tw;
        ctx.beginPath();
        ctx.arc(star.x, y, star.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawShip(player, time) {
    if (!player.alive) return;
    if (player.invulnerable > 0 && Math.floor(time * 14) % 2 === 0) ctx.globalAlpha = 0.35;
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.tilt);
    ctx.scale(1.22, 1.22);
    const flame = 12 + Math.sin(time * 34) * 4;
    ctx.fillStyle = PALETTE.playerFlame;
    ctx.beginPath();
    ctx.moveTo(-6, 14);
    ctx.lineTo(0, 14 + flame);
    ctx.lineTo(6, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff5c5c';
    ctx.beginPath();
    ctx.moveTo(-3, 14);
    ctx.lineTo(0, 14 + flame * 0.55);
    ctx.lineTo(3, 14);
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = PALETTE.playerBody;
    ctx.shadowBlur = 20;
    ctx.fillStyle = PALETTE.playerBody;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(7, -4);
    ctx.lineTo(22, 12);
    ctx.lineTo(22, 17);
    ctx.lineTo(8, 13);
    ctx.lineTo(5, 17);
    ctx.lineTo(-5, 17);
    ctx.lineTo(-8, 13);
    ctx.lineTo(-22, 17);
    ctx.lineTo(-22, 12);
    ctx.lineTo(-7, -4);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#dff9ff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = PALETTE.playerTrim;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(4, -6);
    ctx.lineTo(-4, -6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0d2b4d';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#bff4ff';
    ctx.beginPath();
    ctx.arc(-1.5, -1.5, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
    if (player.shield) {
      ctx.save();
      ctx.strokeStyle = PALETTE.powerShield;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.65 + 0.3 * Math.sin(time * 5);
      ctx.shadowColor = PALETTE.powerShield;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(player.x, player.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawMeteor(e) {
    const r = e.radius * 1.16;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.age * e.spin);
    ctx.shadowColor = PALETTE.meteorHot;
    ctx.shadowBlur = 16;
    ctx.fillStyle = e.flash > 0 ? '#ffd9a8' : PALETTE.meteorRock;
    ctx.beginPath();
    const points = 9;
    for (let i = 0; i < points; i += 1) {
      const angle = (i / points) * Math.PI * 2;
      const wobble = 0.78 + 0.3 * Math.abs(Math.sin(e.seed + i * 2.7));
      const px = Math.cos(angle) * r * wobble;
      const py = Math.sin(angle) * r * wobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = PALETTE.meteorHot;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,196,96,0.38)';
    ctx.beginPath();
    ctx.arc(-r * 0.18, -r * 0.2, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(60,30,10,0.65)';
    ctx.beginPath();
    ctx.arc(-r * 0.3, -r * 0.15, r * 0.22, 0, Math.PI * 2);
    ctx.arc(r * 0.28, r * 0.3, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawDrone(e, time) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.scale(1.24, 1.24);
    ctx.shadowColor = PALETTE.droneBody;
    ctx.shadowBlur = 18;
    ctx.fillStyle = e.flash > 0 ? '#ffd7f6' : PALETTE.droneBody;
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.lineTo(16, 2);
    ctx.lineTo(10, -12);
    ctx.lineTo(-10, -12);
    ctx.lineTo(-16, 2);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffd7f6';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#5c0f4d';
    ctx.beginPath();
    ctx.moveTo(-16, 2);
    ctx.lineTo(-24, -6 + Math.sin(time * 10 + e.phase) * 2);
    ctx.lineTo(-11, -9);
    ctx.closePath();
    ctx.moveTo(16, 2);
    ctx.lineTo(24, -6 + Math.sin(time * 10 + e.phase) * 2);
    ctx.lineTo(11, -9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.droneCore;
    ctx.beginPath();
    ctx.arc(0, 1, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff2e7a';
    ctx.beginPath();
    ctx.arc(0, 1, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawDarter(e, time) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const diving = e.age >= 1.15;
    const angle = diving ? Math.atan2(e.vy, e.vx) + Math.PI / 2 : 0;
    ctx.rotate(angle);
    ctx.scale(1.24, 1.24);
    ctx.shadowColor = PALETTE.darterBody;
    ctx.shadowBlur = 18;
    ctx.fillStyle = e.flash > 0 ? '#fff6bf' : PALETTE.darterBody;
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.lineTo(9, -8);
    ctx.lineTo(18, -14);
    ctx.lineTo(5, -12);
    ctx.lineTo(-5, -12);
    ctx.lineTo(-18, -14);
    ctx.lineTo(-9, -8);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#fff6bf';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#7a5c00';
    ctx.beginPath();
    ctx.arc(0, 2, 4, 0, Math.PI * 2);
    ctx.fill();
    if (e.age >= 0.8 && e.age < 1.15 && Math.floor(time * 16) % 2 === 0) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBoss(e, time) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.shadowColor = PALETTE.bossBody;
    ctx.shadowBlur = 30;
    ctx.fillStyle = e.flash > 0 ? '#c9a6ff' : PALETTE.bossBody;
    ctx.beginPath();
    ctx.moveTo(0, 52);
    ctx.lineTo(34, 30);
    ctx.lineTo(78, 34);
    ctx.lineTo(62, -6);
    ctx.lineTo(34, -34);
    ctx.lineTo(-34, -34);
    ctx.lineTo(-62, -6);
    ctx.lineTo(-78, 34);
    ctx.lineTo(-34, 30);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#d9c2ff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.save();
    ctx.rotate(time * 1.4);
    ctx.strokeStyle = PALETTE.bossCore;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 30, Math.PI, Math.PI * 2.5);
    ctx.stroke();
    ctx.restore();
    const pulse = 1 + 0.12 * Math.sin(time * 6);
    ctx.fillStyle = PALETTE.bossCore;
    ctx.shadowColor = PALETTE.bossCore;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(0, 0, 15 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a1052';
    ctx.fillRect(-52, 22, 16, 10);
    ctx.fillRect(36, 22, 16, 10);
    ctx.restore();
  }

  function drawPowerup(p, time) {
    const colors = { [POWER_TWIN]: PALETTE.powerTwin, [POWER_SHIELD]: PALETTE.powerShield, [POWER_BOMB]: PALETTE.powerBomb };
    const letters = { [POWER_TWIN]: 'T', [POWER_SHIELD]: 'S', [POWER_BOMB]: 'B' };
    const color = colors[p.kind];
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#0a1430';
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-16, -16, 32, 32, 8);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letters[p.kind], 0, 1);
    ctx.restore();
  }

  function drawWorld(state, threat, time) {
    for (const p of state.powerups) if (p.active) drawPowerup(p, time);
    for (const e of state.enemies) {
      if (!e.active) continue;
      if (e.kind === KIND_METEOR) drawMeteor(e);
      else if (e.kind === KIND_DRONE) drawDrone(e, time);
      else if (e.kind === KIND_DARTER) drawDarter(e, time);
      else if (e.kind === KIND_BOSS) drawBoss(e, time);
    }
    ctx.save();
    ctx.shadowColor = PALETTE.playerBullet;
    ctx.shadowBlur = 13;
    ctx.fillStyle = PALETTE.playerBullet;
    for (const b of state.bullets) {
      if (!b.active) continue;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, 4, 11.5, Math.atan2(b.vy, b.vx) + Math.PI / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    ctx.shadowColor = PALETTE.enemyBullet;
    ctx.shadowBlur = 14;
    for (const b of state.enemyBullets) {
      if (!b.active) continue;
      ctx.fillStyle = PALETTE.enemyBullet;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    drawShip(state.player, time);
    if (threat !== null && threat !== undefined && state.player.alive) {
      const r = (threat.radius ?? 6) + 9 + Math.sin(time * 8) * 2;
      ctx.save();
      ctx.strokeStyle = PALETTE.threatRing;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(threat.x, threat.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = PALETTE.threatRing;
      ctx.beginPath();
      ctx.moveTo(threat.x - 6, threat.y - r - 12);
      ctx.lineTo(threat.x + 6, threat.y - r - 12);
      ctx.lineTo(threat.x, threat.y - r - 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    for (const p of state.particles) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 1.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (state.deathTimer > 0 && !state.player.alive) {
      const t = 1.1 - state.deathTimer;
      ctx.save();
      ctx.strokeStyle = PALETTE.danger;
      ctx.lineWidth = 3;
      ctx.globalAlpha = Math.max(0, 1 - t / 1.1);
      ctx.beginPath();
      ctx.arc(state.deathX, state.deathY, 14 + t * 90, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    if (state.bombFlash > 0) {
      ctx.fillStyle = `rgba(255, 220, 150, ${state.bombFlash * 0.55})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  return {
    ctx,
    draw(state, threat, time, drawOverlays) {
      const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
      const offsetX = (canvas.width - FIELD.width * scale) / 2;
      const offsetY = (canvas.height - FIELD.height * scale) / 2;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#04061a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, FIELD.width, FIELD.height);
      ctx.clip();
      if (state.shake > 0) {
        const mag = state.shake * 14;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }
      drawBackdrop(time);
      drawWorld(state, threat, time);
      drawOverlays(ctx, state, time);
      ctx.restore();
      ctx.strokeStyle = PALETTE.hudLine;
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, FIELD.width - 2, FIELD.height - 2);
    },
  };
}
