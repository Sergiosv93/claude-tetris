# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Vanilla JS Tetris (HTML5 Canvas). No dependencies, no build, no tests, no linter. README and UI text are in Spanish.

## Run

Open `index.html` directly, or serve statically: `python -m http.server 8000` → http://localhost:8000.

## Architecture

Three files: `index.html` (DOM + canvases `#board` 300x600, `#next-canvas` 120x120, HUD, `#overlay`), `style.css`, `game.js` (all logic, loaded as classic script, `'use strict'`).

`game.js` details worth knowing:
- Global mutable state (`board`, `current`, `next`, `score`, `lines`, `level`, `dropInterval`, ...) declared on one `let` line and reset in `init()`. Restart button re-calls `init()`.
- Board is `ROWS x COLS` int grid; 0 = empty, 1–8 = piece type (8 = "tuerca", 3x3 ring with empty center), indexing `COLORS`/`PIECES` (index 0 is `null`). Shapes are square matrices; rotation is `rotateCW` + horizontal kicks `[0,-1,1,-2,2]` in `tryRotate` (no SRS, no vertical kicks).
- Game loop: `requestAnimationFrame` `loop(ts)` accumulates `dropAccum` against `dropInterval`; `draw()` every frame. Pause/game over cancel the rAF (`animId`); unpause restarts `loop`.
- Piece lifecycle: `lockPiece()` → `merge()` → `clearLines()` (score = `LINE_SCORES[n] * level`, level = lines/10+1, `dropInterval = max(100, 1000-(level-1)*90)`) → `spawn()` (promotes `next`; collision on spawn → `endGame()`).
- Bomb power-up (type `BOMB` = 9, 1 cell): in `COLORS` but not `PIECES` (so never randomly drawn), never stored in `board`. `clearLines()` sets `bombPending` when crossing a multiple of `BOMB_EVERY` (5) lines → `spawn()` puts it in `next`. On lock, `lockPiece()` calls `explode()` instead of `merge()`/`clearLines()`: clears 3x3, +`BOMB_SCORE`*level per block, no gravity.
- Soft drop +1/cell, hard drop +2/cell. Ghost piece via `ghostY()`. Randomizer is pure random (no 7-bag).
- Controls: arrows, ↑/X rotate, Space hard drop, P pause (keydown handler at bottom).
