// Mouse and keyboard translation. This file only turns raw events into
// board intents; main.js decides what an intent means in the current phase.

import { BOARD_H, BOARD_W } from './config.js';
import { TILE } from './render.js';

export function tileFromEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const x = Math.floor(((event.clientX - rect.left) * scaleX) / TILE);
  const y = Math.floor(((event.clientY - rect.top) * scaleY) / TILE);
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return null;
  return { x, y };
}

export function attachInput(canvas, intents) {
  canvas.addEventListener('mousemove', (event) => {
    intents.hover(tileFromEvent(canvas, event));
  });
  canvas.addEventListener('mouseleave', () => intents.hover(null));
  canvas.addEventListener('click', (event) => {
    const tile = tileFromEvent(canvas, event);
    if (tile) intents.pick(tile);
  });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    intents.cancel();
  });

  window.addEventListener('keydown', (event) => {
    const k = event.key.toLowerCase();
    const moves = {
      arrowup: [0, -1], w: [0, -1],
      arrowdown: [0, 1], s: [0, 1],
      arrowleft: [-1, 0], a: [-1, 0],
      arrowright: [1, 0], d: [1, 0],
    };
    if (moves[k]) {
      event.preventDefault();
      intents.cursor(moves[k][0], moves[k][1]);
    } else if (k === 'enter') {
      event.preventDefault();
      intents.confirmCursor();
    } else if (k === ' ' || k === 'e') {
      event.preventDefault();
      intents.wait();
    } else if (k === 'q') {
      intents.skill();
    } else if (k === 'escape') {
      intents.cancel();
    } else if (k === 'tab') {
      event.preventDefault();
      intents.cycleTarget();
    } else if (k === 'r') {
      intents.restart();
    } else if (k === 'm') {
      intents.mute();
    }
  });
}
