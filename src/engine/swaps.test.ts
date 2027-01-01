// The tables for fixtures A, B and C come from SPEC.md section 5 and TASKS.md task 4.
// Never change them to make a test pass. Values worked out here instead are explained in comments.

import { describe, expect, it } from "vitest";
import { fixtureA, fixtureB, fixtureC } from "./fixtures";
import { analyzeSeries } from "./series";
import { suggestSwaps, type Swap } from "./swaps";
import { ROLES, type ChampionId, type Combo, type GamePlan, type Lineup, type SeriesPlan } from "./types";

// Games count from 0.
const GAME_1 = 0;
const GAME_2 = 1;
const GAME_3 = 2;

/** A game with these picks. Side and pick order play no part (see series.test.ts). */
function game(ours: Partial<Lineup>, theirs: ChampionId[] = []): GamePlan {
  return { side: "blue", pickOrder: "second", ours, theirs };
}

/** The plan with some of our picks in one game replaced. */
function withOurs(plan: SeriesPlan, gameIndex: number, ours: Partial<Lineup>): SeriesPlan {
  return { ...plan, games: plan.games.map((g, i) => (i === gameIndex ? { ...g, ours: { ...g.ours, ...ours } } : g)) };
}

/** The plan with the expected enemy picks of one game replaced. */
function withTheirs(plan: SeriesPlan, gameIndex: number, theirs: ChampionId[]): SeriesPlan {
  return { ...plan, games: plan.games.map((g, i) => (i === gameIndex ? { ...g, theirs } : g)) };
}

/** One line per swap, in the shape of the TASKS.md table. */
function rows(swaps: Swap[]) {
  return swaps.map((s) => ({
    change: `game ${String(s.game + 1)} ${s.role}: ${s.play}`,
    saves: s.save,
    margin: [s.before.margin, s.after.margin],
    bestTotal: [s.before.bestTotal, s.after.bestTotal],
    comfortChange: s.comfortChange,
    reason: s.reason,
  }));
}

/** Just the champions to play, for tests about which swaps are suggested and in what order. */
function plays(swaps: Swap[]): string[] {
  return swaps.map((s) => `${s.role}: ${s.play}`);
}

describe("suggestSwaps: fixture B, target game 2", () => {
  it("gives the five swaps from TASKS.md, in order", () => {
    expect(rows(suggestSwaps(fixtureB, GAME_2).swaps)).toEqual([
      { change: "game 1 support: Alistar", saves: "Maokai", margin: [1, 2], bestTotal: [14, 15], comfortChange: 0, reason: "margin" },
      { change: "game 1 support: Nautilus", saves: "Maokai", margin: [1, 2], bestTotal: [14, 15], comfortChange: 0, reason: "margin" },
      { change: "game 1 support: Rell", saves: "Maokai", margin: [1, 2], bestTotal: [14, 15], comfortChange: 0, reason: "margin" },
      { change: "game 1 support: Rakan", saves: "Maokai", margin: [1, 2], bestTotal: [14, 14], comfortChange: 1, reason: "margin" },
      { change: "game 1 jungle: Vi", saves: "Sejuani", margin: [1, 1], bestTotal: [14, 15], comfortChange: -1, reason: "comfort" },
    ]);
  });

  it("lowers no other game's margin, and needs no practice suggestion because a swap raises the margin", () => {
    const { swaps, practiceRoles } = suggestSwaps(fixtureB, GAME_2);
    expect(swaps.map((s) => s.lowersMargin)).toEqual([[], [], [], [], []]);
    expect(practiceRoles).toEqual([]);
  });

  it("does not change the plan it is given", () => {
    const copy = structuredClone(fixtureB);
    suggestSwaps(fixtureB, GAME_2);
    expect(fixtureB).toEqual(copy);
  });
});

describe("suggestSwaps: fixture A, target game 3", () => {
  it("finds no swap, and suggests practice for jungle and support", () => {
    expect(suggestSwaps(fixtureA, GAME_3)).toEqual({ swaps: [], practiceRoles: ["jungle", "support"] });
  });
});

