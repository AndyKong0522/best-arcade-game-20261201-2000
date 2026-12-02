export const FIELD = { width: 1280, height: 720, left: 35, right: 1245, top: 128, bottom: 675 };
export const STEP = 1 / 60;
export const PLAYER = { speed: 291, radius: 13 };
export const LIVES = 3;
export const BEST_KEY = 'neon-bloom.best';
export const TAU = Math.PI * 2;

export const ENEMIES = {
  drifter: { radius: 15, hp: 2, speed: 91, points: 100, color: '#ff679d' },
  darter: { radius: 13, hp: 2, speed: 108, points: 145, color: '#ffc56e' },
  spinner: { radius: 18, hp: 4, speed: 79, points: 220, color: '#c599ff' },
  splitter: { radius: 23, hp: 5, speed: 72, points: 260, color: '#ff7de0' },
  mite: { radius: 8, hp: 1, speed: 153, points: 55, color: '#ff9cd3' },
  boss: { radius: 52, hp: 80, speed: 65, points: 2300, color: '#ff657d' }
};

export const PICKUPS = {
  shard: { color: '#ffe28c', mark: '◆', label: 'STAR SHARD' },
  spread: { color: '#ff9fed', mark: '≋', label: 'SPREAD SHOT' },
  rapid: { color: '#ffe176', mark: 'ϟ', label: 'RAPID FIRE' },
  shield: { color: '#9cd2ff', mark: '⬡', label: 'SHIELD' },
  bomb: { color: '#a5ffbd', mark: '+', label: 'BOMB REFILL' }
};

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
