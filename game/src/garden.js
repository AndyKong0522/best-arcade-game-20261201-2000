import { FIELD, TAU } from './config.js';
import { createRandom } from './random.js';

const pigments = {
  pink: ['#a52390', '#f667bb', '#ffd29a'],
  iris: ['#4c3494', '#9770ff', '#d2bbff'],
  mint: ['#226a7d', '#6edfc9', '#d4fff0'],
};

const starRandom = createRandom(0xdefe17);
const stars = Array.from({ length: 92 }, () => ({
  x: starRandom() * FIELD.width,
  y: starRandom() * FIELD.height,
  size: 1 + starRandom() * 1.5,
  depth: 0.4 + starRandom() * 0.6,
  phase: starRandom() * TAU,
}));

const cross = (ctx, x, y, arm) => {
  ctx.beginPath();
  ctx.moveTo(x - arm, y);
  ctx.lineTo(x + arm, y);
  ctx.moveTo(x, y - arm);
  ctx.lineTo(x, y + arm);
  ctx.stroke();
};

const glow = (ctx, x, y, radius, color) => {
  const halo = ctx.createRadialGradient(x, y, 0, x, y, radius);
  halo.addColorStop(0, color);
  halo.addColorStop(1, `${color.slice(0, 7)}00`);
  ctx.fillStyle = halo;
  ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
};

const ellipse = (ctx, x, y, width, height, angle) => {
  ctx.beginPath();
  ctx.ellipse(x, y, width, height, angle, 0, TAU);
};

const petal = (ctx, length, [deep, middle, pale], inner) => {
  const tint = ctx.createLinearGradient(0, 0, length, 0);
  tint.addColorStop(0, `${middle}24`);
  tint.addColorStop(0.54, `${middle}64`);
  tint.addColorStop(1, `${deep}d0`);
  ctx.beginPath();
  ctx.moveTo(5, 0);
  ctx.bezierCurveTo(28, -12, length - 28, -30, length, -1);
  ctx.bezierCurveTo(length - 19, 21, 30, 20, 5, 0);
  ctx.closePath();
  ctx.fillStyle = tint;
  ctx.fill();
  ctx.lineWidth = inner ? 1 : 0.85;
  ctx.strokeStyle = `${inner ? pale : deep}ab`;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.quadraticCurveTo(length * 0.64, -8, length - 4, 0);
  ctx.strokeStyle = `${pale}77`;
  ctx.lineWidth = 0.65;
  ctx.stroke();

  ctx.beginPath();
  for (let vein = 0; vein < 3; vein += 1) {
    const stem = 32 + vein * (length - 34) / 4;
    ctx.moveTo(stem, -3);
    ctx.quadraticCurveTo(stem + 9, -8, stem + 12, -14);
  }
  ctx.strokeStyle = `${deep}65`;
  ctx.stroke();
};

const flower = (ctx, x, y, size, rotation, count, color) => {
  const palette = pigments[color];
  const [deep, , pale] = palette;
  const increment = TAU / count;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(size / 100, size / 100);
  for (const [length, phase] of [[104, 0], [66, increment / 2]]) {
    for (let index = 0; index < count; index += 1) {
      ctx.save();
      ctx.rotate(phase + increment * index);
      petal(ctx, length, palette, phase !== 0);
      ctx.restore();
    }
  }
  ellipse(ctx, 0, 0, 23, 23, 0);
  ctx.fillStyle = '#170b32';
  ctx.fill();
  ctx.strokeStyle = deep;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  for (let index = 0; index < 39; index += 1) {
    const rotation = index * 2.39996;
    const distance = Math.sqrt(index / 39) * 18;
    const radius = index % 4 === 0 ? 1.8 : 1.1;
    ellipse(ctx, Math.cos(rotation) * distance, Math.sin(rotation) * distance, radius, radius, 0);
    ctx.fillStyle = index % 3 === 0 ? deep : pale;
    ctx.fill();
  }
  ctx.restore();
};