describe("suggestSwaps: fixture C, a swap that affects another game", () => {
  const withoutNocturne = withTheirs(fixtureC, GAME_2, ["Xin Zhao"]);

  /** Each game's margin with the plan as it is, and with Maokai as game 1 support. */
  function marginsWithMaokai(plan: SeriesPlan): { game2: number[]; game3: number[] } {
    const before = analyzeSeries(plan).map((r) => r.margin);
    const after = analyzeSeries(withOurs(plan, GAME_1, { support: "Maokai" })).map((r) => r.margin);
    return {
      game2: [before, after].map((margins) => margins[GAME_2] ?? NaN),
      game3: [before, after].map((margins) => margins[GAME_3] ?? NaN),
    };
  }

  it("has the margins SPEC gives, so the two cases below test what they claim", () => {
    expect(marginsWithMaokai(fixtureC)).toEqual({ game2: [3, 3], game3: [1, 0] });
    expect(marginsWithMaokai(withoutNocturne)).toEqual({ game2: [3, 3], game3: [2, 1] });
  });

  it("discards the Maokai swap when it breaks game 3", () => {
    // Alistar and Nautilus also save Rakan, and no jungler needs them. Rell would too, but
    // game 2 plans her.
    const { swaps } = suggestSwaps(fixtureC, GAME_2);
    expect(rows(swaps)).toEqual([
      { change: "game 1 support: Alistar", saves: "Rakan", margin: [3, 3], bestTotal: [14, 15], comfortChange: -1, reason: "comfort" },
      { change: "game 1 support: Nautilus", saves: "Rakan", margin: [3, 3], bestTotal: [14, 15], comfortChange: -1, reason: "comfort" },
    ]);
    expect(swaps.map((s) => s.lowersMargin)).toEqual([[], []]);
  });

  it("keeps the Maokai swap when game 3 only gets tighter, and says so", () => {
    const { swaps } = suggestSwaps(withoutNocturne, GAME_2);
    expect(rows(swaps)).toEqual([
      { change: "game 1 support: Alistar", saves: "Rakan", margin: [3, 3], bestTotal: [14, 15], comfortChange: -1, reason: "comfort" },
      { change: "game 1 support: Maokai", saves: "Rakan", margin: [3, 3], bestTotal: [14, 15], comfortChange: -1, reason: "comfort" },
      { change: "game 1 support: Nautilus", saves: "Rakan", margin: [3, 3], bestTotal: [14, 15], comfortChange: -1, reason: "comfort" },
    ]);
    expect(swaps.map((s) => s.lowersMargin)).toEqual([[], [{ game: GAME_3, before: 2, after: 1 }], []]);
  });

  it("gives swaps and a practice suggestion together when no swap raises the margin", () => {
    // Before game 2, top, mid and bot each have three champions left. The tie goes to top.
    expect(suggestSwaps(fixtureC, GAME_2).practiceRoles).toEqual(["top"]);
  });
});

