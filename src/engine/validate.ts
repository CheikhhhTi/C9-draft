import { plannedPicks, type PickSlot } from "./picks";
import type { ChampionId, Role, SeriesPlan } from "./types";

/**
 * A problem with one planned pick. Typed data, not a sentence: the UI writes the words.
 * `game` and `earlierGame` count from 0 (game 1 is 0). `team` and `role` say where the pick
 * sits; enemy picks have no role in the plan, so their role is null.
 */
export type PlanIssue =
  /** Fearless: either team already picked this champion in an earlier game, the first being `earlierGame`. */
  | ({ kind: "picked-earlier"; game: number; champion: ChampionId; earlierGame: number } & PickSlot)
  /** The champion is planned twice in this game, by either team. Reported on the repeat; `alsoAt` is its first place. */
  | ({ kind: "picked-twice"; game: number; champion: ChampionId; alsoAt: PickSlot } & PickSlot)
  /** Our pick is not in that role's pool. Enemy picks are never checked: we do not know their pools. */
  | { kind: "not-in-pool"; game: number; champion: ChampionId; team: "ours"; role: Role };

/**
 * Every issue in the plan, by game, then ours in ROLES order, then theirs in the order given.
 * A pick can have more than one issue. Blank picks have none.
 */
export function validatePlan(plan: SeriesPlan): PlanIssue[] {
  const issues: PlanIssue[] = [];
  /** The first game in which each champion was picked, by either team. */
  const firstPickedIn = new Map<ChampionId, number>();

  plan.games.forEach((game, gameIndex) => {
    const picks = plannedPicks(game);
    /** Where each champion first appears in this game. */
    const firstSlot = new Map<ChampionId, PickSlot>();

    for (const { champion, slot } of picks) {
      const earlierGame = firstPickedIn.get(champion);
      if (earlierGame !== undefined) {
        issues.push({ kind: "picked-earlier", game: gameIndex, champion, ...slot, earlierGame });
      }

      const alsoAt = firstSlot.get(champion);
      if (alsoAt === undefined) firstSlot.set(champion, slot);
      else issues.push({ kind: "picked-twice", game: gameIndex, champion, ...slot, alsoAt });

      if (slot.team === "ours" && plan.ourPools[slot.role][champion] === undefined) {
        issues.push({ kind: "not-in-pool", game: gameIndex, champion, team: "ours", role: slot.role });
      }
    }

    for (const { champion } of picks) {
      if (!firstPickedIn.has(champion)) firstPickedIn.set(champion, gameIndex);
    }
  });

  return issues;
}
