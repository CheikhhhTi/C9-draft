# Series stress test: engine spec (v1)

Working title: rename freely, but avoid Riot names and artwork.

**Goal:** a coach enters champion pools and a plan for a Bo3/Bo5. The tool shows which game the plan breaks in, which roles cause it, and what to change.

**Not in v1:** GRID data, AI advice, accounts, win rates, live draft timer.

## 1. Setup

- TypeScript in strict mode, Vite + React, Vitest.
- `src/engine/` contains pure functions only: no React, network, dates or randomness.
- `src/ui/` imports from `src/engine/`, never the reverse.
- Save user data in `localStorage` with JSON export and import.

## 2. Types

```ts
export const ROLES = ["top", "jungle", "mid", "bot", "support"] as const;
export type Role = (typeof ROLES)[number];
export type ChampionId = string;

export type Comfort = 1 | 2 | 3; // 1 emergency, 2 playable, 3 comfort pick
export type Pools = Record<Role, Partial<Record<ChampionId, Comfort>>>;
export type Lineup = Record<Role, ChampionId>;

export type MapSide = "blue" | "red";
export type PickOrder = "first" | "second";

export interface Combo {
  id: string;
  name: string;
  picks: Partial<Lineup>; // 2 or 3 roles
}

export interface GamePlan {
  side: MapSide;        // stored separately from pickOrder
  pickOrder: PickOrder;
  ours: Partial<Lineup>;
  theirs: ChampionId[]; // expected enemy picks, 0 to 5
}

export interface SeriesPlan {
  bestOf: 3 | 5;
  ourTeam: string;
  theirTeam: string;
  ourPools: Pools;
  combos: Combo[];
  games: GamePlan[];    // length equals bestOf
}
```

## 3. Rules

1. **Fearless:** a champion picked by either team is unavailable to both teams in later games of the series.
2. **Bans do not carry over.** Only picks are locked out.
3. **Side and pick order are independent.** All four combinations are valid.
4. A champion can appear only once per game, across both teams.
5. A flex champion may be in several pools, but fills only one role per game.

## 4. Functions

### `spentBefore(plan, gameIndex): Set<ChampionId>`
All planned picks, ours and theirs, from games before `gameIndex`.

### `safetyMargin(pools, unavailable, minComfort = 2): { margin, roles }`
The fewest additional champions that must be removed before we can no longer field five players on champions they are comfortable with.

For each of the 31 non-empty subsets of roles `S`:

```
value(S) = (distinct available champions across S) - |S| + 1
margin   = max(0, smallest value)
roles    = the subset that produced it
```

On ties, keep the smallest subset, then `ROLES` order. Margin 0 means the lineup is already impossible.

This follows from Hall's marriage theorem. It handles flex champions correctly, which counting each role separately does not.

### `bestLineup(pools, unavailable, minComfort = 2): { lineup, total } | null`
The valid lineup (five different champions) with the highest total comfort. Return `null` if there is none.

### `liveCombos(combos, unavailable): Combo[]`
Combos with none of their champions unavailable.

### `validatePlan(plan): PlanIssue[]`
Report, with game and champion:
- a planned pick that was used in an earlier game
- the same champion twice in one game
- a planned pick missing from that player's pool

### `analyzeSeries(plan): GameReport[]`
For each game: spent champions, margin, critical roles, best lineup, live combos, issues and status.

| Margin | Status |
|---|---|
| 0 | `broken` |
| 1-2 | `fragile` |
| 3-5 | `tight` |
| 6+ | `safe` |

These cut-offs are a first guess. Keep them in one constant and adjust them with a coach.

### `suggestSwaps(plan, targetGame): { swaps: Swap[]; practiceRoles: Role[] }`
For each earlier game and role, replace our planned pick with another champion from that pool (comfort 2+). Discard swaps that add new issues. Recompute the target game and compare, in this order:
1. margin
2. number of live combos
3. total comfort of the best lineup (`null` counts as 0)
4. for ties: higher comfort in the earlier game, then `ROLES` order, then champion name

Only the first three decide whether a swap is an improvement. Return improvements only, best first, at most 5. Each result says what to play, what it saves, and the before and after values.

Also compare the margin of every other game in the series before and after the swap:
- From above 0 to 0: discard the swap. It would break that game.
- Lower but still above 0: keep the swap, and include that game with its before and after margins in the result.

**If nothing raises the margin,** fill `practiceRoles` with the critical roles (otherwise leave it empty). The UI turns this into a practice suggestion: the critical roles need one more playable champion.

