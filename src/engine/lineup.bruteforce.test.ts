// Checks safetyMargin and bestLineup against brute force on small random pools.
// The brute force shares no code with lineup.ts and does not use Hall's theorem:
// it tries every lineup, and removes champions in every combination.

import { describe, expect, it } from "vitest";
import { bestLineup, safetyMargin } from "./lineup";
import { ROLES, type ChampionId, type Comfort, type Pools, type Role } from "./types";

const SEED = 20270111;
const CASE_COUNT = 500;

/** mulberry32: a small seeded generator, so every run tests the same cases. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomComfort(random: () => number): Comfort {
  const r = random();
  return r < 1 / 3 ? 1 : r < 2 / 3 ? 2 : 3;
}

interface Case {
  pools: Pools;
  unavailable: Set<ChampionId>;
  minComfort: Comfort;
}

/**
 * 4 to 9 champions, each put in each role pool by chance, so many are flex picks.
 * Some are unavailable, and minComfort varies, so comfort filtering is tested too.
 */
function randomCase(random: () => number): Case {
  const champions = Array.from({ length: 4 + Math.floor(random() * 6) }, (_, i) => `C${String(i)}`);
  const density = 0.3 + random() * 0.6;
  const pools: Pools = { top: {}, jungle: {}, mid: {}, bot: {}, support: {} };
  for (const role of ROLES) {
    for (const champion of champions) {
      if (random() < density) pools[role][champion] = randomComfort(random);
    }
  }
  const unavailable = new Set(champions.filter(() => random() < 0.15));
  return { pools, unavailable, minComfort: randomComfort(random) };
}

/** Champions a role may play in this case. */
function playable({ pools, unavailable, minComfort }: Case, role: Role): [ChampionId, Comfort][] {
  const result: [ChampionId, Comfort][] = [];
  for (const [champion, comfort] of Object.entries(pools[role])) {
    if (comfort !== undefined && comfort >= minComfort && !unavailable.has(champion)) result.push([champion, comfort]);
  }
  return result;
}

/** Whether these roles can each get a different champion. Tries every assignment. */
function canFill(c: Case, roles: readonly Role[], taken: ReadonlySet<ChampionId> = new Set()): boolean {
  const [role, ...rest] = roles;
  if (role === undefined) return true;
  return playable(c, role).some(
    ([champion]) => !taken.has(champion) && canFill(c, rest, new Set([...taken, champion])),
  );
}

/** The highest total comfort over every lineup, or null if there is none. */
function bruteForceBestTotal(c: Case, roles: readonly Role[] = ROLES, taken: ReadonlySet<ChampionId> = new Set()): number | null {
  const [role, ...rest] = roles;
  if (role === undefined) return 0;
  let best: number | null = null;
  for (const [champion, comfort] of playable(c, role)) {
    if (taken.has(champion)) continue;
    const restTotal = bruteForceBestTotal(c, rest, new Set([...taken, champion]));
    if (restTotal !== null && (best === null || comfort + restTotal > best)) best = comfort + restTotal;
  }
  return best;
}

/**
 * Every lineup with the highest total, in the order that decides a tie: roles in ROLES order,
 * and for each role the most comfortable champion first, then by name. The first one wins.
 */
function bruteForceBestLineups(c: Case): ChampionId[][] {
  const inOrder = ROLES.map((role) => playable(c, role).sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1)));
  let best: ChampionId[][] = [];
  let bestTotal = 0;
  const visit = (champions: ChampionId[], total: number): void => {
    const next = inOrder[champions.length];
    if (next === undefined) {
      if (total > bestTotal) {
        best = [];
        bestTotal = total;
      }
      if (total === bestTotal) best.push(champions);
      return;
    }
    for (const [champion, comfort] of next) {
      if (!champions.includes(champion)) visit([...champions, champion], total + comfort);
    }
  };
  visit([], 0);
  return best;
}

function combinations<T>(items: readonly T[], size: number): T[][] {
  if (size === 0) return [[]];
  return items.flatMap((item, i) => combinations(items.slice(i + 1), size - 1).map((rest) => [item, ...rest]));
}

function withRemoved(c: Case, removed: readonly ChampionId[]): Case {
  return { ...c, unavailable: new Set([...c.unavailable, ...removed]) };
}

