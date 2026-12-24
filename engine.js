// TriPeaks rules, solver and help-card logic. No DOM access, so it can be unit-tested.

// Each slot: row, column (in card widths) and the two slots that cover it.
export const SLOTS = [];
for (const c of [1.5, 4.5, 7.5]) SLOTS.push({ row: 0, col: c });
for (const c of [1, 2, 4, 5, 7, 8]) SLOTS.push({ row: 1, col: c });
for (let c = 0; c < 9; c++) SLOTS.push({ row: 2, col: c + 0.5 });
for (let c = 0; c < 10; c++) SLOTS.push({ row: 3, col: c });
for (const s of SLOTS) {
  s.covers = SLOTS.flatMap((o, i) =>
    o.row === s.row + 1 && Math.abs(o.col - s.col) === 0.5 ? [i] : [],
  );
  s.mask = s.covers.reduce((m, i) => m | (1 << i), 0);
}
export const FULL = 2 ** SLOTS.length - 1;
export const STOCK_SIZE = 23;

// A card is 0..51: rank = card % 13 (0 = ace, 12 = king), suit = floor(card / 13).
export const rankOf = (card) => card % 13;
export const touches = (a, b) => {
  const d = Math.abs((a % 13) - (b % 13));
  return d === 1 || d === 12;
};

/** Repeatable random numbers in [0, 1) for a seed. */
export function randomFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function dealFrom(seed) {
  const random = randomFrom(seed);
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return { table: deck.slice(0, 28), first: deck[28], stock: deck.slice(29) };
}

export const isOpen = (left, i) => ((left >> i) & 1) === 1 && (left & SLOTS[i].mask) === 0;

const playable = (deal, left, top) => {
  const out = [];
  for (let i = 0; i < SLOTS.length; i++)
    if (isOpen(left, i) && touches(deal.table[i], top)) out.push(i);
  return out;
};

// Scoring: longer runs pay more, unused draws pay at the end, help cards cost a little.
export const HELP_COST = 100;
export const DRAW_BONUS = 50;
export const cardPoints = (streak) => 100 + 25 * (streak - 1);

// Moves: a slot number (play), "d" (draw), or "g<card>" (help card, does not use the stock).
export function replay(deal, moves) {
  const s = { deal, left: FULL, top: deal.first, drawn: 0, streak: 0, best: 0, helps: 0, gift: false, score: 0 };
  for (const m of moves) {
    if (typeof m === "number") {
      if (!SLOTS[m] || !isOpen(s.left, m) || !touches(deal.table[m], s.top)) return null;
      s.left &= ~(1 << m);
      s.top = deal.table[m];
      s.streak++;
      s.best = Math.max(s.best, s.streak);
      s.score += cardPoints(s.streak);
      s.gift = false;
    } else if (m === "d") {
      if (s.drawn >= deal.stock.length || !s.left) return null;
      s.top = deal.stock[s.drawn++];
      s.streak = 0;
      s.gift = false;
    } else if (/^g\d+$/.test(m) && +m.slice(1) < 52 && s.left) {
      s.top = +m.slice(1);
      s.helps++;
      s.score = Math.max(0, s.score - HELP_COST);
      s.streak = 0;
      s.gift = true;
    } else return null;
  }
  if (!s.left) s.score += (deal.stock.length - s.drawn) * DRAW_BONUS;
  return s;
}

export const legal = (s) => playable(s.deal, s.left, s.top);
export const cardsLeft = (s) => SLOTS.reduce((n, _, i) => n + ((s.left >> i) & 1), 0);
export const status = (s) =>
  !s.left ? "won" : s.drawn >= s.deal.stock.length && !legal(s).length ? "stuck" : "playing";

