// build.js — the BUILD round: make the seam.
// The player picks one half from the left bank and one from the right bank;
// the two snap onto the anvil, and FORGE joins them. A correct forge stamps
// the compound with its seam marked. A wrong half is BURNED: the tile turns
// to ash and leaves the bank, and the pick costs points and the streak.
import { awardCorrect, penaliseForge, seamText } from './state.js';

/** Click a bank tile. Returns what changed, so render can animate it. */
export function pickHalf(state, side, index) {
  const round = state.round;
  if (!round || round.kind !== 'build' || round.done) return { ok: false };
  const bank = side === 'left' ? round.left : round.right;
  const tile = bank[index];
  if (!tile || tile.burned) return { ok: false };
  // Clicking the picked tile again unpicks it.
  if (side === 'left' && round.leftPick === index) {
    round.leftPick = null;
    tile.picked = false;
    return { ok: true, action: 'unpick' };
  }
  if (side === 'right' && round.rightPick === index) {
    round.rightPick = null;
    tile.picked = false;
    return { ok: true, action: 'unpick' };
  }
  // Clear any earlier pick on this side, then pick the new tile.
  const prev = side === 'left' ? round.leftPick : round.rightPick;
  if (prev !== null) bank[prev].picked = false;
  tile.picked = true;
  if (side === 'left') round.leftPick = index;
  else round.rightPick = index;
  return { ok: true, action: 'pick' };
}

export function bothPicked(state) {
  const round = state.round;
  return round && round.leftPick !== null && round.rightPick !== null;
}

/** Forge the two picked halves. Correct: points and the seam is stamped. */
export function forge(state) {
  const round = state.round;
  if (!round || round.kind !== 'build' || round.done || !bothPicked(state)) {
    return { ok: false };
  }
  const leftTile = round.left[round.leftPick];
  const rightTile = round.right[round.rightPick];
  const made = leftTile.text + rightTile.text;
  if (made === round.entry.word) {
    const points = awardCorrect(state);
    round.message = `${seamText(round.entry)} forged! +${points}`;
    return { ok: true, correct: true, points, made };
  }
  // Wrong: burn every half that is wrong for its slot, keep the right ones.
  const burned = [];
  if (leftTile.text !== round.entry.a) {
    leftTile.burned = true;
    leftTile.picked = false;
    burned.push(leftTile.text);
  }
  if (rightTile.text !== round.entry.b) {
    rightTile.burned = true;
    rightTile.picked = false;
    burned.push(rightTile.text);
  }
  // A half that was right stays picked on the anvil for the next try;
  // a burned half was already unpicked above.
  if (leftTile.text !== round.entry.a) round.leftPick = null;
  if (rightTile.text !== round.entry.b) round.rightPick = null;
  penaliseForge(state);
  round.message =
    made === round.entry.b + round.entry.a
      ? `${made} is backwards — the seam runs the other way! −25`
      : `${made} is not a word — ${burned.join(' + ')} burned! −25`;
  return { ok: true, correct: false, made, burned };
}
