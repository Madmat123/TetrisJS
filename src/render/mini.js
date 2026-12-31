import { SHAPES, COLORS } from '../logic/board.js';
import { drawCell } from './renderer.js';

const BLOCK = 24;

const offscreen = new Map();

function getCanvas(type) {
  if (offscreen.has(type)) return offscreen.get(type);
  const c = document.createElement('canvas');
  c.width = 4 * BLOCK;
  c.height = 4 * BLOCK;
  const ctx = c.getContext('2d');
  const shape = SHAPES[type];
  for (let y = 0; y < shape.length; y++) {
    for (let x = 0; x < shape[y].length; x++) {
      if (!shape[y][x]) continue;
      drawCell(ctx, x * BLOCK, y * BLOCK, BLOCK, COLORS[type], { highlight: true });
    }
  }
  offscreen.set(type, { canvas: c, ctx });
  return offscreen.get(type);
}

function drawMini(ctx, type, cx, cy, size) {
  const { canvas } = getCanvas(type);
  ctx.save();
  ctx.globalAlpha = 0.95;
  ctx.drawImage(canvas, cx - size / 2, cy - size / 2, size, size);
  ctx.restore();
}

export function drawNext(canvas, queue) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const startY = 24;
  const slotH = (canvas.height - 24) / Math.max(1, queue.length);
  queue.forEach((type, i) => {
    if (!SHAPES[type]) return;
    const alpha = i === 0 ? 1 : 0.55;
    drawMini(ctx, type, canvas.width / 2, startY + slotH * (i + 0.5), slotH * 0.72);
  });
}

export function drawHold(canvas, type) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!type) return;
  drawMini(ctx, type, canvas.width / 2, canvas.height / 2, 84);
}