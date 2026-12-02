// main.js — bootstrap, input wiring, and the countdown.
// A staged ?shot= state renders frozen for the camera; otherwise the game
// starts on the how-to-play screen and runs on a 120-second clock.
import { TOTAL_ROUNDS, TIME_LIMIT_SECONDS } from './config.js';
import { finishGame, formatTime, newGame, startRound } from './state.js';
import { bothPicked, forge, pickHalf } from './build.js';
import { clickGap, hoverGap } from './split.js';
import { mulberry32 } from './words.js';
import { hideOverlay, renderAll, renderHeader, renderStage, renderSide, showEnd, showStart } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let state = null;
let timerId = null;
let advancing = false;

function tick() {
  if (!state || !state.timerOn) return;
  state.timeLeft -= 1;
  renderHeader(state);
  if (state.timeLeft <= 0) {
    clearInterval(timerId);
    timerId = null;
    finishGame(state);
    renderAll(state);
    showEnd(state);
  }
}

function startTimer() {
  if (timerId) clearInterval(timerId);
  state.timerOn = true;
  timerId = setInterval(tick, 1000);
}

function beginGame() {
  const seed = (Date.now() % 2147483647) >>> 0;
  state = newGame(seed);
  state.phase = 'playing';
  hideOverlay();
  startRound(state, 0, mulberry32(seed ^ 0x9e3779b9));
  renderAll(state);
  startTimer();
}

function advance() {
  if (advancing) return;
  advancing = true;
  setTimeout(() => {
    advancing = false;
    if (!state) return;
    if (state.roundIndex + 1 >= TOTAL_ROUNDS) {
      // The last round is done: mark the deck finished so finishGame pays
      // the time bonus and the end screen says the forge is complete.
      if (timerId) { clearInterval(timerId); timerId = null; }
      state.roundIndex = TOTAL_ROUNDS;
      finishGame(state);
      renderAll(state);
      showEnd(state);
      return;
    }
    startRound(state, state.roundIndex + 1, mulberry32((state.seed + state.roundIndex + 1) >>> 0));
    renderAll(state);
  }, 1100);
}

function refresh() {
  renderAll(state);
}

// ---- input: clicks on the stage (tiles, gaps, forge button) ----
document.getElementById('stage').addEventListener('click', (event) => {
  if (!state || state.phase !== 'playing' || state.round.done) return;
  const tile = event.target.closest('.tile');
  if (tile) {
    pickHalf(state, tile.dataset.side, Number(tile.dataset.index));
    refresh();
    return;
  }
  if (event.target.closest('#forgeBtn')) {
    if (!bothPicked(state)) return;
    const result = forge(state);
    refresh();
    if (result.correct) advance();
    return;
  }
  const gap = event.target.closest('.gap');
  if (gap) {
    const result = clickGap(state, Number(gap.dataset.gap));
    refresh();
    if (result.correct) advance();
  }
});

document.getElementById('stage').addEventListener('mouseover', (event) => {
  if (!state || state.phase !== 'playing' || !state.round || state.round.kind !== 'split' || state.round.done) return;
  const gap = event.target.closest('.gap');
  if (gap) {
    hoverGap(state, Number(gap.dataset.gap));
    renderStage(state);
  }
});

// ---- input: keyboard ----
document.addEventListener('keydown', (event) => {
  if (!state || state.phase !== 'playing' || state.round.done) return;
  if (state.round.kind === 'build') {
    if (event.key === 'Enter' && bothPicked(state)) {
      const result = forge(state);
      refresh();
      if (result.correct) advance();
      return;
    }
    const letter = event.key.toUpperCase();
    if (/^[A-Z]$/.test(letter)) {
      // Type a half's first letter to pick the first matching tile.
      for (const side of ['left', 'right']) {
        const bank = state.round[side];
        const i = bank.findIndex((t) => !t.burned && !t.picked && t.text.startsWith(letter));
        if (i >= 0) {
          pickHalf(state, side, i);
          refresh();
          return;
        }
      }
    }
  } else if (/^[1-9]$/.test(event.key)) {
    const result = clickGap(state, Number(event.key));
    refresh();
    if (result.correct) advance();
  }
});

// ---- overlays: start / play again ----
document.getElementById('overlay').addEventListener('click', (event) => {
  if (event.target.closest('#startBtn') || event.target.closest('#againBtn')) {
    beginGame();
  }
});

// ---- boot ----
if (shot) {
  state = stageShot(shot);
  if (state) {
    state.timerOn = false;
    renderAll(state);
    if (shot === 'end') showEnd(state);
  } else {
    showStart();
  }
} else {
  showStart();
  // Keep the header honest behind the overlay.
  state = newGame(1);
  state.timeLeft = TIME_LIMIT_SECONDS;
  renderHeader(state);
  document.getElementById('feedback').textContent = ' ';
}
