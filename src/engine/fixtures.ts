// Test fixtures from SPEC.md section 5. Sample data: the teams are fictional.
// Map side and pick order are not given in the spec. They do not affect the margin.

import type { SeriesPlan } from "./types";

/** Fixture A: a Bo3 whose plan breaks in game 3. */
export const fixtureA: SeriesPlan = {
  bestOf: 3,
  ourTeam: "Sample team",
  theirTeam: "Sample opponent",
  ourPools: {
    top: { Rumble: 3, Jax: 3, Gnar: 2, Ornn: 2 },
    jungle: { Sejuani: 3, Vi: 3, Maokai: 2, "Xin Zhao": 2 },
    mid: { Orianna: 3, Azir: 3, Ahri: 2, Syndra: 2 },
    bot: { "Kai'Sa": 3, Xayah: 3, Jinx: 2, Varus: 2 },
    support: { Rakan: 3, Rell: 3, Maokai: 2 },
  },
  combos: [],
  games: [
    {
      side: "blue",
      pickOrder: "first",
      ours: { top: "Rumble", jungle: "Sejuani", mid: "Orianna", bot: "Kai'Sa", support: "Rakan" },
      theirs: ["Jax", "Vi", "Azir", "Xayah", "Rell"],
    },
    {
      side: "red",
      pickOrder: "first",
      ours: { top: "Gnar", jungle: "Xin Zhao", mid: "Ahri", bot: "Jinx", support: "Maokai" },
      theirs: [],
    },
    { side: "blue", pickOrder: "second", ours: {}, theirs: [] },
  ],
};

/** Fixture B: playing Maokai as game 1 support spends a flex pick the jungle needs later. */
export const fixtureB: SeriesPlan = {
  bestOf: 3,
  ourTeam: "Sample team",
  theirTeam: "Sample opponent",
  ourPools: {
    top: { Rumble: 3, Jax: 3, Gnar: 2, Ornn: 2, Aatrox: 2 },
    jungle: { Sejuani: 3, Maokai: 3, Vi: 2 },
    mid: { Orianna: 3, Azir: 3, Ahri: 2, Syndra: 2, Taliyah: 2 },
    bot: { "Kai'Sa": 3, Xayah: 3, Jinx: 2, Varus: 2, Ezreal: 2 },
    support: { Rakan: 3, Maokai: 2, Rell: 2, Alistar: 2, Nautilus: 2 },
  },
  combos: [],
  games: [
    {
      side: "blue",
      pickOrder: "first",
      ours: { top: "Rumble", jungle: "Sejuani", mid: "Orianna", bot: "Kai'Sa", support: "Maokai" },
      theirs: ["Sion", "Nocturne", "Viktor", "Ashe", "Braum"],
    },
    { side: "red", pickOrder: "first", ours: {}, theirs: [] },
    { side: "blue", pickOrder: "second", ours: {}, theirs: [] },
  ],
};

/** Fixture C: playing Maokai as game 1 support helps game 2, but takes game 3's last jungler. */
export const fixtureC: SeriesPlan = {
  ...fixtureB,
  ourPools: {
    ...fixtureB.ourPools,
    jungle: { Sejuani: 3, Maokai: 3, Vi: 3, "Xin Zhao": 2, Nocturne: 2 },
  },
  games: [
    {
      side: "blue",
      pickOrder: "first",
      ours: { top: "Rumble", jungle: "Sejuani", mid: "Orianna", bot: "Kai'Sa", support: "Rakan" },
      theirs: ["Aatrox", "Taliyah", "Ezreal"],
    },
    {
      side: "red",
      pickOrder: "first",
      ours: { top: "Jax", jungle: "Vi", mid: "Azir", bot: "Xayah", support: "Rell" },
      theirs: ["Xin Zhao", "Nocturne"],
    },
    { side: "blue", pickOrder: "second", ours: {}, theirs: [] },
  ],
};
