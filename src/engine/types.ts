// Types from SPEC.md section 2. Keep them in step with the spec.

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
  side: MapSide; // stored separately from pickOrder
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
  games: GamePlan[]; // length equals bestOf
}
