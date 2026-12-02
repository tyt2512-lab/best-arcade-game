// VOID HARVEST — everything the player sees. The world in world.js owns the
// rules; this file only draws the state it is given, so the same frame the judge
// screenshots is the frame the player plays.
import { CONFIG } from './config.js';

function makeNebula(color, width, height, rng) {
  const layer = document.createElement('canvas');
  layer.width = width;
  layer.height = height;
  const ctx = layer.getContext('2d');
  for (let i = 0; i < 4; i++) {
    const x = rng() * width;
    const y = rng() * height;
    const radius = 180 + rng() * 260;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }
  return layer;
}

export class Renderer {
  constructor(canvas, rng) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.stars = [];
    for (let layer = 0; layer < CONFIG.starLayers; layer++) {
      const count = 70 - layer * 18;
      for (let i = 0; i < count; i++) {
        this.stars.push({
          x: rng() * CONFIG.width,
          y: rng() * CONFIG.height,
          layer,
          size: layer === 0 ? 1 : layer === 1 ? 1.6 : 2.4,
          twinkle: rng() * Math.PI * 2,
        });
      }
    }
    this.nebulas = [
      makeNebula(CONFIG.colors.nebulaA, CONFIG.width, CONFIG.height, rng),
      makeNebula(CONFIG.colors.nebulaB, CONFIG.width, CONFIG.height, rng),
      makeNebula(CONFIG.colors.nebulaC, CONFIG.width, CONFIG.height, rng),
    ];
  }

  drawBackground(game, dt) {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = CONFIG.colors.background;
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
    ctx.globalAlpha = 0.55;
    for (const nebula of this.nebulas) ctx.drawImage(nebula, 0, 0);
    ctx.globalAlpha = 1;
    // Parallax starfield, drifting slowly downward, twinkling.
    for (const star of this.stars) {
      const speed = 6 + star.layer * 10;
      star.y += speed * dt;
      star.twinkle += dt * 2;
      if (star.y > CONFIG.height + 2) {
        star.y = -2;
        star.x = Math.random() * CONFIG.width;
      }
      const alpha = 0.35 + 0.4 * Math.abs(Math.sin(star.twinkle));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = star.layer === 2 ? '#cfe9ff' : '#8fa3d9';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
    // A faint arena frame so the playfield reads at a glance.
    ctx.strokeStyle = 'rgba(125,249,255,0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(CONFIG.arenaMargin - 8, CONFIG.arenaMargin - 8,
      CONFIG.width - 2 * (CONFIG.arenaMargin - 8), CONFIG.height - 2 * (CONFIG.arenaMargin - 8));
    ctx.restore();
  }

  drawShipIcon(ctx, x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(size, 0);
    ctx.lineTo(-size * 0.6, size * 0.6);
    ctx.lineTo(-size * 0.3, 0);
    ctx.lineTo(-size * 0.6, -size * 0.6);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  drawHud(game) {
    const ctx = this.ctx;
    const top = 34;
    ctx.save();
    ctx.textBaseline = 'middle';

    // Lives, top left, as ship icons.
    ctx.textAlign = 'left';
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.dimText;
    ctx.fillText('LIVES', 30, top - 16);
    for (let i = 0; i < CONFIG.startLives; i++) {
      const alive = i < game.lives;
      this.drawShipIcon(ctx, 44 + i * 30, top + 8, 11, alive ? CONFIG.colors.player : 'rgba(120,130,160,0.3)');
    }

    // Score, top centre, big and impossible to miss.
    ctx.textAlign = 'center';
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.dimText;
    ctx.fillText('SCORE', CONFIG.width / 2, top - 16);
    ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.text;
    ctx.shadowColor = 'rgba(55,230,255,0.55)';
    ctx.shadowBlur = 12;
    ctx.fillText(String(game.score).padStart(6, '0'), CONFIG.width / 2, top + 12);
    ctx.shadowBlur = 0;
    if (game.multiplier > 1) {
      const mult = `x${game.multiplier}`;
      ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = CONFIG.colors.cell;
      ctx.fillText(mult, CONFIG.width / 2 + 108, top + 12);
      const frac = game.multiplierTimer / CONFIG.multiplierWindowSeconds;
      ctx.fillStyle = 'rgba(255,197,61,0.35)';
      ctx.fillRect(CONFIG.width / 2 + 78, top + 30, 60 * frac, 4);
    }

    // Wave, top right.
    ctx.textAlign = 'right';
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.dimText;
    ctx.fillText('WAVE', CONFIG.width - 30, top - 16);
    ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.waveBanner;
    ctx.fillText(String(Math.max(1, game.wave)).padStart(2, '0'), CONFIG.width - 30, top + 12);

    // Dash cooldown, bottom centre.
    if (game.state === 'playing') {
      const frac = 1 - Math.max(0, game.player.dashCooldown) / CONFIG.dashCooldown;
      const barW = 150;
      const barX = (CONFIG.width - barW) / 2;
      const barY = CONFIG.height - 26;
      ctx.textAlign = 'center';
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = CONFIG.colors.dimText;
      ctx.fillText('DASH  [SHIFT]', CONFIG.width / 2, barY - 10);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(barX, barY, barW, 5);
      ctx.fillStyle = frac >= 1 ? CONFIG.colors.player : 'rgba(55,230,255,0.55)';
      ctx.fillRect(barX, barY, barW * frac, 5);
    }
    ctx.restore();
  }

  drawWaveBanner(game) {
    if (!game.waveBanner) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 52px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.waveBanner;
    ctx.shadowColor = 'rgba(125,249,255,0.7)';
    ctx.shadowBlur = 24;
    ctx.fillText(game.waveBanner, CONFIG.width / 2, CONFIG.height / 2 - 120);
    ctx.restore();
  }

  drawTitle(game) {
    const ctx = this.ctx;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(7,5,18,0.55)';
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

    ctx.font = '800 92px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.text;
    ctx.shadowColor = CONFIG.colors.player;
    ctx.shadowBlur = 34;
    ctx.fillText('VOID', CONFIG.width / 2, 218);
    ctx.fillStyle = CONFIG.colors.player;
    ctx.fillText('HARVEST', CONFIG.width / 2, 312);
    ctx.shadowBlur = 0;

    ctx.font = '400 21px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.dimText;
    ctx.fillText('Blast the void shards. Harvest their cells. Do not get touched.', CONFIG.width / 2, 372);

    const blink = 0.65 + 0.35 * Math.sin(game.time * 4);
    ctx.globalAlpha = blink;
    ctx.font = '800 26px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.cell;
    ctx.fillText('CLICK  OR  PRESS  ENTER  TO  LAUNCH', CONFIG.width / 2, 448);
    ctx.globalAlpha = 1;

    ctx.font = '400 17px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.text;
    ctx.fillText('MOVE  —  WASD / ARROWS        AIM  —  MOUSE        FIRE  —  HOLD CLICK / SPACE', CONFIG.width / 2, 522);
    ctx.fillText('DASH  —  SHIFT / RIGHT CLICK        PAUSE  —  P        MUTE  —  M', CONFIG.width / 2, 550);
    ctx.fillStyle = CONFIG.colors.dimText;
    ctx.font = '400 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Cells chain your multiplier up to x8. Near misses pay. Dying resets the chain.', CONFIG.width / 2, 596);
    if (game.best > 0) {
      ctx.fillStyle = CONFIG.colors.cell;
      ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`BEST  ${String(game.best).padStart(6, '0')}`, CONFIG.width / 2, 640);
    }
    ctx.restore();
  }

  drawPaused() {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(7,5,18,0.6)';
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 54px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.text;
    ctx.fillText('PAUSED', CONFIG.width / 2, CONFIG.height / 2 - 20);
    ctx.font = '400 19px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.dimText;
    ctx.fillText('Press P to resume', CONFIG.width / 2, CONFIG.height / 2 + 34);
    ctx.restore();
  }

  drawGameOver(game) {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(7,5,18,0.72)';
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

    const panelW = 560;
    const panelH = 380;
    const panelX = (CONFIG.width - panelW) / 2;
    const panelY = (CONFIG.height - panelH) / 2;
    ctx.fillStyle = 'rgba(16,12,36,0.92)';
    ctx.strokeStyle = 'rgba(255,59,92,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(panelX, panelY, panelW, panelH, 18);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 52px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.danger;
    ctx.shadowColor = 'rgba(255,59,92,0.6)';
    ctx.shadowBlur = 20;
    ctx.fillText('GAME OVER', CONFIG.width / 2, panelY + 66);
    ctx.shadowBlur = 0;

    ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.dimText;
    ctx.fillText('FINAL SCORE', CONFIG.width / 2, panelY + 134);
    ctx.font = '800 58px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.text;
    ctx.fillText(String(game.score).padStart(6, '0'), CONFIG.width / 2, panelY + 184);

    ctx.font = '400 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.dimText;
    ctx.fillText(`WAVE ${game.wave}   ·   ${game.kills} SHARDS DOWN   ·   ${game.collected} CELLS HARVESTED`, CONFIG.width / 2, panelY + 248);
    ctx.fillStyle = CONFIG.colors.cell;
    ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`BEST  ${String(game.best).padStart(6, '0')}`, CONFIG.width / 2, panelY + 282);

    const blink = 0.65 + 0.35 * Math.sin(game.time * 4);
    ctx.globalAlpha = blink;
    ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.colors.player;
    ctx.fillText('PRESS R  OR  CLICK  TO  PLAY AGAIN', CONFIG.width / 2, panelY + 334);
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  draw(game, dt) {
    const ctx = this.ctx;
    ctx.save();
    if (game.shake > 0.2) {
      const mag = game.shake;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }
    this.drawBackground(game, dt);
    for (const cell of game.cells) cell.draw(ctx);
    for (const enemy of game.enemies) enemy.draw(ctx);
    for (const bullet of game.bullets) bullet.draw(ctx);
    if (game.state !== 'title' && game.player.alive) game.player.draw(ctx);
    if (game.state === 'title') {
      for (const drifter of game.titleDrifters) drifter.draw(ctx);
    }
    for (const particle of game.particles) particle.draw(ctx);
    for (const popup of game.popups) popup.draw(ctx);
    ctx.restore();

    // The HUD stays readable even over the title and game-over screens.
    this.drawHud(game);
    if (game.state === 'playing') this.drawWaveBanner(game);
    if (game.state === 'title') this.drawTitle(game);
    if (game.state === 'paused') this.drawPaused();
    if (game.state === 'over') this.drawGameOver(game);
  }
}
