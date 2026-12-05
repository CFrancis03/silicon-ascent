import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset URLs, so one build works at a domain root (Cloudflare Pages), under any subpath, and inside the
  // itch.io iframe (served from a per-upload subdirectory). The app has no client-side routes, so nothing needs '/'.
  base: './',
  plugins: [react()],
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'sim',
          environment: 'node',
          include: ['src/sim/**/*.test.ts', 'src/data/**/*.test.ts', 'tools/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'ui',
          environment: 'jsdom',
          include: ['src/ui/**/*.test.{ts,tsx}'],
          setupFiles: ['./src/ui/test-setup.ts'],
        },
      },
    ],
  },
});
