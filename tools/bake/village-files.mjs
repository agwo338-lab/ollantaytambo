import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { regionOf, REGIONS } from '../../src/shared/config.js';

/** The files of the village plans a site, or a region's corridor, builds (data/regions/<region>/villages/README.md): part of its input hash (./cache.mjs). */
export function villageFiles(site) {
  const region = REGIONS[site] ?? regionOf(site), dir = region && `data/regions/${region.id}/villages`;
  if (!dir || !existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => `${dir}/${f}`).filter((f) => JSON.parse(readFileSync(f, 'utf8')).frame === site);
}
