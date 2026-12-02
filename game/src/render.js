// render.js — everything the player sees, as plain DOM.
// The seam grammar lives here: every compound is shown with its joint marked
// (FIRE·FLY), and a wrong joint is a dashed seam, never a red X.
import { TIME_LIMIT_SECONDS, TOTAL_ROUNDS } from './config.js';
import { formatTime, seamText } from './state.js';

const $ = (id) => document.getElementById(id);

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Header: round, timer bar, score, streak. */
export function renderHeader(state) {
  const roundNo = Math.min(state.roundIndex + 1, TOTAL_ROUNDS);
  $('roundLabel').textContent = state.phase === 'over' ? 'DONE' : `ROUND ${roundNo}/${TOTAL_ROUNDS}`;
  $('timerText').textContent = formatTime(state.timeLeft);
  const frac = Math.max(0, state.timeLeft / TIME_LIMIT_SECONDS);
  $('timerFill').style.width = `${frac * 100}%`;
  $('timerFill').classList.toggle('low', state.timeLeft <= 20);
  $('scoreValue').textContent = state.score.toLocaleString('en-US');
  const streak = $('streakValue');
  streak.textContent = state.streak > 1 ? `🔥 ×${state.streak}` : '—';
  streak.classList.toggle('hot', state.streak >= 3);
}

/** The clue card: the hint, the level dots, and the word's hidden shape. */
function renderClue(state) {
  const entry = state.deck[state.roundIndex];
  const card = el('div', 'clue-card');
  const label = el('div', 'clue-label', state.round.kind === 'build' ? 'FORGE THIS WORD' : 'SPLIT THIS WORD');
  card.appendChild(label);
  const clue = el('div', 'clue-text', `“${entry.clue}”`);
  card.appendChild(clue);
  const meta = el('div', 'clue-meta');
  const dots = el('span', 'level-dots');
  for (let i = 1; i <= 3; i++) {
    const dot = el('span', 'dot' + (i <= entry.level ? ' on' : ''));
    dots.appendChild(dot);
  }
  meta.appendChild(dots);
  meta.appendChild(el('span', 'clue-shape', `${entry.a.length} + ${entry.b.length} letters`));
  card.appendChild(meta);
  return card;
}

/** BUILD: the anvil (two slots) plus the FORGE button. */
function renderAnvil(state) {
  const round = state.round;
  const anvil = el('div', 'anvil');
  anvil.appendChild(el('div', 'anvil-label', 'THE ANVIL — snap a half from each bank'));
  const slots = el('div', 'anvil-slots');
  const leftSlot = el('div', 'slot');
  const rightSlot = el('div', 'slot');
  if (round.leftPick !== null) {
    const t = round.left[round.leftPick];
    leftSlot.appendChild(el('span', 'slot-half placed', t.text));
  } else {
    leftSlot.appendChild(el('span', 'slot-empty', '1st half'));
  }
  const seam = el('span', 'seam-mark', '·');
  if (round.rightPick !== null) {
    const t = round.right[round.rightPick];
    rightSlot.appendChild(el('span', 'slot-half placed', t.text));
  } else {
    rightSlot.appendChild(el('span', 'slot-empty', '2nd half'));
  }
  slots.append(leftSlot, seam, rightSlot);
  anvil.appendChild(slots);
  const forge = el('button', 'forge-btn', '⚒ FORGE');
  forge.id = 'forgeBtn';
  forge.disabled = !(round.leftPick !== null && round.rightPick !== null) || round.done;
  anvil.appendChild(forge);
  if (round.done) {
    const stamped = el('div', 'stamped', seamText(round.entry));
    anvil.appendChild(stamped);
  }
  return anvil;
}

/** BUILD: one bank of half-tiles. */
function renderBank(state, side) {
  const round = state.round;
  const bank = side === 'left' ? round.left : round.right;
  const wrap = el('div', 'bank');
  wrap.appendChild(el('div', 'bank-label', side === 'left' ? 'FIRST HALVES' : 'SECOND HALVES'));
  const tiles = el('div', 'tiles');
  bank.forEach((tile, i) => {
    const btn = el('button', 'tile' + (tile.burned ? ' burned' : '') + (tile.picked ? ' picked' : ''), tile.burned ? `${tile.text} ✕` : tile.text);
    btn.dataset.side = side;
    btn.dataset.index = String(i);
    btn.disabled = tile.burned || round.done;
    tiles.appendChild(btn);
  });
  wrap.appendChild(tiles);
  return wrap;
}

/** SPLIT: the word as letter tiles with clickable gaps between them. */
function renderSplitWord(state) {
  const round = state.round;
  const word = round.entry.word;
  const wrap = el('div', 'split-wrap');
  wrap.appendChild(el('div', 'anvil-label', 'CLICK THE GAP WHERE THE WORD BREAKS IN TWO'));
  const row = el('div', 'split-row');
  const letters = word.split('');
  letters.forEach((ch, i) => {
    if (i > 0) {
      const gap = el('button', 'gap', '');
      gap.dataset.gap = String(i);
      gap.setAttribute('aria-label', `gap after letter ${i}`);
      gap.disabled = round.done;
      if (round.triedGaps.has(i)) gap.classList.add('tried');
      if (round.hoverGap === i && !round.done) gap.classList.add('hover');
      if (round.done && i === round.entry.a.length) gap.classList.add('found');
      row.appendChild(gap);
    }
    const tile = el('span', 'letter-tile', ch);
    if (round.done && i === round.entry.a.length - 1) tile.classList.add('seam-left');
    if (round.done && i === round.entry.a.length) tile.classList.add('seam-right');
    row.appendChild(tile);
  });
  wrap.appendChild(row);
  if (round.done) {
    const split = el('div', 'stamped', seamText(round.entry));
    wrap.appendChild(split);
  } else {
    const hint = el('div', 'split-hint', 'One gap is the seam. The rest are solid word.');
    wrap.appendChild(hint);
  }
  return wrap;
}

