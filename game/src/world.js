// VOID HARVEST — the game itself: its states (title, playing, paused, game over),
// its waves, its collisions and its score. Rendering lives in render.js; this
// file is the rules, and it is the only file that changes the score.
import { CONFIG, waveComposition } from './config.js';
import { mulberry32, edgePoint, range } from './random.js';
import { Player, Bullet, Enemy, Cell, Particle, Popup, explosionParticles } from './entities.js';

export function loadBest() {
  try {
    const raw = window.localStorage.getItem('void-harvest-best');
    const value = raw === null ? 0 : Number.parseInt(raw, 10);
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    window.localStorage.setItem('void-harvest-best', String(score));
  } catch {
    // Best score is a nicety; a host that blocks storage loses it, not the game.
  }
}

export class Game {
  constructor(input, sounds) {
    this.input = input;
    this.sounds = sounds;
    this.rng = mulberry32(20261202);
    this.state = 'title'; // title | playing | paused | over
    this.time = 0;
    this.player = new Player(CONFIG.width / 2, CONFIG.height / 2 + 80);
    this.bullets = [];
    this.enemies = [];
    this.cells = [];
    this.particles = [];
    this.popups = [];
    this.score = 0;
    this.best = loadBest();
    this.lives = CONFIG.startLives;
    this.wave = 0;
    this.wavePhase = 'intro'; // intro | active | clear
    this.waveTimer = 0;
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.multiplier = 1;
    this.multiplierTimer = 0;
    this.shake = 0;
    this.waveBanner = '';
    this.deaths = 0;
    this.kills = 0;
    this.nearMisses = 0;
    this.collected = 0;
    this.titleDrifters = [];
    for (let i = 0; i < 7; i++) {
      this.titleDrifters.push(new Enemy('drifter',
        range(this.rng, 80, CONFIG.width - 80),
        range(this.rng, 120, CONFIG.height - 120),
        26, this.rng));
    }
  }

  startGame() {
    this.state = 'playing';
    this.score = 0;
    this.lives = CONFIG.startLives;
    this.wave = 0;
    this.multiplier = 1;
    this.multiplierTimer = 0;
    this.bullets = [];
    this.enemies = [];
    this.cells = [];
    this.popups = [];
    this.player = new Player(CONFIG.width / 2, CONFIG.height / 2 + 80);
    this.kills = 0;
    this.deaths = 0;
    this.nearMisses = 0;
    this.collected = 0;
    this.beginWave(1);
  }

  beginWave(n) {
    this.wave = n;
    this.wavePhase = 'intro';
    this.waveTimer = CONFIG.waveIntroSeconds;
    this.waveBanner = `WAVE ${n}`;
    const comp = waveComposition(n);
    this.spawnQueue = [];
    for (let i = 0; i < comp.drifters; i++) this.spawnQueue.push('drifter');
    for (let i = 0; i < comp.chasers; i++) this.spawnQueue.push('chaser');
    for (let i = 0; i < comp.splitters; i++) this.spawnQueue.push('splitter');
    // Shuffle the queue so the wave never arrives in one predictable shape.
    for (let i = this.spawnQueue.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [this.spawnQueue[i], this.spawnQueue[j]] = [this.spawnQueue[j], this.spawnQueue[i]];
    }
    this.spawnTimer = 0.4;
    this.sounds.waveHorn();
  }

  spawnEnemy(kind) {
    const point = edgePoint(this.rng, CONFIG.width, CONFIG.height, 40);
    const speed = CONFIG.enemyBaseSpeed + CONFIG.enemySpeedPerWave * this.wave;
    this.enemies.push(new Enemy(kind, point.x, point.y, speed, this.rng));
  }

  addScore(points, x, y, label) {
    const gained = points * this.multiplier;
    this.score += gained;
    if (x !== undefined) {
      this.popups.push(new Popup(x, y, `+${gained}`, label === 'cell' ? CONFIG.colors.cell : '#ffffff'));
    }
  }

