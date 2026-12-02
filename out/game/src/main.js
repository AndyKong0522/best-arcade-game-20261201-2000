import { createAudio } from './audio.js';
import { BEST_KEY, STEP } from './config.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { createWorld } from './world.js';

const params = new URLSearchParams(window.location.search);
const requestedSeed = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(requestedSeed) ? requestedSeed : Math.floor(Math.random() * 4294967296);
const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Math.max(0, Number.parseInt(localStorage.getItem(BEST_KEY), 10) || 0);
  } catch {
    return 0;
  }
}

function saveBest(best) {
  try {
    localStorage.setItem(BEST_KEY, String(best));
  } catch {
    // The session still retains its best score when browser storage is disabled.
  }
}

function runShot(name) {
  const { screen, best } = stageShot(name, world);
  window.addEventListener('resize', () => renderer.draw(world.state, screen, best));
  requestAnimationFrame(() => {
    renderer.draw(world.state, screen, best);
    requestAnimationFrame(() => {
      renderer.draw(world.state, screen, best);
      window.__shotReady = true;
    });
  });
}

function runGame() {
  const audio = createAudio();
  const input = createInput(canvas, audio.unlock);
  let screen = 'title';
  let best = readBest();
  let muted = false;
  let pendingBomb = false;
  let accumulator = 0;
  let last = performance.now();

  function show(next, announcement) {
    screen = next;
    canvas.dataset.screen = next;
    status.textContent = announcement;
  }

  function start() {
    world.reset();
    pendingBomb = false;
    accumulator = 0;
    show('play', 'Wave one. Three lives.');
  }

  function pause() {
    pendingBomb = false;
    accumulator = 0;
    show('paused', 'Paused. Press P to resume.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(.15, Math.max(0, (now - last) / 1000));
    last = now;
    const actions = input.takeActions();
    const confirm = actions.has('confirm') || actions.has('click');
    if (actions.has('mute')) muted = audio.toggle();

    if ((screen === 'title' && confirm) || (screen === 'over' && (confirm || actions.has('restart')))) start();
    else if (screen === 'play' && actions.has('pause')) pause();
    else if (screen === 'paused' && (actions.has('pause') || actions.has('confirm'))) show('play', 'Playing.');

    if (screen === 'play') pendingBomb ||= actions.has('bomb');
    if (screen === 'play' || screen === 'title') accumulator += elapsed;
    while (accumulator >= STEP && (screen === 'play' || screen === 'title')) {
      accumulator -= STEP;
      if (screen === 'title') {
        world.step(undefined, true);
        continue;
      }
      const events = world.step(input.controls(pendingBomb));
      pendingBomb = false;
      audio.play(events);
      if (world.state.end) {
        if (world.state.score > best) {
          best = world.state.score;
          saveBest(best);
        }
        show('over', 'Game over. Final score ' + world.state.score + '. Press Enter to play again.');
      } else if (events.includes('hit')) status.textContent = world.state.lives + ' lives remaining.';
      else if (events.includes('clear')) status.textContent = 'Wave ' + world.state.wave + ' cleared.';
    }
    renderer.draw(world.state, screen, best, muted);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') pause();
  });
  show('title', 'Neon Bloom. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (params.has('shot')) runShot(params.get('shot'));
else runGame();
