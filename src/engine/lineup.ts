import { ROLES, type ChampionId, type Comfort, type Lineup, type Pools, type Role } from "./types";

export interface SafetyMargin {
  /** How many more champions we can lose and still field five. 0: we already cannot. */
  margin: number;
  /** The roles that run out first, in ROLES order. */
  roles: Role[];
}

export interface BestLineup {
  lineup: Lineup;
  total: number;
}

interface Option {
  champion: ChampionId;
  comfort: Comfort;
}

/** What a role can still play: available, and at least `minComfort`. Most comfortable first, then by name. */
function options(pools: Pools, role: Role, unavailable: ReadonlySet<ChampionId>, minComfort: Comfort): Option[] {
  const result: Option[] = [];
  for (const [champion, comfort] of Object.entries(pools[role])) {
    if (comfort !== undefined && comfort >= minComfort && !unavailable.has(champion)) {
      result.push({ champion, comfort });
    }
  }
  return result.sort((a, b) => b.comfort - a.comfort || (a.champion < b.champion ? -1 : 1));
}

function subsetsOfSize(roles: readonly Role[], size: number): Role[][] {
  if (size === 0) return [[]];
  return roles.flatMap((role, i) => subsetsOfSize(roles.slice(i + 1), size - 1).map((rest) => [role, ...rest]));
}

/** A set of roles as one number: 1 for top, 2 for jungle, 4 for mid, 8 for bot, 16 for support, added up. */
function roleBits(roles: readonly Role[]): number {
  return roles.reduce((bits, role) => bits | (1 << ROLES.indexOf(role)), 0);
}

/** The 31 non-empty subsets of ROLES: smallest first, then in ROLES order, which is the tie-break order. */
const ROLE_SUBSETS: readonly { roles: readonly Role[]; bits: number }[] = ROLES.flatMap((_, i) =>
  subsetsOfSize(ROLES, i + 1).map((roles) => ({ roles, bits: roleBits(roles) })),
);

/**
 * The fewest more champions that must be lost before we cannot field five players on
 * champions they are comfortable with (SPEC section 4).
 *
 * By Hall's marriage theorem, five different champions can fill the five roles exactly when
 * every subset S of roles has at least |S| champions between them. S stops being fillable
 * once |S| - 1 champions are left, so it can lose value(S) = champions(S) - |S| + 1 of them.
 * The margin is the smallest value. Counting each role on its own misses a flex champion
 * that two roles both rely on.
 */
export function safetyMargin(
  pools: Pools,
  unavailable: ReadonlySet<ChampionId>,
  minComfort: Comfort = 2,
): SafetyMargin {
  // Each champion once, with the roles that can play it. A flex champion has several.
  const playableBy = new Map<ChampionId, number>();
  for (const role of ROLES) {
    const bit = roleBits([role]);
    for (const { champion } of options(pools, role, unavailable, minComfort)) {
      playableBy.set(champion, (playableBy.get(champion) ?? 0) | bit);
    }
  }

  let lowest = Infinity;
  let lowestRoles: readonly Role[] = [];
  for (const { roles, bits } of ROLE_SUBSETS) {
    let champions = 0;
    for (const playable of playableBy.values()) {
      if ((playable & bits) !== 0) champions++;
    }
    const value = champions - roles.length + 1;
    // Strictly lower only, so a tie keeps the earlier subset: the smaller one, then ROLES order.
    if (value < lowest) {
      lowest = value;
      lowestRoles = roles;
    }
  }
  // A value below 0 means the roles are already short; the margin cannot go below 0.
  return { margin: Math.max(0, lowest), roles: [...lowestRoles] };
}

/**
 * The lineup of five different champions with the highest total comfort, or null if there
 * is none. On equal totals it keeps the first found, trying options in the order of
 * `options` and roles in ROLES order.
 */
export function bestLineup(
  pools: Pools,
  unavailable: ReadonlySet<ChampionId>,
  minComfort: Comfort = 2,
): BestLineup | null {
  // Each role needs only its five best options: the other four roles take at most four
  // champions, so one of the five is always free, and it is at least as comfortable as
  // anything lower down. That leaves at most 5^5 = 3,125 lineups to try.
  const shortlists = ROLES.map((role) => ({
    role,
    shortlist: options(pools, role, unavailable, minComfort).slice(0, ROLES.length),
  }));

  let best: BestLineup | null = null;
  const lineup: Lineup = { top: "", jungle: "", mid: "", bot: "", support: "" };
  const taken = new Set<ChampionId>();

  /**
   * Fills the roles from `index` on. `limit` is the highest total the picks so far still
   * allow: their comfort, plus the top comfort of every role left. With no role left, it is
   * the total.
   */
  const fill = (index: number, limit: number): void => {
    const next = shortlists[index];
    if (next === undefined) {
      best = { lineup: { ...lineup }, total: limit };
      return;
    }
    const topComfort = next.shortlist[0]?.comfort ?? 0;
    for (const { champion, comfort } of next.shortlist) {
      const newLimit = limit - topComfort + comfort;
      // Only a higher total replaces the best, so a tie keeps the first found. The options
      // after this one are no more comfortable, so they cannot beat it either.
      if (best !== null && newLimit <= best.total) return;
      // A flex champion fills one role per game.
      if (taken.has(champion)) continue;
      taken.add(champion);
      lineup[next.role] = champion;
      fill(index + 1, newLimit);
      taken.delete(champion);
    }
  };
  fill(0, shortlists.reduce((sum, { shortlist }) => sum + (shortlist[0]?.comfort ?? 0), 0));
  return best;
}
