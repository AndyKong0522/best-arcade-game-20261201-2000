import { ENEMIES, PICKUPS, TAU } from './config.js';
import { cross, glow } from './garden.js';

const polygon = (brush, points, fill, outline, weight = 1) => {
  const [start, ...edges] = points;
  brush.beginPath();
  brush.moveTo(...start);
  for (const edge of edges) brush.lineTo(...edge);
  brush.closePath();
  if (fill) {
    brush.fillStyle = fill;
    brush.fill();
  }
  if (outline) {
    brush.strokeStyle = outline;
    brush.lineWidth = weight;
    brush.stroke();
  }
};

const disc = (brush, x, y, r, fill, outline, weight = 1) => {
  brush.beginPath();
  brush.arc(x, y, r, 0, TAU);
  if (fill) {
    brush.fillStyle = fill;
    brush.fill();
  }
  if (outline) {
    brush.strokeStyle = outline;
    brush.lineWidth = weight;
    brush.stroke();
  }
};

const drawShip = (brush, x, y, angle, time, scale = 1, moving = false) => {
  glow(brush, x, y, 44 * scale, '#4cffd04d');
  brush.save();
  brush.translate(x, y);
  brush.rotate(angle);
  brush.scale(scale, scale);
  const thrust = (moving ? 12 : 4) + Math.sin(time * 45) * 3;
  const flame = brush.createLinearGradient(-31 - thrust, 0, -6, 0);
  flame.addColorStop(0, '#63ffdb00');
  flame.addColorStop(1, '#9fffe7');
  polygon(brush, [[-11, -5], [-31 - thrust, 0], [-11, 5], [-6, 0]], flame);
  polygon(brush, [[22, 0], [-13, -14], [-9, -5], [-16, 0], [-9, 5], [-13, 14]], '#14484b', '#8affdb', 2);
  polygon(brush, [[19, 0], [-5, -6], [-1, 0], [-5, 6]], '#e2fff4', '#86ffe3');
  for (const flip of [-1, 1]) {
    polygon(brush, [[-8, 7 * flip], [-14, 14 * flip], [-21, 15 * flip], [-15, 5 * flip]], '#48c8cb', '#8affdb');
  }
  brush.restore();
};

const drawDarter = (brush, body, color, lunging) => {
  if (lunging) polygon(brush, [[-13, -4], [-31, 0], [-13, 4]], '#ffc56e98');
  polygon(brush, [[18, 0], [-12, -14], [-8, -5], [-17, -8], [-11, 0], [-17, 8], [-8, 5], [-12, 14]], body, color, 1.7);
  polygon(brush, [[10, 0], [-5, -5], [-2, 0], [-5, 5]], '#fff0ad');
};

const drawSpinner = (brush, body, color) => {
  for (let blade = 0; blade < 4; blade += 1) {
    polygon(brush, [[4, -5], [18, -10], [14, 5], [6, 10]], body, color, 1.5);
    brush.rotate(TAU / 4);
  }
  disc(brush, 0, 0, 8, '#20103b', color, 1.4);
  disc(brush, 0, 0, 3, '#f4dfff');
};

const drawEnemyBloom = (brush, body, color, boss) => {
  const count = boss ? 9 : 5;
  for (let petal = 0; petal < count; petal += 1) {
    polygon(brush, [[3, 0], [7, -4], [14, -5], [17, 0], [14, 5], [7, 4]], body, color, boss ? 0.7 : 1.1);
    polygon(brush, [[7, 0], [13, -2], [15, 0], [13, 2]], `${color}87`);
    brush.rotate(TAU / count);
  }
  disc(brush, 0, 0, 7, '#2c122c', color);
  polygon(brush, [[-5, 0], [0, -3], [5, 0], [0, 3]], '#ffd4bc');
  disc(brush, 0, 0, 1.4, '#8d2851');
};

const drawDrifter = (brush, body, color) => {
  const silhouette = [
    [15, 0], [8, -10], [-5, -13], [-12, -9], [-9, -4], [-16, -1],
    [-16, 1], [-9, 4], [-12, 9], [-5, 13], [8, 10],
  ];
  polygon(brush, silhouette, body, color, 1.8);
  for (const side of [-1, 1]) {
    polygon(brush, [[2, side * 4], [8, side * 5], [5, side * 2]], '#ffd0e5');
  }
};

