import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    // Engine tests are pure functions and need no DOM.
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
