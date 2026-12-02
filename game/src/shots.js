import { ARENA, COMBO_CFG, ENEMY_TYPES, PALETTE, PLAYER_CFG, WEAPON_TIERS } from './config.js';
import { splitDestroyedEnemy } from './enemies.js';
import { spawnEnergyCore } from './pickups.js';
import { applyPlayerDamage } from './player.js';

export function firePlayerWeapon(world) {
  const player = world.player;
  if (player.fireCooldown > 0) return false;

  const tier = WEAPON_TIERS[player.weaponTier];
  player.fireCooldown = tier.interval;
  world.events.shot = true;

  const muzzleX = player.x + Math.cos(player.aimAngle) * 18;
  const muzzleY = player.y + Math.sin(player.aimAngle) * 18;

  for (let i = 0; i < tier.pellets; i += 1) {
    const offset = tier.pellets === 1 ? 0 : (i / (tier.pellets - 1) - 0.5) * tier.spread;
    const angle = player.aimAngle + offset;
    world.playerShots.push({
      x: muzzleX,
      y: muzzleY,
      vx: Math.cos(angle) * tier.speed,
      vy: Math.sin(angle) * tier.speed,
      angle,
      radius: 4.5,
      damage: tier.damage,
      color: tier.color,
      life: 1.3,
    });
  }
  return true;
}

export function fireEnemyPlasma(world, x, y, angle, speed, color, label) {
  world.enemyShots.push({
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: 6,
    color,
    label,
    grazed: false,
    life: 5.2,
  });
}

function insideArena(shot) {
  return (
    shot.x >= -24 &&
    shot.x <= ARENA.width + 24 &&
    shot.y >= ARENA.hudHeight - 16 &&
    shot.y <= ARENA.height + 24
  );
}

export function updateProjectiles(world, dt) {
  for (let i = world.playerShots.length - 1; i >= 0; i -= 1) {
    const shot = world.playerShots[i];
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    shot.life -= dt;
    if (shot.life <= 0 || !insideArena(shot)) {
      world.playerShots.splice(i, 1);
    }
  }

  for (let i = world.enemyShots.length - 1; i >= 0; i -= 1) {
    const shot = world.enemyShots[i];
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    shot.life -= dt;
    if (shot.life <= 0 || !insideArena(shot)) {
      world.enemyShots.splice(i, 1);
    }
  }
}

export function detectPlayerGraze(world) {
  const player = world.player;
  if (world.lives <= 0) return;
  for (let i = 0; i < world.enemyShots.length; i += 1) {
    const shot = world.enemyShots[i];
    if (shot.grazed) continue;
    const dist = Math.hypot(player.x - shot.x, player.y - shot.y);
    if (dist <= PLAYER_CFG.grazeRadius && dist > PLAYER_CFG.hitRadius + shot.radius) {
      shot.grazed = true;
      world.addScore(COMBO_CFG.grazeBonus, 'GRAZE', player.x, player.y - 22, PALETTE.playerCyan);
      world.emitParticles(shot.x, shot.y, PALETTE.playerCyan, 4, 90);
    }
  }
}

export function resolveCombatCollisions(world, attractMode) {
  for (let s = world.playerShots.length - 1; s >= 0; s -= 1) {
    const shot = world.playerShots[s];
    let hitTarget = false;

    for (let e = world.enemies.length - 1; e >= 0; e -= 1) {
      const enemy = world.enemies[e];
      const dist = Math.hypot(shot.x - enemy.x, shot.y - enemy.y);
      if (dist > enemy.radius + shot.radius) continue;

      hitTarget = true;
      enemy.hp -= shot.damage;
      enemy.flashTimer = 0.08;
      world.emitParticles(shot.x, shot.y, shot.color, 4, 150);

      if (enemy.hp <= 0) {
        world.enemies.splice(e, 1);
        world.director.clearedInWave += 1;
        world.kills += 1;
        const isBoss = enemy.type === 'warden';
        world.events.explosion = true;
        if (isBoss) world.events.bossKill = true;

        const closeDist = Math.hypot(world.player.x - enemy.x, world.player.y - enemy.y);
        const bonus = closeDist <= COMBO_CFG.closeKillDist ? COMBO_CFG.closeKillBonus : 0;
        const popupLabel = bonus > 0 ? 'CLOSE' : null;
        world.addScore(enemy.score + bonus, popupLabel, enemy.x, enemy.y, enemy.glow);

        world.emitShockRing(enemy.x, enemy.y, isBoss ? 110 : enemy.radius * 2.1, enemy.color);
        world.emitParticles(enemy.x, enemy.y, enemy.glow, isBoss ? 34 : 14, isBoss ? 290 : 210);
        if (isBoss) {
          world.shakeTimer = 0.25;
          world.shakeMagnitude = 8;
        }

        splitDestroyedEnemy(world, enemy);

        if (isBoss) {
          spawnEnergyCore(world, enemy.x - 18, enemy.y, 'void');
          spawnEnergyCore(world, enemy.x + 18, enemy.y, 'void');
          spawnEnergyCore(world, enemy.x, enemy.y - 16, 'repair');
        } else {
          const dropChance = ENEMY_TYPES[enemy.type].dropChance;
          if (world.rand() < dropChance) {
            const needRepair = world.lives < PLAYER_CFG.maxLives && world.wave >= 3 && world.rand() < 0.35;
            spawnEnergyCore(world, enemy.x, enemy.y, needRepair ? 'repair' : 'void');
          }
        }
      } else {
        world.events.hit = true;
      }
      break;
    }

    if (hitTarget) {
      world.playerShots.splice(s, 1);
    }
  }

  if (attractMode || world.lives <= 0) return;

  for (let i = world.enemyShots.length - 1; i >= 0; i -= 1) {
    const shot = world.enemyShots[i];
    const dist = Math.hypot(world.player.x - shot.x, world.player.y - shot.y);
    if (dist <= PLAYER_CFG.hitRadius + shot.radius) {
      world.enemyShots.splice(i, 1);
      applyPlayerDamage(world.player, shot.label, shot.x, shot.y, world);
      if (world.lives === 0) break;
    }
  }

  detectPlayerGraze(world);
}
