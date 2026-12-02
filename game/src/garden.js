import { FIELD, TAU } from './config.js';
import { createRandom } from './random.js';

const random = createRandom(80513);
const stars = Array.from({ length: 235 }, () => ({
  x: random() * FIELD.width, y: random() * FIELD.height,
  depth: .3 + random(), size: .45 + random() ** 4 * 1.7, phase: random() * TAU
}));

function ellipse(ctx, x, y, rx, ry, rotation = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, TAU);
}

export function glow(ctx, x, y, radius, color) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, color.slice(0, 7) + '00');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

export function cross(ctx, x, y, size) {
  ctx.beginPath();
  ctx.moveTo(x - size, y);
  ctx.lineTo(x + size, y);
  ctx.moveTo(x, y - size);
  ctx.lineTo(x, y + size);
  ctx.stroke();
}

export function flower(ctx, x, y, radius, rotation, palette, petals = 9) {
  const [soft, rim, light] = palette;
  glow(ctx, x, y, radius * 1.65, soft + '48');
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(radius / 100, radius / 100);
  for (let layer = 0; layer < 2; layer++) {
    ctx.rotate(layer * Math.PI / petals);
    const length = layer ? 66 : 104;
    for (let i = 0; i < petals; i++) {
      ctx.rotate(TAU / petals);
      const fill = ctx.createLinearGradient(0, 0, length, 0);
      fill.addColorStop(0, soft + '24');
      fill.addColorStop(.54, soft + '64');
      fill.addColorStop(1, rim + 'd0');
      ctx.beginPath();
      ctx.moveTo(5, 0);
      ctx.bezierCurveTo(28, -12, length - 28, -30, length, -1);
      ctx.bezierCurveTo(length - 19, 21, 30, 20, 5, 0);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = layer ? 1 : .85;
      ctx.strokeStyle = (layer ? light : rim) + 'ab';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.quadraticCurveTo(length * .64, -8, length - 4, 0);
      ctx.strokeStyle = light + '77';
      ctx.lineWidth = .65;
      ctx.stroke();
      for (let vein = 0; vein < 3; vein++) {
        const stem = 32 + vein * (length - 34) / 4;
        ctx.beginPath();
        ctx.moveTo(stem, -3);
        ctx.quadraticCurveTo(stem + 9, -8, stem + 12, -14);
        ctx.strokeStyle = rim + '65';
        ctx.stroke();
      }
    }
  }
  ctx.fillStyle = '#170b32';
  ellipse(ctx, 0, 0, 23, 23);
  ctx.fill();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  for (let i = 0; i < 39; i++) {
    const a = i * 2.39996;
    const r = Math.sqrt(i / 39) * 18;
    ctx.fillStyle = i % 3 ? light : rim;
    ellipse(ctx, Math.cos(a) * r, Math.sin(a) * r, i % 4 ? 1.1 : 1.8, i % 4 ? 1.1 : 1.8);
    ctx.fill();
  }
  ctx.restore();
}

const pink = ['#a52390', '#f667bb', '#ffd29a'];
const iris = ['#4c3494', '#9770ff', '#d2bbff'];
const mint = ['#226a7d', '#6edfc9', '#d4fff0'];

export function drawGarden(ctx, time) {
  ctx.fillStyle = '#0b0618';
  ctx.fillRect(0, 0, 1280, 720);
  glow(ctx, 1080, 170, 690, '#4e1b665e');
  glow(ctx, 125, 675, 650, '#4c166663');
  glow(ctx, 712, 460, 460, '#25315d60');
  glow(ctx, 1240, 720, 410, '#55225765');

  for (const star of stars) {
    const x = (star.x + time * star.depth * 2.1) % FIELD.width;
    const y = (star.y + time * star.depth * .41) % FIELD.height;
    ctx.globalAlpha = (.46 + Math.sin(time * 1.5 + star.phase) * .19) * star.depth;
    ctx.fillStyle = star.depth > .94 ? '#ffd6f7' : '#9faaf5';
    ctx.fillRect(x, y, star.size, star.size);
    if (star.size > 1.65) {
      ctx.strokeStyle = '#d4baff';
      ctx.lineWidth = .65;
      cross(ctx, x + .5, y + .5, star.size * 2.5);
    }
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(20, 108, 1240, 588, 24);
  ctx.clip();
  ctx.translate(640, 406);
  ctx.strokeStyle = '#baa0ff18';
  ctx.lineWidth = 1;
  for (let r = 104; r < 920; r += 52) {
    ellipse(ctx, 0, 0, r, r * .62, -.13);
    ctx.stroke();
  }
  for (let angle = 0; angle < TAU - .01; angle += TAU / 24) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 46, Math.sin(angle) * 36);
    ctx.lineTo(Math.cos(angle) * 770, Math.sin(angle) * 610);
    ctx.stroke();
  }
  ctx.strokeStyle = '#c29bff32';
  for (let x = -576; x <= 576; x += 72) {
    for (let y = -252; y <= 252; y += 72) cross(ctx, x, y, 2.4);
  }
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = .32;
  flower(ctx, 63, 682, 102, -.15 + time * .027, pink, 8);
  flower(ctx, 195, 699, 56, .18 - time * .035, iris, 7);
  flower(ctx, 1195, 166, 82, time * .03, iris);
  flower(ctx, 1246, 235, 42, time * -.046, mint, 6);
  flower(ctx, 103, 141, 39, time * .045, iris, 7);
  flower(ctx, 1202, 693, 76, time * -.024, pink, 7);
  ctx.restore();

  ctx.strokeStyle = '#a681d75c';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(20.5, 108.5, 1239, 587, 24);
  ctx.stroke();
  ctx.strokeStyle = '#cda9f3a5';
  for (const x of [44, 1236]) {
    for (const y of [108, 696]) {
      cross(ctx, x, y, 6);
    }
  }
}

export function drawSpecimen(ctx, time, x, y, size = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  glow(ctx, 0, 0, 280, '#b93aa96f');
  glow(ctx, 42, 31, 211, '#ff565845');
  ctx.save();
  ctx.rotate(-.32);
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = i === 3 ? '#f6b1dd97' : '#e4a4e84f';
    ctx.lineWidth = 1;
    ctx.setLineDash(i % 2 ? [3, 6] : []);
    ellipse(ctx, 0, 0, 133 + i * 23, 112 + i * 16);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#f4c2df98';
  ctx.lineWidth = 1;
  for (let i = 0; i < 11; i++) {
    const a = i * TAU / 11 - time * .042;
    const x = Math.cos(a) * 231;
    const y = Math.sin(a) * 192;
    cross(ctx, x, y, i % 3 === 0 ? 8 : 3);
  }
  flower(ctx, 0, 0, 169, -.39 + time * .045, pink, 11);
  flower(ctx, 133, 110, 49, .5 - time * .06, iris, 7);
  flower(ctx, -140, 103, 30, time * .06, mint, 6);
  ctx.restore();
}
