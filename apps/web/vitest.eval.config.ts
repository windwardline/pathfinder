import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Live-model evals: `pnpm --filter web eval`. `pnpm test` needs no key.
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { environment: 'node', include: ['evals/**/*.eval.ts'], testTimeout: 90_000 },
});
