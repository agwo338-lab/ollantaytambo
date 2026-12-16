// The bake's input hashes for every target, and whether each bake is fresh;
// optionally the hashes of one site's parts as siteParts builds them. Save
// them before a change and compare after: the "other sites unchanged" check.
//
//   node tools/review/hashes.mjs [--save before.json] [--compare before.json]
//   node tools/review/hashes.mjs --parts ollantaytambo [--save ...] [--compare ...]
//
// Targets: each site (v1), each region's corridor, and each site's terrain v2
// (<site>-t2), named as their folders in baked/. --parts builds the site's
// parts without tracing (about a minute) and hashes each part's geometry,
// albedo and feature ids. --compare exits 1 when anything differs.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { args, compare, LOD, partHashes } from './lib.mjs';

process.chdir(fileURLToPath(new URL('../..', import.meta.url))); // the hashes read paths relative to the root

const A = args();
let table;
if (A.parts) {
  process.env.BAKE_SITE = A.parts;
  delete process.env.BAKE_TERRAIN; // v1 parts
  const { siteParts } = await import(`../bake/sites/${A.parts}.mjs`);
  const log = console.log;
  console.log = () => {}; // the site's build report
  const t = Date.now();
  try { table = partHashes(siteParts({ LOD }).parts); } finally { console.log = log; }
  for (const [name, h] of Object.entries(table)) console.log(`${name.padEnd(28)} ${String(h.vertices).padStart(8)} v  ${h.geometry}  albedo ${h.albedo}  features ${h.features}`);
  console.log(`${Object.keys(table).length} parts of ${A.parts} in ${((Date.now() - t) / 1000).toFixed(0)} s`);
} else {
  const { bakeDir, REGION_IDS, SITE_IDS, SITES } = await import('../../src/shared/config.js');
  const { inputHash } = await import('../bake/cache.mjs');
  const targets = [...SITE_IDS.map((id) => [id, false]), ...REGION_IDS.map((id) => [id, false]),
    ...SITE_IDS.filter((id) => SITES[id].terrain2).map((id) => [id, true])];
  table = {};
  for (const [id, v2] of targets) {
    const dir = bakeDir(id, v2), hash = inputHash(id, v2);
    const m = `baked/${dir}/manifest.json`;
    const baked = existsSync(m) ? JSON.parse(readFileSync(m, 'utf8')).hash : null;
    table[dir] = hash;
    console.log(`${dir.padEnd(18)} ${hash}  ${baked === hash ? 'baked: fresh' : baked ? `baked: stale (${baked})` : 'not baked'}`);
  }
}
if (A.save) { writeFileSync(A.save, `${JSON.stringify(table, null, 1)}\n`); console.log(`saved ${A.save}`); }
if (A.compare) process.exit(compare(JSON.parse(readFileSync(A.compare, 'utf8')), table).length ? 1 : 0);
