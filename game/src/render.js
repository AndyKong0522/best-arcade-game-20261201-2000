import { FIELD, LIVES, TAU } from './config.js';
import { cross, drawGarden, drawSpecimen, glow } from './garden.js';
import { drawActors, drawShip } from './sprites.js';

const cream = '#fff2e7';
const rose = '#ff94bd';
const mint = '#92ffde';
const muted = '#c4acd9';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const view = { scale: 1, x: 0, y: 0 };
  const garden = document.createElement('canvas');
  garden.width = FIELD.width;
  garden.height = FIELD.height;
  const gardenContext = garden.getContext('2d', { alpha: false });
  let gardenTick = -1;

  function resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'left', weight = 600, spacing = 0, family = 'system-ui') {
    ctx.font = weight + ' ' + size + 'px ' + family;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.letterSpacing = spacing + 'px';
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
    ctx.letterSpacing = '0px';
  }

  function line(x1, y1, x2, y2, color, width = 1) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function panel(x, y, w, h, fill, stroke, corner = 14) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, corner);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function heart(x, y, full) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, 11);
    ctx.bezierCurveTo(-4, 6, -13, 1, -13, -5);
    ctx.bezierCurveTo(-13, -13, -4, -15, 0, -8);
    ctx.bezierCurveTo(4, -15, 13, -13, 13, -5);
    ctx.bezierCurveTo(13, 1, 4, 6, 0, 11);
    ctx.fillStyle = full ? '#ff80ae' : '#33213f';
    ctx.fill();
    ctx.strokeStyle = full ? '#ffd0de' : '#73566f';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  const scoreText = score => String(score).padStart(6, '0');
  const waveText = wave => String(wave).padStart(2, '0');

  function drawHud(state, mutedAudio) {
    panel(20, 14, 1240, 84, '#120c23ed', '#845baf82', 18);
    line(219, 29, 219, 82, '#8b679a65');
    line(1060, 29, 1060, 82, '#8b679a65');
    text('LIVES', 41, 41, 14, muted, 'left', 750, 3);
    for (let i = 0; i < LIVES; i++) heart(54 + i * 40, 68, i < state.lives);
    text('WAVE', 1238, 41, 14, muted, 'right', 750, 3);
    text(waveText(state.wave), 1238, 78, 37, cream, 'right', 850, 2, 'monospace');
    text('SCORE', 640, 35, 14, muted, 'center', 750, 4);
    text(scoreText(state.score), 640, 67, 37, cream, 'center', 850, 4, 'monospace');
    text('×' + state.multiplier + ' COMBO', 623, 88, 15, mint, 'right', 800, 1.1);
    text('◆ ' + state.bombs + ' BOMBS', 651, 88, 15, rose, 'left', 800, 1.1);

    const power = [];
    if (state.player.spread > 0) power.push('SPREAD ' + Math.ceil(state.player.spread));
    if (state.player.rapid > 0) power.push('RAPID ' + Math.ceil(state.player.rapid));
    if (state.player.shield) power.push('SHIELD');
    if (power.length) text(power.join('  /  '), 246, 67, 14, mint, 'left', 750, .8);
    if (mutedAudio) text('MUTED', 1040, 67, 14, muted, 'right', 750, 1.5);
  }

  function button(label, x, y, w, color, key) {
    panel(x, y, w, 52, color, '#ffffff80', 8);
    text(label, x + 18, y + 33, 17, '#171021', 'left', 900, 1.1);
    text(key, x + w - 14, y + 33, 14, '#322139', 'right', 750, .6);
  }

  function drawTitle(state, best) {
    const time = state.time;
    const wash = ctx.createLinearGradient(0, 0, 990, 0);
    wash.addColorStop(0, '#10071cec');
    wash.addColorStop(.50, '#110820b8');
    wash.addColorStop(1, '#160d2900');
    ctx.fillStyle = wash;
    ctx.fillRect(21, 109, 1238, 586);
    drawSpecimen(ctx, time, 932, 376);
    drawShip(ctx, 784, 494 + Math.sin(time * 2) * 7, -.63, time, 1.32, true);
    text('DEFEND THE STAR-GARDEN', 68, 174, 15, mint, 'left', 800, 4);
    line(68, 188, 568, 188, '#a57ac279');
    const titleColor = ctx.createLinearGradient(0, 294, 0, 403);
    titleColor.addColorStop(0, '#ffe5ed');
    titleColor.addColorStop(.56, '#ff9ec4');
    titleColor.addColorStop(1, '#fa76a3');
    text('NEON', 60, 292, 133, cream, 'left', 900, -5, 'system-ui');
    text('BLOOM', 60, 395, 130, titleColor, 'left', 900, -7, 'system-ui');
    button('START GAME', 69, 424, 252, mint, 'ENTER');
    text('BEST  ' + scoreText(best), 341, 456, 17, cream, 'left', 800, .8, 'monospace');

    line(68, 506, 568, 506, '#a57ac279');
    text('WASD / ARROWS', 69, 537, 15, cream, 'left', 850, .55);
    text('MOVE', 284, 537, 15, muted, 'left', 650, 1.5);
    text('MOUSE', 69, 566, 15, cream, 'left', 850, .55);
    text('AIM', 284, 566, 15, muted, 'left', 650, 1.5);
    text('LEFT CLICK / SPACE', 69, 595, 15, cream, 'left', 850, .55);
    text('SHOOT', 284, 595, 15, muted, 'left', 650, 1.5);
    text('RIGHT CLICK / E', 69, 624, 15, cream, 'left', 850, .55);
    text('BOMB', 284, 624, 15, muted, 'left', 650, 1.5);
    text('P  PAUSE     M  MUTE', 69, 657, 14, muted, 'left', 700, 1.25);
  }

  function drawInterlude(state) {
    if (state.clearTime > 0) {
      panel(403, 345, 474, 94, '#180f2bec', '#8fffda9a');
      text('WAVE ' + waveText(state.wave) + ' CLEARED', 640, 392, 31, mint, 'center', 900, 1);
      text('+' + state.wave * 200 + ' WAVE BONUS', 640, 419, 15, cream, 'center', 750, 2);
    }
    const boss = state.enemies.find(enemy => enemy.kind === 'boss');
    if (boss) {
      panel(433, 115, 414, 47, '#1b0d24ee', '#ff779c87', 9);
      text('BLOOM-EATER', 640, 137, 15, '#ffd3d9', 'center', 850, 3);
      ctx.fillStyle = '#44203d';
      ctx.fillRect(450, 147, 380, 6);
      ctx.fillStyle = '#ff7ea5';
      ctx.fillRect(450, 147, 380 * boss.hp / boss.maxHp, 6);
    }
  }

  function drawOverlay(state, screen, best) {
    ctx.fillStyle = '#090512b5';
    ctx.fillRect(0, 101, 1280, 619);
    if (screen === 'paused') {
      panel(394, 286, 492, 208, '#170e2bed', '#ab8cdda8');
      text('PAUSED', 640, 372, 64, cream, 'center', 900);
      text('Press P to resume', 640, 435, 21, mint, 'center', 700);
      return;
    }
    drawSpecimen(ctx, state.time, 185, 432, .57);
    drawSpecimen(ctx, state.time + 1, 1095, 432, .57);
    panel(329, 173, 622, 449, '#1b1029f5', '#e693c3b9', 22);
    glow(ctx, 640, 279, 166, '#b247793a');
    ctx.strokeStyle = '#ffaae39c';
    ctx.lineWidth = 1;
    cross(ctx, 361, 205, 8);
    cross(ctx, 919, 205, 8);
    text('GAME OVER', 640, 308, 76, cream, 'center', 900, -2);
    line(414, 333, 866, 333, '#b284b87f');
    text('FINAL SCORE', 640, 371, 15, rose, 'center', 850, 4);
    text(scoreText(state.score), 640, 450, 80, cream, 'center', 850, 4, 'monospace');
    text('BEST  ' + scoreText(best) + '   /   WAVE ' + waveText(state.wave), 640, 491, 17, muted, 'center', 800, .7, 'monospace');
    button('Press Enter to play again', 443, 530, 394, rose, 'OR R');
  }

  function draw(state, screen, best, mutedAudio = false) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b0618';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, FIELD.width, FIELD.height);
    ctx.clip();
    const tick = Math.floor(state.time * 12);
    if (tick !== gardenTick) {
      drawGarden(gardenContext, state.time);
      gardenTick = tick;
    }
    ctx.drawImage(garden, 0, 0);
    if (screen !== 'title') {
      ctx.save();
      if (state.shake && screen === 'play') {
        ctx.translate(Math.sin(state.time * 149) * state.shake, Math.cos(state.time * 116) * state.shake * .57);
      }
      drawActors(ctx, state, screen !== 'over', screen === 'play', text);
      ctx.restore();
      if (state.flash && screen === 'play') {
        ctx.fillStyle = 'rgba(255,164,215,' + state.flash * .24 + ')';
        ctx.fillRect(0, 106, FIELD.width, FIELD.height - 106);
      }
      if (screen === 'play') drawInterlude(state);
    }
    if (screen === 'title') drawTitle(state, best);
    if (screen === 'paused' || screen === 'over') drawOverlay(state, screen, best);
    drawHud(state, mutedAudio);
    ctx.restore();
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
