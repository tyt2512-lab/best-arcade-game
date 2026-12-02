// VOID HARVEST — the things that move on screen: the player ship, bullets,
// enemies, collectible cells, particles and floating score text. Each kind knows
// how to update itself for one tick and how to draw itself; the world in
// world.js decides when they spawn, collide and score.
import { CONFIG } from './config.js';

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.radius = CONFIG.playerRadius;
    this.angle = -Math.PI / 2;
    this.fireTimer = 0;
    this.invulnerable = 0;
    this.dashTime = 0;
    this.dashCooldown = 0;
    this.dashX = 0;
    this.dashY = 0;
    this.alive = true;
    this.trailTimer = 0;
  }

  get invulnerableNow() {
    return this.invulnerable > 0 || this.dashTime > 0;
  }

  aimAt(x, y) {
    this.angle = Math.atan2(y - this.y, x - this.x);
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    if (this.invulnerableNow && Math.floor(performance.now() / 90) % 2 === 0) {
      ctx.globalAlpha = 0.35;
    }
    ctx.rotate(this.angle);
    // Engine flame, flickering behind the ship.
    const flame = 10 + Math.random() * 8;
    ctx.beginPath();
    ctx.moveTo(-12, 7);
    ctx.lineTo(-12 - flame, 0);
    ctx.lineTo(-12, -7);
    ctx.closePath();
    ctx.fillStyle = '#ff9d2e';
    ctx.globalAlpha *= 0.9;
    ctx.fill();
    ctx.globalAlpha = this.invulnerableNow && Math.floor(performance.now() / 90) % 2 === 0 ? 0.35 : 1;
    // Hull: a swept arrowhead with a bright core.
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, 12);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, -12);
    ctx.closePath();
    ctx.fillStyle = CONFIG.colors.player;
    ctx.shadowColor = CONFIG.colors.player;
    ctx.shadowBlur = 16;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(4, 0, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = CONFIG.colors.playerCore;
    ctx.fill();
    ctx.restore();
  }
}

export class Bullet {
  constructor(x, y, angle) {
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * CONFIG.bulletSpeed;
    this.vy = Math.sin(angle) * CONFIG.bulletSpeed;
    this.radius = CONFIG.bulletRadius;
    this.life = CONFIG.bulletLife;
    this.dead = false;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
    if (this.life <= 0) this.dead = true;
    if (this.x < -20 || this.x > CONFIG.width + 20 || this.y < -20 || this.y > CONFIG.height + 20) {
      this.dead = true;
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.strokeStyle = CONFIG.colors.bullet;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.shadowColor = CONFIG.colors.bullet;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(this.x - this.vx * 0.016, this.y - this.vy * 0.016);
    ctx.lineTo(this.x, this.y);
    ctx.stroke();
    ctx.restore();
  }
}

const ENEMY_SHAPES = {
  // Sides, radius, colour, hit points, base speed multiplier.
  drifter: { sides: 3, radius: 17, color: CONFIG.colors.drifter, hp: 1, speed: 1.0 },
  chaser: { sides: 4, radius: 15, color: CONFIG.colors.chaser, hp: 1, speed: 1.7 },
  splitter: { sides: 6, radius: 26, color: CONFIG.colors.splitter, hp: 3, speed: 0.75 },
};

export class Enemy {
  constructor(kind, x, y, speed, rng) {
    const shape = ENEMY_SHAPES[kind];
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.radius = shape.radius;
    this.hp = shape.hp;
    this.maxHp = shape.hp;
    this.speed = speed * shape.speed;
    this.angle = rng() * Math.PI * 2;
    this.spin = (rng() - 0.5) * 2.4;
    this.wobble = rng() * Math.PI * 2;
    this.wobbleSpeed = 1.2 + rng() * 1.6;
    this.nearMissed = false;
    this.flash = 0;
    this.dead = false;
  }

  get color() {
    return ENEMY_SHAPES[this.kind].color;
  }

  get sides() {
    return ENEMY_SHAPES[this.kind].sides;
  }

