# Tasks

Do one task per session, in order. To start one, tell Claude Code:

> Read SPEC.md and TASKS.md. Do task 1 only. Show me your plan first.

Review the diff and commit before starting the next task.

---

## Task 1: Project skeleton

**Goal:** an empty app that runs, tests and builds.

- Set up Vite, React, strict TypeScript, Vitest and ESLint.
- Create the folders from `CLAUDE.md`.
- Add the types from SPEC section 2 to `src/engine/types.ts`.
- Add a README with run instructions, an MIT `LICENSE`, `.gitignore` and an empty `AI_SHOWCASE.md`.

**Done when:** `npm run dev`, `npm test`, `npm run lint` and `npm run build` all succeed from a fresh clone.

---

## Task 2: Can this lineup still be played?

**Goal:** the core of the product. For any game, tell whether five players can still be fielded, and how close that is to failing.

**Functions:** `spentBefore`, `safetyMargin`, `bestLineup` (SPEC section 4).

- Put fixtures A and B in `src/engine/fixtures.ts`.
- Write the tests from SPEC section 5 first and show them failing.
- Include the brute-force comparison: for small random pools with a fixed seed, remove champions in every combination until no lineup exists, and compare with `safetyMargin`.

**Watch for:** Maokai is in both the jungle and support pools. In fixture A before game 3, jungle and support are each empty on their own, so that case does not test flex picks. The shared flex pick case in SPEC section 5 does: Maokai is the only champion left for both roles, so the margin is 0 with roles `[jungle, support]`.

**Done when:** every fixture margin, role list and best total matches the spec, and the brute-force test passes on at least 100 random cases.

---

## Task 3: Analyze the whole series

**Goal:** one call that turns a plan into a report for each game.

**Functions:** `liveCombos`, `validatePlan`, `analyzeSeries`.

- Issues are typed data (`kind`, game, champion, role), not finished sentences. The UI writes the sentences.
- Status cut-offs live in one exported constant.
- Unfinished plans are normal. Empty picks must not crash anything or count as spent.

**Done when:** fixture A reports `tight`, `fragile`, `broken` for games 1 to 3, and there are tests for each issue kind, a Bo3, a Bo5 and an empty plan.

---

## Task 4: Tell the coach what to change

**Goal:** useful, honest suggestions.

**Function:** `suggestSwaps` (SPEC section 4).

- Each swap includes the earlier game, role, champion to play, champion saved, before and after values, and the comfort change in the earlier game. A swap that makes game 1 weaker must say so.
- Each swap has a typed reason: `margin`, `combo` or `comfort`.
- Discard any swap that takes another game's margin from above 0 to 0.
- If a swap lowers another game's margin without breaking it, keep it and include that game with its before and after margins.
- If no swap raises the margin, also return the critical roles as a practice suggestion.

**Expected for fixture B, target game 2, in this order:**

| Game 1 change | Saves | Margin | Best total | Comfort change in game 1 |
|---|---|---|---|---|
| support: Alistar | Maokai | 1 to 2 | 14 to 15 | 0 |
| support: Nautilus | Maokai | 1 to 2 | 14 to 15 | 0 |
| support: Rell | Maokai | 1 to 2 | 14 to 15 | 0 |
| support: Rakan | Maokai | 1 to 2 | 14 to 14 | +1 |
| jungle: Vi | Sejuani | 1 to 1 | 14 to 15 | -1 |

**Expected for fixture A, target game 3:** no single swap fixes it. Return the practice suggestion for jungle and support.

**Expected for fixture C, target game 2:** the Maokai swap is discarded because it breaks game 3. Without Nocturne in the enemy's game 2 picks, it is kept and lists game 3 with margins 2 to 1. Add fixture C to `src/engine/fixtures.ts`.

**Done when:** the expected results for fixtures A, B and C pass and a combo example is tested.

---

## Task 5: The screen

**Goal:** a coach understands the result in ten seconds.

**Data:** add the champion list to `src/data/`, used when typing a champion. Names only, no Riot artwork.

