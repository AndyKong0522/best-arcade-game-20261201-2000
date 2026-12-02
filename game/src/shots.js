import { FIELD, PLAYER, STEP, TAU, clamp, distance } from './config.js';

const directions = [{ dx: 0, dy: 0 }];
for (let index = 0; index < 16; index += 1) {
  const azimuth = TAU * index / 16;
  directions.push({ dx: Math.cos(azimuth), dy: Math.sin(azimuth) });
}

const forecast = (start, vector, seconds) => ({
  x: clamp(start.x + vector.dx * PLAYER.speed * seconds, FIELD.left, FIELD.right),
  y: clamp(start.y + vector.dy * PLAYER.speed * seconds, FIELD.top, FIELD.bottom),
});

const nearest = (origin, entries) => {
  let target = null;
  let range = Infinity;
  for (const entry of entries) {
    const span = distance(origin, entry);
    if (span < range) {
      target = entry;
      range = span;
    }
  }
  return { target, range };
};

const chooseDirection = (origin, goal, threats, imminent) => {
  let best = directions[0];
  let grade = -Infinity;
  for (const vector of directions) {
    const destination = forecast(origin, vector, 0.53);
    let points = -distance(destination, goal) * 0.59;
    if (imminent) points += Math.min(220, distance(destination, imminent)) * 1.15;
    const margin = Math.min(
      destination.x - FIELD.left, FIELD.right - destination.x,
      destination.y - FIELD.top, FIELD.bottom - destination.y,
    );
    points -= Math.max(0, 60 - margin) * 0.73;
    for (const seconds of [0.13, 0.27, 0.40, 0.53]) {
      const future = forecast(origin, vector, seconds);
      for (const hazard of threats) {
        const x = hazard.x + hazard.vx * seconds;
        const y = hazard.y + hazard.vy * seconds;
        const gap = Math.hypot(future.x - x, future.y - y) - hazard.radius;
        if (gap < 65) points -= (65 - gap) * (gap < 24 ? 4 : 1.15);
      }
    }
    if (points > grade) {
      grade = points;
      best = vector;
    }
  }
  return best;
};

const autopilot = (state, weak = false) => {
  const { player, enemies, orbs, drops, time } = state;
  const { target, range } = nearest(player, enemies);
  const aim = target ? {
    x: target.x + target.vx * (range / 865),
    y: target.y + target.vy * (range / 865),
  } : { x: 890, y: 383 };
  if (weak) {
    const acting = time < 6.5;
    return {
      dx: acting ? Math.cos(time * 1.7) * 0.42 : 0,
      dy: acting ? 0.16 : 0,
      aim,
      shoot: acting && Math.floor(time * 2) % 3 !== 2,
      bomb: false,
    };
  }
  const pickup = nearest(player, drops);
  const goal = pickup.range < 380 ? pickup.target : {
    x: 640 + Math.cos(time * 0.45) * 260,
    y: 401 + Math.sin(time * 0.56) * 160,
  };
  const vector = chooseDirection(player, goal, [...enemies, ...orbs], range < 190 ? target : null);
  return { ...vector, aim, shoot: target !== null, bomb: false };
};

const stageShot = (world, name) => {
  world.reset();
  const weak = name === 'end';
  if (name !== 'play' && !weak) {
    for (let frame = 0; frame < 5 / STEP; frame += 1) world.step(undefined, true);
    return { screen: 'title', best: 0 };
  }
  const frames = (weak ? 180 : 26) / STEP;
  for (let frame = 0; frame < frames && !world.state.end; frame += 1) {
    world.step(autopilot(world.state, weak));
  }
  return { screen: world.state.end ? 'over' : 'play', best: world.state.score };
};

export { autopilot, stageShot };