const drawEnemy = (brush, enemy, time) => {
  const { x, y, radius, age, kind, heading, phase, hitFlash, lunge } = enemy;
  const { color } = ENEMIES[kind];
  if (age < 0.4) {
    disc(brush, x, y, radius * (1.8 - age * 2) + 9, null, `${color}85`);
    brush.strokeStyle = color;
    brush.lineWidth = 1.4;
    cross(brush, x, y, radius * 0.58);
    return;
  }
  glow(brush, x, y, radius * 2.22, `${color}${hitFlash > 0 ? '91' : '52'}`);
  brush.save();
  brush.translate(x, y);
  brush.rotate(kind === 'spinner' ? time * 2.7 + phase : heading);
  brush.scale(radius / 16, radius / 16);
  const body = hitFlash > 0 ? '#ffecf7' : '#311137';
  switch (kind) {
    case 'darter': drawDarter(brush, body, color, lunge > 0); break;
    case 'spinner': drawSpinner(brush, body, color); break;
    case 'splitter':
    case 'boss': drawEnemyBloom(brush, body, color, kind === 'boss'); break;
    default: drawDrifter(brush, body, color);
  }
  brush.restore();
};

const streak = (brush, { x, y, vx, vy }, drag, weight, color) => {
  brush.lineWidth = weight;
  brush.strokeStyle = color;
  brush.beginPath();
  brush.moveTo(x - vx * drag, y - vy * drag);
  brush.lineTo(x, y);
  brush.stroke();
};

const drawDrop = (brush, { x, y, kind, life }, time) => {
  const pickup = PICKUPS[kind];
  const shard = kind === 'shard';
  const bob = y + Math.sin(time * 5 + x * 0.02) * 3;
  brush.globalAlpha = life < 1.5 ? 0.48 + Math.sin(time * 25) * 0.28 : 1;
  glow(brush, x, bob, shard ? 21 : 31, `${pickup.color}65`);
  if (shard) {
    polygon(brush, [[x, bob - 8], [x + 5, bob], [x, bob + 8], [x - 5, bob]], '#fff1b9');
  } else {
    disc(brush, x, bob, 12, '#130e27', pickup.color, 1.4);
    brush.fillStyle = pickup.color;
    brush.font = 'bold 15px system-ui';
    brush.textAlign = 'center';
    brush.textBaseline = 'middle';
    brush.fillText(pickup.mark, x, bob);
  }
  brush.globalAlpha = 1;
};

const drawPilot = (brush, player, time) => {
  if (player.aim) {
    const { x, y } = player.aim;
    disc(brush, x, y, 7, null, '#abffe9b5', 1.3);
    cross(brush, x, y, 11);
  }
  if (Math.floor(player.invincible * 18) % 2) brush.globalAlpha = 0.38;
  drawShip(brush, player.x, player.y, player.heading, time, 1, player.moving);
  brush.globalAlpha = 1;
  if (player.shield) {
    const size = 25 + Math.sin(time * 4) * 1.7;
    disc(brush, player.x, player.y, size, '#8acdff21', '#9ce4ff', 1.4);
  }
};

const drawActors = (brush, state) => {
  const { time } = state;
  brush.save();
  brush.lineCap = 'round';
  for (const ring of state.rings) {
    const fade = ring.life / ring.duration;
    brush.globalAlpha = fade * 0.8;
    const expansion = Math.max(0, 1 - fade * fade);
    disc(brush, ring.x, ring.y, ring.size * expansion, null, ring.color, 2);
  }
  for (const spark of state.sparks) {
    brush.globalAlpha = spark.life / spark.duration;
    streak(brush, spark, 0.042, spark.size, spark.color);
  }
  brush.globalAlpha = 1;
  for (const shot of state.shots) {
    const color = shot.spread ? '#ffa9f6' : '#68ffd8';
    streak(brush, shot, 0.029, 8, `${color}62`);
    streak(brush, shot, 0.021, 3.5, color);
    streak(brush, shot, 0.010, 2, '#eafff7');
  }
  for (const orb of state.orbs) {
    glow(brush, orb.x, orb.y, orb.radius * 3.4, '#ff4bad87');
    streak(brush, orb, 0.10, 3, '#fc6698');
    disc(brush, orb.x, orb.y, orb.radius, '#ff73a2', '#ffe5bb');
    disc(brush, orb.x, orb.y, orb.radius * 0.35, '#fff2dc');
  }
  for (const drop of state.drops) drawDrop(brush, drop, time);
  for (const enemy of state.enemies) drawEnemy(brush, enemy, time);
  if (!state.end) drawPilot(brush, state.player, time);
  brush.font = 'bold 16px system-ui';
  brush.textAlign = 'center';
  brush.textBaseline = 'alphabetic';
  for (const caption of state.popups) {
    brush.globalAlpha = Math.min(1, caption.life * 2.5);
    brush.fillStyle = caption.color;
    brush.fillText(caption.label, caption.x, caption.y);
  }
  brush.restore();
};

export { drawShip, drawActors };
