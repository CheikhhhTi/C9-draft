# Series Stress Test

A draft prep tool for League of Legends teams that cannot afford an analyst. A coach enters champion pools and a plan for a Bo3/Bo5. The tool finds the game where the plan breaks, explains why, and shows what to change.

**One-line pitch:** find the game you've already lost, before the series starts.

This is an entry for the Cloud9 x JetBrains hackathon, League of Legends track. Submissions close January 12, 2027 at 19:00 UTC; we submit on January 11.

## Read first

- `SPEC.md`: draft rules, types, functions and expected test values. It decides what is correct.
- `TASKS.md`: the ordered work. Do only the task the user names, then stop.

If the two disagree, or a rule seems wrong, ask. Never guess a League rule.

## Who uses it

A coach of a small team, short on time, the evening before a match. They know drafting far better than we do. So:

- Show the reason behind every result, never just a score.
- Say "your plan breaks in game 3: jungle and support have no shared answer left", not "viability 23%".
- Use drafting words coaches use: pool, flex, comfort pick, blind pick, pinch.
- The tool informs; the coach decides.

## Domain facts that are easy to get wrong

- Fearless: a champion **picked** by either team is unavailable to **both** teams for the rest of the series. Bans do not carry over.
- Since 2026, map side and pick order are separate choices. Never assume blue side picks first.
- A flex champion is in several role pools but fills one role per game. Counting each role separately gives wrong answers.
- Every game uses one champion per role whatever is picked. Swapping two single-role champions does not raise the safety margin.

## Stack and structure

TypeScript (strict), Vite, React, Vitest. Static site, no backend.

```
src/engine/   pure functions: no React, DOM, network, dates or randomness
src/ui/       React components; may import engine, never the reverse
src/data/     champion list and sample series
```

Commands to define in task 1 and keep working: `npm run dev`, `npm test`, `npm run build`, `npm run lint`.

## How to work

1. Before coding, reply with a short plan and any open question.
2. For engine work, write the tests first and show them failing.
3. Implement the smallest thing that passes.
4. Run tests, lint and build. Report the real output, including failures.
5. For UI work, run the app and check it in a browser if you can. If you can't, say so.
6. Add a short entry to `AI_SHOWCASE.md`: the task, what you did, what went wrong, what the user corrected. Only true events.
7. Stop. The user reviews and commits.

## Hard rules

- Never change an expected value in `SPEC.md` or weaken a test to make it pass. If you think a value is wrong, show the calculation and ask.
- No new dependency without asking.
- No `any`, and no unexplained type assertions.
- Do not add features outside the current task. Suggest them in one line instead.
- Never invent statistics, coach quotes, testimonials or team data. Sample teams and players are fictional and labelled as samples.
- Never copy GRID data, or anything derived from it, into this repo.
- No secrets in the repo.
- No Riot logos, champion art or fonts. Show champions as text.

## Out of scope for v1

AI chat, win probability, win rates, live draft timer, accounts, GRID import. These are deliberate choices: a generic AI draft coach already exists.