  collectCell(cell) {
    cell.dead = true;
    this.collected += 1;
    this.multiplier = Math.min(CONFIG.multiplierMax, this.multiplier + 1);
    this.multiplierTimer = CONFIG.multiplierWindowSeconds;
    this.sounds.pickup(this.multiplier);
    this.addScore(CONFIG.cellPoints, cell.x, cell.y, 'cell');
    this.particles.push(new Particle(cell.x, cell.y, 0, -40, CONFIG.colors.cell, 0.4, 4));
  }

  destroyEnemy(enemy, award = true) {
    enemy.dead = true;
    this.kills += 1;
    this.particles.push(...explosionParticles(enemy.x, enemy.y, enemy.color, 16, this.rng));
    if (award) {
      this.addScore(CONFIG.killPoints[enemy.kind], enemy.x, enemy.y);
      // Splitters pay twice: once for the shell, once for the pair inside.
      if (enemy.kind === 'splitter') {
        for (let i = 0; i < 2; i++) {
          const child = new Enemy('drifter', enemy.x + (i === 0 ? -18 : 18), enemy.y, CONFIG.enemyBaseSpeed + CONFIG.enemySpeedPerWave * this.wave, this.rng);
          this.enemies.push(child);
        }
      }
      const drops = enemy.kind === 'splitter' ? 3 : enemy.kind === 'chaser' ? 2 : 1;
      for (let i = 0; i < drops; i++) {
        this.cells.push(new Cell(enemy.x, enemy.y, this.rng));
      }
    }
    this.sounds.explosion(enemy.kind === 'splitter');
  }

  hurtPlayer() {
    if (!this.player.alive || this.player.invulnerableNow) return;
    this.lives -= 1;
    this.deaths += 1;
    this.shake = CONFIG.deathShake;
    this.multiplier = 1;
    this.multiplierTimer = 0;
    this.particles.push(...explosionParticles(this.player.x, this.player.y, CONFIG.colors.player, 26, this.rng));
    this.sounds.hurt();
    if (this.lives <= 0) {
      this.player.alive = false;
      this.gameOver();
    } else {
      this.player.invulnerable = CONFIG.invulnerableSeconds;
      this.player.x = CONFIG.width / 2;
      this.player.y = CONFIG.height / 2 + 80;
      this.player.vx = 0;
      this.player.vy = 0;
    }
  }

  gameOver() {
    this.state = 'over';
    if (this.score > this.best) {
      this.best = this.score;
      saveBest(this.score);
    }
    this.sounds.gameOver();
  }

  fireBullet() {
    const nose = 24;
    const bx = this.player.x + Math.cos(this.player.angle) * nose;
    const by = this.player.y + Math.sin(this.player.angle) * nose;
    this.bullets.push(new Bullet(bx, by, this.player.angle));
    this.sounds.shoot();
    this.particles.push(new Particle(bx, by, Math.cos(this.player.angle) * 120, Math.sin(this.player.angle) * 120, CONFIG.colors.bullet, 0.12, 3));
  }

  tryDash(move) {
    if (this.player.dashCooldown > 0 || this.player.dashTime > 0) return;
    let dx = move.x;
    let dy = move.y;
    if (dx === 0 && dy === 0) {
      dx = Math.cos(this.player.angle);
      dy = Math.sin(this.player.angle);
    }
    const len = Math.hypot(dx, dy) || 1;
    this.player.dashX = dx / len;
    this.player.dashY = dy / len;
    this.player.dashTime = CONFIG.dashSeconds;
    this.player.dashCooldown = CONFIG.dashCooldown;
    this.sounds.dash();
  }

  update(dt) {
    this.time += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - CONFIG.shakeDecay * dt);

