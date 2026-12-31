import './style.css';
import {
  startGame,
  move,
  rotate,
  hardDrop,
  hold,
  step,
  afterClear,
} from './logic/game.js';
import { createRenderer, drawBoard, drawPiece, computeGhost } from './render/renderer.js';
import { drawNext, drawHold } from './render/mini.js';
import { sfx } from './audio/sfx.js';
import { createParticles, updateParticles, drawParticles, burst } from './render/particles.js';
import { COLORS, SHAPES } from './logic/board.js';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;
const CLEAR_ANIM_MS = 200;

const boardCanvas = document.getElementById('board');
const nextCanvas = document.getElementById('next');
const holdCanvas = document.getElementById('hold');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const levelEl = document.getElementById('level');
const linesEl = document.getElementById('lines');
const startBtn = document.getElementById('start');
const pauseBtn = document.getElementById('pause');
const restartBtn = document.getElementById('restart');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayText = document.getElementById('overlay-text');
const overlayBtn = document.getElementById('overlay-btn');

const renderer = createRenderer(boardCanvas);
renderer.block = BLOCK;
renderer.canvas.width = COLS * BLOCK;
renderer.canvas.height = ROWS * BLOCK;
const { ctx } = renderer;

let highScore = Number(localStorage.getItem('tetris.highScore') ?? 0);
bestEl.textContent = highScore;

let game = null;
let particles = [];
let clearRows = null;
let clearStart = 0;
let lastTime = 0;
let rafId = null;

function overlayShow(title, text, btnLabel) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  overlayBtn.textContent = btnLabel;
  overlay.classList.remove('hidden');
}

function overlayHide() {
  overlay.classList.add('hidden');
}

function updateHud() {
  if (!game) return;
  scoreEl.textContent = game.score;
  bestEl.textContent = Math.max(highScore, game.score);
  levelEl.textContent = game.level;
  linesEl.textContent = game.lines;
}

function drawBoardBackdrop() {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if ((x + y) % 2 === 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
        ctx.fillRect(x * BLOCK, y * BLOCK, BLOCK, BLOCK);
      }
    }
  }
}

function updateMinis() {
  if (!game) return;
  drawNext(nextCanvas, game.queue.slice(0, 3));
  drawHold(holdCanvas, game.hold);
}

function render() {
  if (!game) return;
  drawBoardBackdrop();
  const ghost = computeGhost(game.board, game.piece, BLOCK);
  drawBoard(ctx, game.board, BLOCK, { ghost });
  drawPiece(ctx, game.piece, BLOCK);
  drawParticles(ctx, particles, BLOCK);
  updateMinis();
}

function maybeStartClear() {
  if (!game || game.status !== 'clear' || clearRows) return;
  if (game.cleared > 0) {
    const emptyRows = [];
    game.board.forEach((row, y) => {
      if (row.every((cell) => !cell)) emptyRows.push(y);
    });
    clearRows = emptyRows;
    clearStart = performance.now();
    for (const y of emptyRows) {
      for (let x = 0; x < COLS; x++) {
        const type = game.board[y][x];
        if (type) particles.push(...burst(game.board, BLOCK, x, y, COLORS[type] ?? '#fff', 6));
      }
    }
    sfx.clear(game.cleared);
  } else {
    game = afterClear(game);
  }
}

function endGame() {
  if (!game) return;
  running = false;
  if (game.score > highScore) {
    highScore = game.score;
    localStorage.setItem('tetris.highScore', String(highScore));
  }
  updateHud();
  startBtn.disabled = false;
  restartBtn.disabled = false;
  pauseBtn.disabled = true;
  pauseBtn.textContent = 'Pause';
  overlayShow('Game Over', `You scored ${game.score} points and cleared ${game.lines} lines.`, 'Play Again');
  sfx.gameOver();
  render();
}

let running = false;

function startNewGame() {
  game = startGame();
  particles = [];
  clearRows = null;
  overlayHide();
  running = true;
  startBtn.disabled = true;
  restartBtn.disabled = false;
  pauseBtn.disabled = false;
  pauseBtn.textContent = 'Pause';
  updateHud();
  render();
}

