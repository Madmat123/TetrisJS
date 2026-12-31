import {
  createEmptyBoard,
  createPiece,
  collides,
  mergePiece,
  clearLines,
  scoreForLines,
  gravityDelay,
  rotatePiece,
} from '../src/logic/board.js';
import {
  startGame,
  move,
  rotate,
  hardDrop,
  hold,
  step,
  lockPiece,
  afterClear,
} from '../src/logic/game.js';

function assert(cond, msg) {
  if (!cond) throw new Error('FAIL: ' + msg);
}

export function makeGame() {
  const g = startGame();
  g.piece = createPiece('O');
  g.piece.x = 4;
  g.piece.y = 0;
  return g;
}

export function testBoard() {
  const empty = createEmptyBoard();
  assert(empty.length === 20, 'board has 20 rows');
  assert(empty[0].length === 10, 'board has 10 columns');
  assert(empty.every((r) => r.every((c) => c === null)), 'board starts empty');

  const piece = createPiece('T');
  assert(piece.type === 'T', 'piece has type');
  assert(piece.shape.length === 3, 'T shape is 3x3');

  let t = createPiece('T');
  let count = 0;
  for (let i = 0; i < 4; i++) {
    count = t.shape.flat().filter(Boolean).length;
    t = rotatePiece(t, 1);
  }
  assert(count === 4, 'rotation preserves cell count');

  const rightPiece = createPiece('O');
  rightPiece.x = 8;
  rightPiece.y = 18;
  assert(!collides(empty, rightPiece), 'O fits at right edge');
  assert(collides(empty, { ...rightPiece, x: 9 }), 'O collides past right edge');
  assert(collides(empty, { ...rightPiece, y: 19 }), 'O collides at bottom');
}

export function testLineClears() {
  const b = createEmptyBoard();
  for (let x = 0; x < 10; x++) b[19][x] = 'T';
  b[17][3] = 'T';
  const { board: after, cleared } = clearLines(b);
  assert(cleared === 1, 'one line cleared');
  assert(after.length === 20, 'board stays 20 rows');
  assert(after[19].every((c) => c === null), 'bottom row cleared');
  assert(after[18][3] === 'T', 'block above shifted down one row');

  const b2 = createEmptyBoard();
  for (let y = 18; y < 20; y++) for (let x = 0; x < 10; x++) b2[y][x] = 'T';
  const res2 = clearLines(b2);
  assert(res2.cleared === 2, 'two lines cleared');
  assert(res2.board.every((r) => r.every((c) => c === null)), 'board empty after clearing 2');
}

export function testScoring() {
  assert(scoreForLines(1, 1) === 100, 'single line 100 at level 1');
  assert(scoreForLines(4, 1) === 800, 'tetris 800 at level 1');
  assert(scoreForLines(4, 3) === 2400, 'tetris scaled by level');
  assert(scoreForLines(0, 5) === 0, 'no lines no score');
  assert(gravityDelay(1) === 800, 'level 1 gravity 800ms');
  assert(gravityDelay(1) > gravityDelay(10), 'gravity speeds up with level');
}

export function testLocking() {
  const g = makeGame();
  g.board = createEmptyBoard();
  g.piece = createPiece('O');
  g.piece.x = 3;
  g.piece.y = 18;
  const locked = lockPiece(g);
  assert(locked.status === 'clear', 'piece locks and enters clear state');
  assert(locked.board[18][3] === 'O', 'piece merged into board');
  g.queue.length = 0;
  g.queue.push('T');
  const next = afterClear(locked);
  assert(next.status === 'running', 'game resumes after clear');
  assert(next.piece.type === 'T', 'next queued piece spawned');
  assert(next.score === 0, 'locking an O piece with no clear scores 0');
}

export function testMoves() {
  let g = makeGame();
  g.board = createEmptyBoard();
  g = move(g, -1);
  assert(g.piece.x === 3, 'move left updates x');
  g = move(g, 1);
  assert(g.piece.x === 4, 'move right restores x');
  g = rotate(g, 1);
  assert(g.piece, 'rotate works');
}

export function testHardDrop() {
  const hd = makeGame();
  hd.board = createEmptyBoard();
  const dropped = hardDrop(hd);
  assert(dropped.piece.y === 18, 'hard drop reaches bottom row');
  const rowsDropped = 18 - hd.piece.y;
  assert(dropped.score === hd.score + rowsDropped * 2, 'hard drop awards 2 points per row');
  assert(dropped.status === 'clear', 'hard drop locks the piece');
}

export function testHold() {
  const h = makeGame();
  h.board = createEmptyBoard();
  h.hold = null;
  h.canHold = true;
  const firstType = h.piece.type;
  const held = hold(h);
  assert(held.hold === firstType, 'hold stores current piece');
  assert(held.piece.type !== firstType, 'hold swaps in the held piece');
}

export function testStepLocks() {
  const g = makeGame();
  g.board = createEmptyBoard();
  g.piece = createPiece('O');
  g.piece.x = 4;
  g.piece.y = 18;
  let s = g;
  for (let i = 0; i < 300; i++) {
    s = step(s, 1000);
    if (s.status === 'clear') s = afterClear(s);
    if (s.status === 'over') break;
  }
  assert(s.board.flat().filter(Boolean).length > 0, 'board retains blocks after stepping');
}

const tests = [
  testBoard,
  testLineClears,
  testScoring,
  testLocking,
  testMoves,
  testHardDrop,
  testHold,
  testStepLocks,
];

for (const t of tests) t();
console.log(`All ${tests.length} logic test groups passed`);