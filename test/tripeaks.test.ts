import { describe, expect, it } from "vitest";
// @ts-expect-error static game files are plain JavaScript
import * as engine from "../engine.js";
// @ts-expect-error static game files are plain JavaScript
import { chapterAt, levelAt } from "../levels.js";
// @ts-expect-error plain JavaScript
import { fingerprint } from "../tools/stamp.mjs";

type State = { left: number; gift: boolean; helps: number };

const LEVELS = Array.from({ length: 30 }, (_, i) => levelAt(i));

describe("TriPeaks game", () => {
  it("has 30 levels that can all be won without help cards", () => {
    expect(LEVELS).toHaveLength(30);
    for (const level of LEVELS) {
      const start = engine.replay(engine.dealFrom(level.seed), []);
      expect(engine.winningMove(start, 400000) ?? null, `seed ${level.seed}`).not.toBeNull();
    }
  });

  it("deals 52 different cards and links the king with the ace", () => {
    const deal = engine.dealFrom(7);
    expect(new Set([...deal.table, deal.first, ...deal.stock]).size).toBe(52);
    expect(engine.touches(12, 13)).toBe(true);
    expect(engine.touches(3, 5)).toBe(false);
  });

  it("always gives a help card that unblocks play, so every deal can be finished", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const deal = engine.dealFrom(seed);
      const moves: (string | number)[] = Array(23).fill("d");
      let state: State = engine.replay(deal, moves);
      while (state.left) {
        const [next] = engine.legal(state);
        if (next === undefined) expect(state.gift).toBe(false);
        moves.push(next ?? `g${engine.helpCard(state)}`);
        state = engine.replay(deal, moves);
      }
      expect(engine.status(state)).toBe("won");
    }
  });

  it("rejects damaged saves", () => {
    const deal = engine.dealFrom(1);
    expect(engine.replay(deal, [0])).toBeNull();
    expect(engine.replay(deal, ["g99"])).toBeNull();
    expect(engine.replay(deal, Array(24).fill("d"))).toBeNull();
  });

  it("pays more for streaks and unused draws, less for help cards", () => {
    const deal = { table: Array(28).fill(0), first: 1, stock: Array(23).fill(1) };
    expect(engine.replay(deal, [18]).score).toBe(100);
    expect(engine.replay(deal, [18, "g1"]).score).toBe(0);
    const climb = { ...deal, table: Array.from({ length: 28 }, (_, i) => i % 2) };
    const all = Array.from({ length: 28 }, (_, i) => 27 - i);
    const won = engine.replay({ ...climb, first: 0 }, all);
    expect(won.left).toBe(0);
    expect(won.score).toBe(2800 + 25 * (27 * 14) + 23 * 50);
  });

  it("never claims a deal is lost when it can be won", () => {
    for (const level of LEVELS.slice(0, 10)) {
      const deal = engine.dealFrom(level.seed);
      const moves: (string | number)[] = [];
      let state = engine.replay(deal, moves);
      while (state.left) {
        const { move, lost } = engine.hint(state);
        expect(lost).toBe(false);
        moves.push(move);
        state = engine.replay(deal, moves);
      }
      expect(state.helps).toBe(0);
    }
  });

  it("has a service worker version that matches the files (run: npm run stamp)", () => {
    const { version, current } = fingerprint();
    expect(current).toBe(version);
  });

  it("keeps making winnable levels with reachable goals after level 30", () => {
    const seeds = new Set();
    for (let i = 30; i < 330; i++) {
      const level = levelAt(i);
      const deal = engine.dealFrom(level.seed);
      const end = engine.replay(deal, engine.winningLine(engine.replay(deal, []), 40000));
      expect(engine.status(end)).toBe("won");
      if (level.goal === "s") expect(end.best).toBeGreaterThanOrEqual(level.value);
      else expect(end.drawn).toBeLessThanOrEqual(level.value);
      seeds.add(level.seed);
    }
    expect(seeds.size).toBe(300);
    expect(new Set(Array.from({ length: 40 }, (_, k) => chapterAt(k).ro[0])).size).toBe(40);
  });

  // If this fails, levels that people already played have changed. Fix the code, not the numbers.
  it("never changes a level once released", () => {
    expect([30, 31, 35, 99, 999].map((i) => levelAt(i).seed)).toEqual([2064578302,1166881666,732413117,457225025,372425921]);
  });
});
