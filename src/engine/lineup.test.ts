// Expected values from SPEC.md section 5. Never change them to make a test pass.

import { describe, expect, it } from "vitest";
import { spentBefore } from "./fearless";
import { fixtureA, fixtureB } from "./fixtures";
import { bestLineup, safetyMargin, type BestLineup } from "./lineup";
import { ROLES, type ChampionId, type Pools, type Role, type SeriesPlan } from "./types";

/** A copy of the plan with one of our picks changed. */
function withOurPick(plan: SeriesPlan, gameIndex: number, role: Role, champion: ChampionId): SeriesPlan {
  return {
    ...plan,
    games: plan.games.map((game, i) => (i === gameIndex ? { ...game, ours: { ...game.ours, [role]: champion } } : game)),
  };
}

/** A best lineup must be playable: five different champions, each available and comfortable in its role. */
function expectPlayable(result: BestLineup | null, pools: Pools, unavailable: ReadonlySet<ChampionId>): void {
  expect(result).not.toBeNull();
  if (result === null) return;
  const champions = ROLES.map((role) => result.lineup[role]);
  expect(new Set(champions).size).toBe(ROLES.length);
  let total = 0;
  for (const role of ROLES) {
    const champion = result.lineup[role];
    const comfort = pools[role][champion] ?? 0;
    expect(unavailable.has(champion), `${champion} is unavailable`).toBe(false);
    expect(comfort, `${champion} as ${role}`).toBeGreaterThanOrEqual(2);
    total += comfort;
  }
  expect(result.total).toBe(total);
}

describe("fixture A", () => {
  const pools = fixtureA.ourPools;

  it("before game 1: margin 3, roles [support], best total 15", () => {
    const unavailable = spentBefore(fixtureA, 0);
    expect(safetyMargin(pools, unavailable)).toEqual({ margin: 3, roles: ["support"] });
    const best = bestLineup(pools, unavailable);
    expectPlayable(best, pools, unavailable);
    expect(best?.total).toBe(15);
  });

  it("before game 2: margin 1, roles [support], best total 10", () => {
    // [jungle, support] also scores 1 (Maokai, Xin Zhao for two roles). The smaller subset wins the tie.
    const unavailable = spentBefore(fixtureA, 1);
    expect(safetyMargin(pools, unavailable)).toEqual({ margin: 1, roles: ["support"] });
    const best = bestLineup(pools, unavailable);
    expectPlayable(best, pools, unavailable);
    expect(best?.total).toBe(10);
  });

  it("before game 3: margin 0, roles [jungle, support], no lineup", () => {
    // Jungle and support each score 0 alone; together they score -1, the lowest value.
    const unavailable = spentBefore(fixtureA, 2);
    expect(safetyMargin(pools, unavailable)).toEqual({ margin: 0, roles: ["jungle", "support"] });
    expect(bestLineup(pools, unavailable)).toBeNull();
  });
});

describe("shared flex pick", () => {
  // Maokai is the only champion left for both jungle and support. Counting each role
  // separately gives margin 1, which is wrong: one champion cannot fill two roles.
  const pools = fixtureA.ourPools;
  const unavailable = new Set(["Sejuani", "Vi", "Xin Zhao", "Rakan", "Rell"]);

  it("safetyMargin: margin 0, roles [jungle, support]", () => {
    expect(safetyMargin(pools, unavailable)).toEqual({ margin: 0, roles: ["jungle", "support"] });
  });

  it("bestLineup: no lineup", () => {
    expect(bestLineup(pools, unavailable)).toBeNull();
  });
});

describe("fixture B", () => {
  const pools = fixtureB.ourPools;

  it("before game 1: margin 3, roles [jungle]", () => {
    expect(safetyMargin(pools, spentBefore(fixtureB, 0))).toEqual({ margin: 3, roles: ["jungle"] });
  });

  it("before game 2: margin 1, roles [jungle], best total 14", () => {
    const unavailable = spentBefore(fixtureB, 1);
    expect(safetyMargin(pools, unavailable)).toEqual({ margin: 1, roles: ["jungle"] });
    const best = bestLineup(pools, unavailable);
    expectPlayable(best, pools, unavailable);
    expect(best?.total).toBe(14);
  });

  it("before game 2, with Rakan as game 1 support: margin 2, roles [jungle], best total 14", () => {
    // Maokai is saved. 14 needs him in the jungle (3), not at support (2).
    const plan = withOurPick(fixtureB, 0, "support", "Rakan");
    const unavailable = spentBefore(plan, 1);
    expect(safetyMargin(pools, unavailable)).toEqual({ margin: 2, roles: ["jungle"] });
    const best = bestLineup(pools, unavailable);
    expectPlayable(best, pools, unavailable);
    expect(best?.total).toBe(14);
  });
});

describe("empty pools", () => {
  it("an empty role pool gives margin 0, with that role critical", () => {
    const pools: Pools = { ...fixtureA.ourPools, mid: {} };
    expect(safetyMargin(pools, new Set())).toEqual({ margin: 0, roles: ["mid"] });
    expect(bestLineup(pools, new Set())).toBeNull();
  });

  it("no pools at all gives margin 0", () => {
    // Each subset S scores 0 - |S| + 1, so all five roles together score lowest (-4).
    const pools: Pools = { top: {}, jungle: {}, mid: {}, bot: {}, support: {} };
    expect(safetyMargin(pools, new Set())).toEqual({ margin: 0, roles: [...ROLES] });
    expect(bestLineup(pools, new Set())).toBeNull();
  });
});

describe("minComfort", () => {
  // Fixture A's pools plus one emergency pick (comfort 1) at support.
  const pools: Pools = { ...fixtureA.ourPools, support: { ...fixtureA.ourPools.support, Braum: 1 } };

  it("leaves out emergency picks by default", () => {
    expect(safetyMargin(pools, new Set())).toEqual({ margin: 3, roles: ["support"] });
  });

  it("counts emergency picks at minComfort 1, and breaks ties in ROLES order", () => {
    // Every role now has 4 options, so every single role scores 4. Top comes first.
    expect(safetyMargin(pools, new Set(), 1)).toEqual({ margin: 4, roles: ["top"] });
  });

  it("counts only comfort picks at minComfort 3", () => {
    expect(safetyMargin(pools, new Set(), 3)).toEqual({ margin: 2, roles: ["top"] });
    expect(bestLineup(pools, new Set(), 3)?.total).toBe(15);
  });
});
