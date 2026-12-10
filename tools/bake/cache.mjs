// Content hash of everything the bake reads, so that dev and build runs can
// skip the bake when its output is already up to date.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { SITE, SITE_IDS } from '../../src/shared/config.js';

// Inputs: bake code, shared runtime code it imports, data (but not raw
// downloads), and the locked dependency versions. Folders of other sites
// (`.../sites/<id>`) are left out, so one site's edits do not rebake another.
const ROOTS = ['tools/bake.mjs', 'tools/bake', 'src/shared', 'data', 'package-lock.json'];

function files(path, out = [], skip) {
  if (path === 'data/raw' || skip.test(path) || !existsSync(path)) return out;
  if (statSync(path).isDirectory()) {
    for (const name of readdirSync(path).sort()) files(join(path, name), out, skip);
  } else out.push(path);
  return out;
}

/** The input hash of a site's bake (default: the active site). */
export function inputHash(site = SITE.id) {
  const others = SITE_IDS.filter((id) => id !== site);
  const skip = others.length ? new RegExp(`(^|/)sites/(${others.join('|')})(\\.mjs|\\.js|/|$)`) : /$^/;
  const h = createHash('sha256').update(site).update('\0');
  for (const f of ROOTS.flatMap((r) => files(r, [], skip))) {
    h.update(f).update('\0').update(readFileSync(f)).update('\0');
  }
  return h.digest('hex').slice(0, 16);
}

/** One hash over every site's inputs: the CI cache key for all of baked/. */
export function allSitesHash() {
  const h = createHash('sha256');
  for (const id of SITE_IDS) h.update(id).update(inputHash(id));
  return h.digest('hex').slice(0, 16);
}
