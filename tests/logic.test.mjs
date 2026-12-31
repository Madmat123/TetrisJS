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
  h.queue = ['T', 'I', 'S'];
  const firstType = h.piece.type;
  const held = hold(h);
  assert(held.hold === firstType, 'hold stores current piece');
  assert(held.piece.type === 'T', 'hold swaps in the next queued piece');
  assert(held.canHold === false, 'hold cannot be used again until the piece locks');
  assert(hold(held) === held, 'a second hold in a row is ignored');

  // After the swapped-in piece locks, hold becomes available again and swaps back.
  const atBottom = { ...held, piece: { ...held.piece, y: 18 } };
  const locked = lockPiece(atBottom);
  const after = afterClear(locked);
  assert(after.canHold === true, 'hold is available again after the piece locks');
  const swappedBack = hold(after);
  assert(swappedBack.piece.type === firstType, 'hold swaps back the stored piece');
  assert(swappedBack.canHold === false, 'hold is spent again after swapping');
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

export function testGameOver() {
  const blockTopRows = (board, rows, fromCol = 1) => {
    for (let y = 0; y < rows; y++) {
      for (let x = fromCol; x < 10; x++) board[y][x] = 'T';
    }
  };

  // Top-out when a line clear finishes and the next piece cannot spawn.
  const g1 = makeGame();
  g1.board = createEmptyBoard();
  blockTopRows(g1.board, 3);
  for (let x = 0; x < 9; x++) g1.board[19][x] = 'T';
  g1.queue = ['O', 'I', 'T'];
  g1.piece = createPiece('O');
  g1.piece.x = 8;
  g1.piece.y = 18; // completes row 19, no other row clears
  const locked = lockPiece(g1);
  assert(locked.cleared === 1, 'setup clears exactly one line');
  const afterLineClear = afterClear(locked);
  assert(collides(afterLineClear.board, afterLineClear.piece), 'next piece spawns into the stack');
  assert(afterLineClear.status === 'over', 'game ends after a line clear tops out the board');

  // Top-out when a piece locks without clearing and the next piece cannot spawn.
  const g2 = makeGame();
  g2.board = createEmptyBoard();
  blockTopRows(g2.board, 3);
  g2.queue = ['O', 'I', 'T'];
  g2.piece = createPiece('O');
  g2.piece.x = 0;
  g2.piece.y = 18;
  const locked2 = lockPiece(g2);
  assert(locked2.cleared === 0, 'setup clears no lines');
  const afterLock = afterClear(locked2);
  assert(afterLock.status === 'over', 'game ends when the next piece cannot spawn');

  // Top-out on hold swap.
  const g3 = makeGame();
  g3.board = createEmptyBoard();
  blockTopRows(g3.board, 3);
  g3.hold = null;
  g3.canHold = true;
  g3.queue = ['O', 'I', 'T'];
  const afterHold = hold(g3);
  assert(afterHold.status === 'over', 'game ends when a held piece cannot spawn');

  // Full simulation: unreachable pieces stack up and end the game.
  let s = startGame();
  let guard = 0;
  while (s.status !== 'over' && guard++ < 2000) {
    s = step(s, 1000);
    if (s.status === 'clear') s = afterClear(s);
  }
  assert(s.status === 'over', 'game ends when the stack reaches the top');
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
  testGameOver,
];

for (const t of tests) t();
console.log(`All ${tests.length} logic test groups passed`);