import { ARENA, COMBO_CFG, PALETTE, PICKUP_CFG, PLAYER_CFG, WEAPON_TIERS } from './config.js';
import {
  CORE_SPRITE,
  ENEMY_SPRITES,
  LIFE_SPRITE,
  PLAYER_SPRITE,
  REPAIR_SPRITE,
  RETICLE_SPRITE,
  drawPixelSprite,
  drawPixelText,
} from './sprites.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function drawNeonBox(ctx, x, y, width, height, fill, borderColor, glowColor = null) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, width, height);
  if (glowColor) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 14;
  }
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, width, height);
  ctx.restore();
}

export function renderBackdropGrid(ctx, world) {
  ctx.fillStyle = PALETTE.voidBg;
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);

  for (let i = 0; i < world.stars.length; i += 1) {
    const s = world.stars[i];
    ctx.globalAlpha = s.alpha;
    ctx.fillStyle = s.tint;
    ctx.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = PALETTE.gridLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = 40; gx < ARENA.width; gx += 64) {
    ctx.moveTo(gx, ARENA.hudHeight);
    ctx.lineTo(gx, ARENA.height);
  }
  for (let gy = ARENA.hudHeight + 44; gy < ARENA.height; gy += 64) {
    ctx.moveTo(0, gy);
    ctx.lineTo(ARENA.width, gy);
  }
  ctx.stroke();

  ctx.strokeStyle = PALETTE.arenaBorder;
  ctx.lineWidth = 2;
  ctx.strokeRect(18, ARENA.hudHeight + 10, ARENA.width - 36, ARENA.height - ARENA.hudHeight - 28);
}

