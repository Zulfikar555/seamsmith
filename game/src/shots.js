// shots.js — deterministic staged states for the three screenshots.
// ?shot=build  -> mid-BUILD round, one half on the anvil, timer running.
// ?shot=split  -> SPLIT round, a dashed wrong seam and the seam cursor.
// ?shot=end    -> the finished game: final score and every forged word.
// These are real states of the real game, frozen for the camera — no mock UI.
import { mulberry32 } from './words.js';
import { newGame, startRound } from './state.js';

function withForged(state, entries) {
  state.forged = entries.map(([word, a, b, kind, points]) => ({ word, a, b, kind, points }));
  state.score = entries.reduce((sum, e) => sum + e[4], 0);
}

/** A staged BUILD round: DRAGONFLY, DRAGON already on the anvil. */
export function stageBuild() {
  const state = newGame(7);
  const rand = mulberry32(7);
  withForged(state, [
    ['FIREWORK', 'FIRE', 'WORK', 'build', 125],
    ['MOONLIGHT', 'MOON', 'LIGHT', 'split', 175],
  ]);
  state.streak = 2;
  state.bestStreak = 2;
  state.timeLeft = 47;
  // Force round 3 to be the DRAGONFLY build round.
  state.deck[2] = { word: 'DRAGONFLY', a: 'DRAGON', b: 'FLY', clue: 'Shimmering insect with long wings', level: 1, kind: 'build', index: 2 };
  state.roundIndex = 2;
  state.phase = 'playing';
  startRound(state, 2, rand);
  const dragonAt = state.round.left.findIndex((t) => t.text === 'DRAGON');
  state.round.left[dragonAt].picked = true;
  state.round.leftPick = dragonAt;
  state.round.message = 'DRAGON is on the anvil — pick a second half.';
  return state;
}

/** A staged SPLIT round: MOONLIGHT, one dashed wrong seam, cursor on the seam. */
export function stageSplit() {
  const state = newGame(11);
  const rand = mulberry32(11);
  withForged(state, [
    ['FIREWORK', 'FIRE', 'WORK', 'build', 125],
    ['DRAGONFLY', 'DRAGON', 'FLY', 'build', 150],
    ['SNOWBALL', 'SNOW', 'BALL', 'split', 125],
  ]);
  state.streak = 3;
  state.bestStreak = 3;
  state.timeLeft = 72;
  state.deck[3] = { word: 'MOONLIGHT', a: 'MOON', b: 'LIGHT', clue: 'Pale glow across a nighttime landscape', level: 2, kind: 'split', index: 3 };
  state.roundIndex = 3;
  state.phase = 'playing';
  startRound(state, 3, rand);
  state.round.triedGaps.add(2); // MO|ONLIGHT — a dashed seam, not the seam.
  state.round.hoverGap = 4; // MOON|LIGHT — the seam cursor.
  state.round.message = 'MO·ONLIGHT is not the seam — try another gap. −15';
  return state;
}

/** A staged finished game: ten forged words, time bonus, final score. */
export function stageEnd() {
  const state = newGame(21);
  state.roundIndex = 10;
  state.phase = 'over';
  state.timeLeft = 23;
  state.streak = 2;
  state.bestStreak = 5;
  withForged(state, [
    ['FIREWORK', 'FIRE', 'WORK', 'build', 125],
    ['MOONLIGHT', 'MOON', 'LIGHT', 'split', 175],
    ['DRAGONFLY', 'DRAGON', 'FLY', 'build', 150],
    ['SNOWBALL', 'SNOW', 'BALL', 'split', 125],
    ['THUNDERBOLT', 'THUNDER', 'BOLT', 'build', 225],
    ['SEAHORSE', 'SEA', 'HORSE', 'split', 200],
    ['HONEYCOMB', 'HONEY', 'COMB', 'build', 275],
    ['LADYBUG', 'LADY', 'BUG', 'split', 150],
    ['CORKSCREW', 'CORK', 'SCREW', 'build', 250],
    ['CAMPFIRE', 'CAMP', 'FIRE', 'split', 125],
  ]);
  // Score on screen = forged points + the time bonus, as finishGame adds it.
  state.score += state.timeLeft * 5;
  return state;
}

export function stageShot(kind) {
  if (kind === 'build') return stageBuild();
  if (kind === 'split') return stageSplit();
  if (kind === 'end') return stageEnd();
  return null;
}
