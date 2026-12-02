import { FIELD } from './config.js';

const movement = [
  ['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft'], ['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']
];
const actions = { Enter: 'confirm', KeyR: 'restart', KeyP: 'pause', KeyM: 'mute', KeyE: 'bomb' };
const tracked = new Set([...movement.flat(), 'Space', ...Object.keys(actions)]);

export function createInput(canvas, unlockSound) {
  const keys = new Set();
  const pending = new Set();
  const pointer = { x: 870, y: 375 };
  let firing = false;

  function aim(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    if (!scale) return;
    pointer.x = (event.clientX - rect.left - (rect.width - FIELD.width * scale) / 2) / scale;
    pointer.y = (event.clientY - rect.top - (rect.height - FIELD.height * scale) / 2) / scale;
  }

  window.addEventListener('keydown', event => {
    if (!tracked.has(event.code)) return;
    event.preventDefault();
    keys.add(event.code);
    if (!event.repeat && actions[event.code]) pending.add(actions[event.code]);
    unlockSound();
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('mousemove', aim);
  canvas.addEventListener('mousedown', event => {
    aim(event);
    unlockSound();
    if (event.button === 0) {
      firing = true;
      pending.add('click');
    }
    if (event.button === 2) pending.add('bomb');
  });
  window.addEventListener('mouseup', event => {
    if (event.button === 0) firing = false;
  });
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  window.addEventListener('blur', () => {
    keys.clear();
    pending.clear();
    firing = false;
  });

  function axis(positive, negative) {
    return Number(positive.some(key => keys.has(key))) - Number(negative.some(key => keys.has(key)));
  }

  return {
    takeActions() {
      const taken = new Set(pending);
      pending.clear();
      return taken;
    },
    controls(bomb) {
      return {
        dx: axis(movement[0], movement[1]), dy: axis(movement[2], movement[3]),
        aimX: pointer.x, aimY: pointer.y, shoot: firing || keys.has('Space'), bomb
      };
    }
  };
}
