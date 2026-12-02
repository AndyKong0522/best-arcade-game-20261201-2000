import { FIELD, PLAYER, STEP, TAU, clamp, distance } from './config.js';

const directions = [{ x: 0, y: 0 }, ...Array.from({ length: 16 }, (_, index) => ({
  x: Math.cos(index * TAU / 16), y: Math.sin(index * TAU / 16)
}))];

function nearest(origin, points) {
  let target = null;
  let closest = Infinity;
  for (const point of points) {
    const range = distance(origin, point);
    if (range < closest) {
      target = point;
      closest = range;
    }
  }
  return target;
}

function steer(state, threat, goal) {
  const { player, enemies, orbs } = state;
  let best = directions[0];
  let bestScore = -Infinity;
  for (const direction of directions) {
    const future = seconds => ({
      x: clamp(player.x + direction.x * PLAYER.speed * seconds, FIELD.left, FIELD.right),
      y: clamp(player.y + direction.y * PLAYER.speed * seconds, FIELD.top, FIELD.bottom)
    });
    const end = future(.53);
    let score = -distance(end, goal) * .59;
    if (threat && distance(threat, player) < 190) score += Math.min(220, distance(end, threat)) * 1.15;
    const margin = Math.min(end.x - FIELD.left, FIELD.right - end.x, end.y - FIELD.top, FIELD.bottom - end.y);
    if (margin < 60) score -= (60 - margin) * .73;
    for (const t of [.13, .27, .40, .53]) {
      const point = future(t);
      for (const hazard of [...enemies, ...orbs]) {
        const gap = Math.hypot(point.x - hazard.x - hazard.vx * t, point.y - hazard.y - hazard.vy * t) - hazard.radius;
        if (gap < 65) score -= (65 - gap) * (gap < 24 ? 4 : 1.15);
      }
    }
    if (score > bestScore) {
      best = direction;
      bestScore = score;
    }
  }
  return best;
}

export function autopilot(state, weak = false) {
  const p = state.player;
  const threat = nearest(p, state.enemies);
  const lead = threat ? distance(p, threat) / 865 : 0;
  const aimX = threat ? threat.x + threat.vx * lead : 890;
  const aimY = threat ? threat.y + threat.vy * lead : 383;
  if (weak) {
    const active = state.time < 6.5;
    return { dx: active ? Math.cos(state.time * 1.7) * .42 : 0, dy: active ? .16 : 0, aimX, aimY,
      shoot: active && Math.floor(state.time * 2) % 3 !== 2, bomb: false };
  }
  const pickup = nearest(p, state.drops);
  const goal = pickup && distance(p, pickup) < 380 ? pickup : {
    x: 640 + Math.cos(state.time * .45) * 260, y: 401 + Math.sin(state.time * .56) * 160
  };
  const move = steer(state, threat, goal);
  return { dx: move.x, dy: move.y, aimX, aimY, shoot: Boolean(threat), bomb: false };
}

export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < 5 / STEP; i++) world.step(undefined, true);
    return { screen: 'title', best: 0 };
  }
  const weak = name === 'end';
  const frames = Math.round((weak ? 180 : 26) / STEP);
  for (let i = 0; i < frames && !world.state.end; i++) world.step(autopilot(world.state, weak));
  return { screen: world.state.end ? 'over' : 'play', best: world.state.score };
}
