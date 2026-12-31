export const COLS = 10;
export const ROWS = 20;

export const SHAPES = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
};

export const COLORS = {
  I: '#22d3ee',
  J: '#3b82f6',
  L: '#f97316',
  O: '#facc15',
  S: '#22c55e',
  T: '#a855f7',
  Z: '#ef4444',
};

const TYPES = Object.keys(SHAPES);

export function createEmptyBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

export function createPiece(type) {
  const shape = SHAPES[type];
  return {
    type,
    shape: shape.map((row) => row.slice()),
    x: Math.floor((COLS - shape[0].length) / 2),
    y: 0,
  };
}

export function getRandomPiece() {
  const type = TYPES[Math.floor(Math.random() * TYPES.length)];
  return createPiece(type);
}

export function rotateMatrix(matrix, dir = 1) {
  const n = matrix.length;
  const m = matrix[0].length;
  if (n !== m) {
    const rotated = Array.from({ length: m }, () => Array(n).fill(false));
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < m; x++) {
        rotated[x][n - 1 - y] = matrix[y][x];
      }
    }
    return rotated;
  }
  if (dir === 1) {
    return matrix.map((row, y) => row.map((_, x) => matrix[n - 1 - x][y]));
  }
  return matrix.map((row, y) => row.map((_, x) => matrix[x][m - 1 - y]));
}

export function rotatePiece(piece, dir = 1) {
  const shape = rotateMatrix(piece.shape, dir);
  const xShift = shape[0].length - piece.shape[0].length;
  const yShift = shape.length - piece.shape.length;
  return {
    ...piece,
    shape,
    x: piece.x - Math.floor(xShift / 2),
    y: piece.y - Math.floor(yShift / 2),
  };
}

export function getEmptyCells(shape) {
  const cells = [];
  for (let y = 0; y < shape.length; y++) {
    for (let x = 0; x < shape[y].length; x++) {
      if (shape[y][x]) cells.push({ x, y });
    }
  }
  return cells;
}

export function collides(board, piece) {
  for (const { x, y } of getEmptyCells(piece.shape)) {
    const bx = piece.x + x;
    const by = piece.y + y;
    if (bx < 0 || bx >= COLS || by >= ROWS) return true;
    if (by >= 0 && board[by][bx]) return true;
  }
  return false;
}

export function mergePiece(board, piece) {
  const next = board.map((row) => row.slice());
  for (const { x, y } of getEmptyCells(piece.shape)) {
    const by = piece.y + y;
    const bx = piece.x + x;
    if (by >= 0 && bx >= 0 && bx < COLS && by < ROWS) {
      next[by][bx] = piece.type;
    }
  }
  return next;
}

export function clearLines(board) {
  const remaining = board.filter((row) => row.some((cell) => !cell));
  const cleared = ROWS - remaining.length;
  const newBoard = Array.from({ length: cleared }, () => Array(COLS).fill(null));
  return { board: [...newBoard, ...remaining], cleared };
}

const LINE_SCORES = [0, 100, 300, 500, 800];

export function scoreForLines(cleared, level) {
  if (cleared === 0) return 0;
  return (LINE_SCORES[cleared] ?? 50) * level;
}

export function linesPerLevel(level) {
  return Math.floor((level - 1) * 10) + 10;
}

export function gravityDelay(level) {
  const base = 800;
  const min = 90;
  return Math.max(min, base - (level - 1) * 70);
}