/** A full winning line; null when none exists; undefined when the budget ran out. */
export function winningLine(s, budget = 150000) {
  const { deal } = s;
  const seen = new Set();
  const visit = (left, top, drawn) => {
    if (!left) return [];
    if (budget-- < 0) return undefined;
    const key = (left * 24 + drawn) * 13 + rankOf(top);
    if (seen.has(key)) return false;
    seen.add(key);
    for (const i of byReveals(deal, left, playable(deal, left, top))) {
      const r = visit(left & ~(1 << i), deal.table[i], drawn);
      if (r !== false) {
        r?.push(i);
        return r;
      }
    }
    if (drawn < deal.stock.length) {
      const r = visit(left, deal.stock[drawn], drawn + 1);
      if (r !== false) {
        r?.push("d");
        return r;
      }
    }
    return false;
  };
  const r = visit(s.left, s.top, s.drawn);
  return r === undefined ? undefined : r ? r.reverse() : null;
}

/** First move of a winning line; null and undefined as above. */
export function winningMove(s, budget) {
  const line = winningLine(s, budget);
  return line ? line[0] : line;
}

/** How often a player who takes any match at random wins: 1 is very easy, 0 is very hard. */
export function easeOf(deal, random, games = 80) {
  let won = 0;
  for (let g = 0; g < games; g++) {
    let left = FULL, top = deal.first, drawn = 0;
    while (left) {
      const list = playable(deal, left, top);
      if (list.length) {
        const i = list[Math.floor(random() * list.length)];
        left &= ~(1 << i);
        top = deal.table[i];
      } else if (drawn < deal.stock.length) top = deal.stock[drawn++];
      else break;
    }
    if (!left) won++;
  }
  return won / games;
}

function byReveals(deal, left, list) {
  const gain = (i) => {
    const after = left & ~(1 << i);
    let n = 0;
    SLOTS.forEach((_, k) => {
      if (isOpen(after, k) && !isOpen(left, k)) n++;
    });
    return n * 10 - SLOTS[i].row;
  };
  return list.length < 2 ? list : list.map((i) => [gain(i), i]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
}

/** Longest run playable from a given top card, without drawing. */
export function longestRun(deal, left, top, budget = { n: 4000 }) {
  let best = [];
  for (const i of playable(deal, left, top)) {
    if (budget.n-- < 0) break;
    const run = [i, ...longestRun(deal, left & ~(1 << i), deal.table[i], budget)];
    if (run.length > best.length) best = run;
  }
  return best;
}

/** Best next move: a winning one if known, otherwise the longest run, then a draw.
 *  `lost` is true only when it is proven that the deal cannot be finished without a help card. */
export function hint(s) {
  const win = winningMove(s, 100000);
  if (win !== undefined && win !== null) return { move: win, lost: false };
  const run = longestRun(s.deal, s.left, s.top);
  const move = run.length ? run[0] : s.drawn < s.deal.stock.length ? "d" : null;
  return { move, lost: win === null };
}

/** The card that clears the most from here. Every open card has a neighbour, so it always helps. */
export function helpCard(s) {
  let best = -1;
  let size = 0;
  for (let rank = 0; rank < 13; rank++) {
    const n = longestRun(s.deal, s.left, rank).length;
    if (n > size) [best, size] = [rank, n];
  }
  if (best < 0) return null;
  // Prefer a suit that is not lying face up on the table right now.
  const visible = new Set([s.top, ...SLOTS.flatMap((_, i) => (isOpen(s.left, i) ? [s.deal.table[i]] : []))]);
  const suit = [0, 1, 2, 3].find((k) => !visible.has(k * 13 + best)) ?? 0;
  return suit * 13 + best;
}

/** Moves up to the most recent point where another choice existed, or null. */
export function lastFork(deal, moves) {
  for (let i = moves.length - 1; i >= 0; i--) {
    if (typeof moves[i] === "string" && moves[i][0] === "g") continue;
    const n = legal(replay(deal, moves.slice(0, i))).length;
    if (moves[i] === "d" ? n > 0 : n > 1) return moves.slice(0, i);
  }
  return null;
}

export function randomSeed() {
  for (;;) {
    const seed = Math.floor(Math.random() * 2 ** 31);
    const move = winningMove(replay(dealFrom(seed), []), 40000);
    if (move !== undefined && move !== null) return seed;
  }
}
