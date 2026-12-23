import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { regionOf, REGIONS } from '../../src/shared/config.js';

/** The files of the plans a site, or a region's corridor, builds: read by the bake, and so part of its input hash (./cache.mjs). */
export function stopFiles(site) {
  const region = REGIONS[site] ?? regionOf(site), dir = region && `data/regions/${region.id}/stops`;
  if (!dir || !existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => `${dir}/${f}`)
    .filter((f) => { const d = JSON.parse(readFileSync(f, 'utf8')); return d.frame === site && d.model; });
}