describe("suggestSwaps: saving a combo", () => {
  // Fixture B with Rakan as game 1 support, so Maokai is free and no swap raises the margin (2).
  const base = withOurs(fixtureB, GAME_1, { support: "Rakan" });
  const RUMBLE_XAYAH: Combo = { id: "rumble-xayah", name: "Rumble + Xayah", picks: { top: "Rumble", bot: "Xayah" } };
  const ORIANNA_XAYAH: Combo = { id: "orianna-xayah", name: "Orianna + Xayah", picks: { mid: "Orianna", bot: "Xayah" } };

  it("suggests keeping Rumble for the combo, and names the combo", () => {
    const [best] = suggestSwaps({ ...base, combos: [RUMBLE_XAYAH] }, GAME_2).swaps;
    expect(best).toEqual<Swap>({
      game: GAME_1,
      role: "top",
      play: "Jax",
      save: "Rumble",
      reason: "combo",
      before: { margin: 2, liveCombos: [], bestTotal: 14 },
      after: { margin: 2, liveCombos: [RUMBLE_XAYAH], bestTotal: 14 },
      comfort: 3,
      comfortChange: 0,
      lowersMargin: [],
    });
  });

  it("ranks a live combo above a higher best total, and stops at five swaps", () => {
    // Four top swaps save the combo (total stays 14). Three support swaps save Rakan instead
    // (total 15, no combo): Alistar, Nautilus, Rell. Only the first of those fits.
    const { swaps, practiceRoles } = suggestSwaps({ ...base, combos: [RUMBLE_XAYAH] }, GAME_2);
    expect(plays(swaps)).toEqual(["top: Jax", "top: Aatrox", "top: Gnar", "top: Ornn", "support: Alistar"]);
    expect(swaps.map((s) => s.reason)).toEqual(["combo", "combo", "combo", "combo", "comfort"]);
    expect(swaps.map((s) => s.after.bestTotal)).toEqual([14, 14, 14, 14, 15]);
    expect(practiceRoles).toEqual(["jungle"]);
  });

  it("does not trade a live combo for a higher best total", () => {
    // Alistar, Nautilus and Rell each save Rakan (total 14 to 15), but Alistar is in the combo.
    const combo: Combo = { id: "alistar-xayah", name: "Alistar + Xayah", picks: { support: "Alistar", bot: "Xayah" } };
    expect(plays(suggestSwaps({ ...base, combos: [combo] }, GAME_2).swaps)).toEqual(["support: Nautilus", "support: Rell"]);
  });

  it("breaks ties by comfort in the earlier game, then ROLES order, then name", () => {
    // A top swap and a mid swap each save one combo. Jax and Azir are comfort 3, so both come
    // before the comfort 2 tops. Top goes before mid although Azir comes before Jax by name.
    const { swaps } = suggestSwaps({ ...base, combos: [RUMBLE_XAYAH, ORIANNA_XAYAH] }, GAME_2);
    expect(plays(swaps)).toEqual(["top: Jax", "mid: Azir", "top: Aatrox", "top: Gnar", "top: Ornn"]);
  });
});

describe("suggestSwaps: every other game counts, not only the ones after the target", () => {
  it("discards a swap that helps game 3 but breaks game 2", () => {
    // Game 2 has one jungler left, Maokai. Game 3 is broken whatever we do: no mid is left.
    // Playing Rell or Maokai in game 1 saves Rakan, and his combo, for game 3. But Maokai
    // would leave game 2 without a jungler.
    const plan: SeriesPlan = {
      ...fixtureA,
      combos: [{ id: "rakan-varus", name: "Rakan + Varus", picks: { support: "Rakan", bot: "Varus" } }],
      games: [
        game({ jungle: "Sejuani", mid: "Orianna", support: "Rakan" }, ["Vi", "Xin Zhao", "Azir", "Ahri"]),
        game({ mid: "Syndra" }),
        game({}),
      ],
    };
    const { swaps, practiceRoles } = suggestSwaps(plan, GAME_3);
    expect(rows(swaps)).toEqual([
      { change: "game 1 support: Rell", saves: "Rakan", margin: [0, 0], bestTotal: [null, null], comfortChange: 0, reason: "combo" },
    ]);
    expect(practiceRoles).toEqual(["mid"]);
  });

  it("keeps a swap when the other game was already broken", () => {
    // Fixture A breaks in game 3 with or without these swaps. Each saves a comfort 3 pick for game 2.
    const { swaps, practiceRoles } = suggestSwaps(fixtureA, GAME_2);
    expect(rows(swaps)).toEqual([
      { change: "game 1 top: Ornn", saves: "Rumble", margin: [1, 1], bestTotal: [10, 11], comfortChange: -1, reason: "comfort" },
      { change: "game 1 mid: Syndra", saves: "Orianna", margin: [1, 1], bestTotal: [10, 11], comfortChange: -1, reason: "comfort" },
      { change: "game 1 bot: Varus", saves: "Kai'Sa", margin: [1, 1], bestTotal: [10, 11], comfortChange: -1, reason: "comfort" },
    ]);
    expect(swaps.map((s) => s.lowersMargin)).toEqual([[], [], []]);
    expect(practiceRoles).toEqual(["support"]);
  });
});

