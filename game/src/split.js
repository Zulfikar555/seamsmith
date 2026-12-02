// split.js — the SPLIT round: find the seam.
// The whole compound word is shown as letter tiles. The player clicks the
// gap between two letters where the word breaks into two real words. A wrong
// gap stays marked with a dashed seam (never a red X) and costs points; the
// right gap flashes the seam and splits the word in two.
import { awardCorrect, penaliseSeam, seamText } from './state.js';

/** The correct gap: after how many letters the first half ends. */
export function correctGap(state) {
  return state.round.entry.a.length;
}

/** Click gap `gap` (1..len-1). Returns whether the seam was found. */
export function clickGap(state, gap) {
  const round = state.round;
  if (!round || round.kind !== 'split' || round.done) return { ok: false };
  const len = round.entry.word.length;
  if (gap < 1 || gap >= len) return { ok: false };
  if (round.triedGaps.has(gap)) return { ok: false, already: true };
  if (gap === correctGap(state)) {
    const points = awardCorrect(state);
    round.message = `${seamText(round.entry)} split at the seam! +${points}`;
    return { ok: true, correct: true, points };
  }
  round.triedGaps.add(gap);
  penaliseSeam(state);
  const left = round.entry.word.slice(0, gap);
  const right = round.entry.word.slice(gap);
  round.message = `${left}·${right} is not the seam — try another gap. −15`;
  return { ok: true, correct: false, gap };
}

/** Hover a gap to preview the seam cursor there. */
export function hoverGap(state, gap) {
  const round = state.round;
  if (!round || round.kind !== 'split' || round.done) return;
  round.hoverGap = gap;
}