    if (this.state === 'title') {
      for (const drifter of this.titleDrifters) {
        drifter.update(dt, { x: CONFIG.width / 2, y: CONFIG.height / 2 }, this.time);
        if (drifter.x < -40 || drifter.x > CONFIG.width + 40 || drifter.y < -40 || drifter.y > CONFIG.height + 40) {
          const point = edgePoint(this.rng, CONFIG.width, CONFIG.height, 40);
          drifter.x = point.x;
          drifter.y = point.y;
        }
      }
      if (this.input.confirmPressed) {
        this.sounds.ensure();
        this.startGame();
      }
      return;
    }

    if (this.state === 'over') {
      for (const particle of this.particles) particle.update(dt);
      this.particles = this.particles.filter((p) => !p.dead);
      for (const popup of this.popups) popup.update(dt);
      this.popups = this.popups.filter((p) => !p.dead);
      if (this.input.restartPressed) {
        this.sounds.ensure();
        this.startGame();
      }
      return;
    }

    if (this.state === 'paused') {
      if (this.input.wasPressed('KeyP') || this.input.wasPressed('Escape')) this.state = 'playing';
      return;
    }

    // ---- playing ----
    if (this.input.wasPressed('KeyP') || this.input.wasPressed('Escape')) {
      this.state = 'paused';
      return;
    }
    if (this.input.wasPressed('KeyM')) this.sounds.toggleMute();

    const player = this.player;
    player.aimAt(this.input.mouseX, this.input.mouseY);
    const move = this.input.moveVector();
    if (this.input.dashPressed) this.tryDash(move);

    if (player.dashTime > 0) {
      player.dashTime -= dt;
      player.vx = player.dashX * CONFIG.dashSpeed;
      player.vy = player.dashY * CONFIG.dashSpeed;
      player.trailTimer -= dt;
      if (player.trailTimer <= 0) {
        player.trailTimer = 0.02;
        this.particles.push(new Particle(player.x, player.y, 0, 0, CONFIG.colors.player, 0.3, 5));
      }
      if (player.dashTime <= 0) player.invulnerable = Math.max(player.invulnerable, CONFIG.dashInvulnerableExtra);
    } else {
      player.vx += move.x * CONFIG.playerAccel * dt;
      player.vy += move.y * CONFIG.playerAccel * dt;
      player.vx *= Math.pow(CONFIG.playerDamping, dt * 60);
      player.vy *= Math.pow(CONFIG.playerDamping, dt * 60);
      const speed = Math.hypot(player.vx, player.vy);
      if (speed > CONFIG.playerMaxSpeed) {
        player.vx = (player.vx / speed) * CONFIG.playerMaxSpeed;
        player.vy = (player.vy / speed) * CONFIG.playerMaxSpeed;
      }
    }
    player.x = Math.max(CONFIG.arenaMargin, Math.min(CONFIG.width - CONFIG.arenaMargin, player.x + player.vx * dt));
    player.y = Math.max(CONFIG.arenaMargin, Math.min(CONFIG.height - CONFIG.arenaMargin, player.y + player.vy * dt));
    if (player.invulnerable > 0) player.invulnerable -= dt;
    if (player.dashCooldown > 0) player.dashCooldown -= dt;

    // Engine trail while moving.
    player.trailTimer -= dt;
    if ((Math.abs(player.vx) > 60 || Math.abs(player.vy) > 60) && player.trailTimer <= 0) {
      player.trailTimer = 0.05;
      this.particles.push(new Particle(
        player.x - Math.cos(player.angle) * 14,
        player.y - Math.sin(player.angle) * 14,
        -player.vx * 0.1, -player.vy * 0.1,
        '#2fa8c9', 0.35, 3,
      ));
    }

    player.fireTimer -= dt;
    if (this.input.firing && player.fireTimer <= 0) {
      player.fireTimer = CONFIG.playerFireInterval;
      this.fireBullet();
    }

