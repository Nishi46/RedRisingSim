import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Whole games and 200 seasons take seconds, and longer beside another test run.
  test: { testTimeout: 30_000, exclude: [...configDefaults.exclude, 'e2e/**', '.claude/**'] },
});
