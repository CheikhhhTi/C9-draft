// Fixture A's expected values come from SPEC.md section 5. Never change them to make a test pass.

import { describe, expect, it } from "vitest";
import { fixtureA } from "./fixtures";
import { analyzeSeries, STATUS_MIN_MARGIN, statusFor } from "./series";
import { ROLES, type ChampionId, type Combo, type GamePlan, type Lineup, type MapSide, type PickOrder, type SeriesPlan } from "./types";
import { validatePlan, type PlanIssue } from "./validate";

/** A game with these picks. Side and pick order play no part in the analysis (tested below). */
function game(ours: Partial<Lineup>, theirs: ChampionId[] = []): GamePlan {
  return { side: "red", pickOrder: "second", ours, theirs };
}

const GAME_1_PICKS = ["Rumble", "Sejuani", "Orianna", "Kai'Sa", "Rakan", "Jax", "Vi", "Azir", "Xayah", "Rell"];
const GAME_2_OUR_PICKS = ["Gnar", "Xin Zhao", "Ahri", "Jinx", "Maokai"];

describe("statusFor", () => {
  it("uses the SPEC cut-offs: 0 broken, 1-2 fragile, 3-5 tight, 6+ safe", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 12].map((margin) => statusFor(margin))).toEqual([
      "broken",
      "fragile",
      "fragile",
      "tight",
      "tight",
      "tight",
      "safe",
      "safe",
      "safe",
    ]);
  });

  it("keeps the cut-offs in one exported constant", () => {
    expect(STATUS_MIN_MARGIN).toEqual({ broken: 0, fragile: 1, tight: 3, safe: 6 });
  });
});

describe("analyzeSeries: fixture A, a Bo3", () => {
  // Called in each test, not here, so a failure is reported per test.
  const reports = () => analyzeSeries(fixtureA);

  it("reports tight, fragile, broken for games 1 to 3", () => {
    expect(reports().map((r) => r.game)).toEqual([0, 1, 2]);
    expect(reports().map((r) => r.status)).toEqual(["tight", "fragile", "broken"]);
  });

  it("gives the SPEC margins, critical roles and best totals", () => {
    expect(reports().map((r) => r.margin)).toEqual([3, 1, 0]);
    expect(reports().map((r) => r.criticalRoles)).toEqual([["support"], ["support"], ["jungle", "support"]]);
    expect(reports().map((r) => r.bestLineup?.total ?? null)).toEqual([15, 10, null]);
  });

  it("lists the champions both teams spent before each game", () => {
    expect(reports().map((r) => r.spent)).toEqual([
      new Set(),
      new Set(GAME_1_PICKS),
      new Set([...GAME_1_PICKS, ...GAME_2_OUR_PICKS]),
    ]);
  });

  it("has no issues, and no combos because none were entered", () => {
    expect(reports().map((r) => r.issues)).toEqual([[], [], []]);
    expect(reports().map((r) => r.liveCombos)).toEqual([[], [], []]);
  });
});

describe("analyzeSeries: a Bo5", () => {
  // Fixture A's pools over five games. We play a fresh lineup in games 1 to 3, game 4 is
  // not planned yet, and game 5 plans Rumble again although game 1 spent him.
  const plan: SeriesPlan = {
    ...fixtureA,
    bestOf: 5,
    games: [
      game({ top: "Rumble", jungle: "Sejuani", mid: "Orianna", bot: "Kai'Sa", support: "Rakan" }),
      game({ top: "Jax", jungle: "Vi", mid: "Azir", bot: "Xayah", support: "Rell" }),
      game({ top: "Gnar", jungle: "Xin Zhao", mid: "Ahri", bot: "Jinx", support: "Maokai" }),
      game({}),
      game({ top: "Rumble" }),
    ],
  };
  const reports = () => analyzeSeries(plan);

  it("reports all five games", () => {
    expect(reports().map((r) => r.game)).toEqual([0, 1, 2, 3, 4]);
    expect(reports().map((r) => r.status)).toEqual(["tight", "fragile", "fragile", "broken", "broken"]);
  });

  it("carries Fearless through the whole series", () => {
    // Game 2: support has Rell and Maokai left, so 2.
    // Game 3: support has only Maokai, so 1. Jungle and support together (Maokai, Xin Zhao
    //   for two roles) also score 1; the smaller subset wins the tie.
    // Game 4: jungle and support have nothing left: 0 - 2 + 1 = -1. Game 4 spends nothing,
    //   so game 5 is the same.
    expect(reports().map((r) => r.spent.size)).toEqual([0, 5, 10, 15, 15]);
    expect(reports().map((r) => r.margin)).toEqual([3, 2, 1, 0, 0]);
    expect(reports().map((r) => r.criticalRoles)).toEqual([
      ["support"],
      ["support"],
      ["support"],
      ["jungle", "support"],
      ["jungle", "support"],
    ]);
    expect(reports().map((r) => r.bestLineup?.total ?? null)).toEqual([15, 15, 10, null, null]);
  });

  it("flags the game 5 pick that game 1 spent, in game 5's report", () => {
    expect(reports().map((r) => r.issues)).toEqual<PlanIssue[][]>([
      [],
      [],
      [],
      [],
      [{ kind: "picked-earlier", game: 4, champion: "Rumble", team: "ours", role: "top", earlierGame: 0 }],
    ]);
  });
});