    // Waves.
    if (this.wavePhase === 'intro') {
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) {
        this.wavePhase = 'active';
        this.waveBanner = '';
      }
    } else if (this.wavePhase === 'active') {
      if (this.spawnQueue.length > 0) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          this.spawnTimer = CONFIG.enemySpawnInterval;
          this.spawnEnemy(this.spawnQueue.shift());
        }
      } else if (this.enemies.length === 0) {
        this.wavePhase = 'clear';
        this.waveTimer = CONFIG.waveClearSeconds;
        this.waveBanner = `WAVE ${this.wave} CLEAR  +${CONFIG.waveClearBonusPerWave * this.wave}`;
        this.addScore(CONFIG.waveClearBonusPerWave * this.wave, CONFIG.width / 2, CONFIG.height / 2 - 60);
      }
    } else if (this.wavePhase === 'clear') {
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) this.beginWave(this.wave + 1);
    }

    // Multiplier decays when the chain goes cold.
    if (this.multiplierTimer > 0) {
      this.multiplierTimer -= dt;
      if (this.multiplierTimer <= 0) this.multiplier = 1;
    }

    // Bullets.
    for (const bullet of this.bullets) bullet.update(dt);
    this.bullets = this.bullets.filter((b) => !b.dead);

    // Enemies: steer, then check bullet hits and near misses.
    for (const enemy of this.enemies) {
      enemy.update(dt, player, this.time);
      if (!enemy.nearMissed && player.alive) {
        const dist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
        if (dist < CONFIG.nearMissRadius + enemy.radius && dist > enemy.radius + player.radius) {
          enemy.nearMissed = true;
          this.nearMisses += 1;
          this.sounds.nearMiss();
          this.popups.push(new Popup(enemy.x, enemy.y - 20, `NEAR MISS +${CONFIG.nearMissPoints * this.multiplier}`, '#7df9ff'));
          this.score += CONFIG.nearMissPoints * this.multiplier;
        }
      }
    }
    for (const bullet of this.bullets) {
      if (bullet.dead) continue;
      for (const enemy of this.enemies) {
        if (enemy.dead) continue;
        const dist = Math.hypot(bullet.x - enemy.x, bullet.y - enemy.y);
        if (dist < bullet.radius + enemy.radius) {
          bullet.dead = true;
          if (enemy.hit()) this.destroyEnemy(enemy);
          else this.particles.push(...explosionParticles(bullet.x, bullet.y, '#ffffff', 4, this.rng));
          break;
        }
      }
    }
    this.enemies = this.enemies.filter((e) => !e.dead);

    // Cells drift and wait to be collected.
    for (const cell of this.cells) {
      cell.update(dt);
      if (!cell.dead && player.alive) {
        const dist = Math.hypot(cell.x - player.x, cell.y - player.y);
        if (dist < cell.radius + player.radius + 6) this.collectCell(cell);
      }
    }
    this.cells = this.cells.filter((c) => !c.dead);

    // The player and the enemies: the one collision that costs a life.
    if (player.alive && !player.invulnerableNow) {
      for (const enemy of this.enemies) {
        const dist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
        if (dist < enemy.radius * 0.85 + player.radius * 0.85) {
          this.destroyEnemy(enemy, false);
          this.hurtPlayer();
          break;
        }
      }
    }

    // Cap the particle list so a busy frame never grows without bound.
    if (this.particles.length > CONFIG.particleCap) {
      this.particles.splice(0, this.particles.length - CONFIG.particleCap);
    }
    for (const particle of this.particles) particle.update(dt);
    this.particles = this.particles.filter((p) => !p.dead);
    for (const popup of this.popups) popup.update(dt);
    this.popups = this.popups.filter((p) => !p.dead);
  }

  // A small snapshot for the test hook and the screenshot driver.
  snapshot() {
    return {
      state: this.state,
      score: this.score,
      best: this.best,
      lives: this.lives,
      wave: this.wave,
      wavePhase: this.wavePhase,
      multiplier: this.multiplier,
      enemies: this.enemies.length,
      bullets: this.bullets.length,
      cells: this.cells.length,
      kills: this.kills,
      collected: this.collected,
      nearMisses: this.nearMisses,
    };
  }
}
