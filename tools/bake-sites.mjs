// Bakes every site in SITES (src/shared/config.js), one after the other, each
// in its own process (the bake reads its site from BAKE_SITE when its modules
// load), then each region's corridor terrain (REGIONS; tools/bake/corridor.mjs).
// Arguments pass through: `node tools/bake-sites.mjs --if-stale`.
// BAKE_SITE=<id> limits it to one site or region. BAKE_TERRAIN=v2 bakes the
// sites' terrain v2 targets instead (baked/<site>-t2/; a prototype), only on
// request.

import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { REGION_IDS, SITE_IDS, SITES } from '../src/shared/config.js';

const only = process.env.BAKE_SITE, terrain = process.env.BAKE_TERRAIN;
const ids = only ? [only] : [...SITE_IDS, ...REGION_IDS];
// Terrain v2 targets only on request (BAKE_TERRAIN=v2): until v2 becomes the
// default terrain they cost CI nothing, and the viewer falls back to v1
// where a site's v2 bake is absent.
const targets = ids.filter((id) => terrain !== 'v2' || SITES[id]?.terrain2).map((id) => ({ id, v2: terrain === 'v2' }));
const bake = fileURLToPath(new URL('./bake.mjs', import.meta.url));
for (const { id, v2 } of targets) {
  if (targets.length > 1) console.log(`\n== ${id}${v2 ? ' (terrain v2)' : ''} ==`);
  const r = spawnSync(process.execPath, [bake, ...process.argv.slice(2)], {
    stdio: 'inherit', env: { ...process.env, BAKE_SITE: id, BAKE_TERRAIN: v2 ? 'v2' : '' },
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
