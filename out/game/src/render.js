import { FIELD, LIVES } from './config.js';
import { cross, drawGarden, drawSpecimen, glow } from './garden.js';
import { drawActors, drawShip } from './sprites.js';

const cream = '#fff2e7';
const backdrop = '#0b0618';
const rose = '#ff94bd';
const mint = '#92ffde';
const lavender = '#c4acd9';
const digits = 'monospace';
const scoreText = (score) => String(score).padStart(6, '0');
const waveText = (wave) => String(wave).padStart(2, '0');

const textAt = (ctx, content, x, y, size, color, align = 'left', weight = 600, tracking = 0, family = 'system-ui') => {
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.letterSpacing = `${tracking}px`;
  ctx.fillText(content, x, y);
  ctx.letterSpacing = '0px';
};

const rule = (ctx, x1, y1, x2, y2, tint, width = 1) => {
  ctx.strokeStyle = tint;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
};

const panel = (ctx, x, y, width, height, fill, outline, radius = 14) => {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = outline;
  ctx.stroke();
};

const heart = (ctx, x, y, full) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, 11);
  ctx.bezierCurveTo(-5, 6, -13, 0, -13, -5);
  ctx.bezierCurveTo(-13, -13, -4, -15, 0, -8);
  ctx.bezierCurveTo(4, -15, 13, -13, 13, -5);
  ctx.bezierCurveTo(13, 0, 5, 6, 0, 11);
  ctx.closePath();
  ctx.fillStyle = full ? '#ff80ae' : '#33213f';
  ctx.strokeStyle = full ? '#ffd0de' : '#73566f';
  ctx.lineWidth = 1;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
};

const hud = (ctx, state, muted) => {
  panel(ctx, 20, 14, 1240, 84, '#120c23ed', '#845baf82', 18);
  for (const x of [219, 1060]) rule(ctx, x, 29, x, 82, '#8b679a65');
  textAt(ctx, 'LIVES', 41, 41, 14, lavender, 'left', 750, 3);
  for (let slot = 0; slot < LIVES; slot += 1) heart(ctx, 54 + slot * 40, 68, slot < state.lives);
  textAt(ctx, 'WAVE', 1238, 41, 14, lavender, 'right', 750, 3);
  textAt(ctx, waveText(state.wave), 1238, 78, 37, cream, 'right', 850, 2, digits);
  textAt(ctx, 'SCORE', 640, 35, 14, lavender, 'center', 750, 3);
  textAt(ctx, scoreText(state.score), 640, 67, 37, cream, 'center', 850, 4, digits);
  textAt(ctx, `×${state.multiplier} COMBO`, 623, 88, 15, mint, 'right', 800, 1.1);
  textAt(ctx, '◆', 651, 86, 9, rose, 'left', 800);
  textAt(ctx, `${state.bombs} BOMBS`, 667, 88, 15, rose, 'left', 800, 1.1);
  const power = [];
  if (state.player.spread > 0) power.push(`SPREAD ${Math.ceil(state.player.spread)}s`);
  if (state.player.rapid > 0) power.push(`RAPID ${Math.ceil(state.player.rapid)}s`);
  if (state.player.shield) power.push('SHIELD');
  if (power.length) textAt(ctx, power.join('  /  '), 246, 67, 14, mint, 'left', 750, 0.8);
  if (muted) textAt(ctx, 'MUTED', 1040, 67, 14, lavender, 'right', 750, 1.5);
};

const button = (ctx, caption, hint, x, y, width, fill) => {
  panel(ctx, x, y, width, 52, fill, '#ffeeeeab', 8);
  textAt(ctx, caption, x + 18, y + 33, 17, '#171021', 'left', 900, 1.1);
  textAt(ctx, hint, x + width - 14, y + 33, 14, '#322139', 'right', 750, 0.6);
};

const bindings = [
  ['WASD / ARROWS', 'MOVE'],
  ['MOUSE', 'AIM'],
  ['LEFT CLICK / SPACE', 'SHOOT'],
  ['RIGHT CLICK / E', 'BOMB'],
];

const titleScreen = (ctx, time, best) => {
  const shade = ctx.createLinearGradient(0, 0, 990, 0);
  shade.addColorStop(0, '#10071cec');
  shade.addColorStop(0.5, '#110820b8');
  shade.addColorStop(1, '#160d2900');
  ctx.fillStyle = shade;
  ctx.fillRect(21, 109, 1238, 586);
  drawSpecimen(ctx, 932, 376, time);
  drawShip(ctx, 784, 494 + Math.sin(time * 2) * 7, -0.63, time, 1.32, true);
  textAt(ctx, 'DEFEND THE STAR-GARDEN', 68, 174, 15, mint, 'left', 800, 4);
  rule(ctx, 68, 188, 568, 188, '#a57ac279');
  textAt(ctx, 'NEON', 60, 292, 133, cream, 'left', 900, -5);
  const bloom = ctx.createLinearGradient(0, 295, 0, 395);
  bloom.addColorStop(0, '#ffe5ed');
  bloom.addColorStop(0.56, '#ff9ec4');
  bloom.addColorStop(1, '#fa76a3');
  textAt(ctx, 'BLOOM', 60, 395, 130, bloom, 'left', 900, -7);
  button(ctx, 'START GAME', 'ENTER', 69, 424, 252, mint);
  textAt(ctx, `BEST  ${scoreText(best)}`, 341, 456, 17, cream, 'left', 800, 0.8, digits);
  rule(ctx, 68, 506, 568, 506, '#a57ac279');
  bindings.forEach(([keys, action], index) => {
    const row = 537 + 29 * index;
    textAt(ctx, keys, 69, row, 15, cream, 'left', 850, 0.35);
    textAt(ctx, action, 284, row, 15, lavender, 'left', 650, 1);
  });
  textAt(ctx, 'P  PAUSE    M  MUTE', 69, 657, 14, lavender, 'left', 700, 1.25);
};

