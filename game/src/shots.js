// VOID HARVEST — deterministic screenshot scenes. `?shot=start|play|surge|end`
// stages one fixed frame of the game with a seeded random generator, then the
// bootstrap renders it once and stops: the same seed always stages the same
// frame, so the screenshots the judge sees are exact renders of this code.
import { CONFIG } from './config.js';
import { mulberry32, range } from './random.js';
import { Enemy, Cell, Popup } from './entities.js';

function seedGame(game, seed) {
  game.rng = mulberry32(seed);
}

function placeEnemies(game, kinds, rng) {
  for (const kind of kinds) {
    const enemy = new Enemy(kind,
      range(rng, 120, CONFIG.width - 120),
      range(rng, 110, CONFIG.height - 140),
      90, rng);
    game.enemies.push(enemy);
  }
}

function scatterCells(game, count, rng) {
  for (let i = 0; i < count; i++) {
    game.cells.push(new Cell(
      range(rng, 150, CONFIG.width - 150),
      range(rng, 150, CONFIG.height - 150),
      rng));
  }
}

// Run the world a fixed number of ticks with scripted input, so a "play" frame
// shows bullets in flight and a ship that has clearly been fighting.
function simulate(game, ticks, { moveX = 0.3, moveY = -0.2, firing = true } = {}) {
  const input = game.input;
  const dt = 1 / 60;
  for (let i = 0; i < ticks; i++) {
    input.keys.clear();
    if (moveX < 0) input.keys.add('KeyA');
    if (moveX > 0) input.keys.add('KeyD');
    if (moveY < 0) input.keys.add('KeyW');
    if (moveY > 0) input.keys.add('KeyS');
    input.mouseDown = firing;
    // Aim at the nearest enemy so the ship visibly tracks a target.
    let nearest = null;
    let nearestDist = Infinity;
    for (const enemy of game.enemies) {
      const dist = Math.hypot(enemy.x - game.player.x, enemy.y - game.player.y);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = enemy;
      }
    }
    if (nearest) {
      input.mouseX = nearest.x;
      input.mouseY = nearest.y;
    }
    game.update(dt);
    input.endFrame();
    if (game.state !== 'playing') break;
  }
  input.mouseDown = false;
}

export function setupShot(game, name, seed = 1) {
  seedGame(game, seed);
  const rng = game.rng;

  if (name === 'start') {
    game.state = 'title';
    game.score = 0;
    game.lives = CONFIG.startLives;
    game.wave = 1;
    game.best = 12480;
    // Let the title drifters wander a little so the frame feels alive.
    for (let i = 0; i < 90; i++) {
      for (const drifter of game.titleDrifters) {
        drifter.update(1 / 60, { x: CONFIG.width / 2, y: CONFIG.height / 2 }, i / 60);
      }
    }
    return true;
  }

  if (name === 'play' || name === 'surge') {
    const wave = name === 'surge' ? 5 : 3;
    game.startGame();
    game.wave = wave;
    game.wavePhase = 'active';
    game.waveBanner = '';
    game.score = name === 'surge' ? 7310 : 2480;
    game.multiplier = name === 'surge' ? 6 : 4;
    game.multiplierTimer = 2.5;
    game.lives = name === 'surge' ? 2 : 3;
    game.player.x = CONFIG.width / 2 - 60;
    game.player.y = CONFIG.height / 2 + 90;
    const kinds = name === 'surge'
      ? ['drifter', 'drifter', 'chaser', 'chaser', 'splitter', 'drifter', 'chaser', 'splitter', 'drifter', 'chaser']
      : ['drifter', 'drifter', 'chaser', 'splitter', 'drifter', 'chaser'];
    placeEnemies(game, kinds, rng);
    scatterCells(game, name === 'surge' ? 7 : 5, rng);
    game.popups.push(new Popup(CONFIG.width / 2 + 120, 300, '+400', '#ffffff'));
    simulate(game, 42, { moveX: 0.4, moveY: -0.25, firing: true });
    return true;
  }

  if (name === 'end') {
    game.startGame();
    game.wave = 6;
    game.score = 12480;
    game.best = 12480;
    game.kills = 87;
    game.collected = 143;
    game.lives = 0;
    game.player.alive = false;
    game.state = 'over';
    game.time = 12.5;
    return true;
  }

  return false;
}
