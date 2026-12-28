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

/** The 31 non-empty subsets of ROLES: smallest first, then in ROLES order, which is the tie-break order. */
const ROLE_SUBSETS: readonly (readonly Role[])[] = ROLES.flatMap((_, i) => subsetsOfSize(ROLES, i + 1));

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
  let lowest = Infinity;
  let lowestRoles: readonly Role[] = [];
  for (const roles of ROLE_SUBSETS) {
    const champions = new Set(roles.flatMap((role) => options(pools, role, unavailable, minComfort).map((o) => o.champion)));
    const value = champions.size - roles.length + 1;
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
  const shortlist = (role: Role): Option[] => options(pools, role, unavailable, minComfort).slice(0, ROLES.length);
  const tops = shortlist("top");
  const junglers = shortlist("jungle");
  const mids = shortlist("mid");
  const bots = shortlist("bot");
  const supports = shortlist("support");

  let best: BestLineup | null = null;
  for (const top of tops) {
    for (const jungle of junglers) {
      for (const mid of mids) {
        for (const bot of bots) {
          for (const support of supports) {
            const picks = [top, jungle, mid, bot, support];
            // A flex champion fills one role per game.
            if (new Set(picks.map((p) => p.champion)).size < picks.length) continue;
            const total = picks.reduce((sum, p) => sum + p.comfort, 0);
            if (best === null || total > best.total) {
              const lineup = { top: top.champion, jungle: jungle.champion, mid: mid.champion, bot: bot.champion, support: support.champion };
              best = { lineup, total };
            }
          }
        }
      }
    }
  }
  return best;
}
