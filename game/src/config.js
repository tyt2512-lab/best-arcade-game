// VOID HARVEST — tuning constants. One place for every number that shapes the game,
// so balance changes never mean hunting through logic files.
export const CONFIG = {
  // Logical playfield. The canvas is exactly this size; CSS scales it to the window.
  width: 1280,
  height: 720,
  arenaMargin: 26,

  // Player ship.
  playerRadius: 16,
  playerAccel: 2600,
  playerMaxSpeed: 340,
  playerDamping: 0.88,
  playerFireInterval: 0.12,
  bulletSpeed: 920,
  bulletRadius: 5,
  bulletLife: 0.75,
  startLives: 3,
  invulnerableSeconds: 2.0,

  // Dash: a short burst that also grants brief invulnerability.
  dashSeconds: 0.22,
  dashSpeed: 980,
  dashCooldown: 1.6,
  dashInvulnerableExtra: 0.1,

  // Enemies.
  enemySpawnInterval: 0.85,
  enemyBaseSpeed: 70,
  enemySpeedPerWave: 9,
  nearMissRadius: 52,
  nearMissPoints: 10,

  // Scoring.
  killPoints: { drifter: 50, chaser: 100, splitter: 150 },
  cellPoints: 25,
  waveClearBonusPerWave: 500,
  multiplierMax: 8,
  multiplierWindowSeconds: 4,
  cellLifeSeconds: 6,

  // Waves.
  waveIntroSeconds: 2.0,
  waveClearSeconds: 2.5,
  baseWaveSize: 6,
  perWaveSize: 3,

  // Look and feel.
  starLayers: 3,
  shakeDecay: 26,
  hitShake: 14,
  deathShake: 22,
  particleCap: 420,

  // Palette: deep void indigo, hot magenta threat, cyan player, amber cells.
  colors: {
    background: '#070512',
    nebulaA: '#2b1055',
    nebulaB: '#0d2b4d',
    nebulaC: '#3d0f3d',
    player: '#37e6ff',
    playerCore: '#eafcff',
    bullet: '#aef4ff',
    cell: '#ffc53d',
    cellCore: '#fff3c4',
    drifter: '#ff4d8d',
    chaser: '#ff5c39',
    splitter: '#b06bff',
    text: '#f2f6ff',
    dimText: '#9aa7c7',
    danger: '#ff3b5c',
    waveBanner: '#7df9ff',
  },
};

// How a wave is composed. Chasers arrive from wave 2, splitters from wave 3,
// and the mix keeps shifting toward the tougher shapes as waves climb.
export function waveComposition(wave) {
  const size = CONFIG.baseWaveSize + CONFIG.perWaveSize * wave;
  const chasers = wave < 2 ? 0 : Math.min(2 + wave, Math.floor(size * 0.35));
  const splitters = wave < 3 ? 0 : Math.min(1 + Math.floor(wave / 2), Math.floor(size * 0.25));
  const drifters = size - chasers - splitters;
  return { drifters, chasers, splitters, size };
}
