import { ENEMIES, PICKUPS, TAU } from './config.js';
import { cross, glow } from './garden.js';

function polygon(ctx, points, fill, stroke, width = 1.5) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}

function disk(ctx, x, y, r, fill, stroke) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
}

export function drawShip(ctx, x, y, angle, time, scale = 1, moving = false) {
  glow(ctx, x, y, 44 * scale, '#4cffd04d');
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  const thrust = (moving ? 12 : 4) + Math.sin(time * 45) * 3;
  const flame = ctx.createLinearGradient(-27 - thrust, 0, -8, 0);
  flame.addColorStop(0, '#63ffdb00');
  flame.addColorStop(1, '#9fffe7');
  polygon(ctx, [[-11, -5], [-31 - thrust, 0], [-11, 5], [-6, 0]], flame);
  polygon(ctx, [[22, 0], [-13, -14], [-9, -5], [-16, 0], [-9, 5], [-13, 14]], '#14484b', '#8affdb', 2);
  polygon(ctx, [[19, 0], [-5, -6], [-1, 0], [-5, 6]], '#e2fff4', '#86ffe3', 1);
  polygon(ctx, [[-8, -7], [-14, -14], [-21, -15], [-15, -5]], '#48c8cb', '#8affdb', 1);
  polygon(ctx, [[-8, 7], [-14, 14], [-21, 15], [-15, 5]], '#48c8cb', '#8affdb', 1);
  ctx.restore();
}

function drawEnemy(ctx, enemy, time) {
  const { x, y, radius, kind, age } = enemy;
  const { color } = ENEMIES[kind];
  if (age < .40) {
    const r = radius * (1.8 - age * 2);
    disk(ctx, x, y, r + 9, null, color + '85');
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    cross(ctx, x, y, r * .58);
    return;
  }
  glow(ctx, x, y, radius * 2.22, color + (enemy.hit ? '91' : '52'));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(kind === 'spinner' ? time * 2.7 + enemy.phase : enemy.angle || 0);
  ctx.scale(radius / 16, radius / 16);
  const body = enemy.hit ? '#ffecf7' : '#311137';
  if (kind === 'darter') {
    polygon(ctx, [[18, 0], [-12, -14], [-8, -5], [-17, -8], [-11, 0], [-17, 8], [-8, 5], [-12, 14]], body, color, 2);
    polygon(ctx, [[10, 0], [-5, -5], [-2, 0], [-5, 5]], '#fff0ad');
    if (enemy.lunge > 0) polygon(ctx, [[-13, -4], [-31, 0], [-13, 4]], '#ffc56e98');
  } else if (kind === 'spinner') {
    for (let i = 0; i < 4; i++) {
      ctx.rotate(TAU / 4);
      polygon(ctx, [[4, -5], [18, -10], [14, 5], [6, 10]], body, color);
    }
    disk(ctx, 0, 0, 8, '#20103b', color);
    disk(ctx, 0, 0, 3, '#f4dfff');
  } else if (kind === 'splitter' || kind === 'boss') {
    const petals = kind === 'boss' ? 9 : 5;
    for (let i = 0; i < petals; i++) {
      ctx.rotate(TAU / petals);
      polygon(ctx, [[3, 0], [7, -4], [14, -5], [17, 0], [14, 5], [7, 4]], body, color, kind === 'boss' ? .7 : 1.1);
      polygon(ctx, [[7, 0], [13, -2], [15, 0], [13, 2]], color + '87');
    }
    disk(ctx, 0, 0, 7, '#2c122c', color);
    polygon(ctx, [[-5, 0], [0, -3], [5, 0], [0, 3]], '#ffd4bc');
    disk(ctx, 0, 0, 1.4, '#8d2851');
  } else {
    polygon(ctx, [[15, 0], [8, -10], [-5, -13], [-12, -9], [-9, -4], [-16, -1], [-16, 1], [-9, 4], [-12, 9], [-5, 13], [8, 10]], body, color, 1.8);
    polygon(ctx, [[9, -4], [4, -6], [0, -2], [5, -1]], '#ffd0e5');
    polygon(ctx, [[9, 4], [4, 6], [0, 2], [5, 1]], '#ffd0e5');
  }
  ctx.restore();
}

function streak(ctx, x, y, vx, vy, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x - vx, y - vy);
  ctx.lineTo(x, y);
  ctx.stroke();
}

export function drawActors(ctx, state, showPlayer, showAim, text) {
  const { player: p, time } = state;
  for (const ring of state.rings) {
    const fade = ring.ttl / ring.max;
    ctx.globalAlpha = fade * .8;
    disk(ctx, ring.x, ring.y, Math.max(1, ring.size * (1 - fade ** 2)), null, ring.color);
  }
  for (const spark of state.sparks) {
    ctx.globalAlpha = spark.ttl / spark.max;
    streak(ctx, spark.x, spark.y, spark.vx * .042, spark.vy * .042, spark.color, spark.size);
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'round';
  for (const shot of state.shots) {
    const color = shot.spread ? '#ffa9f6' : '#68ffd8';
    streak(ctx, shot.x, shot.y, shot.vx * .029, shot.vy * .029, color + '62', 8);
    streak(ctx, shot.x, shot.y, shot.vx * .021, shot.vy * .021, color, 3.5);
    streak(ctx, shot.x, shot.y, shot.vx * .010, shot.vy * .010, '#eafff7', 2);
  }
  for (const orb of state.orbs) {
    glow(ctx, orb.x, orb.y, orb.radius * 3.4, '#ff4bad87');
    streak(ctx, orb.x, orb.y, orb.vx * .10, orb.vy * .10, '#fc66988e', 3);
    disk(ctx, orb.x, orb.y, orb.radius, '#ff73a2', '#ffe5bb');
    disk(ctx, orb.x, orb.y, orb.radius * .35, '#fff2dc');
  }
  for (const item of state.drops) {
    const { color, mark } = PICKUPS[item.kind];
    const shard = item.kind === 'shard';
    ctx.globalAlpha = item.ttl < 1.5 ? .48 + Math.sin(time * 25) * .28 : 1;
    const y = item.y + Math.sin(time * 5 + item.x * .02) * 3;
    glow(ctx, item.x, y, shard ? 21 : 31, color + '65');
    if (shard) polygon(ctx, [[item.x, y - 8], [item.x + 5, y], [item.x, y + 8], [item.x - 5, y]], '#fff1b9', color);
    else {
      disk(ctx, item.x, y, 12, '#130e27', color);
      text(mark, item.x, y + 5, 15, color, 'center', 800);
    }
  }
  ctx.globalAlpha = 1;
  for (const enemy of state.enemies) drawEnemy(ctx, enemy, time);
  if (showPlayer) {
    if (showAim && state.aim) {
      const { x, y } = state.aim;
      ctx.strokeStyle = '#abffe9b5';
      ctx.lineWidth = 1.3;
      disk(ctx, x, y, 7, null, '#abffe9b5');
      cross(ctx, x, y, 11);
    }
    ctx.globalAlpha = p.invincible > 0 && Math.floor(p.invincible * 18) % 2 ? .38 : 1;
    drawShip(ctx, p.x, p.y, p.angle, time, 1, p.moving);
    if (p.shield) {
      disk(ctx, p.x, p.y, 25 + Math.sin(time * 4) * 1.7, '#8acdff21', '#9ce4ff');
    }
    ctx.globalAlpha = 1;
  }
  for (const label of state.popups) {
    ctx.globalAlpha = Math.min(1, label.ttl * 2.5);
    text(label.label, label.x, label.y, 16, label.color, 'center', 800);
  }
  ctx.globalAlpha = 1;
}
