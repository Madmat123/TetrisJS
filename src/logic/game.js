import {
  COLS,
  ROWS,
  SHAPES,
  collides,
  mergePiece,
  clearLines,
  scoreForLines,
  gravityDelay,
  createPiece,
  rotatePiece,
} from './board.js';

export const LOCK_DELAY = 450;
export const SOFT_DROP_DELAY = 45;

const TYPES = Object.keys(SHAPES);

function randomType() {
  return TYPES[Math.floor(Math.random() * TYPES.length)];
}

export function createEmptyGame() {
  return {
    board: Array.from({ length: ROWS }, () => Array(COLS).fill(null)),
    piece: null,
    queue: [],
    hold: null,
    canHold: true,
    score: 0,
    lines: 0,
    level: 1,
    combo: 0,
    status: 'ready',
    lockTimer: 0,
    lockResets: 0,
    dropTimer: 0,
  };
}

function refillQueue(game, count = 3) {
  while (game.queue.length < count) {
    game.queue.push(randomType());
  }
}

function spawnPiece(game, type) {
  const piece = createPiece(type);
  game.piece = piece;
  game.lockTimer = 0;
  game.lockResets = 0;
  if (collides(game.board, piece)) {
    game.status = 'over';
  }
}

export function startGame() {
  const game = createEmptyGame();
  refillQueue(game, 3);
  game.status = 'running';
  spawnPiece(game, game.queue.shift());
  return game;
}

export function move(game, dx) {
  if (game.status !== 'running') return game;
  const moved = { ...game.piece, x: game.piece.x + dx };
  if (!collides(game.board, moved)) {
    return { ...game, piece: moved, lockResets: 0, lockTimer: 0 };
  }
  return game;
}

export function hardDrop(game) {
  if (game.status !== 'running') return game;
  let dropped = game.piece;
  let score = game.score;
  while (!collides(game.board, { ...dropped, y: dropped.y + 1 })) {
    dropped = { ...dropped, y: dropped.y + 1 };
    score += 2;
  }
  return lockPiece({ ...game, piece: dropped, score });
}

export function rotate(game, dir = 1) {
  if (game.status !== 'running') return game;
  const rotated = rotatePiece(game.piece, dir);
  if (!collides(game.board, rotated)) {
    return { ...game, piece: rotated, lockTimer: 0, lockResets: 0 };
  }
  const wallShifts = [1, -1, 2, -2];
  for (const shift of wallShifts) {
    const shifted = { ...rotated, x: rotated.x + shift };
    if (!collides(game.board, shifted)) {
      return { ...game, piece: shifted, lockTimer: 0, lockResets: 0 };
    }
  }
  return game;
}

export function hold(game) {
  if (game.status !== 'running' || !game.canHold) return game;
  const currentType = game.piece.type;
  const heldType = game.hold;
  game.canHold = false;
  const next = { ...game, hold: currentType };
  if (heldType === null) {
    const type = game.queue.shift();
    game.queue.push(randomType());
    spawnPiece(next, type);
    return { ...next, canHold: true };
  }
  spawnPiece(next, heldType);
  next.canHold = true;
  return next;
}

export function lockPiece(game) {
  if (game.status !== 'running' || !game.piece) return game;

  const merged = mergePiece(game.board, game.piece);
  const { board, cleared } = clearLines(merged);

  let score = game.score;
  let lines = game.lines;
  let combo = game.combo;

  if (cleared > 0) {
    combo = cleared > 1 ? combo + 1 : 0;
    const gained = scoreForLines(cleared, game.level) * (1 + combo);
    score += gained;
    lines += cleared;
    const nextLevel = Math.floor(lines / 10) + 1;
    return {
      ...game,
      board,
      score,
      lines,
      level: nextLevel > game.level ? nextLevel : game.level,
      combo,
      cleared,
      lastScore: gained,
      status: 'clear',
    };
  }

  return { ...game, board, combo: 0, cleared: 0, lastScore: 0, status: 'clear' };
}

export function afterClear(game) {
  if (game.status !== 'clear') return game;
  const type = game.queue.shift();
  game.queue.push(randomType());
  const next = { ...game, status: 'running' };
  spawnPiece(next, type);
  return { ...next, status: 'running' };
}

export function step(game, dt, { softDrop = false } = {}) {
  if (game.status !== 'running') return game;

  const delay = softDrop ? SOFT_DROP_DELAY : gravityDelay(game.level);
  game = { ...game, dropTimer: game.dropTimer + dt };

  const below = { ...game.piece, y: game.piece.y + 1 };

  if (collides(game.board, below)) {
    game.lockTimer += dt;
    if (game.lockTimer >= LOCK_DELAY) {
      return lockPiece(game);
    }
    return game;
  }

  game.lockTimer = 0;

  if (game.dropTimer < delay) return game;

  game = { ...game, dropTimer: 0 };
  return { ...game, piece: below };
}