// Content hash of everything the bake reads, so that dev and build runs can
// skip the bake when its output is already up to date.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';
import { bakeDir, bakesV2, joinedRegions, REGION_IDS, regionOf, REGIONS, SITE, SITE_IDS, SITES, TERRAIN_V2 } from '../../src/shared/config.js';
import { stopFiles } from './stop-files.mjs';
import { villageFiles } from './village-files.mjs';

// A site's inputs: the modules its bake imports (followed from tools/bake.mjs
// and the site's own module, so a change to a part only another site uses does
// not rebake this one), data (but not raw downloads or notes), and the locked
// dependency versions. Folders of other sites (`.../sites/<id>`) and of
// regions (`.../regions/`, the corridor builder) are left out; a region's
// member keeps its region's heights and land cover (the ground round its
// tile). A module read any other way than by a literal import, or by
// `new URL('./x', import.meta.url)`, would be missed.
function files(path, out = [], skip) {
  if (path === 'data/raw' || path.endsWith('.md') || skip.test(path) || !existsSync(path)) return out;
  if (statSync(path).isDirectory()) {
    for (const name of readdirSync(path).sort()) files(join(path, name), out, skip);
  } else out.push(path);
  return out;
}

// A region's corridor reads far less: the modules the bake imports for it
// (followed from tools/bake.mjs and the corridor builder, without the sites'
// own modules and parameters), its own data, and of its members only what
// their ground at the seams reads (heightmaps, land cover, waterways and
// land-cover rules). A site's other edits do not rebake it, nor do the
// parameters of sites outside the region. Of the regions drawn as one land
// with it: their heights and rivers, and the land cover its colours go on from.
const IMPORT = /(?:import|export)\s[^'"]*?from\s*['"](\.[^'"]+)['"]|import\s*['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)|new URL\(\s*['"](\.[^'"]+)['"]\s*,\s*import\.meta\.url\)/g;
function importGraph(entries, skip) {
  const seen = new Set();
  const visit = (f) => {
    f = normalize(f);
    if (seen.has(f) || skip.test(f) || !/\.m?js$/.test(f) || !existsSync(f)) return;
    seen.add(f);
    for (const m of readFileSync(f, 'utf8').matchAll(IMPORT)) visit(join(dirname(f), m[1] ?? m[2] ?? m[3] ?? m[4]));
  };
  entries.forEach(visit);
  return [...seen].map((f) => relative('.', f)).sort();
}

function regionFiles(region) {
  // With the trail's stops in it, the walls, roofs and water of the city's own parameters count too.
  const stops = stopFiles(region.id), others = SITE_IDS.filter((id) => !region.members.includes(id));
  const sites = `${stops.length ? '^tools/bake/' : '(^|/)'}sites/(${SITE_IDS.join('|')})(\\.mjs|\\.js|/|$)|(^|/)sites/(${others.join('|')})(\\.js|/|$)`;
  const code = importGraph(['tools/bake.mjs', 'tools/bake/corridor.mjs', 'tools/bake/worker.mjs'], new RegExp(sites));
  const members = region.members.flatMap((id) => [...files(`data/sites/${id}/terrain`, [], /$^/), ...files(`data/sites/${id}/landcover`, [], /$^/),
    `data/sites/${id}/osm/waterways.json`, `src/shared/params/sites/${id}/landcover.js`].filter((f) => existsSync(f)));
  const from = REGIONS[region.beside], near = joinedRegions(region).filter((r) => r !== region).flatMap((r) => [...files(`data/regions/${r.id}/terrain`, [], /$^/), `data/regions/${r.id}/river.json`]);
  if (from) near.push(...files(`data/regions/${from.id}/landcover`, [], /$^/), `data/regions/${from.id}/osm/waterways.json`, ...from.members.map((id) => `src/shared/params/sites/${id}/landcover.js`));
  return [...code, ...files(`data/regions/${region.id}`, [], /(^|\/)(stops|villages)$/), ...stops, ...villageFiles(region.id), ...members, ...near, 'package-lock.json'];
}

// Terrain v2's code (tools/bake/terrain2/, src/shared/terrain2.js) is read
// only by a site's terrain v2 target, so it is left out of the other hashes.
const T2 = /(^|\/)terrain2(\/|\.m?js$)/;

/**
 * The input hash of a site's bake (with `v2`, of its terrain v2 target), or
 * of a region's corridor (default: the active one).
 */
export function inputHash(site = SITE.id, v2 = site === SITE.id && TERRAIN_V2) {
  let list;
  if (REGIONS[site]) list = regionFiles(REGIONS[site]);
  else {
    const others = SITE_IDS.filter((id) => id !== site);
    // A region's member reads the region's heights and reflectance for the
    // ground round its tile (tools/bake/parts/surroundings.mjs), not the
    // rest of the region's data (its OpenStreetMap extracts and feature
    // layers are the corridor's), of the plans in stops/ those that its
    // terrain v2 target builds (./stop-files.mjs), and of the villages its own.
    const region = regionOf(site);
    const regions = region ? `^src/shared/params/regions(/|$)|^data/regions/(?!${region.id}(/|$))|^data/regions/${region.id}/(osm|features|stops|villages)(/|$)` : '(^|/)regions(/|$)';
    const skip = new RegExp(`${regions}|^tools/bake/corridor\\.mjs$${others.length ? `|(^|/)sites/(${others.join('|')})(\\.mjs|\\.js|/|$)` : ''}`);
    const code = importGraph(['tools/bake.mjs', `tools/bake/sites/${site}.mjs`], v2 ? skip : new RegExp(`${skip.source}|${T2.source}`));
    list = [...code, ...files('data', [], skip), ...(v2 ? stopFiles(site) : []), ...villageFiles(site), 'package-lock.json'];
    // The river of the land its region is part of (./river.mjs).
    if (region) list.push(...joinedRegions(region).filter((r) => r !== region).map((r) => `data/regions/${r.id}/river.json`));
  }
  const h = createHash('sha256').update(site).update(v2 ? '\0terrain v2\0' : '\0');
  for (const f of list) h.update(f).update('\0').update(readFileSync(f)).update('\0');
  return h.digest('hex').slice(0, 16);
}

/** The published bake of a site or region: its folder under baked/ and the hash of its inputs (.github/workflows/ci.yml). */
export function bakeTarget(id) {
  const v2 = bakesV2(id);
  return { dir: bakeDir(id, v2), hash: inputHash(id, v2) };
}

/**
 * One hash over every site's and region's inputs, for what `npm run bake`
 * makes: each site with the default terrain, and with BAKE_TERRAIN=v2 the
 * terrain v2 targets too.
 */
export function allSitesHash() {
  const h = createHash('sha256');
  for (const id of [...SITE_IDS, ...REGION_IDS]) h.update(id).update(bakeTarget(id).hash);
  if (TERRAIN_V2) for (const id of SITE_IDS.filter((s) => SITES[s].terrain2)) h.update(`${id} v2`).update(inputHash(id, true));
  return h.digest('hex').slice(0, 16);
}
