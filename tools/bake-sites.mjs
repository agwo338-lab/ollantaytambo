// Bakes every site in SITES (src/shared/config.js), one after the other, each
// in its own process (the bake reads its site from BAKE_SITE when its modules
// load). Arguments pass through: `node tools/bake-sites.mjs --if-stale`.
// BAKE_SITE=<id> limits it to one site.

import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SITE_IDS } from '../src/shared/config.js';

const only = process.env.BAKE_SITE;
const sites = only ? [only] : SITE_IDS;
const bake = fileURLToPath(new URL('./bake.mjs', import.meta.url));
for (const id of sites) {
  if (sites.length > 1) console.log(`\n== ${id} ==`);
  const r = spawnSync(process.execPath, [bake, ...process.argv.slice(2)], {
    stdio: 'inherit', env: { ...process.env, BAKE_SITE: id },
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
