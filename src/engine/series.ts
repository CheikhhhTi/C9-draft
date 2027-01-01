import { liveCombos } from "./combos";
import { spentBefore } from "./fearless";
import { bestLineup, safetyMargin, type BestLineup } from "./lineup";
import type { ChampionId, Combo, Role, SeriesPlan } from "./types";
import { validatePlan, type PlanIssue } from "./validate";

export type GameStatus = "broken" | "fragile" | "tight" | "safe";

/**
 * The lowest margin for each status (SPEC section 4): 0 broken, 1-2 fragile, 3-5 tight,
 * 6+ safe. These are a first guess. Adjust them with a coach, here and nowhere else.
 */
export const STATUS_MIN_MARGIN = { broken: 0, fragile: 1, tight: 3, safe: 6 } as const;

/** What one game looks like before it starts, given everything planned for the games before it. */
export interface GameReport {
  /** Counted from 0: game 1 is 0. */
  game: number;
  /** Champions either team picked in earlier games. No one can play them in this game. */
  spent: ReadonlySet<ChampionId>;
  /** How many more champions we can lose and still field five comfortable picks. 0: we already cannot. */
  margin: number;
  /** The roles that run out first. */
  criticalRoles: Role[];
  /** Our most comfortable lineup that is still possible, or null if there is none. */
  bestLineup: BestLineup | null;
  /** Our combos with none of their champions spent. */
  liveCombos: Combo[];
  /** Issues with the picks planned for this game. */
  issues: PlanIssue[];
  status: GameStatus;
}

export function statusFor(margin: number): GameStatus {
  if (margin >= STATUS_MIN_MARGIN.safe) return "safe";
  if (margin >= STATUS_MIN_MARGIN.tight) return "tight";
  if (margin >= STATUS_MIN_MARGIN.fragile) return "fragile";
  return "broken";
}

/**
 * One report per game in the plan. Each game is judged on what earlier games spent; its own
 * planned picks, ours and theirs, do not count against it. Side and pick order play no part.
 */
export function analyzeSeries(plan: SeriesPlan): GameReport[] {
  const issues = validatePlan(plan);
  return plan.games.map((_, game) => {
    const spent = spentBefore(plan, game);
    const { margin, roles } = safetyMargin(plan.ourPools, spent);
    return {
      game,
      spent,
      margin,
      criticalRoles: roles,
      bestLineup: bestLineup(plan.ourPools, spent),
      liveCombos: liveCombos(plan.combos, spent),
      issues: issues.filter((issue) => issue.game === game),
      status: statusFor(margin),
    };
  });
}