describe("suggestSwaps: swaps in more than one earlier game", () => {
  it("looks at every earlier game, and puts the earlier one first when all else is equal", () => {
    // Saving Rumble in game 1 or Jax in game 2 is worth the same in game 3.
    const plan: SeriesPlan = { ...fixtureA, games: [game({ top: "Rumble" }), game({ top: "Jax" }), game({})] };
    expect(suggestSwaps(plan, GAME_3).swaps.map((s) => [s.game, s.play, s.save])).toEqual([
      [GAME_1, "Gnar", "Rumble"],
      [GAME_2, "Gnar", "Jax"],
      [GAME_1, "Ornn", "Rumble"],
      [GAME_2, "Ornn", "Jax"],
    ]);
  });
});

describe("suggestSwaps: which champions it suggests", () => {
  const FIXTURE_B_PLAYS = ["support: Alistar", "support: Nautilus", "support: Rell", "support: Rakan", "jungle: Vi"];

  it("never suggests an emergency pick (comfort 1)", () => {
    const { support } = fixtureB.ourPools;
    const plan: SeriesPlan = { ...fixtureB, ourPools: { ...fixtureB.ourPools, support: { ...support, Leona: 1 } } };
    expect(plays(suggestSwaps(plan, GAME_2).swaps)).toEqual(FIXTURE_B_PLAYS);
  });

  it("discards a swap to a champion the enemy is expected to pick later", () => {
    const plan = withTheirs(fixtureB, GAME_3, ["Alistar"]);
    expect(plays(suggestSwaps(plan, GAME_2).swaps)).toEqual(FIXTURE_B_PLAYS.filter((play) => play !== "support: Alistar"));
  });

  it("discards a swap to an enemy pick of the same game, even if that pick already had the same issue", () => {
    // Alistar is entered twice for the enemy. Ours would be a third, and one more issue.
    const plan = withTheirs(fixtureB, GAME_1, ["Alistar", "Alistar"]);
    expect(plays(suggestSwaps(plan, GAME_2).swaps)).toEqual(FIXTURE_B_PLAYS.filter((play) => play !== "support: Alistar"));
  });

  it("does not count an issue the plan already had, even if the swap changes which game it points to", () => {
    // Maokai is planned in all three games. Game 3's issue points to game 1 before a support
    // swap and to game 2 after it. It is the same problem with the same pick.
    const plan = withOurs(withOurs(fixtureB, GAME_2, { support: "Maokai" }), GAME_3, { support: "Maokai" });
    expect(plays(suggestSwaps(plan, GAME_2).swaps)).toEqual(FIXTURE_B_PLAYS);
  });

  it("gives no comfort change when the planned pick is not in the player's pool", () => {
    // Maokai is not in the top pool, but saving him still helps the jungle.
    const { swaps } = suggestSwaps(withOurs(fixtureB, GAME_1, { top: "Maokai", support: "Rakan" }), GAME_2);
    expect(swaps.map((s) => [s.play, s.save, s.comfort, s.comfortChange])).toEqual([
      ["Jax", "Maokai", 3, null],
      ["Rumble", "Maokai", 3, null],
      ["Aatrox", "Maokai", 2, null],
      ["Gnar", "Maokai", 2, null],
      ["Ornn", "Maokai", 2, null],
    ]);
  });
});

describe("suggestSwaps: unfinished plans", () => {
  it("has nothing to swap before game 1", () => {
    expect(suggestSwaps(fixtureA, GAME_1)).toEqual({ swaps: [], practiceRoles: ["support"] });
  });

  it("does not fill in blank picks: there is nothing to save", () => {
    const plan: SeriesPlan = { ...fixtureA, games: [game({ top: "", support: "  " }), game({}), game({})] };
    expect(suggestSwaps(plan, GAME_2)).toEqual({ swaps: [], practiceRoles: ["support"] });
  });

  it("handles empty pools", () => {
    const plan: SeriesPlan = { ...fixtureA, ourPools: { top: {}, jungle: {}, mid: {}, bot: {}, support: {} } };
    expect(suggestSwaps(plan, GAME_2)).toEqual({ swaps: [], practiceRoles: [...ROLES] });
  });
});
