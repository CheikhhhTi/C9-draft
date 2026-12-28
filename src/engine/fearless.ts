import { ROLES, type ChampionId, type SeriesPlan } from "./types";

/**
 * Every champion picked, by either team, in the games before `gameIndex` (counted from 0:
 * game 1 is index 0). Fearless locks these out for both teams. Bans are not in the plan,
 * so they never count. Picks that were not entered are skipped.
 */
export function spentBefore(plan: SeriesPlan, gameIndex: number): Set<ChampionId> {
  const spent = new Set<ChampionId>();
  for (const game of plan.games.filter((_, i) => i < gameIndex)) {
    for (const role of ROLES) {
      const champion = game.ours[role];
      if (champion !== undefined) spent.add(champion);
    }
    for (const champion of game.theirs) spent.add(champion);
  }
  return spent;
}
