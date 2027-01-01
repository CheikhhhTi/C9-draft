# AI showcase

How an AI coding agent (Claude Code) helped build this project: the prompt, what the agent did, what went wrong, and what the human corrected. Only true events.

---

## Spec review, before task 1

**Note on sources:** that review happened in an earlier session. Its transcript and the earlier version of the spec are not in this repo. This entry was written during task 1 from the current `SPEC.md` and `TASKS.md` and the user's summary. The prompt for that session was not recorded.

The review found two gaps. Both are now covered in the spec.

**1. A flex-pick test that proved nothing.** Fixture A before game 3 was meant to test flex picks, because Maokai is in both the jungle and support pools. But by game 3, every jungle option (Sejuani, Vi, Maokai, Xin Zhao) and every support option (Rakan, Rell, Maokai) has been picked. Each role is empty on its own, so a wrong version that counts each role separately also gives margin 0, and the test could not catch it. The spec now adds a shared flex pick case: with Sejuani, Vi, Xin Zhao, Rakan and Rell unavailable, Maokai is the only champion left for both roles. Counted separately, each role scores 1 − 1 + 1 = 1. Counted together, the pair scores 1 − 2 + 1 = 0, which is right: one champion cannot fill two roles. `TASKS.md` task 2 warns about this.

**2. A swap that could break a later game.** A suggested swap was judged only by the game it was meant to help. But playing a different champion in an earlier game spends that champion for the rest of the series, so the swap can quietly break another game. The spec now compares the margin of every other game before and after a swap. A swap that takes a game from above 0 to 0 is discarded. A swap that only lowers a game's margin is kept and reports that game's before and after margins. Fixture C covers both cases (expected values in SPEC section 5, tested in task 4).

---

## Task 1: project skeleton

**Prompt:** "Read SPEC.md and TASKS.md. Do task 1 only. Show me your plan first."

**What the agent did**
- Proposed a plan and a dependency list, and asked three questions (Node version, LICENSE holder, AI_SHOWCASE wording) before writing any files.
- Set up Vite 8, React 19, TypeScript 6.0 (strict, plus `noUncheckedIndexedAccess`), Vitest 4.1 and ESLint 10 with typescript-eslint `strictTypeChecked`.
- Added ESLint rules for the rules in `CLAUDE.md`: no `any`, no type assertions except `as const`, and no React, UI imports, DOM, `fetch`, `Date` or `Math.random` in `src/engine/`.
- Wrote `src/engine/types.test.ts` first and ran it: it failed with "Cannot find module './types'". It passed once the SPEC section 2 types went into `src/engine/types.ts`.
- Linted a throwaway file that broke each new rule once, to show the rules fire: 8 errors, and `as const` passed. Then deleted the file.
- Opened the dev server page in the IDE browser: the heading rendered, with no console errors and no failed requests.
- Checked a fresh clone by copying only the files git would commit into an empty folder and running `npm ci`, `npm test`, `npm run lint`, `npm run build` and `npm run dev` there. All succeeded.

**What went wrong or needed a decision**
- The newest Vitest (5.1) needs Node 22, and this machine runs Node 20.20.2, which reached end of life in April 2026. The agent proposed Vitest 4.1, which supports Node 20, 22 and 24.
- typescript-eslint supports TypeScript below 6.1 only, so the newest TypeScript (7, the native port) could not be used. The agent pinned TypeScript 6.0.3.
- `npm install` warns `EBADENGINE` for three packages deep inside ESLint's lint-cache code (`hashery`, `hookified`, `qified`), which declare Node 22 or later. ESLint itself supports Node 20.19, and `npm run lint` runs. The warning is still printed on install.

**What the user decided or corrected**
- Chose to stay on Node 20 with Vitest 4.1.
- Gave their full name for the LICENSE. The agent had proposed their git user name.
- Asked for this file to have entries from the start, including the spec review above.
- Asked for `package-lock.json` to be committed because `npm ci` needs it.
- GitHub Actions was left out of task 1 on purpose, then added right after as its own change, running test, lint and build on Node 20 and 24.

---

## Task 2: can this lineup still be played?

**Prompt:** "Read SPEC.md and TASKS.md. Do task 2 only. Write the tests first and show me that they fail before you implement anything. When you're done, show me the full code of safetyMargin and the brute-force test, plus the real test output."

