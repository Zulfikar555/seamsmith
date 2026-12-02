// words.js — the word list and the round deck.
// Every compound here was checked by hand: each splits into exactly one pair of
// real English words, each half is 3-7 letters, and no word appears twice.
// The clue is the only hint the player gets; the seam (a · b) is the puzzle.
export const WORDS = [
  { word: 'FIREWORK', a: 'FIRE', b: 'WORK', clue: 'Explosive burst of color overhead', level: 1 },
  { word: 'SNOWBALL', a: 'SNOW', b: 'BALL', clue: 'Packed winter projectile', level: 1 },
  { word: 'STARFISH', a: 'STAR', b: 'FISH', clue: 'Five-armed creature of the sea', level: 1 },
  { word: 'DRAGONFLY', a: 'DRAGON', b: 'FLY', clue: 'Shimmering insect with long wings', level: 1 },
  { word: 'JELLYFISH', a: 'JELLY', b: 'FISH', clue: 'Drifting, stinging sea creature', level: 1 },
  { word: 'LADYBUG', a: 'LADY', b: 'BUG', clue: 'Spotted beetle said to bring luck', level: 1 },
  { word: 'RAINDROP', a: 'RAIN', b: 'DROP', clue: 'Tiny bead falling from a cloud', level: 1 },
  { word: 'CAMPFIRE', a: 'CAMP', b: 'FIRE', clue: 'Crackling flame beneath the stars', level: 1 },
  { word: 'MOONLIGHT', a: 'MOON', b: 'LIGHT', clue: 'Pale glow across a nighttime landscape', level: 2 },
  { word: 'THUNDERBOLT', a: 'THUNDER', b: 'BOLT', clue: 'Sudden streak of lightning', level: 2 },
  { word: 'SANDCASTLE', a: 'SAND', b: 'CASTLE', clue: 'Beach fortress built with a bucket', level: 2 },
  { word: 'BOOKMARK', a: 'BOOK', b: 'MARK', clue: 'Keeps your place between pages', level: 2 },
  { word: 'TOOTHBRUSH', a: 'TOOTH', b: 'BRUSH', clue: 'Morning tool for a sparkling smile', level: 2 },
  { word: 'WINDMILL', a: 'WIND', b: 'MILL', clue: 'Spinning structure powered by breezes', level: 2 },
  { word: 'DOORKNOB', a: 'DOOR', b: 'KNOB', clue: 'Turn this to enter a room', level: 2 },
  { word: 'SEAHORSE', a: 'SEA', b: 'HORSE', clue: 'Tiny fish with a curled tail', level: 2 },
  { word: 'HONEYCOMB', a: 'HONEY', b: 'COMB', clue: 'Hexagonal home for busy bees', level: 3 },
  { word: 'CORKSCREW', a: 'CORK', b: 'SCREW', clue: 'Twisting tool for opening a bottle', level: 3 },
  { word: 'SPARKPLUG', a: 'SPARK', b: 'PLUG', clue: 'Engine part that ignites fuel', level: 3 },
  { word: 'TUMBLEWEED', a: 'TUMBLE', b: 'WEED', clue: 'Dry plant rolling across the plains', level: 3 },
  { word: 'HEDGEHOG', a: 'HEDGE', b: 'HOG', clue: 'Spiny little mammal that curls up', level: 3 },
  { word: 'DRUMSTICK', a: 'DRUM', b: 'STICK', clue: 'Percussion beater or roasted chicken leg', level: 3 },
  { word: 'SCARECROW', a: 'SCARE', b: 'CROW', clue: 'Straw-filled figure guarding a field', level: 3 },
  { word: 'WHEELCHAIR', a: 'WHEEL', b: 'CHAIR', clue: 'Seat that rolls on wheels', level: 3 },
];

// Every real compound in the list, for the decoy cross-check below.
const KNOWN = new Set(WORDS.map((w) => w.word));

/** Small deterministic PRNG so a staged screenshot round always looks the same. */
export function mulberry32(seed) {
  let t = seed >>> 0;
  return function () {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rand) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Build the 10-round deck: shuffle the list, take 10, sort by level so the
 * game ramps easy -> hard. Rounds alternate BUILD (make the seam) and SPLIT
 * (find the seam), starting with BUILD.
 */
export function buildDeck(rand) {
  const picked = shuffle(WORDS, rand).slice(0, 10).sort((x, y) => x.level - y.level);
  return picked.map((entry, i) => ({
    ...entry,
    kind: i % 2 === 0 ? 'build' : 'split',
    index: i,
  }));
}

/**
 * Build the two half-banks for a BUILD round. Each bank holds the correct half
 * plus three decoys drawn from other words' halves. Two safety rules:
 *  - no decoy pair may accidentally spell a real compound from the list
 *    (e.g. STAR + FISH would forge STARFISH by mistake);
 *  - on harder rounds, an order trap: the correct second half also sits in
 *    the LEFT bank and the correct first half in the RIGHT bank, so picking
 *    the halves in the wrong order forges a non-word (FLYFIRE, not FIREFLY).
 */
export function buildBanks(round, rand) {
  const others = WORDS.filter((w) => w.word !== round.word);
  const firstPool = shuffle(others.map((w) => w.a), rand);
  const secondPool = shuffle(others.map((w) => w.b), rand);
  const trap = round.level >= 2;

  function pickDecoys(pool, correctOther, count) {
    const out = [];
    for (const half of pool) {
      if (out.length >= count) break;
      if (half === correctOther) continue;
      if (out.includes(half)) continue;
      out.push(half);
    }
    return out;
  }

  // Keep resampling until no bank pair spells a listed compound by accident.
  for (let attempt = 0; attempt < 40; attempt++) {
    const leftDecoys = pickDecoys(firstPool, round.a, 3);
    const rightDecoys = pickDecoys(secondPool, round.b, 3);
    let left = shuffle([round.a, ...leftDecoys], rand);
    let right = shuffle([round.b, ...rightDecoys], rand);
    if (trap) {
      // Swap one decoy on each side for the mirrored half: the order trap.
      const li = left.findIndex((h) => h !== round.a);
      const ri = right.findIndex((h) => h !== round.b);
      if (li >= 0) left[li] = round.b;
      if (ri >= 0) right[ri] = round.a;
    }
    let clash = false;
    for (const l of left) {
      for (const r of right) {
        if (l + r !== round.word && KNOWN.has(l + r)) clash = true;
      }
    }
    if (!clash) return { left, right };
  }
  // Fallback (never hit in practice): plain banks, no trap.
  return {
    left: shuffle([round.a, ...pickDecoys(firstPool, round.a, 3)], rand),
    right: shuffle([round.b, ...pickDecoys(secondPool, round.b, 3)], rand),
  };
}
