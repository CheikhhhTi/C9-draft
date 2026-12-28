import { describe, expect, it } from "vitest";
import { ROLES } from "./types";

describe("ROLES", () => {
  // SPEC section 4 breaks ties in ROLES order, so the order is part of the contract.
  it("lists the five roles in SPEC order", () => {
    expect(ROLES).toEqual(["top", "jungle", "mid", "bot", "support"]);
  });
});
