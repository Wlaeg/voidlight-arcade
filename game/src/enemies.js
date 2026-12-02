import { ARENA, ENEMY_TYPES, PALETTE } from './config.js';
import { applyPlayerDamage } from './player.js';
import { fireEnemyPlasma } from './shots.js';

export function createWaveDirector() {
  return {
    pendingQueue: [],
    telegraphs: [],
    spawnTimer: 0,
    totalInWave: 0,
    clearedInWave: 0,
    intermissionTimer: 0,
  };
}

function buildWaveRoster(wave, rand) {
  const queue = [];
  const baseCount = 5 + wave * 3;
  for (let i = 0; i < baseCount; i += 1) {
    const roll = rand();
    if (wave >= 4 && roll > 0.78) queue.push('splitter');
    else if (wave >= 3 && roll > 0.56) queue.push('weaver');
    else if (wave >= 2 && roll > 0.34) queue.push('striker');
    else queue.push('drifter');
  }
  if (wave % 5 === 0) {
    queue.unshift('warden');
  }
  return queue;
}

export function beginNextWave(world, waveNumber) {
  const director = world.director;
  world.wave = waveNumber;
  world.highestWave = Math.max(world.highestWave, waveNumber);
  director.pendingQueue = buildWaveRoster(waveNumber, world.rand);
  director.telegraphs.length = 0;
  director.totalInWave = director.pendingQueue.length;
  director.clearedInWave = 0;
  director.spawnTimer = 0.25;
  director.intermissionTimer = 0;
  world.waveBannerTimer = 1.85;
  if (waveNumber > 1) {
    world.events.wave = true;
  }
}

export function spawnEdgeTelegraph(world, type, edgeX, edgeY) {
  world.director.telegraphs.push({
    type,
    x: edgeX,
    y: edgeY,
    timer: 0.52,
    duration: 0.52,
  });
}

export function spawnEnemyEntity(world, type, x, y) {
  const spec = ENEMY_TYPES[type];
  const waveScale = 1 + Math.min(0.8, (world.wave - 1) * 0.055);
  const hpBonus = type === 'warden' ? Math.floor((world.wave - 1) / 5) * 10 : 0;
  const enemy = {
    type,
    label: spec.label,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: spec.hp + hpBonus,
    maxHp: spec.hp + hpBonus,
    radius: spec.radius,
    speed: spec.speed * waveScale,
    color: spec.color,
    glow: spec.glow,
    score: spec.score,
    angle: Math.atan2(world.player.y - y, world.player.x - x),
    phaseTimer: 0.7 + world.rand() * 0.8,
    chargeState: 'approach',
    chargeDirX: 0,
    chargeDirY: 0,
    flashTimer: 0,
    orbitSign: world.rand() < 0.5 ? -1 : 1,
    ringToggle: 0,
  };
  world.enemies.push(enemy);
  return enemy;
}

export function splitDestroyedEnemy(world, enemy) {
  if (enemy.type !== 'splitter') return;
  for (let side = -1; side <= 1; side += 2) {
    const offsetAngle = enemy.angle + side * 0.9;
    const shard = spawnEnemyEntity(
      world,
      'shard',
      enemy.x + Math.cos(offsetAngle) * 16,
      enemy.y + Math.sin(offsetAngle) * 16,
    );
    shard.vx = Math.cos(offsetAngle) * 180;
    shard.vy = Math.sin(offsetAngle) * 180;
    world.director.totalInWave += 1;
  }
}

function chooseEdgePoint(rand) {
  const edge = Math.floor(rand() * 4);
  const minY = ARENA.hudHeight + 22;
  const maxY = ARENA.height - ARENA.margin;
  const minX = ARENA.margin;
  const maxX = ARENA.width - ARENA.margin;

  if (edge === 0) return { x: minX + rand() * (maxX - minX), y: minY };
  if (edge === 1) return { x: maxX, y: minY + rand() * (maxY - minY) };
  if (edge === 2) return { x: minX + rand() * (maxX - minX), y: maxY };
  return { x: minX, y: minY + rand() * (maxY - minY) };
}

