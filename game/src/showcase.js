import { ARENA, FIXED_DT } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { resetGameWorld, stepGameWorld } from './world.js';

function steerShowcasePilot(world, mode) {
  const player = world.player;
  let moveX = 0;
  let moveY = 0;
  let aimX = ARENA.width / 2;
  let aimY = ARENA.height * 0.25;
  let dash = false;

  if (mode === 'reckless') {
    const target = world.enemies[0] ?? null;
    if (target) {
      moveX = Math.sign(target.x - player.x);
      moveY = Math.sign(target.y - player.y);
      aimX = target.x;
      aimY = target.y;
    }
    return {
      input: { moveX, moveY, aimX, aimY, firing: true, autoFire: true },
      dash: false,
    };
  }

  let nearestEnemy = null;
  let nearestDist = Infinity;
  for (let i = 0; i < world.enemies.length; i += 1) {
    const e = world.enemies[i];
    const d = Math.hypot(e.x - player.x, e.y - player.y);
    if (d < nearestDist) {
      nearestDist = d;
      nearestEnemy = e;
    }
  }

  if (nearestEnemy) {
    aimX = nearestEnemy.x + nearestEnemy.vx * 0.1;
    aimY = nearestEnemy.y + nearestEnemy.vy * 0.1;
    if (nearestDist < 200) {
      moveX -= (nearestEnemy.x - player.x) / (nearestDist || 1);
      moveY -= (nearestEnemy.y - player.y) / (nearestDist || 1);
      if (nearestDist < 85 && player.dashCooldown === 0) dash = true;
    }
  }

  for (let i = 0; i < world.enemyShots.length; i += 1) {
    const shot = world.enemyShots[i];
    const d = Math.hypot(shot.x - player.x, shot.y - player.y);
    if (d < 115) {
      moveX += ((player.x - shot.x) / (d || 1)) * 1.5;
      moveY += ((player.y - shot.y) / (d || 1)) * 1.5;
      if (d < 44 && player.dashCooldown === 0) dash = true;
    }
  }

  if (mode === 'preservePickups') {
    const centerBiasX = (ARENA.width / 2 - player.x) / 360;
    const centerBiasY = (ARENA.height * 0.62 - player.y) / 260;
    moveX += centerBiasX * 0.7;
    moveY += centerBiasY * 0.7;
  } else if (world.pickups.length > 0 && nearestDist > 120) {
    const core = world.pickups[0];
    const d = Math.hypot(core.x - player.x, core.y - player.y) || 1;
    moveX += ((core.x - player.x) / d) * 0.9;
    moveY += ((core.y - player.y) / d) * 0.9;
  } else if (Math.hypot(moveX, moveY) < 0.25) {
    moveX += Math.cos(world.elapsed * 1.7) * 0.85;
    moveY += Math.sin(world.elapsed * 1.3) * 0.85;
  }

  return {
    input: { moveX, moveY, aimX, aimY, firing: true, autoFire: true },
    dash,
  };
}

function visibleEnemiesInsideArena(world) {
  let count = 0;
  for (let i = 0; i < world.enemies.length; i += 1) {
    const e = world.enemies[i];
    if (e.x > 70 && e.x < ARENA.width - 70 && e.y > ARENA.hudHeight + 40 && e.y < ARENA.height - 50) {
      count += 1;
    }
  }
  return count;
}

