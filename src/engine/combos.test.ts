import { describe, expect, it } from "vitest";
import { liveCombos } from "./combos";
import type { Combo } from "./types";

const RUMBLE_SEJUANI: Combo = { id: "rumble-sejuani", name: "Rumble + Sejuani", picks: { top: "Rumble", jungle: "Sejuani" } };
const ORNN_SYNDRA_VARUS: Combo = {
  id: "ornn-syndra-varus",
  name: "Ornn + Syndra + Varus",
  picks: { top: "Ornn", mid: "Syndra", bot: "Varus" },
};
const MAOKAI_JINX: Combo = { id: "maokai-jinx", name: "Maokai + Jinx", picks: { support: "Maokai", bot: "Jinx" } };
const COMBOS = [RUMBLE_SEJUANI, ORNN_SYNDRA_VARUS, MAOKAI_JINX];

describe("liveCombos", () => {
  it("keeps every combo when nothing is unavailable, in the order given", () => {
    expect(liveCombos(COMBOS, new Set())).toEqual(COMBOS);
  });

  it("drops a combo as soon as one of its champions is unavailable", () => {
    expect(liveCombos(COMBOS, new Set(["Syndra"]))).toEqual([RUMBLE_SEJUANI, MAOKAI_JINX]);
  });

  it("drops a combo whose flex champion was spent in any role", () => {
    // Maokai is in this combo as support; picking him as a jungler earlier spends him too.
    expect(liveCombos(COMBOS, new Set(["Maokai"]))).toEqual([RUMBLE_SEJUANI, ORNN_SYNDRA_VARUS]);
  });

  it("ignores unavailable champions that are in no combo", () => {
    expect(liveCombos(COMBOS, new Set(["Azir", "Vi", "Xayah"]))).toEqual(COMBOS);
  });

  it("returns nothing when there are no combos", () => {
    expect(liveCombos([], new Set(["Rumble"]))).toEqual([]);
  });
});