**Layout (desktop, 1280 px and up):**
- **Top:** team names, Bo3/Bo5 switch, and one headline: "Your plan breaks in game 3" or "Your plan holds for all 5 games".
- **Left:** our five pools. Add a champion by typing, set comfort to 1, 2 or 3, remove it.
- **Main area:** one column per game, left to right. Each has side, pick order, our five picks and the expected enemy picks.
- **Under each column:** status, margin in words, critical roles, combos still alive and suggestions with an Apply button.

**Behaviour:**
- Results update on every change. No Analyze button.
- Champions used earlier are struck through in later games, with the game that used them.
- Apply changes the plan and can be undone.
- If a suggestion lowers another game's margin, show it next to the Apply button in plain words, for example: "Makes game 3 tighter: you could lose 1 more champion there instead of 2."
- Show practice suggestions only for `fragile` or `broken` games.
- Show a swap with reason `comfort` only if the target game's gain in best total is larger than the comfort lost in the earlier game.
- Show the best 2 suggestions first, with a "Show more" button for the rest.
- The three rules above are display rules. Do not change the engine for them.
- Load fixture A on first visit, labelled "Sample series", with a Clear button.
- Never say "Your plan holds" if pools or any picks (ours or expected enemy picks) are missing, or the plan has issues. Say what is missing, for example: "Add expected enemy picks for game 2. Later games may be worse than shown."
- With empty pools, show "Add your champion pools to start", not "broken".
- Champions can only be chosen from the champion list, so spelling always matches.

**Wording examples:**
- Margin 1: "Losing one more champion breaks this game."
- Margin 0: "You can't field five comfortable picks here."

**Design:**
- Calm, dense and readable, closer to a professional analysis tool than a game launcher.
- One strong element: the row of games, where the eye lands on the one that breaks.
- Never show status by color alone; add a word or icon.
- Works with the keyboard, with visible focus and readable contrast.
- No gradients, glow effects, emoji or card inside a card.

**Done when:** from an empty state, you can enter a Bo3, see a break, apply a fix and undo it, with no console errors. The warning about lowering another game's margin is visible in a test or sample series. (Fixture C without Nocturne needs a combo with Rakan for this. Without one, its Maokai swap is a `comfort` swap that gains 1 and costs 1, so it is hidden.) Tests show that the headline never says "Your plan holds" while pools, our picks or expected enemy picks are missing, or while the plan has issues, and that it says what is missing; that empty pools show "Add your champion pools to start", not "broken"; and that a champion can only be chosen from the champion list.

Tests also cover the display rules for suggestions:
- **Practice:** shown for fixture A, game 3 (`broken`), and for a `fragile` game. Not shown for fixture C, game 2 (`tight`), although the engine returns top.
- **Comfort swaps:** in fixture B, game 2, the jungle Vi swap is hidden, because it gains 1 and costs 1. A `comfort` swap that gains more than it costs is shown.
- **Show more:** in fixture B, game 2, Alistar and Nautilus show first. "Show more" adds Rell and Rakan. With 2 suggestions or fewer there is no button.

---

## Task 6: Save and share

- Save to `localStorage`. Survive missing, blocked or corrupt storage.
- Export and import a series as JSON with a `version` field. Validate imports and explain errors in plain words.
- Make it usable at tablet width.
- Set up deployment as a static site and add the link to the README.

**Done when:** a plan survives a refresh, a bad file gives a clear message, and the public link works in a private window.

---

## Task 7: Fix what a real coach found

Do this after testing with a coach. The user pastes their notes.

- Group the notes: wrong result, confusing, missing, nice to have.
- Fix wrong results first, with a test for each. Then fix what was confusing.
- List the rest in the README as future work.
- Adjust the status cut-offs only if the coach gave a reason.

**Done when:** each note is fixed or listed.

---

## Task 8: Submission pass

- Review the README as a judge would: problem, who it is for, how it works, how to run it, which JetBrains tools were used and for what.
- Write `METHODOLOGY.md`: the rules used, how the safety margin works, how it was tested, and its limits.
- Check for secrets, GRID data, Riot artwork and private team information.
- Test a fresh clone using only the README.

**Known limits to state honestly:** the tool does not judge matchups or champion strength, and it depends on the pools and enemy picks the coach enters.
