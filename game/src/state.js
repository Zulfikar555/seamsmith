// state.js — the whole game state in one plain object, plus the score math.
// No DOM here: render.js reads this, build.js and split.js change it.
import {
  BASE_POINTS,
  STREAK_BONUS_CAP,
  STREAK_BONUS_PER,
  TIME_BONUS_PER_SECOND,
  TIME_LIMIT_SECONDS,
  TOTAL_ROUNDS,
  WRONG_FORGE_PENALTY,
  WRONG_SEAM_PENALTY,
} from './config.js';
import { buildBanks, buildDeck, mulberry32 } from './words.js';

export function newGame(seed) {
  const rand = mulberry32(seed);
  return {
    seed,
    phase: 'start', // start | playing | roundEnd | over
    deck: buildDeck(rand),
    roundIndex: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    forged: [], // { word, a, b, kind, points } in play order
    timeLeft: TIME_LIMIT_SECONDS,
    timerOn: false,
    // Per-round working state, rebuilt by startRound().
    round: null,
  };
}

/** Set up the working state for deck[i]: banks for BUILD, gaps for SPLIT. */
export function startRound(state, i, rand) {
  const entry = state.deck[i];
  const round = {
    entry,
    kind: entry.kind,
    level: entry.level,
    done: false,
    message: '',
  };
  if (entry.kind === 'build') {
    const banks = buildBanks(entry, rand);
    round.left = banks.left.map((text) => ({ text, burned: false, picked: false }));
    round.right = banks.right.map((text) => ({ text, burned: false, picked: false }));
    round.leftPick = null;
    round.rightPick = null;
  } else {
    round.triedGaps = new Set();
    round.hoverGap = null;
  }
  state.round = round;
  state.roundIndex = i;
  return round;
}

export function currentRound(state) {
  return state.deck[state.roundIndex];
}

export function roundsDone(state) {
  return state.roundIndex >= TOTAL_ROUNDS;
}

/** Points for a correct round: base by level plus a streak bonus. */
export function awardCorrect(state) {
  const entry = currentRound(state);
  state.streak += 1;
  state.bestStreak = Math.max(state.bestStreak, state.streak);
  const bonus = Math.min(state.streak * STREAK_BONUS_PER, STREAK_BONUS_CAP);
  const points = BASE_POINTS[entry.level] + bonus;
  state.score += points;
  state.forged.push({
    word: entry.word,
    a: entry.a,
    b: entry.b,
    kind: entry.kind,
    points,
  });
  state.round.done = true;
  return points;
}

export function penaliseForge(state) {
  state.score = Math.max(0, state.score - WRONG_FORGE_PENALTY);
  state.streak = 0;
}

export function penaliseSeam(state) {
  state.score = Math.max(0, state.score - WRONG_SEAM_PENALTY);
  state.streak = 0;
}

export function timeBonus(state) {
  return state.timeLeft * TIME_BONUS_PER_SECOND;
}

export function finishGame(state) {
  state.phase = 'over';
  state.timerOn = false;
  if (state.roundIndex >= TOTAL_ROUNDS) {
    state.score += timeBonus(state);
  }
}

/** mm:ss for the timer readout. */
export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** A word with its seam marked: FIRE·FLY. The seam grammar, used everywhere. */
export function seamText(entry) {
  return `${entry.a}·${entry.b}`;
}