const drawStars = (ctx, time) => {
  ctx.save();
  ctx.lineWidth = 0.65;
  ctx.strokeStyle = '#d4baff';
  for (const { x, y, size, depth, phase } of stars) {
    const px = (x + time * depth * 2.1) % FIELD.width;
    const py = (y + time * depth * 0.41) % FIELD.height;
    ctx.globalAlpha = depth * (0.46 + Math.sin(time * 1.5 + phase) * 0.19);
    ctx.fillStyle = depth > 0.94 ? '#ffd6f7' : '#9faaf5';
    ctx.fillRect(px - size / 2, py - size / 2, size, size);
    if (size > 1.65) cross(ctx, px, py, size * 2.5);
  }
  ctx.restore();
};

const arenaGrid = (ctx) => {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(20, 108, 1240, 588, 24);
  ctx.clip();
  ctx.translate(640, 406);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#baa0ff18';
  for (let radius = 104; radius <= 920; radius += 52) {
    ellipse(ctx, 0, 0, radius, radius * 0.62, -0.13);
    ctx.stroke();
  }
  ctx.beginPath();
  for (let spoke = 0; spoke < 24; spoke += 1) {
    const angle = TAU * spoke / 24;
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    ctx.moveTo(46 * x, 36 * y);
    ctx.lineTo(770 * x, 610 * y);
  }
  ctx.stroke();
  ctx.strokeStyle = '#c29bff32';
  for (let x = -576; x <= 576; x += 72) {
    for (let y = -252; y <= 252; y += 72) cross(ctx, x, y, 2.4);
  }
  ctx.restore();
};

const drawGarden = (ctx, time) => {
  ctx.fillStyle = '#0b0618';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  glow(ctx, 1080, 170, 690, '#4e1b665e');
  glow(ctx, 125, 675, 650, '#4c166663');
  glow(ctx, 712, 460, 460, '#25315d60');
  glow(ctx, 1240, 720, 410, '#55225765');
  drawStars(ctx, time);
  arenaGrid(ctx);
  ctx.save();
  ctx.globalAlpha = 0.32;
  flower(ctx, 63, 682, 102, -0.15 + time * 0.027, 8, 'pink');
  flower(ctx, 195, 699, 56, 0.18 - time * 0.035, 7, 'iris');
  flower(ctx, 1195, 166, 82, time * 0.03, 8, 'iris');
  flower(ctx, 1246, 235, 42, -time * 0.046, 6, 'mint');
  flower(ctx, 103, 141, 39, time * 0.045, 7, 'iris');
  flower(ctx, 1202, 693, 76, -time * 0.024, 7, 'pink');
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(20.5, 108.5, 1240, 588, 24);
  ctx.strokeStyle = '#a681d75c';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = '#cda9f3a5';
  for (const x of [44, 1236]) {
    for (const y of [108, 696]) cross(ctx, x, y, 6);
  }
};

const drawSpecimen = (ctx, x, y, time, scale = 1) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  glow(ctx, 0, 0, 280, '#b93aa96f');
  glow(ctx, 42, 31, 211, '#ff565845');
  ctx.lineWidth = 1;
  for (let index = 0; index < 5; index += 1) {
    ctx.setLineDash(index % 2 ? [3, 6] : []);
    ctx.strokeStyle = index === 3 ? '#f6b1dd97' : '#e4a4e84f';
    ellipse(ctx, 0, 0, 133 + index * 23, 112 + index * 16, -0.32);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.strokeStyle = '#f4c2df98';
  for (let index = 0; index < 11; index += 1) {
    const angle = index * TAU / 11 - time * 0.042;
    cross(ctx, Math.cos(angle) * 231, Math.sin(angle) * 192, index % 3 === 0 ? 8 : 3);
  }
  flower(ctx, 0, 0, 169, -0.39 + time * 0.045, 11, 'pink');
  flower(ctx, 133, 110, 49, 0.5 - time * 0.06, 7, 'iris');
  flower(ctx, -140, 103, 30, time * 0.06, 6, 'mint');
  ctx.restore();
};

export { cross, glow, drawGarden, drawSpecimen };
