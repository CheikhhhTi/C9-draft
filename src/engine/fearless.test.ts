import { describe, expect, it } from "vitest";
import { spentBefore } from "./fearless";
import { fixtureA } from "./fixtures";
import type { SeriesPlan } from "./types";

const GAME_1_PICKS = ["Rumble", "Sejuani", "Orianna", "Kai'Sa", "Rakan", "Jax", "Vi", "Azir", "Xayah", "Rell"];

describe("spentBefore", () => {
  it("is empty before game 1", () => {
    expect(spentBefore(fixtureA, 0)).toEqual(new Set());
  });

  it("holds the picks of both teams from earlier games, and not the game itself", () => {
    expect(spentBefore(fixtureA, 1)).toEqual(new Set(GAME_1_PICKS));
  });

  it("adds up every earlier game", () => {
    // Game 2 has no enemy picks entered, so it adds only our five.
    expect(spentBefore(fixtureA, 2)).toEqual(
      new Set([...GAME_1_PICKS, "Gnar", "Xin Zhao", "Ahri", "Jinx", "Maokai"]),
    );
  });

  it("skips picks that were not entered", () => {
    const plan: SeriesPlan = {
      ...fixtureA,
      games: [
        { side: "red", pickOrder: "first", ours: { top: "Rumble" }, theirs: ["Vi"] },
        { side: "blue", pickOrder: "second", ours: {}, theirs: [] },
        { side: "blue", pickOrder: "first", ours: {}, theirs: [] },
      ],
    };
    expect(spentBefore(plan, 2)).toEqual(new Set(["Rumble", "Vi"]));
  });
});
