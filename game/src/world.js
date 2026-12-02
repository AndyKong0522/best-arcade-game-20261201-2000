import { ENEMIES, FIELD, LIVES, PICKUPS, PLAYER, STEP, TAU, clamp, distance } from './config.js';
import { createRandom } from './random.js';

const idle = { dx: 0, dy: 0, aimX: 870, aimY: 375, shoot: false, bomb: false };
const upgrades = ['spread', 'rapid', 'shield', 'bomb'];

export function createWorld(seed) {
  const state = {};
  let random;
  let effects;
  let events = [];

  function reset() {
    random = createRandom(seed);
    effects = createRandom(seed ^ 0x718c0e51);
    Object.assign(state, {
      time: 0, score: 0, lives: LIVES, wave: 1, streak: 0, multiplier: 1, bombs: 2,
      player: { x: 640, y: 408, angle: -.28, invincible: 0, shield: false, spread: 0, rapid: 0, cooldown: 0, moving: false },
      enemies: [], shots: [], orbs: [], drops: [], sparks: [], popups: [], rings: [],
      spawnLeft: 0, spawnClock: 0, waveAge: 0, clearTime: 0, shake: 0, flash: 0, end: false
    });
    beginWave();
  }

  function beginWave() {
    state.waveAge = 0;
    state.spawnClock = .45;
    state.spawnLeft = Math.min(36, 8 + state.wave * 4);
    if (state.wave % 5 === 0) {
      state.spawnLeft = Math.ceil(state.spawnLeft * .42);
      spawn('boss');
      events.push('boss');
    }
  }

  function edgePoint() {
    const side = Math.floor(random() * 4);
    const p = 0.10 + random() * .8;
    return {
      x: side < 2 ? FIELD.left + (FIELD.right - FIELD.left) * p : side === 2 ? FIELD.left : FIELD.right,
      y: side >= 2 ? FIELD.top + (FIELD.bottom - FIELD.top) * p : side === 0 ? FIELD.top : FIELD.bottom
    };
  }

  function spawn(kind, point = edgePoint()) {
    if (distance(point, state.player) < 155 && kind !== 'mite') {
      point = { x: FIELD.left + FIELD.right - point.x, y: FIELD.top + FIELD.bottom - point.y };
    }
    const spec = ENEMIES[kind];
    const hp = spec.hp + (kind === 'boss' ? (state.wave - 5) * 5 : Math.floor((state.wave - 1) / 7));
    state.enemies.push({
      ...point, kind, hp, maxHp: hp, radius: spec.radius, age: 0, phase: random() * TAU,
      heading: 0, speed: spec.speed * (1 + Math.min(.9, (state.wave - 1) * .071)),
      vx: 0, vy: 0, timer: .75 + random() * .8, lunge: 0, hit: 0, dead: false
    });
  }

  function spawnGroup() {
    const count = Math.min(state.spawnLeft, Math.min(6, state.wave + 2));
    for (let i = 0; i < count; i++) {
      const roll = random();
      let kind = 'drifter';
      if (state.wave >= 3 && roll > .79) kind = 'splitter';
      else if (state.wave >= 2 && roll > .58) kind = 'spinner';
      else if (roll > .36) kind = 'darter';
      spawn(kind);
    }
    state.spawnLeft -= count;
    state.spawnClock = Math.max(.55, 1.56 - state.wave * .087);
  }

  function burst(x, y, color, count, impulse = 165) {
    for (let i = 0; i < count; i++) {
      const angle = effects() * TAU;
      const speed = impulse * (.22 + effects() * .9);
      const ttl = .19 + effects() * .52;
      state.sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, ttl, max: ttl, size: 1 + effects() * 2.7, color });
    }
  }

  function ring(x, y, color, size, ttl) {
    state.rings.push({ x, y, color, size, ttl, max: ttl });
  }

  function popup(x, y, label, color) {
    state.popups.push({ x, y, label, color, ttl: .86 });
  }

  function drop(kind, x, y) {
    state.drops.push({ kind, x, y, ttl: kind === 'shard' ? 7 : 12 });
  }

  function kill(enemy, sterilized = false) {
    enemy.dead = true;
    const { kind, x, y } = enemy;
    const spec = ENEMIES[kind];
    state.streak++;
    state.multiplier = Math.min(8, 1 + Math.floor(state.streak / 4));
    const points = state.multiplier * spec.points;
    state.score += points;
    burst(x, y, spec.color, kind === 'boss' ? 76 : 15);
    ring(x, y, spec.color, enemy.radius * 2.4, .31);
    popup(x, y - enemy.radius, '+' + points, spec.color);
    events.push('kill');
    if (kind === 'splitter' && !sterilized) {
      const x1 = Math.max(FIELD.left, x - 21);
      const x2 = Math.min(FIELD.right, x + 21);
      spawn('mite', { x: x1, y });
      spawn('mite', { x: x2, y });
    }
    if (kind !== 'mite' && (random() < .72 || kind === 'boss')) drop('shard', x, y);
    if (random() < .14 || kind === 'boss') {
      drop(upgrades[Math.floor(random() * upgrades.length)], clamp(x + 23, FIELD.left, FIELD.right), y);
    }
  }

  function hitPlayer() {
    const p = state.player;
    if (p.invincible > 0) return;
    state.streak = 0;
    state.multiplier = 1;
    state.shake = p.shield ? 6 : 13;
    state.flash = p.shield ? .17 : .43;
    ring(p.x, p.y, p.shield ? '#98e4ff' : '#ff668e', 76, .44);
    burst(p.x, p.y, p.shield ? '#98e4ff' : '#ff668e', 32, 235);
    if (p.shield) {
      p.shield = false;
      p.invincible = .58;
      events.push('shield');
      return;
    }
    p.invincible = 1.65;
    state.lives--;
    events.push('hit');
    if (!state.lives) {
      state.end = true;
      events.push('over');
    }
  }

  function movePlayer(input) {
    const p = state.player;
    state.aim = { x: input.aimX, y: input.aimY };
    const magnitude = Math.hypot(input.dx, input.dy);
    const scale = PLAYER.speed * STEP / Math.max(1, magnitude);
    p.x = clamp(p.x + input.dx * scale, FIELD.left, FIELD.right);
    p.y = clamp(p.y + input.dy * scale, FIELD.top, FIELD.bottom);
    p.moving = magnitude > 0;
    if (Math.hypot(input.aimY - p.y, input.aimX - p.x) > 2) p.angle = Math.atan2(input.aimY - p.y, input.aimX - p.x);
    p.invincible = Math.max(0, p.invincible - STEP);
    p.spread = Math.max(0, p.spread - STEP);
    p.rapid = Math.max(0, p.rapid - STEP);
    p.cooldown -= STEP;
    if (input.shoot && p.cooldown <= 0) {
      const offsets = p.spread > 0 ? [-.19, 0, .19] : [0];
      for (const offset of offsets) {
        const angle = p.angle + offset;
        const cx = Math.cos(angle);
        const cy = Math.sin(angle);
        state.shots.push({ x: p.x + cx * 22, y: p.y + cy * 22, vx: cx * 835, vy: cy * 835, ttl: .95, dead: false, spread: p.spread > 0 });
      }
      p.cooldown = p.rapid > 0 ? .077 : .132;
      events.push('shoot');
      burst(p.x + Math.cos(p.angle) * 24, p.y + Math.sin(p.angle) * 24, '#a9ffe8', 3, 62);
    }
    if (p.moving && Math.floor(state.time * 60 + .1) % 2 === 0) {
      burst(p.x - Math.cos(p.angle) * 15, p.y - Math.sin(p.angle) * 15, '#54efd7', 2, 48);
    }
  }

  function fireOrb(enemy, angle, speed, radius) {
    state.orbs.push({ x: enemy.x + Math.cos(angle) * enemy.radius, y: enemy.y + Math.sin(angle) * enemy.radius,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, radius, ttl: 6, dead: false });
  }

  function moveEnemies() {
    const p = state.player;
    for (const enemy of state.enemies) {
      if (enemy.dead) continue;
      enemy.age += STEP;
      enemy.hit = Math.max(0, enemy.hit - STEP);
      if (enemy.age < .40) continue;
      const range = distance(enemy, p);
      const aim = Math.atan2(p.y - enemy.y, p.x - enemy.x);
      let heading = aim;
      let speed = enemy.speed;
      enemy.timer -= STEP;
      if (enemy.kind === 'darter') {
        if (enemy.timer <= 0) {
          enemy.lunge = .31;
          enemy.heading = aim;
          enemy.timer = 1.35 + random() * .30;
          ring(enemy.x, enemy.y, '#ffc56e', 32, .25);
        }
        if (enemy.lunge > 0) {
          enemy.lunge -= STEP;
          heading = enemy.heading;
          speed *= 2.8;
        } else if (enemy.timer < .28) speed *= .18;
      } else if (enemy.kind === 'spinner') {
        heading += range < 218 ? 1.70 : .38;
        if (enemy.timer <= 0) {
          fireOrb(enemy, aim, 146 + Math.min(90, state.wave * 7), 6);
          enemy.timer = 1.95;
        }
      } else if (enemy.kind === 'boss') {
        heading += range < 220 ? 1.45 : Math.sin(state.time * 1.8) * .32;
        if (enemy.timer <= 0) {
          const enraged = enemy.hp < enemy.maxHp / 2;
          for (let i = 0; i < 12; i++) fireOrb(enemy, aim + i * TAU / 12, enraged ? 222 : 166, 8);
          if (enraged) for (const offset of [-.23, 0, .23]) fireOrb(enemy, aim + offset, 300, 6);
          enemy.timer = enraged ? .88 : 1.48;
          ring(enemy.x, enemy.y, '#ff657d', 105, .48);
        }
      } else {
        heading += Math.sin(enemy.age * 4 + enemy.phase) * .18;
      }
      const oldX = enemy.x;
      const oldY = enemy.y;
      enemy.x = clamp(oldX + Math.cos(heading) * speed * STEP, FIELD.left, FIELD.right);
      enemy.y = clamp(oldY + Math.sin(heading) * speed * STEP, FIELD.top, FIELD.bottom);
      enemy.vx = (enemy.x - oldX) / STEP;
      enemy.vy = (enemy.y - oldY) / STEP;
      enemy.angle = heading;
    }
  }

  function moveProjectiles() {
    for (const shot of state.shots) {
      shot.x += shot.vx * STEP;
      shot.y += shot.vy * STEP;
      shot.ttl -= STEP;
      if (shot.x < 10 || shot.x > 1270 || shot.y < 95 || shot.y > 705) shot.dead = true;
      for (const enemy of state.enemies) {
        if (shot.dead || enemy.dead || enemy.age < .40 || distance(shot, enemy) > enemy.radius + 4) continue;
        shot.dead = true;
        enemy.hp--;
        enemy.hit = .09;
        if (!enemy.hp) kill(enemy);
        else burst(shot.x, shot.y, '#d8ffef', 3, 63);
        break;
      }
    }
    for (const orb of state.orbs) {
      orb.x += orb.vx * STEP;
      orb.y += orb.vy * STEP;
      orb.ttl -= STEP;
      if (orb.x < 10 || orb.x > 1270 || orb.y < 96 || orb.y > 706) orb.dead = true;
    }
  }

  function collectDrops() {
    const p = state.player;
    for (const item of state.drops) {
      item.ttl -= STEP;
      const range = distance(item, p);
      if (range < 100 && range > 0) {
        const attraction = Math.min(range, STEP * (120 + (100 - range) * 5)) / range;
        item.x += (p.x - item.x) * attraction;
        item.y += (p.y - item.y) * attraction;
      }
      if (range > 25 || item.ttl <= 0) continue;
      item.ttl = 0;
      const spec = PICKUPS[item.kind];
      let label = spec.label;
      if (item.kind === 'shard') {
        const points = 35 * state.multiplier;
        state.score += points;
        label = '+' + points;
      } else if (item.kind === 'spread' || item.kind === 'rapid') p[item.kind] = 12;
      else if (item.kind === 'shield') p.shield = true;
      else state.bombs = Math.min(3, state.bombs + 1);
      popup(item.x, item.y - 12, label, spec.color);
      burst(item.x, item.y, spec.color, 10, 100);
      events.push('pickup');
    }
    state.drops = state.drops.filter(item => item.ttl > 0);
  }

  function detonate() {
    state.bombs--;
    state.flash = .52;
    state.shake = 12;
    const { x, y } = state.player;
    ring(x, y, '#b7ffe3', 1180, .66);
    ring(x, y, '#f89dff', 840, .5);
    for (const enemy of state.enemies) {
      if (enemy.kind === 'boss' && enemy.hp > 26) {
        enemy.hp -= 26;
        enemy.hit = .22;
        burst(enemy.x, enemy.y, '#fcf0ff', 35, 235);
      } else kill(enemy, true);
    }
    state.orbs.length = 0;
    events.push('bomb');
  }

  function updateEffects() {
    for (const spark of state.sparks) {
      spark.x += spark.vx * STEP;
      spark.y += spark.vy * STEP;
      spark.vx *= .96;
      spark.vy *= .96;
      spark.ttl -= STEP;
    }
    for (const label of state.popups) {
      label.y -= 35 * STEP;
      label.ttl -= STEP;
    }
    for (const pulse of state.rings) pulse.ttl -= STEP;
    state.sparks = state.sparks.filter(spark => spark.ttl > 0);
    state.popups = state.popups.filter(label => label.ttl > 0);
    state.rings = state.rings.filter(pulse => pulse.ttl > 0);
    state.shake = Math.max(0, state.shake - 36 * STEP);
    state.flash = Math.max(0, state.flash - 1.8 * STEP);
  }

  function step(input = idle, ambient = false) {
    events = [];
    state.time += STEP;
    updateEffects();
    if (ambient || state.end) return events;
    state.waveAge += STEP;
    if (state.clearTime > 0) {
      state.clearTime -= STEP;
      if (state.clearTime <= 0) {
        state.wave++;
        beginWave();
      }
    }
    if (state.spawnLeft > 0 && (state.spawnClock -= STEP) <= 0) spawnGroup();
    movePlayer(input);
    if (input.bomb && state.bombs > 0) detonate();
    moveEnemies();
    moveProjectiles();
    for (const enemy of state.enemies) {
      if (!enemy.dead && enemy.age >= .40 && distance(enemy, state.player) < enemy.radius + PLAYER.radius - 2) hitPlayer();
      if (state.end) break;
    }
    if (!state.end) {
      for (const orb of state.orbs) {
        if (orb.dead || state.player.invincible > 0 || distance(orb, state.player) >= orb.radius + PLAYER.radius) continue;
        orb.dead = true;
        hitPlayer();
        if (state.end) break;
      }
    }
    if (!state.end) collectDrops();
    state.enemies = state.enemies.filter(enemy => !enemy.dead);
    state.shots = state.shots.filter(shot => !shot.dead && shot.ttl > 0);
    state.orbs = state.orbs.filter(orb => !orb.dead && orb.ttl > 0);
    if (!state.end && state.clearTime <= 0 && !state.spawnLeft && !state.enemies.length) {
      state.clearTime = 2;
      state.orbs.length = 0;
      state.score += state.wave * 200;
      events.push('clear');
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