const interlude = (ctx, state) => {
  if (state.clearTime > 0) {
    panel(ctx, 403, 345, 474, 94, '#180f2bec', '#8fffda9a');
    textAt(ctx, `WAVE ${state.wave} CLEARED`, 640, 392, 31, mint, 'center', 900, 1);
    textAt(ctx, `+${state.wave * 200} WAVE BONUS`, 640, 419, 15, cream, 'center', 750, 2);
  }
  const boss = state.enemies.find((enemy) => enemy.kind === 'boss' && !enemy.dead);
  if (boss) {
    panel(ctx, 433, 115, 414, 47, '#1b0d24ee', '#ff779c87');
    textAt(ctx, 'BLOOM-EATER', 640, 137, 15, '#ffd3d9', 'center', 850, 3);
    ctx.fillStyle = '#44203d';
    ctx.fillRect(450, 147, 380, 6);
    ctx.fillStyle = '#ff7ea5';
    ctx.fillRect(450, 147, 380 * boss.hp / boss.maxHp, 6);
  }
};

const overlay = (ctx, state, screen, best) => {
  ctx.fillStyle = '#090512b5';
  ctx.fillRect(0, 101, FIELD.width, FIELD.height - 101);
  if (screen === 'paused') {
    panel(ctx, 394, 286, 492, 208, '#170e2bed', '#ab8cdda8');
    textAt(ctx, 'PAUSED', 640, 372, 64, cream, 'center', 900);
    textAt(ctx, 'Press P to resume', 640, 435, 21, mint, 'center', 700);
    return;
  }
  drawSpecimen(ctx, 185, 432, state.time, 0.57);
  drawSpecimen(ctx, 1095, 432, state.time + 1, 0.57);
  panel(ctx, 329, 173, 622, 449, '#1b1029f5', '#e693c3b9', 22);
  glow(ctx, 640, 279, 166, '#b247793a');
  ctx.strokeStyle = '#ffaae39c';
  cross(ctx, 361, 205, 8);
  cross(ctx, 919, 205, 8);
  textAt(ctx, 'GAME OVER', 640, 308, 76, cream, 'center', 900, -2);
  rule(ctx, 414, 333, 866, 333, '#b284b87f');
  textAt(ctx, 'FINAL SCORE', 640, 371, 15, rose, 'center', 850, 4);
  textAt(ctx, scoreText(state.score), 640, 450, 80, cream, 'center', 850, 4, digits);
  textAt(ctx, `BEST  ${scoreText(best)}   /   WAVE ${waveText(state.wave)}`, 640, 491, 17, lavender, 'center', 800, 0.7, digits);
  button(ctx, 'Press Enter to play again', 'OR R', 443, 530, 394, rose);
};

const createRenderer = (canvas) => {
  const ctx = canvas.getContext('2d', { alpha: false });
  const garden = document.createElement('canvas');
  garden.width = FIELD.width;
  garden.height = FIELD.height;
  const gardenCtx = garden.getContext('2d', { alpha: false });
  let gardenTick = -1;

  const fit = () => {
    const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(canvas.clientWidth * pixelRatio));
    const height = Math.max(1, Math.round(canvas.clientHeight * pixelRatio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const scale = Math.min(width / FIELD.width, height / FIELD.height);
    return { scale, x: (width - FIELD.width * scale) / 2, y: (height - FIELD.height * scale) / 2 };
  };

  const draw = (state, screen, best, muted = false) => {
    const view = fit();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, FIELD.width, FIELD.height);
    ctx.clip();

    const tick = Math.floor(state.time * 12);
    if (tick !== gardenTick) {
      drawGarden(gardenCtx, state.time);
      gardenTick = tick;
    }
    ctx.drawImage(garden, 0, 0);
    if (screen === 'title') {
      titleScreen(ctx, state.time, best);
    } else {
      ctx.save();
      if (screen === 'play' && state.shake > 0) {
        ctx.translate(Math.sin(state.time * 149) * state.shake, Math.cos(state.time * 116) * state.shake * 0.57);
      }
      drawActors(ctx, state);
      ctx.restore();
      if (screen === 'play') {
        if (state.flash > 0) {
          ctx.fillStyle = `rgba(255, 164, 215, ${state.flash * 0.24})`;
          ctx.fillRect(0, 106, FIELD.width, FIELD.height - 106);
        }
        interlude(ctx, state);
      } else {
        overlay(ctx, state, screen, best);
      }
    }
    hud(ctx, state, muted);
    ctx.restore();
  };

  return { draw };
};

export { createRenderer };
