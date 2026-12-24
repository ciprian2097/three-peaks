import { describe, expect, it } from "vitest";
// @ts-expect-error static game files are plain JavaScript
import * as engine from "../engine.js";
// @ts-expect-error static game files are plain JavaScript
import { LEVELS } from "../levels.js";

type State = { left: number; gift: boolean; helps: number };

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
});
