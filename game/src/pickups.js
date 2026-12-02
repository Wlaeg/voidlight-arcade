import { PALETTE, PICKUP_CFG, PLAYER_CFG } from './config.js';
import { upgradePlayerWeapon } from './player.js';

export function spawnEnergyCore(world, x, y, kind = 'void') {
  world.pickups.push({
    kind,
    x,
    y,
    vx: (world.rand() - 0.5) * 48,
    vy: (world.rand() - 0.5) * 48,
    life: PICKUP_CFG.lifetime,
    pulse: world.rand() * Math.PI * 2,
  });
}

export function updatePickups(world, dt) {
  const player = world.player;
  for (let i = world.pickups.length - 1; i >= 0; i -= 1) {
    const item = world.pickups[i];
    item.life -= dt;
    item.pulse += dt * 6;
    if (item.life <= 0) {
      world.pickups.splice(i, 1);
      continue;
    }

    const dx = player.x - item.x;
    const dy = player.y - item.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist < PICKUP_CFG.magnetRadius) {
      const pull = PICKUP_CFG.magnetSpeed * (1 - dist / PICKUP_CFG.magnetRadius + 0.35);
      item.vx = (dx / dist) * pull;
      item.vy = (dy / dist) * pull;
    } else {
      item.vx *= Math.max(0, 1 - 4 * dt);
      item.vy *= Math.max(0, 1 - 4 * dt);
    }

    item.x += item.vx * dt;
    item.y += item.vy * dt;
  }
}

export function collectNearbyPickups(world, attractMode) {
  if (attractMode || world.lives <= 0) return;
  const player = world.player;
  for (let i = world.pickups.length - 1; i >= 0; i -= 1) {
    const item = world.pickups[i];
    const dist = Math.hypot(player.x - item.x, player.y - item.y);
    if (dist > PICKUP_CFG.collectRadius) continue;

    world.pickups.splice(i, 1);
    if (item.kind === 'repair') {
      world.events.repair = true;
      if (world.lives < PLAYER_CFG.maxLives) {
        world.lives += 1;
        world.emitFloatingText('+1 LIFE', item.x, item.y - 16, PALETTE.repairMint, 2);
      } else {
        world.addScore(PICKUP_CFG.repairBonus, 'REPAIR', item.x, item.y, PALETTE.repairMint);
      }
      world.emitShockRing(item.x, item.y, 52, PALETTE.repairMint);
      world.emitParticles(item.x, item.y, PALETTE.repairMint, 14, 170);
    } else {
      world.events.pickup = true;
      world.addScore(PICKUP_CFG.voidPoints, 'CORE', item.x, item.y, PALETTE.coreGold);
      upgradePlayerWeapon(player, PICKUP_CFG.voidCharge, world);
      world.emitShockRing(item.x, item.y, 40, PALETTE.coreGold);
      world.emitParticles(item.x, item.y, PALETTE.coreGold, 10, 150);
    }
  }
}
