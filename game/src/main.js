import { createAudio } from './audio.js';
import { BEST_KEY, STEP, clamp } from './config.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { createWorld } from './world.js';

const query = new URLSearchParams(location.search);
const seed = Number.parseInt(query.get('seed') ?? '1', 10);
const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(Number.isFinite(seed) ? seed : 1);
const renderer = createRenderer(canvas);

const announce = (sentence) => {
  status.textContent = sentence;
};

const readBest = () => {
  try {
    const saved = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(saved) ? Math.max(0, saved) : 0;
  } catch {
    return 0;
  }
};

const rememberBest = (score) => {
  try {
    localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // The current run still keeps its best score without persistent storage.
  }
};

const showShot = (name) => {
  const { screen, best } = stageShot(world, name);
  const paint = () => renderer.draw(world.state, screen, best);
  window.addEventListener('resize', paint);
  requestAnimationFrame(() => {
    paint();
    requestAnimationFrame(() => {
      paint();
      window.__shotReady = true;
    });
  });
};

const playGame = () => {
  const sound = createAudio();
  const input = createInput(canvas, sound.unlock);
  let best = readBest();
  let screen = 'title';
  let muted = false;
  let accumulator = 0;
  let recent;
  let queuedBomb = false;

  const start = () => {
    world.reset();
    accumulator = 0;
    queuedBomb = false;
    screen = 'play';
    announce('Wave one. Three lives.');
  };

  const pause = () => {
    screen = 'paused';
    queuedBomb = false;
    accumulator = 0;
    announce('Paused. Press P to resume.');
  };

  const act = (actions) => {
    const enter = actions.has('confirm');
    const pauseKey = actions.has('pause');
    if (actions.has('mute')) muted = sound.toggle();
    if (screen === 'title' && (enter || actions.has('click'))) start();
    else if (screen === 'over' && (enter || actions.has('restart'))) start();
    else if (screen === 'play' && pauseKey) pause();
    else if (screen === 'paused' && (pauseKey || enter)) {
      screen = 'play';
      recent = undefined;
      announce('Playing.');
    }
    if (screen === 'play' && actions.has('bomb')) queuedBomb = true;
  };

  const gameStep = () => {
    if (screen === 'title') {
      world.step(undefined, true);
      return;
    }
    const events = world.step(input.controls(queuedBomb));
    queuedBomb = false;
    sound.play(events);
    const { end, score, lives, wave } = world.state;
    if (end) {
      if (score > best) {
        best = score;
        rememberBest(score);
      }
      screen = 'over';
      announce(`Game over. Final score ${score}. Press Enter to play again.`);
    } else if (events.includes('hit')) {
      announce(lives === 1 ? '1 life remaining.' : `${lives} lives remaining.`);
    } else if (events.includes('clear')) {
      announce(`Wave ${wave} cleared.`);
    }
  };

  const frame = (now) => {
    const elapsed = clamp((now - (recent ?? now)) / 1000, 0, 0.15);
    recent = now;
    act(input.takeActions());
    if (screen === 'play' || screen === 'title') {
      accumulator += elapsed;
      while (accumulator >= STEP && screen !== 'over') {
        accumulator -= STEP;
        gameStep();
      }
    }
    renderer.draw(world.state, screen, best, muted);
    requestAnimationFrame(frame);
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') pause();
  });
  announce('Neon Bloom. Press Enter or click to start.');
  requestAnimationFrame(frame);
};

if (query.has('shot')) showShot(query.get('shot'));
else playGame();
