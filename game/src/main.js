// Boot and input wiring for THE QUIET ORRERY. Static files only; no network is touched.
import { OrreryGame } from './game.js';
import { VIEW } from './config.js';

const canvas = document.getElementById('stage');
const live = document.getElementById('live');
const game = new OrreryGame(canvas);
window.__orrery = game; // A small debugging handle for the curious (and for automated playtests).

let lastStatus = '';
function publishStatus() {
  const text = game.domStatus || (game.mode === 'title' ? 'The Quiet Orrery. Press Enter or click Begin the Night.' : '');
  if (text && text !== lastStatus) { lastStatus = text; live.textContent = text; }
}

canvas.addEventListener('pointermove', (event) => {
  const p = toWorld(event);
  game.onPointerMove(p.x, p.y);
});
canvas.addEventListener('pointerleave', () => game.onPointerLeave());
canvas.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  canvas.focus({ preventScroll: true });
  const p = toWorld(event);
  game.onPointerMove(p.x, p.y);
  game.onPointerDown(p.x, p.y, event.button);
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

window.addEventListener('keydown', (event) => {
  const code = event.code;
  const isMove = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'].includes(code);
  const isAction = code === 'Space' || code === 'Tab' || code === 'KeyE' || code === 'KeyP' || isMove;
  if (isAction && game.mode !== 'title') event.preventDefault();
  if (event.repeat) return;
  game.onKeyDown(code);
});
window.addEventListener('keyup', (event) => game.onKeyUp(event.code));
window.addEventListener('blur', () => game.clearInput());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { game.clearInput(); if (game.mode === 'playing') game.togglePause(); }
});

function toWorld(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW.w,
    y: ((event.clientY - rect.top) / rect.height) * VIEW.h,
  };
}

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.08, Math.max(0, (now - previous) / 1000));
  previous = now;
  game.update(dt);
  game.render();
  publishStatus();
  // Pointer cursor reflects what a click would do.
  let cursor = 'default';
  if (game.ui.hover) cursor = 'pointer';
  else if (game.mode === 'playing' && !game.ui.help) cursor = game.mouse.inside ? 'crosshair' : 'default';
  if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

export { game };
