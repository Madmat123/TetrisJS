# Neon Tetris

A refreshed, modular Tetris built with Vite and vanilla JavaScript. Same classic blocks, a lot more feel.

## Features

- **Modular architecture** — pure game logic (`src/logic`) separate from rendering (`src/render`) and audio (`src/audio`), so it is easy to test and extend.
- **7-bag randomizer** — fairer piece distribution than pure random.
- **Next queue (3)** and **Hold** (with the standard once-per-piece limit).
- **Scoring** with combos and level-ups (10 lines per level), soft-drop and hard-drop points.
- **Ghost piece** showing where the current block will land.
- **Line-clear animation** with particle bursts and sound effects (Web Audio, no assets).
- **Levels** that speed up gravity as you clear lines.
- **Keyboard + touch** controls, local high-score persistence, pause/restart, game-over screen.
- **Responsive layout** — desktop, portrait-phone (compact) and landscape-phone modes; desktop UI scales to fit large monitors.
- **Top 10 leaderboard** — after game over the top 10 scores are shown; top-10 finishers can save a name. Scores are kept by a tiny zero-dependency Node API (`server/leaderboard.mjs`); if the API is unreachable the game falls back to a leaderboard stored in `localStorage`.

## Controls

| Action | Key |
| --- | --- |
| Move left/right | `←` `→` or `A` `D` |
| Rotate | `↑` or `W` |
| Soft drop | `↓` or `S` |
| Hard drop | `Space` |
| Hold | `C` or `Shift` |
| Pause / resume | `P` or `Esc` |
| Restart | `R` |
| Start | `Enter` or the Start button |

On touch devices, tap the board to rotate, swipe horizontally to move, and swipe down to soft-drop (a long swipe down hard-drops). An on-screen pad adds Left/Right/Rotate/Down/Hold/Drop buttons, and the layout scales to fit a phone screen.

## Develop

```bash
npm install
npm run dev      # local dev server (proxies /api to 127.0.0.1:3010)
npm run build    # production build into dist/
npm run preview  # preview the production build
npm test         # run the pure-logic test suite

# leaderboard API (optional for local play; without it the game uses localStorage)
PORT=3010 node server/leaderboard.mjs
```

## Project layout

```
index.html              app markup and layout
src/main.js             loop, input, UI wiring
src/logic/board.js      board, pieces, collision, rotation, clearing, scoring
src/logic/game.js       game state machine: spawn, move, rotate, hold, lock, step
src/render/             canvas rendering (board, piece, ghost, next/hold, particles)
src/audio/sfx.js        tiny Web Audio synth (no audio files)
server/leaderboard.mjs  leaderboard API (Node stdlib only, JSON storage)
deploy/                 systemd unit for the API on the VPS
tests/logic.test.mjs    pure-logic tests (run with `npm test`)
```

The old single-file implementation (`main.js`) and the Vite scaffold scaffolding (`counter.js`,
`public/vite.svg`, `javascript.svg`) were removed during the rebuild.

### Leaderboard API

`GET /api/leaderboard` → `{ "scores": [{ name, score, lines, level, date }, …] }` (top 10).
`POST /api/leaderboard` with `{ name, score, lines, level }` → `{ qualified, rank, scores }`.
Names are limited to 12 characters, scores are validated, and submissions are rate-limited per IP.
Data is stored in `DATA_FILE` (`/var/lib/tetris-leaderboard/scores.json` in production).