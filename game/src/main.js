// VOID HARVEST — bootstrap. Sizes the canvas to the window while keeping the
// 1280x720 playfield, runs the fixed-step game loop, and handles the two
// non-play modes: `?shot=<name>&seed=<n>` stages one deterministic frame for
// screenshots, and `?selftest=1` runs the rules self-test instead of the game.
import { CONFIG } from './config.js';
import { mulberry32 } from './random.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { Game } from './world.js';
import { Renderer } from './render.js';
import { setupShot } from './shots.js';
import { runSelfTest } from './selftest.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);

// The canvas keeps its logical 1280x720 size; CSS fits it to the window.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / CONFIG.width, window.innerHeight / CONFIG.height);
  canvas.style.width = `${Math.floor(CONFIG.width * scale)}px`;
  canvas.style.height = `${Math.floor(CONFIG.height * scale)}px`;
  canvas.style.left = `${Math.floor((window.innerWidth - CONFIG.width * scale) / 2)}px`;
  canvas.style.top = `${Math.floor((window.innerHeight - CONFIG.height * scale) / 2)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const input = new Input(canvas);
const sounds = new SoundBank();
const game = new Game(input, sounds);
const renderer = new Renderer(canvas, mulberry32(1337));

// A small handle for automated play-testing: a read-only snapshot plus the one
// action a test needs to force a hit. The game itself never calls it.
window.__voidHarvest = {
  snapshot: () => game.snapshot(),
  hurtPlayer: () => game.hurtPlayer(),
  state: () => game.state,
};

function announce() {
  const s = game.snapshot();
  statusEl.textContent = `Void Harvest: ${s.state}, score ${s.score}, wave ${s.wave}, lives ${s.lives}`;
}

if (params.get('selftest') === '1') {
  // Run the rules self-test, draw its tally, and stop: no game loop.
  const result = runSelfTest(Game, Input, SoundBank);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = CONFIG.colors.background;
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = result.passed === result.total ? '#7df9ff' : '#ff3b5c';
  ctx.fillText(`SELFTEST ${result.passed}/${result.total} PASS`, 40, 40);
  ctx.font = '400 17px "Segoe UI", system-ui, sans-serif';
  result.lines.slice(0, -1).forEach((line, i) => {
    ctx.fillStyle = line.startsWith('PASS') ? '#b8ffc9' : '#ff9aa8';
    ctx.fillText(line, 40, 92 + i * 26);
  });
  window.__voidHarvest.selftest = result;
} else if (params.has('shot')) {
  // One deterministic frame for a screenshot: stage it, draw it, stop.
  const name = params.get('shot') ?? 'play';
  const seed = Number.parseInt(params.get('seed') ?? '1', 10) || 1;
  if (!setupShot(game, name, seed)) {
    document.title = `VOID HARVEST — unknown shot ${name}`;
  }
  renderer.draw(game, 1 / 60);
  announce();
  window.__voidHarvest.shot = name;
} else {
  // Normal play: a fixed-step loop with a capped frame delta.
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.update(dt);
    renderer.draw(game, dt);
    input.endFrame();
    announce();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
