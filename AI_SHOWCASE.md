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