describe("analyzeSeries: live combos", () => {
  const combos: Combo[] = [
    { id: "rumble-sejuani", name: "Rumble + Sejuani", picks: { top: "Rumble", jungle: "Sejuani" } },
    { id: "azir-maokai", name: "Azir + Maokai", picks: { mid: "Azir", jungle: "Maokai" } },
    { id: "maokai-varus", name: "Maokai + Varus", picks: { jungle: "Maokai", bot: "Varus" } },
    { id: "ornn-syndra", name: "Ornn + Syndra", picks: { top: "Ornn", mid: "Syndra" } },
  ];

  it("drops each combo once either team picks one of its champions", () => {
    // Game 2: we picked Rumble and Sejuani in game 1, and they picked Azir.
    // Game 3: we picked Maokai as support in game 2, so the jungle Maokai combo is gone too.
    const ids = analyzeSeries({ ...fixtureA, combos }).map((r) => r.liveCombos.map((c) => c.id));
    expect(ids).toEqual([
      ["rumble-sejuani", "azir-maokai", "maokai-varus", "ornn-syndra"],
      ["maokai-varus", "ornn-syndra"],
      ["ornn-syndra"],
    ]);
  });
});

describe("analyzeSeries: issues", () => {
  it("puts each issue in the report of its game", () => {
    const plan: SeriesPlan = {
      ...fixtureA,
      games: [game({ top: "Rumble" }, ["Vi"]), game({ top: "Rumble" }), game({ mid: "Zed" })],
    };
    expect(analyzeSeries(plan).map((r) => r.issues)).toEqual<PlanIssue[][]>([
      [],
      [{ kind: "picked-earlier", game: 1, champion: "Rumble", team: "ours", role: "top", earlierGame: 0 }],
      [{ kind: "not-in-pool", game: 2, champion: "Zed", team: "ours", role: "mid" }],
    ]);
  });
});

describe("analyzeSeries: empty and unfinished plans", () => {
  it("handles a new plan with no pools and no picks: every game is broken, nothing crashes", () => {
    const plan: SeriesPlan = {
      bestOf: 3,
      ourTeam: "",
      theirTeam: "",
      ourPools: { top: {}, jungle: {}, mid: {}, bot: {}, support: {} },
      combos: [],
      games: [game({}), game({}), game({})],
    };
    expect(analyzeSeries(plan)).toEqual(
      [0, 1, 2].map((i) => ({
        game: i,
        spent: new Set(),
        margin: 0,
        criticalRoles: [...ROLES],
        bestLineup: null,
        liveCombos: [],
        issues: [],
        status: "broken",
      })),
    );
  });

  it("judges every game on the full pools when no picks are entered yet", () => {
    const reports = analyzeSeries({ ...fixtureA, games: [game({}), game({}), game({})] });
    expect(reports.map((r) => r.spent.size)).toEqual([0, 0, 0]);
    expect(reports.map((r) => r.margin)).toEqual([3, 3, 3]);
    expect(reports.map((r) => r.status)).toEqual(["tight", "tight", "tight"]);
  });

  it("does not count blank picks as spent, or report them as issues", () => {
    const reports = analyzeSeries({
      ...fixtureA,
      games: [game({ top: "", jungle: "  " }, ["", " "]), game({ top: "" }), game({})],
    });
    expect(reports.map((r) => r.spent.size)).toEqual([0, 0, 0]);
    expect(reports.map((r) => r.margin)).toEqual([3, 3, 3]);
    expect(reports.flatMap((r) => r.issues)).toEqual([]);
  });
});

describe("side and pick order", () => {
  /** Fixture A with every game on this side and pick order. */
  function fixtureAOn(side: MapSide, pickOrder: PickOrder): SeriesPlan {
    return { ...fixtureA, games: fixtureA.games.map((g): GamePlan => ({ ...g, side, pickOrder })) };
  }

  it("red side with first pick is accepted", () => {
    const plan = fixtureAOn("red", "first");
    expect(validatePlan(plan)).toEqual([]);
    expect(analyzeSeries(plan).map((r) => r.status)).toEqual(["tight", "fragile", "broken"]);
  });

  it("gives the same analysis for all four combinations of side and pick order", () => {
    const expected = analyzeSeries(fixtureA);
    const sides: MapSide[] = ["blue", "red"];
    const orders: PickOrder[] = ["first", "second"];
    for (const side of sides) {
      for (const pickOrder of orders) {
        expect(analyzeSeries(fixtureAOn(side, pickOrder)), `${side} side, ${pickOrder} pick`).toEqual(expected);
      }
    }
  });
});