> **Why this matters:** each game uses one champion per role whatever you pick, so swapping two single-role champions does not raise the margin. Saving helps when it protects a **flex pick**, a **combo** or a **higher comfort pick**. The UI must say which.

## 5. Test cases

Expected margins were checked with a separate brute-force script.

### Fixture A

| Role | Comfort 3 | Comfort 2 |
|---|---|---|
| top | Rumble, Jax | Gnar, Ornn |
| jungle | Sejuani, Vi | Maokai, Xin Zhao |
| mid | Orianna, Azir | Ahri, Syndra |
| bot | Kai'Sa, Xayah | Jinx, Varus |
| support | Rakan, Rell | Maokai |

- Game 1, ours: Rumble, Sejuani, Orianna, Kai'Sa, Rakan
- Game 1, theirs: Jax, Vi, Azir, Xayah, Rell
- Game 2, ours: Gnar, Xin Zhao, Ahri, Jinx, Maokai (support)
- Game 2, theirs: none entered

| Test | Expected |
|---|---|
| Before game 1 | margin 3, roles `[support]`, best total 15, `tight` |
| Before game 2 | margin 1, roles `[support]`, best total 10, `fragile` |
| Before game 3 | margin 0, roles `[jungle, support]`, no lineup, `broken` |

**Shared flex pick:** use fixture A's pools with Sejuani, Vi, Xin Zhao, Rakan and Rell unavailable. Maokai is the only champion left for both jungle and support.

| Test | Expected |
|---|---|
| `safetyMargin` and `bestLineup` | margin 0, roles `[jungle, support]`, no lineup |

Counting each role separately gives margin 1 here, which is wrong.

### Fixture B: saving a flex pick

| Role | Comfort 3 | Comfort 2 |
|---|---|---|
| top | Rumble, Jax | Gnar, Ornn, Aatrox |
| jungle | Sejuani, Maokai | Vi |
| mid | Orianna, Azir | Ahri, Syndra, Taliyah |
| bot | Kai'Sa, Xayah | Jinx, Varus, Ezreal |
| support | Rakan | Maokai, Rell, Alistar, Nautilus |

- Game 1, ours: Rumble, Sejuani, Orianna, Kai'Sa, **Maokai** (support)
- Game 1, theirs: Sion, Nocturne, Viktor, Ashe, Braum

| Test | Expected |
|---|---|
| Before game 1 | margin 3, roles `[jungle]` |
| Before game 2 | margin 1, roles `[jungle]`, best total 14 |
| Same, with Rakan as game 1 support | margin 2, roles `[jungle]`, best total 14 |
| `suggestSwaps(plan, game 2)` | includes: play Rakan, save Maokai, margin 1 to 2 |

### Fixture C: swaps that affect another game

Same pools as fixture B, except jungle:

| Role | Comfort 3 | Comfort 2 |
|---|---|---|
| jungle | Sejuani, Maokai, Vi | Xin Zhao, Nocturne |

- Bo3, target game 2
- Game 1, ours: Rumble, Sejuani, Orianna, Kai'Sa, Rakan
- Game 1, theirs: Aatrox, Taliyah, Ezreal
- Game 2, ours: Jax, Vi, Azir, Xayah, Rell
- Game 2, theirs: Xin Zhao, Nocturne
- Game 3: nothing entered

In both cases below, playing Maokai as game 1 support saves Rakan. In game 2 the margin stays at 3 and the best total goes from 14 to 15.

| Test | Game 3 margin | Expected |
|---|---|---|
| As above | 1 to 0 | Maokai swap discarded |
| Without Nocturne in game 2, theirs | 2 to 1 | Maokai swap kept, with game 3 and margins 2 to 1 in the result |

### Also test
- Red side with first pick is accepted.
- An empty pool gives margin 0.
- For small random pools, `safetyMargin` equals the brute-force answer. Use a fixed seed.

## 6. Tasks

See `TASKS.md`.

## 7. Hackathon checklist

- Public repo with an open-source `LICENSE` file at the root and run instructions
- Commit the `.idea` and `.air` folders if they exist (check them for secrets first)
- Keep `AI_SHOWCASE.md`: the prompt, what the agent did, what you corrected
- Keep the GRID clone **outside** this folder, and never commit its data or files derived from it
- No private scrim information from any team

## 8. v1 is done when

A coach who has never seen the tool can enter their pools and a series plan, see where the plan breaks, and explain why, without your help.
