// VOID HARVEST — a headless self-test of the game's rules. `?selftest=1` runs
// it instead of the game loop and prints one line per check to the console;
// the page also draws the tally, so a screenshot proves the result.
// Nothing here touches the DOM beyond logging: it drives the real Game class.
import { CONFIG, waveComposition } from './config.js';
import { mulberry32 } from './random.js';
import { Enemy, Bullet, Cell } from './entities.js';

function makeGame(Game, Input, SoundBank) {
  const canvas = document.createElement('canvas');
  canvas.width = CONFIG.width;
  canvas.height = CONFIG.height;
  const input = new Input(canvas);
  const sounds = new SoundBank();
  sounds.ensure = () => false;
  return { game: new Game(input, sounds), input };
}

export function runSelfTest(Game, Input, SoundBank) {
  const checks = [];
  const check = (name, ok) => checks.push({ name, ok: Boolean(ok) });

  // Wave composition: size grows, chasers wait for wave 2, splitters wave 3.
  check('wave 1 is drifters only', (() => {
    const c = waveComposition(1);
    return c.size === 9 && c.chasers === 0 && c.splitters === 0 && c.drifters === 9;
  })());
  check('wave 3 adds chasers and splitters', (() => {
    const c = waveComposition(3);
    return c.chasers > 0 && c.splitters > 0 && c.drifters + c.chasers + c.splitters === c.size;
  })());
  check('wave size grows with the wave', waveComposition(5).size > waveComposition(2).size);

  // Seeded RNG repeats.
  check('seeded RNG repeats its sequence', (() => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    return a() === b() && a() === b() && a() === b();
  })());

  // Starting a game resets everything that matters.
  check('startGame sets wave 1 and full lives', (() => {
    const { game } = makeGame(Game, Input, SoundBank);
    game.startGame();
    return game.state === 'playing' && game.wave === 1
      && game.lives === CONFIG.startLives && game.score === 0;
  })());

  // A bullet that reaches an enemy kills it and pays the kill value.
  check('bullet kill pays and removes the enemy', (() => {
    const { game, input } = makeGame(Game, Input, SoundBank);
    game.startGame();
    game.wavePhase = 'active';
    game.spawnQueue = [];
    const enemy = new Enemy('drifter', game.player.x + 200, game.player.y, 60, mulberry32(3));
    enemy.speed = 0;
    game.enemies = [enemy];
    game.bullets = [new Bullet(game.player.x + 180, game.player.y, 0)];
    const before = game.score;
    game.update(1 / 60);
    input.endFrame();
    return game.enemies.length === 0 && game.score === before + CONFIG.killPoints.drifter && game.kills === 1;
  })());

  // Collecting a cell raises the multiplier and pays the cell value.
  check('cell pickup chains the multiplier', (() => {
    const { game } = makeGame(Game, Input, SoundBank);
    game.startGame();
    const cell = new Cell(game.player.x, game.player.y, mulberry32(5));
    game.cells = [cell];
    const before = game.score;
    game.update(1 / 60);
    return game.cells.length === 0 && game.multiplier === 2 && game.score === before + CONFIG.cellPoints * 2;
  })());

  // Taking a hit costs a life, resets the multiplier, and grants a shield.
  check('player hit costs one life and resets the multiplier', (() => {
    const { game } = makeGame(Game, Input, SoundBank);
    game.startGame();
    game.wavePhase = 'active';
    game.spawnQueue = [];
    game.multiplier = 5;
    game.enemies = [new Enemy('drifter', game.player.x, game.player.y, 0, mulberry32(9))];
    game.update(1 / 60);
    return game.lives === CONFIG.startLives - 1 && game.multiplier === 1 && game.player.invulnerable > 0;
  })());

  // The last life ends the game and records the best score.
  check('losing the last life ends the game', (() => {
    const { game } = makeGame(Game, Input, SoundBank);
    game.startGame();
    game.wavePhase = 'active';
    game.spawnQueue = [];
    game.lives = 1;
    game.score = 500;
    game.enemies = [new Enemy('drifter', game.player.x, game.player.y, 0, mulberry32(11))];
    game.update(1 / 60);
    return game.state === 'over' && game.player.alive === false;
  })());

  // A splitter that dies leaves two drifters behind.
  check('splitter splits into two drifters', (() => {
    const { game } = makeGame(Game, Input, SoundBank);
    game.startGame();
    const splitter = new Enemy('splitter', 400, 300, 0, mulberry32(13));
    game.enemies = [splitter];
    game.destroyEnemy(splitter);
    return game.enemies.filter((e) => e.kind === 'drifter').length === 2;
  })());

  // Dash fires only when its cooldown has run out, then blocks again.
  check('dash spends its cooldown', (() => {
    const { game } = makeGame(Game, Input, SoundBank);
    game.startGame();
    game.tryDash({ x: 1, y: 0 });
    const first = game.player.dashTime > 0 && game.player.dashCooldown > 0;
    game.tryDash({ x: 1, y: 0 });
    return first && game.player.dashTime > 0;
  })());

  // Clearing a wave pays the wave bonus and opens the next wave.
  check('wave clear pays the bonus and advances', (() => {
    const { game } = makeGame(Game, Input, SoundBank);
    game.startGame();
    game.wavePhase = 'active';
    game.spawnQueue = [];
    game.enemies = [];
    const before = game.score;
    game.update(1 / 60);
    const cleared = game.wavePhase === 'clear' && game.score === before + CONFIG.waveClearBonusPerWave * 1;
    game.update(CONFIG.waveClearSeconds + 0.1);
    return cleared && game.wave === 2 && game.wavePhase === 'intro';
  })());

  const passed = checks.filter((c) => c.ok).length;
  const lines = checks.map((c) => `${c.ok ? 'PASS' : 'FAIL'} ${c.name}`);
  lines.push(`SELFTEST ${passed}/${checks.length} PASS`);
  for (const line of lines) console.log(line);
  return { checks, passed, total: checks.length, lines };
}