/** The fewest champions to remove before no lineup is left: try 0, then every single one, every pair, and so on. */
function bruteForceMargin(c: Case): number {
  const candidates = [...new Set(ROLES.flatMap((role) => playable(c, role).map(([champion]) => champion)))].sort();
  for (let size = 0; size <= candidates.length; size++) {
    if (combinations(candidates, size).some((removed) => !canFill(withRemoved(c, removed), ROLES))) return size;
  }
  throw new Error("unreachable: with every candidate removed, no lineup is left");
}

/** The wrong method SPEC warns about: count each role on its own. Used only to show the cases test flex picks. */
function perRoleMargin(c: Case): number {
  return Math.min(...ROLES.map((role) => playable(c, role).length));
}

const random = seededRandom(SEED);
const CASES = Array.from({ length: CASE_COUNT }, () => randomCase(random));
const BRUTE_FORCE_MARGINS = CASES.map(bruteForceMargin);

/** Shown when a case fails, so it can be reproduced. */
function describeCase(index: number, c: Case): string {
  return `case ${String(index)}: ${JSON.stringify({ ...c, unavailable: [...c.unavailable] })}`;
}

describe("safetyMargin against brute force", () => {
  it(`gives the brute-force margin on ${String(CASE_COUNT)} random cases`, () => {
    CASES.forEach((c, i) => {
      expect(safetyMargin(c.pools, c.unavailable, c.minComfort).margin, describeCase(i, c)).toBe(
        BRUTE_FORCE_MARGINS[i],
      );
    });
  });

  it("names roles that really run out: after removing `margin` of their champions, they cannot all be filled", () => {
    CASES.forEach((c, i) => {
      const { margin, roles } = safetyMargin(c.pools, c.unavailable, c.minComfort);
      expect(roles.length, describeCase(i, c)).toBeGreaterThan(0);
      expect(roles, describeCase(i, c)).toEqual(ROLES.filter((role) => roles.includes(role)));
      const theirChampions = [...new Set(roles.flatMap((role) => playable(c, role).map(([champion]) => champion)))];
      const removed = theirChampions.sort().slice(0, margin);
      expect(removed.length, describeCase(i, c)).toBe(margin);
      expect(canFill(withRemoved(c, removed), roles), describeCase(i, c)).toBe(false);
    });
  });

  it("covers flex picks and a range of margins, so the comparison means something", () => {
    const flexCases = CASES.filter((c, i) => perRoleMargin(c) !== BRUTE_FORCE_MARGINS[i]);
    expect(flexCases.length).toBeGreaterThanOrEqual(50);
    for (const margin of [0, 1, 2, 3]) {
      expect(BRUTE_FORCE_MARGINS.filter((m) => m === margin).length, `cases with margin ${String(margin)}`).toBeGreaterThanOrEqual(25);
    }
  });
});

describe("bestLineup against brute force", () => {
  it("includes roles with more than five options, so its five-option shortlist is tested", () => {
    const wideCases = CASES.filter((c) => ROLES.some((role) => playable(c, role).length > 5));
    expect(wideCases.length).toBeGreaterThanOrEqual(25);
  });

  it(`finds the brute-force best total, or null, on ${String(CASE_COUNT)} random cases`, () => {
    CASES.forEach((c, i) => {
      const result = bestLineup(c.pools, c.unavailable, c.minComfort);
      expect(result?.total ?? null, describeCase(i, c)).toBe(bruteForceBestTotal(c));
      if (result === null) return;
      const champions = ROLES.map((role) => result.lineup[role]);
      expect(new Set(champions).size, describeCase(i, c)).toBe(ROLES.length);
      // Each pick is playable in its role (0 if not), and the comforts add up to the total.
      const comforts = ROLES.map(
        (role) => playable(c, role).find(([champion]) => champion === result.lineup[role])?.[1] ?? 0,
      );
      expect(comforts, describeCase(i, c)).not.toContain(0);
      expect(comforts.reduce<number>((sum, comfort) => sum + comfort, 0), describeCase(i, c)).toBe(result.total);
    });
  });

  it("keeps the first of the lineups that tie for the best total", () => {
    let ties = 0;
    CASES.forEach((c, i) => {
      const tied = bruteForceBestLineups(c);
      if (tied.length > 1) ties++;
      const result = bestLineup(c.pools, c.unavailable, c.minComfort);
      expect(result && ROLES.map((role) => result.lineup[role]), describeCase(i, c)).toEqual(tied[0] ?? null);
    });
    // Without ties to break, this would prove nothing.
    expect(ties).toBeGreaterThanOrEqual(100);
  });
});
