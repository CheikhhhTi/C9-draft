import { ROLES, type ChampionId, type Combo } from "./types";

/** The combos we can still play: none of their champions is unavailable. Keeps the order given. */
export function liveCombos(combos: readonly Combo[], unavailable: ReadonlySet<ChampionId>): Combo[] {
  return combos.filter((combo) =>
    ROLES.every((role) => {
      const champion = combo.picks[role];
      return champion === undefined || !unavailable.has(champion);
    }),
  );
}
