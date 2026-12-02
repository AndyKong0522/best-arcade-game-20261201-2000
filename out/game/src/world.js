import { ENEMIES, FIELD, LIVES, PICKUPS, PLAYER, STEP, TAU, clamp, distance } from './config.js';
import { createRandom } from './random.js';

const restingInput = { dx: 0, dy: 0, aim: { x: 870, y: 375 }, shoot: false, bomb: false };
const upgradeKinds = ['spread', 'rapid', 'shield', 'bomb'];
const aimAngle = (from, to) => Math.atan2(to.y - from.y, to.x - from.x);
const fieldX = (x) => clamp(x, FIELD.left, FIELD.right);
const fieldY = (y) => clamp(y, FIELD.top, FIELD.bottom);
const decrease = (value, rate = 1) => Math.max(0, value - STEP * rate);
const active = (enemy) => !enemy.dead && enemy.age >= 0.4;
const isLive = (effect) => effect.life > 0;

const createWorld = (seed) => {
  const state = {};
  let gameplay;
  let decoration;
  let events;

  const burst = (x, y, color, count, impulse = 165) => {
    for (let index = 0; index < count; index += 1) {
      const heading = decoration() * TAU;
      const speed = impulse * (0.22 + decoration() * 0.9);
      const life = 0.19 + decoration() * 0.52;
      state.sparks.push({
        x, y, color, life, duration: life,
        vx: speed * Math.cos(heading),
        vy: speed * Math.sin(heading),
        size: 1 + decoration() * 2.7,
      });
    }
  };

  const ring = (x, y, color, size, life) => {
    state.rings.push({ x, y, color, size, life, duration: life });
  };

  const popup = (x, y, label, color) => {
    state.popups.push({ x, y, label, color, life: 0.86 });
  };

  const drop = (x, y, kind) => {
    state.drops.push({ x, y, kind, life: kind === 'shard' ? 7 : 12 });
  };

  const randomEdge = () => {
    const side = Math.floor(gameplay() * 4);
    const amount = 0.1 + gameplay() * 0.8;
    const x = FIELD.left + amount * (FIELD.right - FIELD.left);
    const y = FIELD.top + amount * (FIELD.bottom - FIELD.top);
    return [
      { x, y: FIELD.top },
      { x, y: FIELD.bottom },
      { x: FIELD.left, y },
      { x: FIELD.right, y },
    ][side];
  };

  const spawn = (kind, spot = randomEdge()) => {
    let { x, y } = spot;
    if (kind !== 'mite' && distance(spot, state.player) < 155) {
      x = FIELD.left + FIELD.right - x;
      y = FIELD.top + FIELD.bottom - y;
    }
    const { wave } = state;
    const spec = ENEMIES[kind];
    const bonus = kind === 'boss' ? (wave - 5) * 5 : Math.floor((wave - 1) / 7);
    const hp = spec.hp + bonus;
    const speed = spec.speed * (1 + Math.min(0.9, (wave - 1) * 0.071));
    state.enemies.push({
      x, y, kind, hp, maxHp: hp, speed,
      radius: spec.radius,
      age: 0,
      phase: gameplay() * TAU,
      heading: 0,
      vx: 0,
      vy: 0,
      timer: 0.75 + gameplay() * 0.8,
      lunge: 0,
      hitFlash: 0,
      dead: false,
    });
  };

  const beginWave = () => {
    state.waveAge = 0;
    state.spawnClock = 0.45;
    state.spawnLeft = Math.min(36, 8 + state.wave * 4);
    if (state.wave % 5 === 0) {
      state.spawnLeft = Math.ceil(state.spawnLeft * 0.42);
      spawn('boss');
      events.push('boss');
    }
  };

  const spawnGroup = () => {
    const { wave } = state;
    const count = Math.min(state.spawnLeft, 6, wave + 2);
    for (let index = 0; index < count; index += 1) {
      const roll = gameplay();
      let kind = roll > 0.36 ? 'darter' : 'drifter';
      if (wave >= 2 && roll > 0.58) kind = 'spinner';
      if (wave >= 3 && roll > 0.79) kind = 'splitter';
      spawn(kind);
    }
    state.spawnLeft -= count;
    state.spawnClock = Math.max(0.55, 1.56 - wave * 0.087);
  };

  const reset = () => {
    gameplay = createRandom(seed);
    decoration = createRandom(seed ^ 0x718c0e51);
    events = [];
    Object.assign(state, {
      time: 0, score: 0, lives: LIVES, wave: 1, streak: 0, multiplier: 1, bombs: 2,
      player: {
        x: 640, y: 408, heading: -0.28,
        invincible: 0, shield: false, spread: 0, rapid: 0, cooldown: 0, moving: false,
        aim: null,
      },
      enemies: [], shots: [], orbs: [], drops: [], sparks: [], popups: [], rings: [],
      spawnLeft: 0, spawnClock: 0, waveAge: 0, clearTime: 0, shake: 0, flash: 0, end: false,
    });
    beginWave();
  };

  const defeat = (enemy, sterilized = false) => {
    const { x, y, radius, kind } = enemy;
    const { color, points } = ENEMIES[kind];
    const boss = kind === 'boss';
    enemy.dead = true;
    state.streak += 1;
    state.multiplier = Math.min(8, 1 + Math.floor(state.streak / 4));
    const award = points * state.multiplier;
    state.score += award;
    events.push('kill');
    burst(x, y, color, boss ? 76 : 15);
    ring(x, y, color, radius * 2.4, 0.31);
    popup(x, y - radius, `+${award}`, color);
    if (kind === 'splitter' && !sterilized) {
      spawn('mite', { x: fieldX(x - 21), y });
      spawn('mite', { x: fieldX(x + 21), y });
    }
    if (kind !== 'mite' && (gameplay() < 0.72 || boss)) drop(x, y, 'shard');
    if (gameplay() < 0.14 || boss) {
      const upgrade = upgradeKinds[Math.floor(gameplay() * upgradeKinds.length)];
      drop(fieldX(x + 23), y, upgrade);
    }
  };

  const takeDamage = () => {
    const pilot = state.player;
    if (pilot.invincible > 0) return;
    const protectedHit = pilot.shield;
    const color = protectedHit ? '#9cd2ff' : '#ff8abb';
    state.streak = 0;
    state.multiplier = 1;
    state.shake = protectedHit ? 6 : 13;
    state.flash = protectedHit ? 0.17 : 0.43;
    ring(pilot.x, pilot.y, color, 87, 0.38);
    burst(pilot.x, pilot.y, color, 32);
    if (protectedHit) {
      pilot.invincible = 0.58;
      pilot.shield = false;
      events.push('shield');
    } else {
      pilot.invincible = 1.65;
      state.lives -= 1;
      events.push('hit');
      if (state.lives === 0) {
        state.end = true;
        events.push('over');
      }
    }
  };

  const fire = (pilot) => {
    const spread = pilot.spread > 0;
    const headings = spread ? [-0.19, 0, 0.19] : [0];
    const noseX = pilot.x + 22 * Math.cos(pilot.heading);
    const noseY = pilot.y + 22 * Math.sin(pilot.heading);
    for (const offset of headings) {
      const direction = pilot.heading + offset;
      state.shots.push({
        x: noseX, y: noseY, spread, life: 0.95,
        vx: 835 * Math.cos(direction), vy: 835 * Math.sin(direction),
      });
    }
    pilot.cooldown = pilot.rapid > 0 ? 0.077 : 0.132;
    events.push('shoot');
    burst(noseX, noseY, '#96ffdb', 3, 103);
  };

  const movePilot = ({ dx, dy, aim, shoot }) => {
    const pilot = state.player;
    const length = Math.hypot(dx, dy);
    const stride = PLAYER.speed * STEP / Math.max(1, length);
    pilot.x = fieldX(pilot.x + dx * stride);
    pilot.y = fieldY(pilot.y + dy * stride);
    pilot.moving = length > 0;
    pilot.aim = aim;
    if (distance(pilot, aim) > 2) pilot.heading = aimAngle(pilot, aim);
    pilot.invincible = decrease(pilot.invincible);
    pilot.spread = decrease(pilot.spread);
    pilot.rapid = decrease(pilot.rapid);
    pilot.cooldown -= STEP;
    if (shoot && pilot.cooldown <= 0) fire(pilot);
    if (pilot.moving && Math.floor(state.time * 60 + 0.1) % 2 === 0) {
      const aftX = pilot.x - Math.cos(pilot.heading) * 20;
      const aftY = pilot.y - Math.sin(pilot.heading) * 20;
      burst(aftX, aftY, '#6effcb66', 2, 61);
    }
  };

  const launchOrb = (enemy, angle, speed, radius) => {
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    state.orbs.push({
      x: enemy.x + x * enemy.radius, y: enemy.y + y * enemy.radius,
      vx: x * speed, vy: y * speed, radius, life: 6,
    });
  };

  const bossVolley = (boss, aim) => {
    const enraged = boss.hp < boss.maxHp / 2;
    for (let index = 0; index < 12; index += 1) {
      launchOrb(boss, aim + index * TAU / 12, enraged ? 222 : 166, 6);
    }
    if (enraged) {
      for (const offset of [-0.23, 0, 0.23]) launchOrb(boss, aim + offset, 300, 5);
    }
    boss.timer = enraged ? 0.88 : 1.48;
    ring(boss.x, boss.y, '#ff657d', boss.radius * 2.6, 0.38);
  };

  const moveEnemy = (enemy) => {
    if (enemy.dead) return;
    enemy.age += STEP;
    enemy.hitFlash = decrease(enemy.hitFlash);
    if (!active(enemy)) return;

    const target = state.player;
    const aim = aimAngle(enemy, target);
    const gap = distance(target, enemy);
    let heading = aim;
    let speed = enemy.speed;
    enemy.timer -= STEP;
    switch (enemy.kind) {
      case 'darter':
        enemy.lunge = decrease(enemy.lunge);
        if (enemy.timer <= 0) {
          enemy.lunge = 0.31;
          enemy.timer = 1.35 + gameplay() * 0.30;
          enemy.heading = aim;
          ring(enemy.x, enemy.y, '#ffc56e', 34, 0.24);
        }
        if (enemy.lunge > 0) {
          heading = enemy.heading;
          speed *= 2.8;
        } else if (enemy.timer < 0.28) {
          speed *= 0.18;
        }
        break;
      case 'spinner':
        heading += gap < 218 ? 1.70 : 0.38;
        if (enemy.timer <= 0) {
          launchOrb(enemy, aim, 146 + Math.min(90, state.wave * 7), 5);
          enemy.timer = 1.95;
        }
        break;
      case 'boss':
        heading += gap < 220 ? 1.45 : Math.sin(state.time * 1.8) * 0.32;
        if (enemy.timer <= 0) bossVolley(enemy, aim);
        break;
      default:
        heading += Math.sin(enemy.age * 4 + enemy.phase) * 0.18;
    }
    const x = fieldX(enemy.x + Math.cos(heading) * speed * STEP);
    const y = fieldY(enemy.y + Math.sin(heading) * speed * STEP);
    enemy.vx = (x - enemy.x) / STEP;
    enemy.vy = (y - enemy.y) / STEP;
    enemy.x = x;
    enemy.y = y;
    enemy.heading = heading;
  };

  const moveProjectile = (bolt) => {
    bolt.x += bolt.vx * STEP;
    bolt.y += bolt.vy * STEP;
    bolt.life -= STEP;
    if (bolt.x < 10 || bolt.x > 1270 || bolt.y < 95 || bolt.y > 705) bolt.life = 0;
    return bolt.life > 0;
  };

  const resolveShot = (shot) => {
    if (!moveProjectile(shot)) return;
    for (const enemy of state.enemies) {
      if (!active(enemy) || distance(shot, enemy) >= enemy.radius + 4) continue;
      shot.life = 0;
      enemy.hp -= 1;
      enemy.hitFlash = 0.09;
      if (enemy.hp === 0) defeat(enemy);
      else burst(shot.x, shot.y, '#fff1ed', 3, 115);
      break;
    }
  };

  const collect = (item) => {
    const pilot = state.player;
    const { color, label } = PICKUPS[item.kind];
    let caption = label;
    switch (item.kind) {
      case 'shard': {
        const award = 35 * state.multiplier;
        state.score += award;
        caption = `+${award}`;
        break;
      }
      case 'spread': pilot.spread = 12; break;
      case 'rapid': pilot.rapid = 12; break;
      case 'shield': pilot.shield = true; break;
      case 'bomb': state.bombs = Math.min(3, state.bombs + 1); break;
    }
    popup(item.x, item.y - 12, caption, color);
    burst(item.x, item.y, color, 10);
    events.push('pickup');
  };

  const keepDrop = (item) => {
    item.life -= STEP;
    if (item.life <= 0) return false;
    const pilot = state.player;
    const gap = distance(item, pilot);
    if (gap > 0 && gap < 100) {
      const blend = Math.min(gap, STEP * (120 + (100 - gap) * 5)) / gap;
      item.x += (pilot.x - item.x) * blend;
      item.y += (pilot.y - item.y) * blend;
    }
    if (distance(item, pilot) >= 25) return true;
    collect(item);
    return false;
  };

  const detonate = () => {
    const { x, y } = state.player;
    state.bombs -= 1;
    state.flash = 0.52;
    state.shake = 12;
    ring(x, y, '#c4ffe8', 1180, 0.66);
    ring(x, y, '#ff9edc', 840, 0.5);
    for (const enemy of state.enemies) {
      if (enemy.dead) continue;
      if (enemy.kind === 'boss' && enemy.hp > 26) {
        enemy.hp -= 26;
        enemy.hitFlash = 0.22;
        burst(enemy.x, enemy.y, ENEMIES.boss.color, 35);
      } else {
        defeat(enemy, true);
      }
    }
    state.orbs.length = 0;
    events.push('bomb');
  };

  const ageEffects = () => {
    for (const spark of state.sparks) {
      spark.x += spark.vx * STEP;
      spark.y += spark.vy * STEP;
      spark.vx *= 0.96;
      spark.vy *= 0.96;
    }
    for (const caption of state.popups) caption.y -= 35 * STEP;
    for (const group of ['rings', 'sparks', 'popups']) {
      state[group] = state[group].filter((effect) => {
        effect.life -= STEP;
        return effect.life > 0;
      });
    }
    state.shake = decrease(state.shake, 36);
    state.flash = decrease(state.flash, 1.8);
  };

  const advanceWave = () => {
    state.waveAge += STEP;
    if (state.clearTime > 0) {
      state.clearTime = decrease(state.clearTime);
      if (state.clearTime === 0) {
        state.wave += 1;
        beginWave();
      }
    }
    if (state.spawnLeft > 0) {
      state.spawnClock -= STEP;
      if (state.spawnClock <= 0) spawnGroup();
    }
  };

  const checkContact = () => {
    const pilot = state.player;
    for (const enemy of state.enemies) {
      if (active(enemy) && distance(pilot, enemy) < enemy.radius + PLAYER.radius - 2) takeDamage();
    }
    for (const orb of state.orbs) {
      if (orb.life > 0 && pilot.invincible <= 0 && distance(pilot, orb) < orb.radius + PLAYER.radius) {
        orb.life = 0;
        takeDamage();
      }
    }
  };

  const step = (input = restingInput, ambient = false) => {
    events = [];
    state.time += STEP;
    ageEffects();
    if (ambient || state.end) return events;

    advanceWave();
    movePilot(input);
    if (input.bomb && state.bombs > 0) detonate();
    state.enemies.forEach(moveEnemy);
    state.shots.forEach(resolveShot);
    state.orbs.forEach(moveProjectile);
    checkContact();
    state.drops = state.drops.filter(keepDrop);
    state.enemies = state.enemies.filter((enemy) => !enemy.dead);
    state.shots = state.shots.filter(isLive);
    state.orbs = state.orbs.filter(isLive);
    if (state.clearTime === 0 && state.spawnLeft === 0 && state.enemies.length === 0) {
      state.clearTime = 2;
      state.orbs.length = 0;
      state.score += state.wave * 200;
      events.push('clear');
    }
    return events;
  };

  reset();
  return { state, reset, step };
};

export { createWorld };
