import { describe, expect, it } from "vitest";
import { fixtureA, fixtureB } from "./fixtures";
import type { ChampionId, GamePlan, Lineup, SeriesPlan } from "./types";
import { validatePlan, type PlanIssue } from "./validate";

/** A game with these picks. Side and pick order play no part in validation (see series.test.ts). */
function game(ours: Partial<Lineup>, theirs: ChampionId[] = []): GamePlan {
  return { side: "blue", pickOrder: "second", ours, theirs };
}

/** A Bo3 on fixture A's pools. Games left out have nothing entered yet. */
function bo3(...games: GamePlan[]): SeriesPlan {
  return { ...fixtureA, bestOf: 3, games: [0, 1, 2].map((i) => games[i] ?? game({})) };
}

describe("validatePlan", () => {
  it("finds nothing wrong with fixtures A and B", () => {
    expect(validatePlan(fixtureA)).toEqual([]);
    expect(validatePlan(fixtureB)).toEqual([]);
  });

  describe("picked-earlier: Fearless locks a pick out for both teams", () => {
    it("flags our pick and an enemy pick that either team picked in an earlier game", () => {
      // We took Rumble and they took Vi in game 1. Neither team can have them in game 2.
      const plan = bo3(game({ top: "Rumble" }, ["Vi"]), game({ jungle: "Vi" }, ["Rumble"]));
      expect(validatePlan(plan)).toEqual<PlanIssue[]>([
        { kind: "picked-earlier", game: 1, champion: "Vi", team: "ours", role: "jungle", earlierGame: 0 },
        { kind: "picked-earlier", game: 1, champion: "Rumble", team: "theirs", role: null, earlierGame: 0 },
      ]);
    });

    it("names the first game that picked it", () => {
      const plan = bo3(game({ top: "Rumble" }), game({ top: "Rumble" }), game({ top: "Rumble" }));
      expect(validatePlan(plan)).toEqual<PlanIssue[]>([
        { kind: "picked-earlier", game: 1, champion: "Rumble", team: "ours", role: "top", earlierGame: 0 },
        { kind: "picked-earlier", game: 2, champion: "Rumble", team: "ours", role: "top", earlierGame: 0 },
      ]);
    });

    it("spends a flex pick for every role", () => {
      // Maokai played support in game 1, so the jungle cannot have him in game 2.
      const plan = bo3(game({ support: "Maokai" }), game({ jungle: "Maokai" }));
      expect(validatePlan(plan)).toEqual<PlanIssue[]>([
        { kind: "picked-earlier", game: 1, champion: "Maokai", team: "ours", role: "jungle", earlierGame: 0 },
      ]);
    });
  });

  describe("picked-twice: a champion appears once per game, across both teams", () => {
    it("flags a champion planned in two of our roles, on the second one", () => {
      expect(validatePlan(bo3(game({ jungle: "Maokai", support: "Maokai" })))).toEqual<PlanIssue[]>([
        {
          kind: "picked-twice",
          game: 0,
          champion: "Maokai",
          team: "ours",
          role: "support",
          alsoAt: { team: "ours", role: "jungle" },
        },
      ]);
    });

    it("flags a champion planned by both teams", () => {
      expect(validatePlan(bo3(game({ top: "Jax" }, ["Jax"])))).toEqual<PlanIssue[]>([
        { kind: "picked-twice", game: 0, champion: "Jax", team: "theirs", role: null, alsoAt: { team: "ours", role: "top" } },
      ]);
    });

    it("flags an enemy pick entered twice", () => {
      expect(validatePlan(bo3(game({}, ["Vi", "Vi"])))).toEqual<PlanIssue[]>([
        { kind: "picked-twice", game: 0, champion: "Vi", team: "theirs", role: null, alsoAt: { team: "theirs", role: null } },
      ]);
    });
  });

  describe("not-in-pool", () => {
    it("flags our pick when it is not in that role's pool, even if another role plays it", () => {
      // Maokai is in the jungle and support pools, not the top pool. Zed is in no pool.
      expect(validatePlan(bo3(game({ top: "Maokai", mid: "Zed" })))).toEqual<PlanIssue[]>([
        { kind: "not-in-pool", game: 0, champion: "Maokai", team: "ours", role: "top" },
        { kind: "not-in-pool", game: 0, champion: "Zed", team: "ours", role: "mid" },
      ]);
    });

    it("accepts an emergency pick: comfort 1 is still in the pool", () => {
      const plan: SeriesPlan = {
        ...bo3(game({ support: "Braum" })),
        ourPools: { ...fixtureA.ourPools, support: { ...fixtureA.ourPools.support, Braum: 1 } },
      };
      expect(validatePlan(plan)).toEqual([]);
    });

    it("does not check enemy picks: we do not know their pools", () => {
      expect(validatePlan(bo3(game({}, ["Zed"])))).toEqual([]);
    });
  });

  it("reports every issue a pick has", () => {
    // Maokai is spent after game 1, and was never in the top pool.
    expect(validatePlan(bo3(game({ support: "Maokai" }), game({ top: "Maokai" })))).toEqual<PlanIssue[]>([
      { kind: "picked-earlier", game: 1, champion: "Maokai", team: "ours", role: "top", earlierGame: 0 },
      { kind: "not-in-pool", game: 1, champion: "Maokai", team: "ours", role: "top" },
    ]);
  });

  describe("unfinished plans", () => {
    it("finds nothing in a plan with no picks yet", () => {
      expect(validatePlan(bo3())).toEqual([]);
    });

    it("ignores blank picks: they are not out of the pool, picked earlier or picked twice", () => {
      const plan = bo3(game({ top: "", jungle: "  " }, ["", ""]), game({ top: "" }, [" "]));
      expect(validatePlan(plan)).toEqual([]);
    });
  });
});
