import { defineConfig } from '@playwright/test';

// End-to-end tests against the production build, in the installed Chrome (no browser download).
// SwiftShader gives every machine the same WebGL, so screenshots are comparable.
// --bypass-lock: this only serves its own finished build, so it can run beside your `npm run dev`.
// E2E_PORT lets parallel runs (several agents, or a run beside your own) keep separate servers and builds.
const PORT = Number(process.env['E2E_PORT'] ?? 4180);
const OUT = `node_modules/.tmp/e2e-${String(PORT)}`;

export default defineConfig({
  testDir: 'e2e',
  timeout: process.env['CI'] ? 180_000 : 60_000, // CI draws WebGL on two shared cores
  forbidOnly: Boolean(process.env['CI']),
  workers: process.env['CI'] ? 1 : undefined,
  expect: { timeout: process.env['CI'] ? 45_000 : 15_000 },
  use: {
    baseURL: `http://localhost:${String(PORT)}`,
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: `npx vite build --outDir ${OUT} --emptyOutDir && npx vite preview --outDir ${OUT} --port ${String(PORT)} --strictPort --bypass-lock`,
    port: PORT,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
