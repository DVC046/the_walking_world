import { defineConfig } from 'vitest/config';

// Fast tier: every *.test.ts but the slow ones. Slow tier (`--mode slow`): scripted playthroughs,
// contract matrices, long sweeps. The slow tier runs after the fast one, never beside it.
export default defineConfig(({ mode }) => ({
  test: {
    include: mode === 'slow' ? ['src/**/*.slow.test.ts'] : ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    exclude: mode === 'slow' ? ['**/node_modules/**'] : ['**/*.slow.test.ts', '**/node_modules/**'],
    // Agents and CI read dots and failures, not a line per file (docs/project/context-budgets.md).
    reporters: process.stdout.isTTY ? ['default'] : ['dot'],
    passWithNoTests: true,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
}));
