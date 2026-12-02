import { FIELD } from './config.js';

const actionFor = new Map([
  ['Enter', 'confirm'], ['KeyR', 'restart'], ['KeyP', 'pause'], ['KeyM', 'mute'], ['KeyE', 'bomb'],
]);
const movement = [
  ['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft'], ['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp'],
];
const captured = new Set([...movement.flat(), ...actionFor.keys(), 'Space']);

const createInput = (canvas, unlock) => {
  const held = new Set();
  let pending = new Set();
  let aim = { x: 870, y: 375 };
  let firing = false;

  const locate = ({ clientX, clientY }) => {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    if (ratio <= 0) return;
    const insetX = (rect.width - FIELD.width * ratio) / 2;
    const insetY = (rect.height - FIELD.height * ratio) / 2;
    aim = { x: (clientX - rect.left - insetX) / ratio, y: (clientY - rect.top - insetY) / ratio };
  };

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('mousemove', locate);
  canvas.addEventListener('mousedown', (event) => {
    locate(event);
    unlock();
    if (event.button === 0) {
      firing = true;
      pending.add('click');
    }
    if (event.button === 2) pending.add('bomb');
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) firing = false;
  });
  window.addEventListener('keydown', (event) => {
    const { code } = event;
    if (captured.has(code)) event.preventDefault();
    const intent = actionFor.get(code);
    if (intent && !held.has(code)) pending.add(intent);
    held.add(code);
    unlock();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    pending.clear();
    firing = false;
  });

  const takeActions = () => {
    const actions = pending;
    pending = new Set();
    return actions;
  };

  const pressed = (index) => Number(movement[index].some((key) => held.has(key)));
  const controls = (bomb) => ({
    dx: pressed(0) - pressed(1),
    dy: pressed(2) - pressed(3),
    aim,
    shoot: firing || held.has('Space'),
    bomb,
  });

  return { takeActions, controls };
};

export { createInput };
