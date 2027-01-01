import { ROLES, type ChampionId, type GamePlan, type Role } from "./types";

/** Where a pick sits in a game: one of our roles, or the enemy's picks, which the plan keeps without roles. */
export type PickSlot = { team: "ours"; role: Role } | { team: "theirs"; role: null };

export interface PlannedPick {
  champion: ChampionId;
  slot: PickSlot;
}

/** A field left empty, or only spaces. Unfinished plans are normal, and a blank is not a champion. */
function isBlank(champion: ChampionId): boolean {
  return champion.trim() === "";
}

/** The picks entered for a game: ours in ROLES order, then theirs in the order given. Blanks are skipped. */
export function plannedPicks(game: GamePlan): PlannedPick[] {
  const picks: PlannedPick[] = [];
  for (const role of ROLES) {
    const champion = game.ours[role];
    if (champion !== undefined && !isBlank(champion)) picks.push({ champion, slot: { team: "ours", role } });
  }
  for (const champion of game.theirs) {
    if (!isBlank(champion)) picks.push({ champion, slot: { team: "theirs", role: null } });
  }
  return picks;
}
