// Bakes every site in SITES (src/shared/config.js), one after the other, each
// in its own process (the bake reads its site from BAKE_SITE when its modules
// load), then each region's corridor terrain (REGIONS; tools/bake/corridor.mjs).
// Arguments pass through: `node tools/bake-sites.mjs --if-stale`.
// BAKE_SITE=<id> limits it to one site or region. A site with terrain v2 is
// baked with the default terrain (TERRAIN_DEFAULT, src/shared/config.js);
// BAKE_TERRAIN=v1 or v2 asks for one (v2 goes to baked/<site>-t2/, and bakes
// only the sites that have it).

import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { bakesV2, REGION_IDS, SITE_IDS, SITES } from '../src/shared/config.js';

const only = process.env.BAKE_SITE, terrain = process.env.BAKE_TERRAIN;
const ids = only ? [only] : [...SITE_IDS, ...REGION_IDS];
// The viewer falls back to a site's other terrain where only that is baked.
const targets = ids.filter((id) => terrain !== 'v2' || SITES[id]?.terrain2).map((id) => ({ id, v2: terrain ? terrain === 'v2' : bakesV2(id) }));
const bake = fileURLToPath(new URL('./bake.mjs', import.meta.url));
for (const { id, v2 } of targets) {
  if (targets.length > 1) console.log(`\n== ${id}${v2 ? ' (terrain v2)' : ''} ==`);
  const r = spawnSync(process.execPath, [bake, ...process.argv.slice(2)], {
    stdio: 'inherit', env: { ...process.env, BAKE_SITE: id, BAKE_TERRAIN: v2 ? 'v2' : '' },
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
