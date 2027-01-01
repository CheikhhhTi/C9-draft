import { liveCombos } from "./combos";
import { spentBefore } from "./fearless";
import { bestLineup, safetyMargin } from "./lineup";
import { plannedPicks } from "./picks";
import { ROLES, type ChampionId, type Combo, type Comfort, type Role, type SeriesPlan } from "./types";
import { validatePlan, type PlanIssue } from "./validate";

/** The most swaps `suggestSwaps` returns (SPEC section 4). */
export const MAX_SWAPS = 5;

/**
 * What a swap improves in the target game, the first of these that changes: the margin,
 * the number of live combos, or the comfort of the best lineup.
 */
export type SwapReason = "margin" | "combo" | "comfort";

/** The target game's values that decide whether a swap helps, in order of importance. */
export interface SwapValues {
  margin: number;
  /** The combos still alive, not just how many, so the UI can name the one a swap saves. */
  liveCombos: Combo[];
  /** Total comfort of the best lineup, or null if there is no lineup. Null compares as 0. */
  bestTotal: number | null;
}

/** Another game's margin before and after a swap. */
export interface MarginChange {
  /** Counted from 0. */
  game: number;
  before: number;
  after: number;
}

/** In game `game`, play `play` instead of `save`, which keeps `save` for the target game. */
export interface Swap {
  /** The earlier game to change, counted from 0. */
  game: number;
  role: Role;
  play: ChampionId;
  save: ChampionId;
  reason: SwapReason;
  /** The target game with the plan as it is, and with this swap. */
  before: SwapValues;
  after: SwapValues;
  /** How comfortable the player is on `play`. */
  comfort: Comfort;
  /**
   * What the swap does to comfort in the earlier game: below 0 makes that game weaker.
   * Null if `save` is not in the player's pool, so there is nothing to compare with.
   */
  comfortChange: number | null;
  /** Other games this swap makes tighter without breaking them. Empty if there are none. */
  lowersMargin: MarginChange[];
}

export interface SwapSuggestions {
  /** Improvements only, best first. */
  swaps: Swap[];
  /** The target game's critical roles if no swap raises its margin, otherwise empty. */
  practiceRoles: Role[];
}

/** A planned pick in an earlier game, and another champion from that player's pool to play instead. */
type Candidate = Pick<Swap, "game" | "role" | "play" | "save" | "comfort" | "comfortChange">;

/** Every pick we could change before the target game. Blank picks are skipped: they spend nothing. */
function candidates(plan: SeriesPlan, targetGame: number): Candidate[] {
  const result: Candidate[] = [];
  plan.games.slice(0, targetGame).forEach((gamePlan, game) => {
    for (const { champion: save, slot } of plannedPicks(gamePlan)) {
      if (slot.team === "theirs") continue;
      const { role } = slot;
      const pool = plan.ourPools[role];
      const current = pool[save];
      for (const [play, comfort] of Object.entries(pool)) {
        if (comfort === undefined || comfort < 2 || play === save) continue;
        result.push({ game, role, play, save, comfort, comfortChange: current === undefined ? null : comfort - current });
      }
    }
  });
  return result;
}

function withSwap(plan: SeriesPlan, { game, role, play }: Candidate): SeriesPlan {
  return { ...plan, games: plan.games.map((g, i) => (i === game ? { ...g, ours: { ...g.ours, [role]: play } } : g)) };
}

/**
 * Whether `after` has an issue that `before` does not. Issues are matched by kind and pick,
 * ignoring `earlierGame` and `alsoAt`: a swap can change which game an old issue points to,
 * and that is still the same issue. Each old issue matches only one new one, because an
 * enemy pick entered twice gives two issues that look alike.
 */
function addsIssue(before: readonly PlanIssue[], after: readonly PlanIssue[]): boolean {
  const key = (issue: PlanIssue) => [issue.kind, issue.game, issue.team, issue.role, issue.champion].join("|");
  const unmatched = before.map(key);
  return after.some((issue) => {
    const match = unmatched.indexOf(key(issue));
    if (match === -1) return true;
    unmatched.splice(match, 1);
    return false;
  });
}

function marginOf(plan: SeriesPlan, game: number): number {
  return safetyMargin(plan.ourPools, spentBefore(plan, game)).margin;
}

function valuesOf(plan: SeriesPlan, game: number): SwapValues {
  const spent = spentBefore(plan, game);
  return {
    margin: safetyMargin(plan.ourPools, spent).margin,
    liveCombos: liveCombos(plan.combos, spent),
    bestTotal: bestLineup(plan.ourPools, spent)?.total ?? null,
  };
}

/** What the swap improves, or null if it does not help. The first value that changes decides. */
function improvement(before: SwapValues, after: SwapValues): SwapReason | null {
  const margin = after.margin - before.margin;
  if (margin !== 0) return margin > 0 ? "margin" : null;
  const combos = after.liveCombos.length - before.liveCombos.length;
  if (combos !== 0) return combos > 0 ? "combo" : null;
  return (after.bestTotal ?? 0) > (before.bestTotal ?? 0) ? "comfort" : null;
}

/** SPEC order: margin, live combos, best total, comfort in the earlier game, ROLES order, name. Then the earlier game. */
function bestFirst(a: Swap, b: Swap): number {
  return (
    b.after.margin - a.after.margin ||
    b.after.liveCombos.length - a.after.liveCombos.length ||
    (b.after.bestTotal ?? 0) - (a.after.bestTotal ?? 0) ||
    b.comfort - a.comfort ||
    ROLES.indexOf(a.role) - ROLES.indexOf(b.role) ||
    (a.play === b.play ? a.game - b.game : a.play < b.play ? -1 : 1)
  );
}

/**
 * Changes to our picks in earlier games that leave the target game (counted from 0) better
 * off, best first (SPEC section 4). A swap is left out if it adds an issue to the plan, or
 * takes any other game's margin from above 0 to 0. If it only lowers another game's margin,
 * it is kept and says so in `lowersMargin`.
 */
export function suggestSwaps(plan: SeriesPlan, targetGame: number): SwapSuggestions {
  const before = valuesOf(plan, targetGame);
  const issues = validatePlan(plan);
  const margins = plan.games.map((_, game) => marginOf(plan, game));

  const swaps: Swap[] = [];
  for (const candidate of candidates(plan, targetGame)) {
    const swapped = withSwap(plan, candidate);
    if (addsIssue(issues, validatePlan(swapped))) continue;

    const after = valuesOf(swapped, targetGame);
    const reason = improvement(before, after);
    if (reason === null) continue;

    const lowersMargin = margins
      .map((margin, game): MarginChange => ({ game, before: margin, after: marginOf(swapped, game) }))
      .filter((change) => change.game !== targetGame && change.after < change.before);
    // A margin that drops to 0 was above 0 before: this swap breaks that game.
    if (lowersMargin.some((change) => change.after === 0)) continue;

    swaps.push({ ...candidate, reason, before, after, lowersMargin });
  }
  swaps.sort(bestFirst);

  const raisesMargin = swaps.some((swap) => swap.reason === "margin");
  return {
    swaps: swaps.slice(0, MAX_SWAPS),
    practiceRoles: raisesMargin ? [] : safetyMargin(plan.ourPools, spentBefore(plan, targetGame)).roles,
  };
}
