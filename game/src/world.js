import { ARENA, COMBO_CFG, PALETTE, PLAYER_CFG } from './config.js';
import { beginNextWave, createWaveDirector, updateEnemies } from './enemies.js';
import { collectNearbyPickups, updatePickups } from './pickups.js';
import { createPlayer, resetPlayer, triggerPhaseDash, updatePlayer } from './player.js';
import { firePlayerWeapon, resolveCombatCollisions, updateProjectiles } from './shots.js';

export function createSeededRng(seed) {
  let state = (seed | 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateStarfield(rand) {
  const stars = [];
  for (let i = 0; i < 85; i += 1) {
    stars.push({
      x: rand() * ARENA.width,
      y: ARENA.hudHeight + rand() * (ARENA.height - ARENA.hudHeight),
      size: rand() < 0.22 ? 3 : 2,
      alpha: 0.25 + rand() * 0.55,
      speed: 8 + rand() * 24,
      tint: rand() < 0.18 ? PALETTE.playerCyan : rand() < 0.15 ? PALETTE.enemyMagenta : PALETTE.textLight,
    });
  }
  return stars;
}

function resetEvents(events) {
  events.shot = false;
  events.dash = false;
  events.hit = false;
  events.explosion = false;
  events.bossKill = false;
  events.pickup = false;
  events.repair = false;
  events.wave = false;
  events.damage = false;
  events.gameover = false;
}

export function createGameWorld(seed = 1) {
  const rng = createSeededRng(seed);
  const world = {
    seed,
    rand: rng,
    player: createPlayer(),
    director: createWaveDirector(),
    enemies: [],
    playerShots: [],
    enemyShots: [],
    pickups: [],
    particles: [],
    rings: [],
    popups: [],
    stars: generateStarfield(rng),
    score: 0,
    highScore: 0,
    lives: PLAYER_CFG.lives,
    wave: 1,
    highestWave: 1,
    combo: 1,
    maxCombo: 1,
    comboTimer: 0,
    kills: 0,
    elapsed: 0,
    hitStopTimer: 0,
    shakeTimer: 0,
    shakeMagnitude: 0,
    waveBannerTimer: 0,
    deathCause: '',
    events: {},
    addScore: null,
    emitParticles: null,
    emitShockRing: null,
    emitFloatingText: null,
  };

  resetEvents(world.events);

  world.addScore = function registerScoreEvent(basePoints, label, x, y, color = PALETTE.textLight) {
    world.combo = Math.min(COMBO_CFG.maxMultiplier, world.combo + 1);
    world.maxCombo = Math.max(world.maxCombo, world.combo);
    world.comboTimer = COMBO_CFG.decaySeconds;
    const total = basePoints * world.combo;
    world.score += total;
    if (world.score > world.highScore) {
      world.highScore = world.score;
    }
    const text = label ? `${label} +${total}` : `+${total}`;
    world.emitFloatingText(text, x, y - 10, color, world.combo >= 4 ? 2 : 1.5);
    return total;
  };

  world.emitParticles = function spawnExplosionParticles(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      if (world.particles.length >= 240) world.particles.shift();
      const angle = world.rand() * Math.PI * 2;
      const mag = (0.25 + world.rand() * 0.75) * speed;
      world.particles.push({
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag,
        size: world.rand() < 0.35 ? 4 : 3,
        color,
        life: 0.25 + world.rand() * 0.35,
        maxLife: 0.6,
      });
    }
  };

  world.emitShockRing = function spawnShockRing(x, y, maxRadius, color) {
    if (world.rings.length >= 32) world.rings.shift();
    world.rings.push({
      x,
      y,
      radius: 6,
      maxRadius,
      color,
      life: 0.26,
      maxLife: 0.26,
    });
  };

  world.emitFloatingText = function spawnFloatingText(text, x, y, color, scale = 1.5) {
    if (world.popups.length >= 28) world.popups.shift();
    let adjustedY = y;
    for (let i = 0; i < world.popups.length; i += 1) {
      const existing = world.popups[i];
      if (Math.abs(existing.x - x) < 110 && Math.abs(existing.y - adjustedY) < 22) {
        adjustedY -= 22;
      }
    }
    world.popups.push({
      text,
      x,
      y: Math.max(ARENA.hudHeight + 24, adjustedY),
      vy: -42,
      color,
      scale,
      life: 0.85,
      maxLife: 0.85,
    });
  };

  resetGameWorld(world);
  return world;
}

export function resetGameWorld(world, newSeed = world.seed) {
  world.seed = newSeed;
  world.rand = createSeededRng(newSeed);
  resetPlayer(world.player);
  world.enemies.length = 0;
  world.playerShots.length = 0;
  world.enemyShots.length = 0;
  world.pickups.length = 0;
  world.particles.length = 0;
  world.rings.length = 0;
  world.popups.length = 0;
  world.score = 0;
  world.lives = PLAYER_CFG.lives;
  world.wave = 1;
  world.highestWave = 1;
  world.combo = 1;
  world.maxCombo = 1;
  world.comboTimer = 0;
  world.kills = 0;
  world.elapsed = 0;
  world.hitStopTimer = 0;
  world.shakeTimer = 0;
  world.shakeMagnitude = 0;
  world.waveBannerTimer = 0;
  world.deathCause = '';
  resetEvents(world.events);
  beginNextWave(world, 1);
}

function updateEffects(world, dt) {
  for (let i = 0; i < world.stars.length; i += 1) {
    const star = world.stars[i];
    star.y += star.speed * dt;
    if (star.y > ARENA.height) {
      star.y = ARENA.hudHeight;
      star.x = world.rand() * ARENA.width;
    }
  }

  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.max(0, 1 - 3.5 * dt);
    p.vy *= Math.max(0, 1 - 3.5 * dt);
    p.life -= dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }

  for (let i = world.rings.length - 1; i >= 0; i -= 1) {
    const ring = world.rings[i];
    ring.life -= dt;
    const progress = 1 - Math.max(0, ring.life / ring.maxLife);
    ring.radius = 6 + (ring.maxRadius - 6) * progress;
    if (ring.life <= 0) world.rings.splice(i, 1);
  }

  for (let i = world.popups.length - 1; i >= 0; i -= 1) {
    const pop = world.popups[i];
    pop.y += pop.vy * dt;
    pop.life -= dt;
    if (pop.life <= 0) world.popups.splice(i, 1);
  }
}

export function stepGameWorld(world, inputState, dt, attractMode = false, dashPressed = false) {
  resetEvents(world.events);

  if (world.shakeTimer > 0) world.shakeTimer = Math.max(0, world.shakeTimer - dt);
  if (world.waveBannerTimer > 0) world.waveBannerTimer = Math.max(0, world.waveBannerTimer - dt);

  updateEffects(world, dt);

  if (world.hitStopTimer > 0) {
    world.hitStopTimer = Math.max(0, world.hitStopTimer - dt);
    return world.events;
  }

  world.elapsed += dt;

  if (world.combo > 1) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) {
      world.combo = 1;
      world.comboTimer = 0;
    }
  }

  if (dashPressed && !attractMode) {
    triggerPhaseDash(world.player, inputState.moveX, inputState.moveY, world);
  }

  updatePlayer(world.player, inputState, dt, world);
  if (inputState.firing) {
    firePlayerWeapon(world);
  }

  updateEnemies(world, dt, attractMode);
  updateProjectiles(world, dt);
  resolveCombatCollisions(world, attractMode);
  updatePickups(world, dt);
  collectNearbyPickups(world, attractMode);

  return world.events;
}