export function stageShowcaseScene(shotName, world) {
  resetGameWorld(world);

  if (shotName === 'start') {
    world.player.y = 530;
    for (let i = 0; i < 210; i += 1) {
      const swayX = Math.cos(i * 0.04) * 0.6;
      const swayY = Math.sin(i * 0.06) * 0.2;
      const aimAngle = -Math.PI * 0.65 + Math.sin(i * 0.045) * 0.6;
      const input = {
        moveX: swayX,
        moveY: swayY,
        aimX: world.player.x + Math.cos(aimAngle) * 260,
        aimY: world.player.y + Math.sin(aimAngle) * 260,
        firing: i > 170 && i % 2 === 0,
        autoFire: false,
      };
      stepGameWorld(world, input, FIXED_DT, true, false);
    }
    return {
      screen: SCREEN_TITLE,
      inputState: {
        moveX: 0,
        moveY: 0,
        aimX: world.player.x + 150,
        aimY: world.player.y - 180,
        firing: false,
      },
    };
  }

  if (shotName === 'combat') {
    let bestTick = -1;
    for (let i = 0; i < 65 * 60; i += 1) {
      const cmd = steerShowcasePilot(world, 'smart');
      stepGameWorld(world, cmd.input, FIXED_DT, false, cmd.dash);
      const visible = visibleEnemiesInsideArena(world);
      if (
        world.wave >= 3 &&
        world.wave <= 4 &&
        world.combo >= 4 &&
        visible >= 5 &&
        world.enemyShots.length >= 2 &&
        world.playerShots.length >= 2 &&
        world.particles.length >= 4
      ) {
        return { screen: SCREEN_PLAY, inputState: cmd.input };
      }
      if (world.wave >= 2 && visible >= 4 && world.combo >= 3) {
        bestTick = i;
      }
    }
    if (bestTick >= 0) {
      resetGameWorld(world);
      let lastInput = steerShowcasePilot(world, 'smart').input;
      for (let i = 0; i <= bestTick; i += 1) {
        const cmd = steerShowcasePilot(world, 'smart');
        lastInput = cmd.input;
        stepGameWorld(world, cmd.input, FIXED_DT, false, cmd.dash);
      }
      return { screen: SCREEN_PLAY, inputState: lastInput };
    }
    return { screen: SCREEN_PLAY, inputState: steerShowcasePilot(world, 'smart').input };
  }

  if (shotName === 'highwave') {
    let bestTick = -1;
    let bestScore = -1;
    for (let i = 0; i < 110 * 60; i += 1) {
      const mode = world.wave >= 5 ? 'preservePickups' : 'smart';
      const cmd = steerShowcasePilot(world, mode);
      stepGameWorld(world, cmd.input, FIXED_DT, false, cmd.dash);
      if (world.lives === 0) break;

      if (world.wave >= 5) {
        const visible = visibleEnemiesInsideArena(world);
        const hasBoss = world.enemies.some((e) => e.type === 'warden');
        const hasRepair = world.pickups.some((p) => p.kind === 'repair');
        const hasVoid = world.pickups.some((p) => p.kind === 'void');
        const rank =
          (hasBoss ? 40 : 0) +
          (hasRepair ? 30 : 0) +
          (hasVoid ? 20 : 0) +
          visible * 5 +
          Math.min(10, world.enemyShots.length) +
          Math.min(6, world.playerShots.length);

        if (rank > bestScore && visible >= 3 && world.pickups.length >= 2) {
          bestScore = rank;
          bestTick = i;
        }
        if (hasBoss && hasVoid && visible >= 4 && world.pickups.length >= 2 && world.enemyShots.length >= 4 && world.playerShots.length >= 3) {
          return { screen: SCREEN_PLAY, inputState: cmd.input };
        }
      }
    }
    if (bestTick >= 0) {
      resetGameWorld(world);
      let lastInput = steerShowcasePilot(world, 'smart').input;
      for (let i = 0; i <= bestTick; i += 1) {
        const mode = world.wave >= 5 ? 'preservePickups' : 'smart';
        const cmd = steerShowcasePilot(world, mode);
        lastInput = cmd.input;
        stepGameWorld(world, cmd.input, FIXED_DT, false, cmd.dash);
      }
      return { screen: SCREEN_PLAY, inputState: lastInput };
    }
    return { screen: SCREEN_PLAY, inputState: steerShowcasePilot(world, 'smart').input };
  }

  if (shotName === 'gameover') {
    let lastInput = steerShowcasePilot(world, 'smart').input;
    for (let i = 0; i < 95 * 60; i += 1) {
      const mode = world.wave >= 3 ? 'reckless' : 'smart';
      const cmd = steerShowcasePilot(world, mode);
      lastInput = cmd.input;
      stepGameWorld(world, cmd.input, FIXED_DT, false, cmd.dash);
      if (world.lives === 0) break;
    }
    return { screen: SCREEN_OVER, inputState: lastInput };
  }

  return {
    screen: SCREEN_TITLE,
    inputState: { moveX: 0, moveY: 0, aimX: ARENA.width / 2, aimY: ARENA.height / 2, firing: false },
  };
}
