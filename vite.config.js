import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // three.js alone is ~690 kB minified; one chunk is fine here.
  build: { target: 'es2022', chunkSizeWarningLimit: 1000 },
  // Agent worktrees live under .claude/; don't watch them.
  server: { host: true, watch: { ignored: ['**/.claude/**'] } },
});
