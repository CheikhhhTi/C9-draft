# Series Stress Test

**Find the game you've already lost, before the series starts.**

A draft prep tool for League of Legends teams that cannot afford an analyst. A coach enters champion pools and a plan for a Fearless Bo3 or Bo5. The tool finds the game where the plan breaks, explains why, and shows what to change.

Built for the Cloud9 x JetBrains hackathon, League of Legends track.

> **Status:** project skeleton. The engine and the screen are not built yet.

## Run it

You need Node.js 20.19 or later (or 22.12 or later) and npm.

```sh
npm ci          # install the exact versions in package-lock.json
npm run dev     # start the app, by default at http://localhost:5173
npm test        # run the tests once
npm run lint    # check the code with ESLint
npm run build   # type-check, then build the static site into dist/
```

## Project layout

```
src/engine/   pure functions: draft rules and analysis, no React or DOM
src/ui/       React components; they import the engine, never the reverse
src/data/     champion list and sample series
```

`SPEC.md` holds the draft rules and the expected test values. `TASKS.md` holds the order of work.

## License

MIT. See [LICENSE](LICENSE).
