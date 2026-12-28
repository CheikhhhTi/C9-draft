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