function setPaused(paused) {
  if (!game || game.status !== 'running') return;
  game = { ...game, paused };
  pauseBtn.textContent = paused ? 'Resume' : 'Pause';
}

const actions = {
  moveLeft: () => { game = move(game, -1); sfx.move(); render(); },
  moveRight: () => { game = move(game, 1); sfx.move(); render(); },
  rotate: () => { game = rotate(game, 1); sfx.rotate(); render(); },
  soft: () => { if (game) game = { ...game, softDrop: true }; },
  hard: () => {
    if (!game) return;
    const before = game.score;
    game = hardDrop(game);
    if (game.score > before) sfx.drop();
    render();
  },
  hold: () => {
    if (!game) return;
    game = hold(game);
    sfx.hold();
    updateHud();
    render();
  },
  togglePause: () => {
    if (!game || game.status !== 'running') return;
    setPaused(!game.paused);
  },
};

document.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  switch (e.code) {
    case 'ArrowLeft':
    case 'KeyA':
      e.preventDefault();
      actions.moveLeft();
      break;
    case 'ArrowRight':
    case 'KeyD':
      e.preventDefault();
      actions.moveRight();
      break;
    case 'ArrowUp':
    case 'KeyW':
      e.preventDefault();
      actions.rotate();
      break;
    case 'ArrowDown':
    case 'KeyS':
      e.preventDefault();
      actions.soft();
      break;
    case 'Space':
      e.preventDefault();
      actions.hard();
      break;
    case 'KeyC':
    case 'ShiftLeft':
    case 'ShiftRight':
      e.preventDefault();
      actions.hold();
      break;
    case 'KeyP':
    case 'Escape':
      e.preventDefault();
      actions.togglePause();
      break;
    case 'KeyR':
      e.preventDefault();
      startNewGame();
      break;
    case 'Enter':
      if (!game || game.status !== 'running') startNewGame();
      break;
    default:
      break;
  }
});

document.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowDown' || e.code === 'KeyS') {
    if (game) game = { ...game, softDrop: false };
  }
});

startBtn.addEventListener('click', () => { sfx.unlock(); startNewGame(); });
restartBtn.addEventListener('click', () => { sfx.unlock(); startNewGame(); });
pauseBtn.addEventListener('click', () => { sfx.unlock(); actions.togglePause(); });
overlayBtn.addEventListener('click', () => { sfx.unlock(); startNewGame(); });

boardCanvas.addEventListener('touchstart', (e) => {
  const t = e.changedTouches[0];
  boardCanvas._touchX = t.clientX;
  boardCanvas._touchY = t.clientY;
}, { passive: true });

boardCanvas.addEventListener('touchmove', (e) => {
  e.preventDefault();
  const t = e.changedTouches[0];
  const dx = t.clientX - (boardCanvas._touchX ?? t.clientX);
  if (Math.abs(dx) > 24) {
    actions.moveLeft();
    boardCanvas._touchX = t.clientX;
  }
}, { passive: false });

boardCanvas.addEventListener('touchend', (e) => {
  const t = e.changedTouches[0];
  const dy = t.clientY - (boardCanvas._touchY ?? t.clientY);
  if (Math.abs(dy) > 40) actions.hard();
  else actions.rotate();
});

function loop(now) {
  const dt = Math.min(50, now - lastTime);
  lastTime = now;

  if (game && game.status === 'running' && !game.paused) {
    game = step(game, dt, { softDrop: game.softDrop });
    maybeStartClear();
    updateHud();
  } else if (game && game.status === 'clear') {
    maybeStartClear();
    if (clearRows && performance.now() - clearStart >= CLEAR_ANIM_MS) {
      clearRows = null;
      if (game?.status === 'clear') game = afterClear(game);
    }
  }

  if (running && game && game.status === 'over') {
    endGame();
  }

  particles = updateParticles(particles, dt / 16.67);
  render();
  rafId = requestAnimationFrame(loop);
}

lastTime = performance.now();
rafId = requestAnimationFrame(loop);

drawNext(nextCanvas, []);
drawHold(holdCanvas, null);
overlayShow('Ready?', 'Press Start or hit Enter to play', 'Start');