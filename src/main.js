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
const touchPad = document.getElementById('touch-pad');
const compactQuery = window.matchMedia('(max-width: 820px)');
const landscapeQuery = window.matchMedia('(orientation: landscape) and (max-height: 620px)');
const isTouchDevice = window.matchMedia('(hover: none) and (pointer: coarse)').matches;

const renderer = createRenderer(boardCanvas);
const { ctx } = renderer;

function resizeBoardCanvas() {
  const rect = boardCanvas.getBoundingClientRect();
  const cssWidth = rect.width || COLS * BLOCK;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.min(1000, Math.max(1, Math.round(cssWidth * dpr)));
  const height = width * 2;
  if (boardCanvas.width !== width || boardCanvas.height !== height) {
    boardCanvas.width = width;
    boardCanvas.height = height;
  }
  const scale = width / (COLS * BLOCK);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
}

if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(resizeBoardCanvas).observe(boardCanvas);
}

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
  ctx.clearRect(0, 0, COLS * BLOCK, ROWS * BLOCK);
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

function runPadAction(act) {
  if (act === 'left') actions.moveLeft();
  else if (act === 'right') actions.moveRight();
  else if (act === 'rotate') actions.rotate();
  else if (act === 'down') {
    if (game) game = { ...game, softDrop: true };
  } else if (act === 'drop') actions.hard();
  else if (act === 'hold') actions.hold();
}

let touchDelay = null;
let touchRepeat = null;

function stopRepeat() {
  if (touchDelay) {
    clearTimeout(touchDelay);
    touchDelay = null;
  }
  if (touchRepeat) {
    clearInterval(touchRepeat);
    touchRepeat = null;
  }
  if (game && game.softDrop) game = { ...game, softDrop: false };
}

touchPad.addEventListener('pointerdown', (e) => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  e.preventDefault();
  const act = btn.dataset.act;
  if (act === 'left' || act === 'right') stopRepeat();
  runPadAction(act);
  if (act === 'left' || act === 'right') {
    touchDelay = setTimeout(() => {
      touchRepeat = setInterval(() => runPadAction(act), 80);
    }, 180);
  }
});

touchPad.addEventListener('pointerup', stopRepeat);
touchPad.addEventListener('pointercancel', stopRepeat);
touchPad.addEventListener('contextmenu', (e) => e.preventDefault());

let touch = null;

boardCanvas.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1) return;
  const t = e.touches[0];
  touch = { x: t.clientX, y: t.clientY, startX: t.clientX, startY: t.clientY, axis: null, moved: false };
  e.preventDefault();
}, { passive: false });

boardCanvas.addEventListener('touchmove', (e) => {
  if (!touch) return;
  e.preventDefault();
  const t = e.touches[0];
  if (!touch.axis) {
    const totalX = t.clientX - touch.startX;
    const totalY = t.clientY - touch.startY;
    if (Math.hypot(totalX, totalY) > 12) {
      touch.axis = Math.abs(totalX) >= Math.abs(totalY) ? 'x' : 'y';
    }
  }
  const dx = t.clientX - touch.x;
  const dy = t.clientY - touch.y;
  if (touch.axis === 'x' && Math.abs(dx) >= 24) {
    runPadAction(dx > 0 ? 'right' : 'left');
    touch.x = t.clientX;
    touch.moved = true;
  } else if (touch.axis === 'y' && dy >= 22) {
    if (game) game = { ...game, softDrop: true };
    touch.y = t.clientY;
    touch.moved = true;
  }
}, { passive: false });

function endBoardTouch(e) {
  if (!touch) return;
  const state = touch;
  touch = null;
  if (game && game.softDrop) game = { ...game, softDrop: false };
  if (!state.moved) {
    actions.rotate();
    return;
  }
  const t = e.changedTouches && e.changedTouches[0];
  if (state.axis === 'y' && t && t.clientY - state.startY > 60) {
    actions.hard();
  }
}

boardCanvas.addEventListener('touchend', endBoardTouch);
boardCanvas.addEventListener('touchcancel', endBoardTouch);

function applyLayout() {
  const root = document.documentElement;
  const landscape = landscapeQuery.matches;
  const compact = !landscape && compactQuery.matches;
  const desktop = !compact && !landscape;

  root.classList.toggle('layout-compact', compact);
  root.classList.toggle('layout-landscape', landscape);

  const sizeCanvas = (canvas, w, h) => {
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };
  if (compact) {
    sizeCanvas(nextCanvas, 240, 80);
    sizeCanvas(holdCanvas, 120, 90);
  } else {
    sizeCanvas(nextCanvas, 240, 440);
    sizeCanvas(holdCanvas, 240, 200);
  }

  if (desktop) {
    const app = document.getElementById('app');
    const naturalW = app.offsetWidth || 696;
    const naturalH = app.offsetHeight || 646;
    const scale = Math.min(
      (window.innerWidth - 32) / naturalW,
      (window.innerHeight - 32) / naturalH,
      2.5,
    );
    root.style.setProperty('--ui-scale', Math.max(0.7, scale).toFixed(3));
  } else {
    root.style.setProperty('--ui-scale', '1');
  }

  resizeBoardCanvas();
  updateMinis();
}

compactQuery.addEventListener('change', applyLayout);
landscapeQuery.addEventListener('change', applyLayout);
window.addEventListener('resize', applyLayout);
window.addEventListener('orientationchange', applyLayout);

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

applyLayout();
drawNext(nextCanvas, []);
drawHold(holdCanvas, null);
overlayShow('Ready?', isTouchDevice ? 'Tap Start to play' : 'Press Start or hit Enter to play', 'Start');