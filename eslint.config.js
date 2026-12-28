import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import { reactRefresh } from "eslint-plugin-react-refresh";
import globals from "globals";
import tseslint from "typescript-eslint";

const ENGINE_IS_PURE =
  "src/engine/ holds pure functions only: no React, DOM, network, dates or randomness (CLAUDE.md).";

export default defineConfig(
  globalIgnores(["dist", "coverage"]),

  // Config files written in plain JavaScript.
  {
    files: ["**/*.js"],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },

  // All TypeScript, with type-aware rules. strictTypeChecked bans `any`.
  {
    files: ["**/*.{ts,tsx}"],
    extends: [js.configs.recommended, tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // CLAUDE.md: no unexplained type assertions. `as const` is still allowed.
      // A real need for one gets an eslint-disable comment that gives the reason.
      "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
    },
  },

  // The app.
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite()],
    languageOptions: { globals: globals.browser },
  },

  // The engine stays pure, and never imports from the UI.
  {
    files: ["src/engine/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["react", "react/*", "react-dom", "react-dom/*"], message: ENGINE_IS_PURE },
            { group: ["**/ui", "**/ui/**"], message: "src/ui/ may import the engine, never the reverse." },
          ],
        },
      ],
      "no-restricted-globals": [
        "error",
        ...[
          "window",
          "document",
          "navigator",
          "localStorage",
          "sessionStorage",
          "fetch",
          "XMLHttpRequest",
          "Date",
        ].map((name) => ({ name, message: ENGINE_IS_PURE })),
      ],
      "no-restricted-properties": [
        "error",
        { object: "Math", property: "random", message: `${ENGINE_IS_PURE} Use a seeded generator in tests.` },
      ],
    },
  },
);
