import { ARENA, PALETTE, PICKUP_CFG, PLAYER_CFG } from './config.js';

export function createPlayer() {
  return {
    x: ARENA.width / 2,
    y: ARENA.height * 0.54,
    vx: 0,
    vy: 0,
    aimAngle: -Math.PI / 2,
    fireCooldown: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: 0,
    dashDirY: -1,
    invulnTimer: 0,
    weaponTier: 0,
    weaponCharge: 0,
    overdriveTimer: 0,
    afterimages: [],
  };
}

export function resetPlayer(player) {
  player.x = ARENA.width / 2;
  player.y = ARENA.height * 0.56;
  player.vx = 0;
  player.vy = 0;
  player.aimAngle = -Math.PI / 2;
  player.fireCooldown = 0;
  player.dashTimer = 0;
  player.dashCooldown = 0;
  player.dashDirX = 0;
  player.dashDirY = -1;
  player.invulnTimer = 0;
  player.weaponTier = 0;
  player.weaponCharge = 0;
  player.overdriveTimer = 0;
  player.afterimages.length = 0;
}

export function triggerPhaseDash(player, moveX, moveY, world) {
  if (player.dashCooldown > 0 || player.dashTimer > 0) return false;
  let dx = moveX;
  let dy = moveY;
  if (dx === 0 && dy === 0) {
    dx = Math.cos(player.aimAngle);
    dy = Math.sin(player.aimAngle);
  }
  const len = Math.hypot(dx, dy) || 1;
  player.dashDirX = dx / len;
  player.dashDirY = dy / len;
  player.dashTimer = PLAYER_CFG.dashDuration;
  player.dashCooldown = PLAYER_CFG.dashCooldown;
  player.invulnTimer = Math.max(player.invulnTimer, PLAYER_CFG.dashDuration + 0.08);
  world.events.dash = true;
  world.emitShockRing(player.x, player.y, 44, PALETTE.playerCyan);
  world.emitParticles(player.x, player.y, PALETTE.playerCyan, 10, 180);
  return true;
}

export function upgradePlayerWeapon(player, chargeAmount, world) {
  if (player.weaponTier >= 3) {
    player.overdriveTimer = PICKUP_CFG.overdriveDuration;
    world.emitFloatingText('OVERDRIVE!', player.x, player.y - 28, PALETTE.enemyMagenta, 2);
    return;
  }
  player.weaponCharge += chargeAmount;
  if (player.weaponCharge >= PICKUP_CFG.chargePerTier) {
    player.weaponCharge -= PICKUP_CFG.chargePerTier;
    player.weaponTier += 1;
    if (player.weaponTier === 3) {
      player.overdriveTimer = PICKUP_CFG.overdriveDuration;
      world.emitFloatingText('MAX OVERDRIVE!', player.x, player.y - 30, PALETTE.coreGold, 2);
    } else {
      const labels = ['PULSE', 'TWIN', 'PRISM', 'OVERDRIVE'];
      world.emitFloatingText(`WEAPON ${labels[player.weaponTier]}`, player.x, player.y - 28, PALETTE.playerCyan, 2);
    }
    world.emitShockRing(player.x, player.y, 58, PALETTE.coreGold);
  }
}

export function applyPlayerDamage(player, sourceLabel, sourceX, sourceY, world) {
  if (player.invulnTimer > 0 || world.lives <= 0) return false;

  world.lives = Math.max(0, world.lives - 1);
  player.invulnTimer = PLAYER_CFG.invulnDuration;
  world.combo = 1;
  world.comboTimer = 0;
  if (player.weaponTier > 0) {
    player.weaponTier -= 1;
    player.weaponCharge = 0;
    player.overdriveTimer = 0;
  }

  world.hitStopTimer = 0.065;
  world.shakeTimer = 0.24;
  world.shakeMagnitude = 9;
  world.events.damage = true;
  world.emitShockRing(player.x, player.y, 82, PALETTE.dangerRed);
  world.emitShockRing(sourceX, sourceY, 48, PALETTE.enemyOrange);
  world.emitParticles(player.x, player.y, PALETTE.dangerRed, 22, 260);
  world.emitFloatingText('HULL HIT!', player.x, player.y - 26, PALETTE.dangerRed, 2);

  if (world.lives === 0) {
    world.deathCause = `${sourceLabel} · WAVE ${String(world.wave).padStart(2, '0')}`;
    world.events.gameover = true;
    world.emitShockRing(player.x, player.y, 140, PALETTE.enemyMagenta);
    world.emitParticles(player.x, player.y, PALETTE.playerCyan, 36, 320);
  }
  return true;
}

export function updatePlayer(player, inputState, dt, world) {
  if (player.fireCooldown > 0) player.fireCooldown = Math.max(0, player.fireCooldown - dt);
  if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);

  if (player.weaponTier === 3 && player.overdriveTimer > 0) {
    player.overdriveTimer = Math.max(0, player.overdriveTimer - dt);
    if (player.overdriveTimer === 0) {
      player.weaponTier = 2;
      player.weaponCharge = Math.floor(PICKUP_CFG.chargePerTier / 2);
    }
  }

  player.aimAngle = Math.atan2(inputState.aimY - player.y, inputState.aimX - player.x);

  if (player.dashTimer > 0) {
    player.dashTimer = Math.max(0, player.dashTimer - dt);
    player.vx = player.dashDirX * PLAYER_CFG.dashSpeed;
    player.vy = player.dashDirY * PLAYER_CFG.dashSpeed;
    player.afterimages.push({ x: player.x, y: player.y, angle: player.aimAngle, life: 0.2 });
  } else {
    let mx = inputState.moveX;
    let my = inputState.moveY;
    const len = Math.hypot(mx, my);
    if (len > 0) {
      mx /= len;
      my /= len;
    }
    const targetVx = mx * PLAYER_CFG.speed;
    const targetVy = my * PLAYER_CFG.speed;
    const blend = Math.min(1, PLAYER_CFG.accel * dt);
    player.vx += (targetVx - player.vx) * blend;
    player.vy += (targetVy - player.vy) * blend;
  }

  player.x += player.vx * dt;
  player.y += player.vy * dt;

  const minX = ARENA.margin;
  const maxX = ARENA.width - ARENA.margin;
  const minY = ARENA.hudHeight + 22;
  const maxY = ARENA.height - ARENA.margin;
  if (player.x < minX) { player.x = minX; player.vx = 0; }
  if (player.x > maxX) { player.x = maxX; player.vx = 0; }
  if (player.y < minY) { player.y = minY; player.vy = 0; }
  if (player.y > maxY) { player.y = maxY; player.vy = 0; }

  for (let i = player.afterimages.length - 1; i >= 0; i -= 1) {
    player.afterimages[i].life -= dt;
    if (player.afterimages[i].life <= 0) {
      player.afterimages.splice(i, 1);
    }
  }
}
