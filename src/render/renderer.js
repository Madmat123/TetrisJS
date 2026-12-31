import { collides, getEmptyCells } from '../logic/board.js';

const BLOCK = 30;
const COLS = 10;
const ROWS = 20;

const glowFor = (type) => {
  switch (type) {
    case 'I':
      return 'rgba(34, 211, 238, 0.9)';
    case 'J':
      return 'rgba(59, 130, 246, 0.9)';
    case 'L':
      return 'rgba(249, 115, 22, 0.9)';
    case 'O':
      return 'rgba(250, 204, 21, 0.9)';
    case 'S':
      return 'rgba(34, 197, 94, 0.9)';
    case 'T':
      return 'rgba(168, 85, 247, 0.9)';
    case 'Z':
      return 'rgba(239, 68, 68, 0.9)';
    default:
      return 'rgba(148, 163, 184, 0.9)';
  }
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = COLS * BLOCK;
  canvas.height = ROWS * BLOCK;
  return { ctx, canvas, block: BLOCK };
}

export function drawCell(ctx, x, y, size, color, opts = {}) {
  const { alpha = 1, glow = 0, highlight = false } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (glow > 0) {
    ctx.shadowColor = color;
    ctx.shadowBlur = glow;
  }
  ctx.fillStyle = color;
  ctx.fillRect(x, y, size, size);
  if (highlight) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(x, y, size, size * 0.28);
    ctx.fillRect(x, y, size * 0.28, size);
  }
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
  ctx.restore();
}

export function drawBoard(ctx, board, block, { ghost = null, flash = null } = {}) {
  ctx.clearRect(0, 0, board[0].length * block, board.length * block);

  for (let y = 0; y < board.length; y++) {
    for (let x = 0; x < board[y].length; x++) {
      const type = board[y][x];
      if (!type) continue;
      let alpha = 1;
      let glow = 0;
      if (flash && flash.row === y && flash.col === x) {
        alpha = 0.4;
        glow = 24;
      }
      drawCell(ctx, x * block, y * block, block, glowFor(type), { alpha, glow });
    }
  }

  if (ghost) {
    for (const { x, y } of ghost.cells) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = glowFor(ghost.type);
      ctx.lineWidth = 2;
      ctx.strokeRect(x * block + 3, y * block + 3, block - 6, block - 6);
      ctx.restore();
    }
  }
}

export function drawPiece(ctx, piece, block, alpha = 1) {
  if (!piece) return;
  for (const { x, y } of getEmptyCells(piece.shape)) {
    drawCell(ctx, (piece.x + x) * block, (piece.y + y) * block, block, glowFor(piece.type), {
      alpha,
      glow: 14,
      highlight: true,
    });
  }
}

export function computeGhost(board, piece, block) {
  if (!piece) return null;
  let dropY = piece.y;
  while (!collides(board, { ...piece, y: dropY + 1 })) dropY++;
  const cells = [];
  for (const { x, y } of getEmptyCells(piece.shape)) {
    const yy = dropY + y;
    if (yy >= 0) cells.push({ x: piece.x + x, y: yy });
  }
  return { type: piece.type, cells };
}