  // Steer toward the player: drifters wobble in, chasers home in hard,
  // splitters lumber straight at the ship.
  update(dt, player, time) {
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    let steer = 1;
    if (this.kind === 'chaser') steer = 2.6;
    if (this.kind === 'splitter') steer = 0.7;
    const wobble = this.kind === 'drifter' ? Math.sin(time * this.wobbleSpeed + this.wobble) * 0.7 : 0;
    const ax = (dx / dist) * steer + -dy / dist * wobble;
    const ay = (dy / dist) * steer + dx / dist * wobble;
    const len = Math.hypot(ax, ay) || 1;
    this.x += (ax / len) * this.speed * dt;
    this.y += (ay / len) * this.speed * dt;
    this.angle += this.spin * dt;
    if (this.flash > 0) this.flash -= dt;
  }

  hit() {
    this.hp -= 1;
    this.flash = 0.09;
    if (this.hp <= 0) this.dead = true;
    return this.dead;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.beginPath();
    for (let i = 0; i < this.sides; i++) {
      const a = (i / this.sides) * Math.PI * 2;
      const px = Math.cos(a) * this.radius;
      const py = Math.sin(a) * this.radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = this.flash > 0 ? '#ffffff' : this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius * 0.32, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fill();
    // Hit points that remain, as small pips under the shape.
    if (this.maxHp > 1) {
      ctx.rotate(-this.angle);
      for (let i = 0; i < this.maxHp; i++) {
        ctx.beginPath();
        ctx.arc(-this.radius + 6 + i * 9, this.radius + 8, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = i < this.hp ? '#ffffff' : 'rgba(255,255,255,0.25)';
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

// A glowing cell dropped by a destroyed enemy. Drift, fade, and pay the player
// who flies over it — collecting is the risk that feeds the multiplier.
export class Cell {
  constructor(x, y, rng) {
    this.x = x;
    this.y = y;
    const angle = rng() * Math.PI * 2;
    const speed = 30 + rng() * 70;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.radius = 9;
    this.life = CONFIG.cellLifeSeconds;
    this.maxLife = CONFIG.cellLifeSeconds;
    this.pulse = rng() * Math.PI * 2;
    this.dead = false;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.96;
    this.vy *= 0.96;
    this.life -= dt;
    this.pulse += dt * 6;
    if (this.life <= 0) this.dead = true;
    if (this.x < 12) { this.x = 12; this.vx = Math.abs(this.vx); }
    if (this.x > CONFIG.width - 12) { this.x = CONFIG.width - 12; this.vx = -Math.abs(this.vx); }
    if (this.y < 12) { this.y = 12; this.vy = Math.abs(this.vy); }
    if (this.y > CONFIG.height - 12) { this.y = CONFIG.height - 12; this.vy = -Math.abs(this.vy); }
  }

  draw(ctx) {
    const fade = this.life < 1.5 ? 0.35 + 0.65 * Math.abs(Math.sin(this.pulse * 2)) : 1;
    const r = this.radius + Math.sin(this.pulse) * 1.5;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.beginPath();
    ctx.arc(this.x, this.y, r + 5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,197,61,0.18)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
    ctx.fillStyle = CONFIG.colors.cell;
    ctx.shadowColor = CONFIG.colors.cell;
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(this.x, this.y, r * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = CONFIG.colors.cellCore;
    ctx.fill();
    ctx.restore();
  }
}

export class Particle {
  constructor(x, y, vx, vy, color, life, size) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.life = life;
    this.maxLife = life;
    this.size = size;
    this.dead = false;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.94;
    this.vy *= 0.94;
    this.life -= dt;
    if (this.life <= 0) this.dead = true;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.life / this.maxLife);
    ctx.fillStyle = this.color;
    ctx.fillRect(this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
    ctx.restore();
  }
}

// A burst of shards: the explosion every destroyed enemy and the player leave.
export function explosionParticles(x, y, color, count, rng) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const speed = 60 + rng() * 320;
    out.push(new Particle(
      x, y,
      Math.cos(angle) * speed, Math.sin(angle) * speed,
      i % 3 === 0 ? '#ffffff' : color,
      0.4 + rng() * 0.6,
      2 + rng() * 5,
    ));
  }
  return out;
}

export class Popup {
  constructor(x, y, text, color) {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.life = 0.9;
    this.dead = false;
  }

  update(dt) {
    this.y -= 42 * dt;
    this.life -= dt;
    if (this.life <= 0) this.dead = true;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.life / 0.9);
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = this.color;
    ctx.fillText(this.text, this.x, this.y);
    ctx.restore();
  }
}
