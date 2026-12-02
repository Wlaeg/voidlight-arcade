export const ARENA = {
  width: 1280,
  height: 720,
  margin: 34,
  hudHeight: 74,
};

export const FIXED_DT = 1 / 60;

export const PALETTE = {
  voidBg: '#060711',
  voidDeep: '#090c1c',
  gridLine: '#111a33',
  arenaBorder: '#26447a',
  hudBg: 'rgba(6, 9, 22, 0.88)',
  hudRule: '#38f6ff',
  playerCyan: '#38f6ff',
  playerTrim: '#1488b8',
  whiteCore: '#ffffff',
  enemyMagenta: '#ff2e93',
  enemyOrange: '#ff6b35',
  enemyViolet: '#b55cff',
  enemyLime: '#55ff7a',
  enemyAmber: '#ffaa2b',
  coreGold: '#ffd84d',
  repairMint: '#3dff9e',
  dangerRed: '#ff3355',
  textLight: '#f2f7ff',
  textMuted: '#7e91b8',
  panelBg: 'rgba(8, 12, 28, 0.90)',
};

export const PLAYER_CFG = {
  lives: 3,
  maxLives: 3,
  speed: 350,
  accel: 18,
  dashSpeed: 980,
  dashDuration: 0.14,
  dashCooldown: 1.05,
  invulnDuration: 1.6,
  hitRadius: 11,
  grazeRadius: 34,
};

export const WEAPON_TIERS = [
  { name: 'PULSE', interval: 0.15, pellets: 1, spread: 0, speed: 920, damage: 1, color: '#38f6ff' },
  { name: 'TWIN', interval: 0.135, pellets: 2, spread: 0.09, speed: 960, damage: 1, color: '#58ffff' },
  { name: 'PRISM', interval: 0.12, pellets: 3, spread: 0.18, speed: 1000, damage: 1, color: '#ffd84d' },
  { name: 'OVERDRIVE', interval: 0.09, pellets: 5, spread: 0.34, speed: 1080, damage: 1, color: '#ff80df' },
];

export const ENEMY_TYPES = {
  drifter: {
    label: 'DRIFTER',
    hp: 1,
    speed: 138,
    radius: 15,
    score: 100,
    color: '#b55cff',
    glow: '#d599ff',
    dropChance: 0.38,
  },
  striker: {
    label: 'STRIKER',
    hp: 2,
    speed: 165,
    lungeSpeed: 510,
    radius: 16,
    score: 180,
    color: '#ff2e93',
    glow: '#ff70b8',
    dropChance: 0.48,
  },
  weaver: {
    label: 'WEAVER',
    hp: 3,
    speed: 108,
    radius: 18,
    score: 260,
    color: '#ffaa2b',
    glow: '#ffd26b',
    fireInterval: 2.15,
    bulletSpeed: 245,
    dropChance: 0.62,
  },
  splitter: {
    label: 'SPLITTER',
    hp: 4,
    speed: 96,
    radius: 21,
    score: 320,
    color: '#55ff7a',
    glow: '#9cffae',
    dropChance: 0.72,
  },
  shard: {
    label: 'SHARD',
    hp: 1,
    speed: 225,
    radius: 11,
    score: 90,
    color: '#88ff9e',
    glow: '#c2ffce',
    dropChance: 0.22,
  },
  warden: {
    label: 'VOID WARDEN',
    hp: 26,
    speed: 78,
    radius: 32,
    score: 1500,
    color: '#ff3355',
    glow: '#ff8aa0',
    fireInterval: 1.55,
    bulletSpeed: 235,
    dropChance: 1.0,
  },
};

export const COMBO_CFG = {
  maxMultiplier: 8,
  decaySeconds: 4.5,
  closeKillDist: 105,
  closeKillBonus: 100,
  grazeBonus: 50,
};

export const PICKUP_CFG = {
  lifetime: 10.5,
  blinkWindow: 2.5,
  magnetRadius: 135,
  magnetSpeed: 420,
  collectRadius: 22,
  voidPoints: 150,
  voidCharge: 1,
  repairBonus: 500,
  chargePerTier: 4,
  overdriveDuration: 9.0,
};

export const STORAGE_KEY = 'voidlight.highscore.v1';