**What the agent did**
- Checked every task 2 value in SPEC section 5 by hand before writing code. All matched the Hall formula. One detail decided how `roles` works: fixture A before game 3 expects `[jungle, support]` (value −1), not `[jungle]` (value 0), so the lowest value is taken before the `max(0, …)` clamp.
- Wrote fixtures A and B, then the tests, against stubs that throw. Red run: 20 failed, 2 passed. The two that passed were the task 1 `ROLES` test and a guard that checks only the random test data.
- Implemented `spentBefore`, `safetyMargin` (31 role subsets, Hall's theorem) and `bestLineup`. `bestLineup` tries each role's five best options, at most 3,125 lineups. That is exact, because the other four roles can take at most four champions.
- Wrote a brute-force test that shares no code with the engine: 500 random pools from a fixed seed, with flex champions, unavailable champions and varied `minComfort`. It removes champions in every combination until no lineup is left, and checks `bestLineup` against every possible lineup.
- Added guards so the random cases keep testing what matters. In the 500 cases, counting each role separately gives the wrong margin in 141, margins 0 to 3 appear 302, 96, 55 and 30 times, and 62 cases have a role with more than five options.
- Mutation checks, with the file restored after each: counting each role separately failed 4 tests (fixture A game 3, the shared flex pick, empty pools, brute force). Cutting the shortlist to four failed the brute-force best-total test, with the case printed.

**What went wrong**
- The first `npm run build` failed: a `reduce` in the brute-force test summed to type `Comfort | 0` instead of `number`. Vitest strips types without checking them, so the tests passed while the type check failed. Fixed with `reduce<number>`.
- A scratch test meant to print the case distribution showed nothing through the agent's output filter. It was rerun, printing the numbers through a deliberately failing assertion, then deleted.

**Choices the spec leaves open, made by the agent and flagged for review**
- `gameIndex` counts from 0.
- The fixtures' map sides and pick orders (not given in the spec).
- When two lineups tie, `bestLineup` keeps the first found: options by comfort, then name, roles in `ROLES` order.
- With every pool empty, the formula gives all five roles as critical, and the test asserts that.
- Left for later tasks: statuses and "red side with first pick is accepted" (task 3), the fixture B `suggestSwaps` case and fixture C (task 4).

**What the user corrected**
- Reviewed in a separate Claude chat. No code changes were needed.

---

## Task 3: analyze the whole series

**Prompt:** "Read SPEC.md and TASKS.md. Do task 3 only. Write the tests first and show me that they fail. Include the "red side with first pick is accepted" test left over from task 2. When you're done, show me the full code of validatePlan and analyzeSeries, their tests, and the real output."

**What the agent did**
- Before writing code, checked one open point against the spec's numbers: does a game's own enemy picks count against that game's margin? They do not. Counting them would give fixture A game 1 a margin of 2 (spec: 3) and fixture C game 2 a margin of 2 (spec: 3). So each game is judged only on what earlier games spent.
- Wrote stubs that throw, then tests for `liveCombos`, `validatePlan` (each issue kind), `analyzeSeries` (fixture A as a Bo3, a Bo5, live combos, empty plans, blank picks), the status cut-offs, and red side with first pick (plus all four side and pick order combinations).
- Second red run: 34 failed, 24 passed. The 24 were the 23 tests from tasks 1 and 2, and the check that the status cut-off constant exists, which the stub already held.
- One new test failed on a real bug, not a stub: `spentBefore` counted blank picks (`""`, `" "`) as spent champions. Fixed by moving "which picks are entered" into one helper (`plannedPicks`) that `spentBefore` and `validatePlan` both use.
- Implemented the three functions. All 58 tests, lint and build passed on the first run.
- Mutation checks, with each file restored afterwards: six deliberate bugs (wrong `earlierGame`, counting a game's own picks, not trimming blanks, checking every pool instead of the role's pool, an off-by-one cut-off, reporting a repeat on the wrong slot). Each made 1 to 7 tests fail.

**What went wrong**
- The first red run showed `series.test.ts` with 0 tests: `analyzeSeries` was called in the `describe` bodies, so the throwing stub broke the whole file before any test ran. Moved the calls into the tests, so each one fails by name.
- The search-and-replace for that fix also changed two tests that used a local array. The agent saw it in the output and reverted those lines before the next run.

**Choices the spec leaves open, made by the agent and flagged for review**
- An issue says where the pick sits: `team` (`ours` or `theirs`) and `role`, which is `null` for enemy picks because the plan stores them without roles. Games count from 0.
- Enemy picks are checked for `picked-earlier` and `picked-twice`, never `not-in-pool`, because we don't know their pools.
- `picked-earlier` names the first game that picked the champion. `picked-twice` is reported on the repeat, with `alsoAt` pointing to the first place.
- A comfort 1 (emergency) pick is in the pool, so it is not an issue.
- A blank pick is a missing value, `""`, or spaces only. Other names are not trimmed.
- Status depends on the margin only. A game whose plan has issues can still be `tight`.
- `analyzeSeries` gives one report per entry in `games` and trusts that `games.length` equals `bestOf`.

**What the user corrected**
- Approved the code.
- The review found a gap. The engine judges each game only on what has been entered, so blank picks and missing expected enemy picks spend nothing, and later games can look safer than they are. Nothing stopped the screen from saying "Your plan holds" for an unfinished plan. Empty pools would show every game as `broken` instead of asking for pools. And a champion typed with different spelling would not match the pool. At the user's request, the agent added three rules to task 5 in `TASKS.md`, with tests for them in its "Done when": never say "Your plan holds" while pools or picks are missing or the plan has issues, and say what is missing instead; with empty pools, show "Add your champion pools to start"; champions are chosen only from the champion list.

---

## Task 4: tell the coach what to change

**Prompt:** "Read SPEC.md and TASKS.md. Do task 4 only. Write the tests first and show me that they fail. When you're done, show me the full code of suggestSwaps, its tests, and the real output."

**What the agent did**
- Checked the tables for fixtures A, B and C by hand against the spec formula before writing code. All matched.
- Added fixture C, then a stub that throws, then the tests. Red run: 21 new tests failed. One new test passed, because it only checks fixture C's margins with `analyzeSeries` from task 3.
- Implemented `suggestSwaps` with the existing engine functions. All 80 tests, lint and build passed on the first run.
- Ran the tests against 17 deliberate bugs, in copies in a temporary folder. 16 were caught.
- Timed a full Bo5 with 12 champions per role: about 0.5 to 0.9 seconds for the suggestions of all five games. The suspected cause is `bestLineup`, which tries up to 3,125 lineups per swap, but this was not profiled. Not changed in this task.

**What went wrong**
- One deliberate bug survived: nothing tested a swap that loses a live combo but raises the best total. The code already rejected it. The agent added a test and confirmed that it catches the bug.
- The first run of the deliberate bugs found no tests, because the project's Vitest config only looks in `src/`. It was rerun with its own config.

**Choices the spec leaves open, made by the agent and flagged for review**
- When the same swap is equally good in two earlier games, the earlier game comes first.
- "New issue" means a new problem with a pick. If a swap only changes which earlier game an old issue points to, it is not new.
- If the planned pick is not in the player's pool, the comfort change is `null`, not a number.
- Blank picks are not filled in: they spend nothing, so there is nothing to save.
- Swaps and practice roles can come back together, when swaps help but none raises the margin.

**What the user corrected**
- Approved the code. No engine changes were needed.
- Had the speed note above corrected: the agent had first written the `bestLineup` cause as a fact, without profiling it.
- The review found advice that was correct but not useful. The engine follows the spec, but it suggests practice even for a game that is not in danger (fixture C, game 2, margin 3), and it suggests comfort swaps that cost the earlier game as much as they gain in the target game (fixture B, jungle Vi: 1 gained, 1 lost). At the user's request, the agent added three display rules to task 5 in `TASKS.md`, with tests for them in its "Done when", and left the engine unchanged: practice suggestions only for fragile or broken games; a comfort swap only if it gains more than it costs; the best 2 suggestions first, with a "Show more" button.

---

## After task 4: make the suggestions faster

**Prompt:** "Suggestions for a full Bo5 with 12 champions per role take 0.5 to 0.9 seconds. Profile first and show me the cause. Then make it faster without changing any result, including which lineup wins a tie. Compare old and new results on random cases. Aim for under 100 ms. Don't add a timing test to CI. Show me the before and after times and the full bestLineup code."

**What the agent did**
- Profiled before changing anything. On the slowest of four sample plans, `bestLineup` took 60% of the time: 355 calls, each trying all 3,125 lineups. `safetyMargin` took another 27%: it listed and sorted the roles' options 80 times per call, when 5 is enough. So the cause suspected in task 4 was right, but it was not the only one.
- Before changing the engine, added a test for which lineup wins a tie, checked by brute force on the 500 random cases. The existing tests only checked the best total. The old code passed it.
- `bestLineup` now skips any lineup that cannot beat the best one found so far. `safetyMargin` lists the options once and counts champions without building 31 sets.
- Times for the suggestions of all five games, on the slowest sample plan, first run in a fresh process: 342 to 37 ms on Node 20, 225 to 34 ms on Node 24. Repeat runs: 318 to 14 ms and 176 to 16 ms.
- Compared the old and new engines on 120,000 random pools (`bestLineup`, `safetyMargin`) and 370 random series plans (`suggestSwaps`, `analyzeSeries`). Every result was identical.
- Ran the tests against 8 deliberate bugs, in copies in a temporary folder. All were caught, and the new tie test caught all 6 that were in `bestLineup`.
- The benchmark and the comparison with the old code stayed out of the repo. No timing test was added.

**What went wrong**
- The agent could not reproduce the top of the 0.5 to 0.9 second range. The slowest run it saw with the old code was 0.48 seconds, on Node 20. The plan used for the earlier timing was not kept, so the two cannot be compared exactly.
- Fixing `bestLineup` alone was not enough: the slowest plan still took 143 ms on Node 20. That is why `safetyMargin` changed too.
