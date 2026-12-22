import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { earlyPlugin } from './tools/early.mjs';
import { encyclopediaPlugin } from './tools/encyclopedia.mjs';

export default defineConfig({
  base: './',
  // three.js alone is ~690 kB minified; one chunk is fine here.
  build: { target: 'es2022', chunkSizeWarningLimit: 1000 },
  // Agent worktrees live under this checkout's .claude/; don't watch them
  // (only this root's: a server run inside a worktree must watch its own files).
  server: { host: true, watch: { ignored: [`${fileURLToPath(new URL('./.claude', import.meta.url))}/**`] } },
  // The encyclopedia is published with the site, at /encyclopedia/.
  plugins: [encyclopediaPlugin(), earlyPlugin()],
});
