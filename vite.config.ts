import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { readFileSync } from 'node:fs';

// The same policy the host sends (vercel.json), so browser tests run under it.
const { csp } = JSON.parse(readFileSync('csp.json', 'utf8')) as { csp: string };

export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1600 },
  preview: { headers: { 'Content-Security-Policy': csp } },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
