const FIELD = Object.freeze({ width: 1280, height: 720, left: 35, right: 1245, top: 128, bottom: 675 });
const STEP = 1 / 60;
const PLAYER = Object.freeze({ speed: 291, radius: 13 });
const LIVES = 3;
const BEST_KEY = 'neon-bloom.best';
const TAU = Math.PI * 2;

const enemy = (radius, hp, speed, points, color) => ({ radius, hp, speed, points, color });
const ENEMIES = {
  drifter: enemy(15, 2, 91, 100, '#ff679d'),
  darter: enemy(13, 2, 108, 145, '#ffc56e'),
  spinner: enemy(18, 4, 79, 220, '#c599ff'),
  splitter: enemy(23, 5, 72, 260, '#ff7de0'),
  mite: enemy(8, 1, 153, 55, '#ff9cd3'),
  boss: enemy(52, 80, 65, 2300, '#ff657d'),
};

const pickup = (color, mark, label) => ({ color, mark, label });
const PICKUPS = {
  shard: pickup('#ffe28c', '♦', 'STAR SHARD'),
  spread: pickup('#ff9fed', '≈', 'SPREAD SHOT'),
  rapid: pickup('#ffe176', 'ϟ', 'RAPID FIRE'),
  shield: pickup('#9cd2ff', '⬡', 'SHIELD'),
  bomb: pickup('#a5ffbd', '+', 'BOMB REFILL'),
};

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const distance = (from, to) => Math.hypot(to.x - from.x, to.y - from.y);

export { FIELD, STEP, PLAYER, LIVES, BEST_KEY, TAU, ENEMIES, PICKUPS, clamp, distance };