function updateEnemyBehavior(enemy, player, world, dt) {
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;
  const dirX = dx / dist;
  const dirY = dy / dist;

  if (enemy.flashTimer > 0) enemy.flashTimer = Math.max(0, enemy.flashTimer - dt);

  if (enemy.type === 'drifter' || enemy.type === 'splitter' || enemy.type === 'shard') {
    enemy.vx += (dirX * enemy.speed - enemy.vx) * Math.min(1, 5.5 * dt);
    enemy.vy += (dirY * enemy.speed - enemy.vy) * Math.min(1, 5.5 * dt);
    enemy.angle = Math.atan2(enemy.vy, enemy.vx);
  } else if (enemy.type === 'striker') {
    enemy.phaseTimer -= dt;
    if (enemy.chargeState === 'approach') {
      enemy.vx = dirX * enemy.speed;
      enemy.vy = dirY * enemy.speed;
      enemy.angle = Math.atan2(dy, dx);
      if (enemy.phaseTimer <= 0 && dist < 480) {
        enemy.chargeState = 'windup';
        enemy.phaseTimer = 0.45;
        enemy.chargeDirX = dirX;
        enemy.chargeDirY = dirY;
        enemy.vx = 0;
        enemy.vy = 0;
      }
    } else if (enemy.chargeState === 'windup') {
      enemy.vx = 0;
      enemy.vy = 0;
      enemy.angle = Math.atan2(enemy.chargeDirY, enemy.chargeDirX);
      if (enemy.phaseTimer <= 0) {
        enemy.chargeState = 'lunge';
        enemy.phaseTimer = 0.36;
        const lunge = ENEMY_TYPES.striker.lungeSpeed;
        enemy.vx = enemy.chargeDirX * lunge;
        enemy.vy = enemy.chargeDirY * lunge;
      }
    } else {
      if (enemy.phaseTimer <= 0) {
        enemy.chargeState = 'approach';
        enemy.phaseTimer = 1.3;
      }
    }
  } else if (enemy.type === 'weaver') {
    const desiredDist = 260;
    const radialWeight = dist > desiredDist + 35 ? 0.75 : dist < desiredDist - 35 ? -0.75 : 0;
    const tangX = -dirY * enemy.orbitSign;
    const tangY = dirX * enemy.orbitSign;
    enemy.vx = (dirX * radialWeight + tangX * 0.85) * enemy.speed;
    enemy.vy = (dirY * radialWeight + tangY * 0.85) * enemy.speed;
    enemy.angle = Math.atan2(dy, dx);
    enemy.phaseTimer -= dt;
    if (enemy.phaseTimer <= 0) {
      enemy.phaseTimer = Math.max(1.25, ENEMY_TYPES.weaver.fireInterval - world.wave * 0.05);
      const aim = Math.atan2(dy, dx);
      for (let spread = -1; spread <= 1; spread += 1) {
        fireEnemyPlasma(
          world,
          enemy.x,
          enemy.y,
          aim + spread * 0.24,
          ENEMY_TYPES.weaver.bulletSpeed,
          PALETTE.enemyAmber,
          'WEAVER PLASMA',
        );
      }
    }
  } else if (enemy.type === 'warden') {
    enemy.vx = dirX * enemy.speed * 0.65 - dirY * enemy.orbitSign * enemy.speed * 0.55;
    enemy.vy = dirY * enemy.speed * 0.65 + dirX * enemy.orbitSign * enemy.speed * 0.55;
    enemy.angle += dt * 1.4;
    enemy.phaseTimer -= dt;
    if (enemy.phaseTimer <= 0) {
      enemy.phaseTimer = ENEMY_TYPES.warden.fireInterval;
      enemy.ringToggle = (enemy.ringToggle + 1) % 2;
      const count = 8 + Math.min(4, Math.floor(world.wave / 5));
      const offset = enemy.ringToggle * (Math.PI / count);
      for (let k = 0; k < count; k += 1) {
        const shotAngle = offset + (k / count) * Math.PI * 2;
        fireEnemyPlasma(
          world,
          enemy.x,
          enemy.y,
          shotAngle,
          ENEMY_TYPES.warden.bulletSpeed,
          PALETTE.dangerRed,
          'WARDEN NOVA',
        );
      }
    }
  }

  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;

  const minY = ARENA.hudHeight + enemy.radius + 8;
  const maxY = ARENA.height - ARENA.margin * 0.65;
  const minX = ARENA.margin * 0.65;
  const maxX = ARENA.width - ARENA.margin * 0.65;
  enemy.x = Math.max(minX, Math.min(maxX, enemy.x));
  enemy.y = Math.max(minY, Math.min(maxY, enemy.y));
}

export function updateEnemies(world, dt, attractMode) {
  const director = world.director;

  if (director.pendingQueue.length > 0) {
    director.spawnTimer -= dt;
    if (director.spawnTimer <= 0 && world.enemies.length + director.telegraphs.length < 22) {
      const nextType = director.pendingQueue.shift();
      const pos = chooseEdgePoint(world.rand);
      spawnEdgeTelegraph(world, nextType, pos.x, pos.y);
      const baseGap = Math.max(0.24, 0.72 - world.wave * 0.045);
      director.spawnTimer = nextType === 'warden' ? 1.1 : baseGap;
    }
  }

  for (let i = director.telegraphs.length - 1; i >= 0; i -= 1) {
    const marker = director.telegraphs[i];
    marker.timer -= dt;
    if (marker.timer <= 0) {
      director.telegraphs.splice(i, 1);
      spawnEnemyEntity(world, marker.type, marker.x, marker.y);
    }
  }

  for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
    const enemy = world.enemies[i];
    updateEnemyBehavior(enemy, world.player, world, dt);

    if (!attractMode && world.lives > 0) {
      const hitDist = enemy.radius + 10;
      const dist = Math.hypot(world.player.x - enemy.x, world.player.y - enemy.y);
      if (dist < hitDist) {
        applyPlayerDamage(world.player, `${enemy.label} IMPACT`, enemy.x, enemy.y, world);
      }
    }
  }

  if (
    director.pendingQueue.length === 0 &&
    director.telegraphs.length === 0 &&
    world.enemies.length === 0 &&
    world.lives > 0
  ) {
    director.intermissionTimer += dt;
    if (director.intermissionTimer >= 0.8) {
      beginNextWave(world, world.wave + 1);
    }
  }
}
