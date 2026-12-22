import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { earlyPlugin, startPlugin } from './tools/early.mjs';
import { encyclopediaPlugin } from './tools/encyclopedia.mjs';
import { mapRoadsPlugin } from './tools/map/roads-plugin.mjs';

export default defineConfig({
  base: './',
  // three.js alone is ~690 kB minified; one chunk is fine here.
  // Terrain tiles are files however small: over a thousand of them would stand in the script, wanted or not.
  build: { target: 'es2022', chunkSizeWarningLimit: 1000, assetsInlineLimit: (file) => (file.endsWith('.bin') ? false : undefined) },
  // Agent worktrees live under this checkout's .claude/; don't watch them
  // (only this root's: a server run inside a worktree must watch its own files).
  server: { host: true, watch: { ignored: [`${fileURLToPath(new URL('./.claude', import.meta.url))}/**`] } },
  // The encyclopedia is published with the site, at /encyclopedia/.
  plugins: [startPlugin(), encyclopediaPlugin(), earlyPlugin(), mapRoadsPlugin()],
});
