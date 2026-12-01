// The heads-up display and the text screens: score across the top, lives as stars in the corner,
// the round number, the combo meter, the boss health bar, round banners, the title screen with
// the one rule, pause, and game over with the final score and the cause of the last death.
import { COMBO, FIELD, FONT, FONT_DISPLAY, PALETTE } from './config.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function drawStar(ctx, x, y, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 7;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.46;
    const px = x + Math.cos(angle) * rad;
    const py = y + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function formatScore(n) {
  return String(n).padStart(6, '0');
}

export function drawHud(ctx, state, best, muted) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(0, 0, FIELD.width, FIELD.hudHeight);
  ctx.fillStyle = PALETTE.hudLine;
  ctx.fillRect(0, FIELD.hudHeight - 2, FIELD.width, 2);

  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('SCORE', FIELD.width / 2, 15);
  ctx.fillStyle = PALETTE.scoreGold;
  ctx.font = `bold 34px ${FONT_DISPLAY}`;
  ctx.fillText(formatScore(state.score), FIELD.width / 2, 44);

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText('ROUND', 18, 15);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 30px ${FONT_DISPLAY}`;
  ctx.fillText(String(state.round), 18, 44);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText('LIVES', 96, 15);
  const shownLives = Math.max(0, Math.min(state.lives, 6));
  for (let i = 0; i < shownLives; i += 1) drawStar(ctx, 108 + i * 26, 44, 11, PALETTE.scoreGold);
  if (state.lives > 6) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText(`x${state.lives}`, 108 + 6 * 26, 44);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText('HI-SCORE', FIELD.width - 18, 15);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 26px ${FONT_DISPLAY}`;
  ctx.fillText(formatScore(Math.max(best, state.score)), FIELD.width - 18, 44);

  if (state.combo > 1) {
    ctx.fillStyle = 'rgba(6,10,28,0.78)';
    ctx.beginPath();
    ctx.roundRect(FIELD.width / 2 - 92, FIELD.hudHeight + 4, 184, 42, 8);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff9a3d';
    ctx.font = `bold 21px ${FONT_DISPLAY}`;
    ctx.fillText(`COMBO x${state.combo}`, FIELD.width / 2, FIELD.hudHeight + 20);
    const w = 130 * Math.max(0, state.comboTimer / COMBO.windowSeconds);
    ctx.fillStyle = 'rgba(255,154,61,0.35)';
    ctx.fillRect(FIELD.width / 2 - 65, FIELD.hudHeight + 34, 130, 5);
    ctx.fillStyle = '#ff9a3d';
    ctx.fillRect(FIELD.width / 2 - 65, FIELD.hudHeight + 34, w, 5);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('BOMBS [X]', FIELD.width - 18, 68);
  for (let i = 0; i < state.player.bombs; i += 1) {
    ctx.fillStyle = PALETTE.powerBomb;
    ctx.beginPath();
    ctx.arc(FIELD.width - 108 - i * 22, 68, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a4a00';
    ctx.beginPath();
    ctx.arc(FIELD.width - 108 - i * 22, 68, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const flags = [];
  if (state.player.weaponLevel >= 3) flags.push({ text: 'TRIPLE SHOT', color: PALETTE.powerTwin });
  else if (state.player.weaponLevel === 2) flags.push({ text: 'TWIN SHOT', color: PALETTE.powerTwin });
  if (state.player.shield) flags.push({ text: 'SHIELD', color: PALETTE.powerShield });
  if (state.autofire) flags.push({ text: 'AUTO-FIRE ON', color: PALETTE.scoreGold });
  if (muted) flags.push({ text: 'MUTED', color: PALETTE.muted });
  if (flags.length > 0) {
    ctx.font = `bold 16px ${FONT}`;
    const sep = '  ·  ';
    let textW = 0;
    flags.forEach((flag, i) => {
      textW += ctx.measureText(flag.text).width + (i > 0 ? ctx.measureText(sep).width : 0);
    });
    ctx.fillStyle = 'rgba(6,10,28,0.80)';
    ctx.strokeStyle = PALETTE.hudLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(10, FIELD.height - 38, textW + 20, 30, 8);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'left';
    let fx = 20;
    flags.forEach((flag, i) => {
      if (i > 0) {
        ctx.fillStyle = PALETTE.muted;
        ctx.fillText(sep, fx, FIELD.height - 23);
        fx += ctx.measureText(sep).width;
      }
      ctx.fillStyle = flag.color;
      ctx.fillText(flag.text, fx, FIELD.height - 23);
      fx += ctx.measureText(flag.text).width;
    });
  }

  if (state.bossActive && state.bossRef !== null) {
    const boss = state.bossRef;
    const frac = Math.max(0, boss.hp / boss.maxHp);
    const barW = 420;
    const x = FIELD.width / 2 - barW / 2;
    const y = FIELD.hudHeight + 38;
    ctx.fillStyle = 'rgba(6,10,28,0.82)';
    ctx.beginPath();
    ctx.roundRect(x - 14, y - 30, barW + 28, 52, 8);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8fa8';
    ctx.font = `bold 16px ${FONT_DISPLAY}`;
    ctx.fillText('BOSS CORE', FIELD.width / 2, y - 12);
    ctx.fillStyle = 'rgba(20,8,40,0.85)';
    ctx.fillRect(x - 2, y - 2, barW + 4, 16);
    ctx.fillStyle = '#3d1454';
    ctx.fillRect(x, y, barW, 12);
    ctx.fillStyle = PALETTE.bossCore;
    ctx.fillRect(x, y, barW * frac, 12);
    ctx.strokeStyle = '#d9c2ff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, barW, 12);
  }

  if (state.bannerTimer > 0 && state.roundState === 'banner') {
    const alpha = Math.min(1, state.bannerTimer / 0.4, (1.7 - state.bannerTimer) / 0.25 + 0.2);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(6,10,28,0.72)';
    ctx.fillRect(0, FIELD.height / 2 - 52, FIELD.width, 104);
    ctx.fillStyle = state.bannerText.includes('BOSS') ? '#ff8fa8' : PALETTE.text;
    ctx.font = `bold 46px ${FONT_DISPLAY}`;
    ctx.fillText(state.bannerText, FIELD.width / 2, FIELD.height / 2 - 6);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillText(state.bannerText.includes('BOSS') ? 'Break the core. Watch the ring of fire.' : 'Shoot everything that falls. Dodge what shoots back.', FIELD.width / 2, FIELD.height / 2 + 30);
    ctx.globalAlpha = 1;
  }

  if (!state.player.alive && state.deathTimer > 0 && state.lives > 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(40,4,10,0.55)';
    ctx.fillRect(0, FIELD.height / 2 - 40, FIELD.width, 80);
    ctx.fillStyle = '#ffb3b3';
    ctx.font = `bold 30px ${FONT_DISPLAY}`;
    ctx.fillText(state.deathCause, FIELD.width / 2, FIELD.height / 2 - 4);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(state.lives === 1 ? 'Last ship. Make it count.' : `${state.lives} ships left`, FIELD.width / 2, FIELD.height / 2 + 26);
  }

  // Floating score text goes last, over every panel, with a dark outline so it stays
  // readable over sprites and panels alike. The world also keeps it out of the panel bands.
  for (const f of state.floaters) {
    if (!f.active) continue;
    ctx.globalAlpha = Math.min(1, f.life / 0.45);
    ctx.textAlign = 'center';
    ctx.font = `bold ${f.size}px ${FONT_DISPLAY}`;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(4,6,20,0.92)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function panel(ctx, w, h) {
  const x = FIELD.width / 2 - w / 2;
  const y = FIELD.height / 2 - h / 2;
  ctx.fillStyle = 'rgba(5,8,24,0.88)';
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
  return { x, y };
}

export function drawScreens(ctx, state, screen, best, time) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (screen === SCREEN_TITLE) {
    const { y } = panel(ctx, 640, 470);
    ctx.fillStyle = PALETTE.scoreGold;
    ctx.font = `bold 52px ${FONT_DISPLAY}`;
    ctx.fillText('BINTANG JATUH', FIELD.width / 2, y + 58);
    ctx.fillStyle = PALETTE.playerBody;
    ctx.font = `bold 26px ${FONT_DISPLAY}`;
    ctx.fillText('S T A R F A L L   A R C A D E', FIELD.width / 2, y + 100);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('One rule: shoot the falling stars. Do not get hit.', FIELD.width / 2, y + 142);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText('Graze enemy fire and kill up close to raise your combo.', FIELD.width / 2, y + 170);
    ctx.fillText('A boss core guards every third round. Grab T, S and B capsules.', FIELD.width / 2, y + 194);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 17px ${FONT}`;
    const lines = [
      'Move: WASD / Arrow keys / Mouse',
      'Shoot: SPACE or hold mouse    Bomb: X',
      'Pause: P    Mute: M    Auto-fire: F    Restart: R',
    ];
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, y + 238 + i * 27));
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(`HI-SCORE ${formatScore(best)}`, FIELD.width / 2, y + 336);
    if (Math.floor(time * 1.6) % 2 === 0) {
      ctx.fillStyle = PALETTE.scoreGold;
      ctx.font = `bold 24px ${FONT_DISPLAY}`;
      ctx.fillText('PRESS SPACE OR CLICK TO LAUNCH', FIELD.width / 2, y + 392);
    }
  } else if (screen === SCREEN_PAUSED) {
    panel(ctx, 420, 210);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 40px ${FONT_DISPLAY}`;
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 34);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillText('Press P to keep flying. R restarts at once.', FIELD.width / 2, FIELD.height / 2 + 12);
    ctx.fillText(`Score ${formatScore(state.score)} · Round ${state.round}`, FIELD.width / 2, FIELD.height / 2 + 44);
  } else if (screen === SCREEN_OVER) {
    const { y } = panel(ctx, 600, 440);
    ctx.fillStyle = PALETTE.danger;
    ctx.font = `bold 54px ${FONT_DISPLAY}`;
    ctx.fillText('GAME OVER', FIELD.width / 2, y + 60);
    ctx.fillStyle = '#ffb3b3';
    ctx.font = `bold 21px ${FONT}`;
    ctx.fillText(state.deathCause, FIELD.width / 2, y + 104);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText('FINAL SCORE', FIELD.width / 2, y + 148);
    ctx.fillStyle = PALETTE.scoreGold;
    ctx.font = `bold 52px ${FONT_DISPLAY}`;
    ctx.fillText(formatScore(state.score), FIELD.width / 2, y + 190);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 19px ${FONT}`;
    ctx.fillText(`HI-SCORE ${formatScore(Math.max(best, state.score))}`, FIELD.width / 2, y + 238);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText(`Reached round ${state.round} · ${state.kills} kills · ${state.grazeCount} grazes`, FIELD.width / 2, y + 272);
    if (state.score >= best && state.score > 0) {
      ctx.fillStyle = '#4dff9d';
      ctx.font = `bold 19px ${FONT_DISPLAY}`;
      ctx.fillText('NEW HI-SCORE!', FIELD.width / 2, y + 306);
    }
    ctx.fillStyle = PALETTE.scoreGold;
    ctx.font = `bold 23px ${FONT_DISPLAY}`;
    ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', FIELD.width / 2, y + 366);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText('Restart is instant. Chase the combo, graze the fire.', FIELD.width / 2, y + 398);
  }
}

export function createOverlayDrawer() {
  return function drawOverlays(ctx, state, screen, best, muted, time) {
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_OVER) drawHud(ctx, state, best, muted);
    if (screen !== SCREEN_PLAY) drawScreens(ctx, state, screen, best, time);
  };
}
