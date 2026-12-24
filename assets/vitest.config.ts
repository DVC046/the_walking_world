import { defineConfig } from 'vitest/config';

// The specs live in their folders (<category>/<id>/asset.ts), not under src/; one test checks them all,
// and an asset may keep its own tests beside its spec.
export default defineConfig({
  test: {
    include: ['*.test.ts', '*/*/*.test.ts'],
    reporters: process.stdout.isTTY ? ['default'] : ['dot'],
    passWithNoTests: true,
    testTimeout: 30_000,
  },
});