function renderPlayerFighter(ctx, player, lives, elapsed) {
  for (let i = 0; i < player.afterimages.length; i += 1) {
    const ghost = player.afterimages[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0.15, ghost.life * 2.5);
    drawPixelSprite(
      ctx,
      PLAYER_SPRITE,
      ghost.x,
      ghost.y,
      3,
      { '1': PALETTE.playerCyan, '2': PALETTE.playerTrim, '3': PALETTE.playerCyan },
      ghost.angle + Math.PI / 2,
    );
    ctx.restore();
  }

  if (lives <= 0) return;
  if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 14) % 2 === 0 && player.dashTimer === 0) {
    return;
  }

  const speedMag = Math.hypot(player.vx, player.vy);
  if (speedMag > 45) {
    const tailX = player.x - Math.cos(player.aimAngle) * 18;
    const tailY = player.y - Math.sin(player.aimAngle) * 18;
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = player.dashTimer > 0 ? PALETTE.whiteCore : PALETTE.playerCyan;
    ctx.fillRect(Math.round(tailX - 3), Math.round(tailY - 3), 6, 6);
    ctx.restore();
  }

  drawPixelSprite(
    ctx,
    PLAYER_SPRITE,
    player.x,
    player.y,
    3,
    { '1': PALETTE.playerCyan, '2': PALETTE.whiteCore, '3': PALETTE.coreGold },
    player.aimAngle + Math.PI / 2,
    PALETTE.playerCyan,
  );

  if (player.invulnTimer > 0) {
    ctx.save();
    ctx.strokeStyle = player.dashTimer > 0 ? PALETTE.whiteCore : PALETTE.playerCyan;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.55 + 0.25 * Math.sin(elapsed * 20);
    ctx.beginPath();
    ctx.arc(player.x, player.y, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (player.dashCooldown > 0) {
    const ratio = 1 - player.dashCooldown / PLAYER_CFG.dashCooldown;
    ctx.fillStyle = '#152544';
    ctx.fillRect(Math.round(player.x - 16), Math.round(player.y + 24), 32, 4);
    ctx.fillStyle = PALETTE.playerCyan;
    ctx.fillRect(Math.round(player.x - 16), Math.round(player.y + 24), Math.round(32 * ratio), 4);
  }
}

export function renderArenaEntities(ctx, world, inputState, screen) {
  for (let i = 0; i < world.director.telegraphs.length; i += 1) {
    const t = world.director.telegraphs[i];
    const pulse = 0.45 + 0.55 * Math.sin(t.timer * 28);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = PALETTE.enemyMagenta;
    ctx.lineWidth = 2;
    ctx.strokeRect(Math.round(t.x - 14), Math.round(t.y - 14), 28, 28);
    drawPixelText(ctx, '!', t.x, t.y - 7, 2, PALETTE.coreGold, 'center', PALETTE.enemyMagenta);
    ctx.restore();
  }

  for (let i = 0; i < world.pickups.length; i += 1) {
    const item = world.pickups[i];
    if (item.life < PICKUP_CFG.blinkWindow && Math.floor(item.life * 10) % 2 === 0) continue;
    const isRepair = item.kind === 'repair';
    const scale = 3 + Math.sin(item.pulse) * 0.25;
    const glow = isRepair ? PALETTE.repairMint : PALETTE.coreGold;
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(item.x, item.y, 17 + Math.sin(item.pulse) * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawPixelSprite(
      ctx,
      isRepair ? REPAIR_SPRITE : CORE_SPRITE,
      item.x,
      item.y,
      Math.round(scale),
      isRepair
        ? { '1': PALETTE.repairMint, '2': '#18a862', '3': PALETTE.whiteCore }
        : { '1': PALETTE.coreGold, '2': PALETTE.enemyOrange, '3': PALETTE.whiteCore },
      0,
      glow,
    );
  }

  for (let i = 0; i < world.enemies.length; i += 1) {
    const enemy = world.enemies[i];
    if (enemy.type === 'striker' && enemy.chargeState === 'windup') {
      ctx.save();
      ctx.strokeStyle = PALETTE.enemyMagenta;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(enemy.x, enemy.y);
      ctx.lineTo(enemy.x + enemy.chargeDirX * 260, enemy.y + enemy.chargeDirY * 260);
      ctx.stroke();
      ctx.restore();
    }

    const matrix = ENEMY_SPRITES[enemy.type] ?? ENEMY_SPRITES.drifter;
    const pxSize = enemy.type === 'warden' ? 4 : 3;
    const colors = enemy.flashTimer > 0
      ? { '1': PALETTE.whiteCore, '2': PALETTE.whiteCore, '3': PALETTE.whiteCore }
      : { '1': enemy.color, '2': enemy.glow, '3': PALETTE.whiteCore };

    drawPixelSprite(ctx, matrix, enemy.x, enemy.y, pxSize, colors, enemy.angle + Math.PI / 2, enemy.color);

    if (enemy.maxHp > 1 && enemy.hp < enemy.maxHp) {
      const barW = enemy.type === 'warden' ? 68 : 28;
      const ratio = Math.max(0, enemy.hp / enemy.maxHp);
      ctx.fillStyle = '#181028';
      ctx.fillRect(Math.round(enemy.x - barW / 2), Math.round(enemy.y - enemy.radius - 12), barW, 4);
      ctx.fillStyle = enemy.type === 'warden' ? PALETTE.dangerRed : enemy.glow;
      ctx.fillRect(Math.round(enemy.x - barW / 2), Math.round(enemy.y - enemy.radius - 12), Math.round(barW * ratio), 4);
    }
  }

  for (let i = 0; i < world.playerShots.length; i += 1) {
    const shot = world.playerShots[i];
    ctx.save();
    ctx.translate(Math.round(shot.x), Math.round(shot.y));
    ctx.rotate(shot.angle);
    ctx.shadowColor = shot.color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = shot.color;
    ctx.fillRect(-10, -3, 20, 6);
    ctx.fillStyle = PALETTE.whiteCore;
    ctx.fillRect(-6, -1, 14, 2);
    ctx.restore();
  }

  for (let i = 0; i < world.enemyShots.length; i += 1) {
    const shot = world.enemyShots[i];
    ctx.save();
    ctx.shadowColor = shot.color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = shot.color;
    ctx.fillRect(Math.round(shot.x - 6), Math.round(shot.y - 6), 12, 12);
    ctx.fillStyle = PALETTE.whiteCore;
    ctx.fillRect(Math.round(shot.x - 2), Math.round(shot.y - 2), 4, 4);
    ctx.restore();
  }

  renderPlayerFighter(ctx, world.player, world.lives, world.elapsed);

  for (let i = 0; i < world.rings.length; i += 1) {
    const ring = world.rings[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0, ring.life / ring.maxLife);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (let i = 0; i < world.particles.length; i += 1) {
    const p = world.particles[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
    ctx.restore();
  }

  for (let i = 0; i < world.popups.length; i += 1) {
    const pop = world.popups[i];
    ctx.save();
    ctx.globalAlpha = Math.min(1, (pop.life / pop.maxLife) * 1.4);
    drawPixelText(ctx, pop.text, pop.x, pop.y, pop.scale, pop.color, 'center', pop.color);
    ctx.restore();
  }

  if (screen === SCREEN_PLAY) {
    drawPixelSprite(
      ctx,
      RETICLE_SPRITE,
      inputState.aimX,
      inputState.aimY,
      3,
      { '1': PALETTE.playerCyan, '2': PALETTE.coreGold },
      0,
      PALETTE.playerCyan,
    );
  }
}

export function renderPixelHud(ctx, world) {
  ctx.fillStyle = PALETTE.hudBg;
  ctx.fillRect(0, 0, ARENA.width, ARENA.hudHeight);
  ctx.fillStyle = PALETTE.hudRule;
  ctx.fillRect(0, ARENA.hudHeight - 2, ARENA.width, 2);

  // Top-Left: Lives (3 icons) + Weapon Tier
  drawPixelText(ctx, 'LIVES', 24, 12, 2, PALETTE.textMuted, 'left');
  for (let i = 0; i < PLAYER_CFG.maxLives; i += 1) {
    const active = i < world.lives;
    drawPixelSprite(
      ctx,
      LIFE_SPRITE,
      40 + i * 38,
      48,
      3,
      active
        ? { '1': PALETTE.enemyMagenta, '2': '#ff6cb4', '3': PALETTE.whiteCore }
        : { '1': '#222a45', '2': '#171d33', '3': '#2a3354' },
      0,
      active ? PALETTE.enemyMagenta : null,
    );
  }

  const tier = WEAPON_TIERS[world.player.weaponTier];
  drawPixelText(ctx, `WPN ${tier.name}`, 168, 40, 2, tier.color, 'left', tier.color);

  // Top-Center: Score + Combo Multiplier
  const scoreText = String(world.score).padStart(7, '0');
  drawPixelText(ctx, 'SCORE', ARENA.width / 2, 10, 2, PALETTE.textMuted, 'center');
  drawPixelText(ctx, scoreText, ARENA.width / 2, 28, 4, PALETTE.textLight, 'center', PALETTE.playerCyan);

  if (world.combo > 1) {
    const comboText = `x${world.combo} COMBO`;
    drawPixelText(ctx, comboText, ARENA.width / 2 + 165, 22, 3, PALETTE.coreGold, 'left', PALETTE.coreGold);
    const ratio = Math.max(0, world.comboTimer / COMBO_CFG.decaySeconds);
    ctx.fillStyle = '#252116';
    ctx.fillRect(ARENA.width / 2 + 165, 50, 120, 6);
    ctx.fillStyle = PALETTE.coreGold;
    ctx.fillRect(ARENA.width / 2 + 165, 50, Math.round(120 * ratio), 6);
  }

  // Top-Right: Wave Number + Progress + High Score
  const waveLabel = `WAVE ${String(world.wave).padStart(2, '0')}`;
  drawPixelText(ctx, waveLabel, ARENA.width - 24, 14, 3, PALETTE.playerCyan, 'right', PALETTE.playerCyan);
  const waveRatio = world.director.totalInWave > 0
    ? Math.min(1, world.director.clearedInWave / world.director.totalInWave)
    : 0;
  ctx.fillStyle = '#141f3a';
  ctx.fillRect(ARENA.width - 174, 44, 150, 6);
  ctx.fillStyle = PALETTE.enemyMagenta;
  ctx.fillRect(ARENA.width - 174, 44, Math.round(150 * waveRatio), 6);
  drawPixelText(ctx, `HI ${String(world.highScore).padStart(6, '0')}`, ARENA.width - 24, 54, 2, PALETTE.coreGold, 'right');

  if (world.waveBannerTimer > 0) {
    const bannerAlpha = Math.min(1, world.waveBannerTimer * 1.6);
    ctx.save();
    ctx.globalAlpha = bannerAlpha;
    const isBossWave = world.wave % 5 === 0;
    const title = isBossWave ? `WAVE ${world.wave} · VOID WARDEN` : `WAVE ${world.wave}`;
    drawPixelText(
      ctx,
      title,
      ARENA.width / 2,
      ARENA.hudHeight + 22,
      3,
      isBossWave ? PALETTE.dangerRed : PALETTE.coreGold,
      'center',
      isBossWave ? PALETTE.dangerRed : PALETTE.coreGold,
    );
    ctx.restore();
  }
}

export function renderTitleOverlay(ctx, world) {
  const boxW = 660;
  const boxH = 248;
  const boxX = (ARENA.width - boxW) / 2;
  const boxY = 122;

  drawNeonBox(ctx, boxX, boxY, boxW, boxH, 'rgba(7, 10, 24, 0.84)', PALETTE.playerCyan, PALETTE.playerCyan);
  drawPixelText(ctx, 'VOIDLIGHT', ARENA.width / 2, boxY + 30, 7, PALETTE.playerCyan, 'center', PALETTE.playerCyan);
  drawPixelText(ctx, 'NEON VOID WAVE ARCADE', ARENA.width / 2, boxY + 90, 2.5, PALETTE.enemyMagenta, 'center', PALETTE.enemyMagenta);
  drawPixelText(ctx, 'WASD MOVE · MOUSE AIM/FIRE · SPACE DASH', ARENA.width / 2, boxY + 130, 2, PALETTE.textLight, 'center');
  drawPixelText(ctx, 'COLLECT GOLD CORES TO UPGRADE PRISM LASER', ARENA.width / 2, boxY + 158, 2, PALETTE.coreGold, 'center');
  drawPixelText(ctx, 'PRESS SPACE OR CLICK TO LAUNCH', ARENA.width / 2, boxY + 202, 3, PALETTE.repairMint, 'center', PALETTE.repairMint);
  if (world.highScore > 0) {
    drawPixelText(ctx, `BEST SCORE ${world.highScore}`, ARENA.width / 2, boxY + 230, 2, PALETTE.textMuted, 'center');
  }
}

export function renderPauseOverlay(ctx) {
  const boxW = 480;
  const boxH = 190;
  const boxX = (ARENA.width - boxW) / 2;
  const boxY = (ARENA.height - boxH) / 2;

  drawNeonBox(ctx, boxX, boxY, boxW, boxH, PALETTE.panelBg, PALETTE.coreGold, PALETTE.coreGold);
  drawPixelText(ctx, 'PAUSED', ARENA.width / 2, boxY + 36, 5, PALETTE.coreGold, 'center', PALETTE.coreGold);
  drawPixelText(ctx, 'PRESS P OR ESC TO RESUME', ARENA.width / 2, boxY + 106, 2, PALETTE.textLight, 'center');
  drawPixelText(ctx, 'PRESS R TO RESTART', ARENA.width / 2, boxY + 138, 2, PALETTE.textMuted, 'center');
}

export function renderGameOverOverlay(ctx, world) {
  const boxW = 640;
  const boxH = 340;
  const boxX = (ARENA.width - boxW) / 2;
  const boxY = 196;

  drawNeonBox(ctx, boxX, boxY, boxW, boxH, 'rgba(8, 10, 24, 0.92)', PALETTE.enemyMagenta, PALETTE.enemyMagenta);
  drawPixelText(ctx, 'GAME OVER', ARENA.width / 2, boxY + 30, 6, PALETTE.enemyMagenta, 'center', PALETTE.enemyMagenta);

  drawPixelText(ctx, 'FINAL SCORE', ARENA.width / 2, boxY + 96, 2, PALETTE.textMuted, 'center');
  drawPixelText(ctx, String(world.score), ARENA.width / 2, boxY + 120, 6, PALETTE.coreGold, 'center', PALETTE.coreGold);

  drawPixelText(
    ctx,
    `HIGHEST WAVE ${String(world.highestWave).padStart(2, '0')} · MAX COMBO x${world.maxCombo}`,
    ARENA.width / 2,
    boxY + 188,
    2.5,
    PALETTE.playerCyan,
    'center',
    PALETTE.playerCyan,
  );
  drawPixelText(ctx, `BEST ${world.highScore} · KILLS ${world.kills}`, ARENA.width / 2, boxY + 224, 2, PALETTE.textLight, 'center');

  if (world.deathCause) {
    drawPixelText(ctx, `CAUSE: ${world.deathCause}`, ARENA.width / 2, boxY + 258, 2, PALETTE.dangerRed, 'center');
  }

  drawPixelText(ctx, 'PRESS SPACE OR CLICK TO PLAY AGAIN', ARENA.width / 2, boxY + 296, 2.5, PALETTE.repairMint, 'center', PALETTE.repairMint);
}

export function createGameRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const viewport = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    viewport.scale = Math.min(width / ARENA.width, height / ARENA.height);
    viewport.x = (width - ARENA.width * viewport.scale) / 2;
    viewport.y = (height - ARENA.height * viewport.scale) / 2;
  }

  function renderGameFrame(world, inputState, screen) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = PALETTE.voidBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    let shakeX = 0;
    let shakeY = 0;
    if (world.shakeTimer > 0 && screen === SCREEN_PLAY) {
      shakeX = (Math.sin(world.elapsed * 97) * world.shakeMagnitude);
      shakeY = (Math.cos(world.elapsed * 113) * world.shakeMagnitude);
    }

    ctx.setTransform(
      viewport.scale,
      0,
      0,
      viewport.scale,
      viewport.x + shakeX * viewport.scale,
      viewport.y + shakeY * viewport.scale,
    );

    renderBackdropGrid(ctx, world);
    renderArenaEntities(ctx, world, inputState, screen);
    renderPixelHud(ctx, world);

    if (screen === SCREEN_TITLE) renderTitleOverlay(ctx, world);
    else if (screen === SCREEN_PAUSED) renderPauseOverlay(ctx);
    else if (screen === SCREEN_OVER) renderGameOverOverlay(ctx, world);
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    viewport,
    renderGameFrame,
  };
}