/** The main stage: clue + anvil/banks or split word, per round kind. */
export function renderStage(state) {
  const stage = $('stage');
  stage.innerHTML = '';
  // The stage only renders while a round is in play: after the last round
  // roundIndex is past the deck, and the end overlay covers the stage.
  if (state.phase !== 'playing' || !state.round) return;
  stage.appendChild(renderClue(state));
  if (state.round.kind === 'build') {
    stage.appendChild(renderAnvil(state));
    const banks = el('div', 'banks');
    banks.appendChild(renderBank(state, 'left'));
    banks.appendChild(renderBank(state, 'right'));
    stage.appendChild(banks);
  } else {
    stage.appendChild(renderSplitWord(state));
  }
  const msg = $('feedback');
  msg.textContent = state.round.message || ' ';
  msg.classList.toggle('good', state.round.done);
}

/** Side panel: how to play, plus the forged-words ticker. */
export function renderSide(state) {
  const list = $('forgedList');
  list.innerHTML = '';
  if (state.forged.length === 0) {
    list.appendChild(el('li', 'forged-empty', 'Nothing forged yet — the anvil is warm.'));
  } else {
    for (const f of state.forged) {
      const li = el('li', 'forged-item');
      li.appendChild(el('span', 'forged-word', seamText(f)));
      li.appendChild(el('span', 'forged-kind', f.kind === 'build' ? 'forged' : 'split'));
      li.appendChild(el('span', 'forged-pts', `+${f.points}`));
      list.appendChild(li);
    }
  }
  $('forgedCount').textContent = `${state.forged.length}/${TOTAL_ROUNDS} forged`;
}

/** Start overlay: the rules, controls and twist, on screen before play. */
export function showStart() {
  const overlay = $('overlay');
  overlay.className = 'overlay show';
  overlay.innerHTML = '';
  const panel = el('div', 'panel start-panel');
  panel.appendChild(el('div', 'logo-big', 'SEAM·SMITH'));
  panel.appendChild(el('div', 'tagline', 'Find the seam. Forge the word.'));
  const rules = el('div', 'rules');
  rules.innerHTML =
    '<b>HOW TO PLAY</b>' +
    '<p><b>BUILD</b> — a clue names a compound word. Pick a half from each bank, snap them on the anvil, and <b>FORGE</b>. The two halves join at the <b>seam</b> (·).</p>' +
    '<p><b>SPLIT</b> — a whole word is on the table. Click the gap where it breaks into two real words.</p>' +
    '<p><b>The twist:</b> every compound has exactly one seam. Wrong halves <b>burn</b> and leave the bank; wrong gaps stay marked with a <b>dashed seam</b>. Harder rounds hide an <b>order trap</b> — the halves in the wrong order spell nothing.</p>' +
    '<p><b>Controls:</b> mouse or touch — click tiles and gaps. Keyboard: type a half to pick it, <b>Enter</b> to forge, <b>1–9</b> to split at a gap.</p>' +
    '<p><b>10 rounds · 120 seconds.</b> Harder words pay more; streaks pay a bonus; leftover time pays +5 a second.</p>';
  panel.appendChild(rules);
  const btn = el('button', 'start-btn', '⚒ START FORGING');
  btn.id = 'startBtn';
  panel.appendChild(btn);
  overlay.appendChild(panel);
}

/** End overlay: final score, time bonus, and every forged word. */
export function showEnd(state) {
  const overlay = $('overlay');
  overlay.className = 'overlay show';
  overlay.innerHTML = '';
  const panel = el('div', 'panel end-panel');
  panel.appendChild(el('div', 'logo-big', 'FORGE COMPLETE'));
  const allDone = state.roundIndex >= TOTAL_ROUNDS;
  panel.appendChild(el('div', 'tagline', allDone ? 'All ten rounds done — the anvil cools.' : 'Time ran out — the anvil cools.'));
  const score = el('div', 'final-score', state.score.toLocaleString('en-US'));
  panel.appendChild(score);
  panel.appendChild(el('div', 'final-sub', 'points'));
  const stats = el('div', 'final-stats');
  stats.innerHTML =
    `<span><b>${state.forged.length}</b> words forged</span>` +
    `<span>best streak <b>×${state.bestStreak}</b></span>` +
    (allDone ? `<span>time bonus <b>+${state.timeLeft * 5}</b></span>` : '');
  panel.appendChild(stats);
  const list = el('ul', 'final-list');
  for (const f of state.forged) {
    const li = el('li', 'forged-item');
    li.appendChild(el('span', 'forged-word', seamText(f)));
    li.appendChild(el('span', 'forged-pts', `+${f.points}`));
    list.appendChild(li);
  }
  if (state.forged.length === 0) list.appendChild(el('li', 'forged-empty', 'No words forged this time.'));
  panel.appendChild(list);
  const btn = el('button', 'start-btn', '↻ FORGE AGAIN');
  btn.id = 'againBtn';
  panel.appendChild(btn);
  overlay.appendChild(panel);
}

export function hideOverlay() {
  const overlay = $('overlay');
  overlay.className = 'overlay';
  overlay.innerHTML = '';
}

export function renderAll(state) {
  renderHeader(state);
  renderStage(state);
  renderSide(state);
}
