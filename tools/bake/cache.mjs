// Content hash of everything the bake reads, so that dev and build runs can
// skip the bake when its output is already up to date.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Inputs: bake code, shared runtime code it imports, data (but not raw
// downloads), and the locked dependency versions.
const ROOTS = ['tools/bake.mjs', 'tools/bake', 'src/shared', 'data', 'package-lock.json'];
const SKIP = new Set(['data/raw']);

function files(path, out = []) {
  if (SKIP.has(path) || !existsSync(path)) return out;
  if (statSync(path).isDirectory()) {
    for (const name of readdirSync(path).sort()) files(join(path, name), out);
  } else out.push(path);
  return out;
}

export function inputHash() {
  const h = createHash('sha256');
  for (const f of ROOTS.flatMap((r) => files(r))) {
    h.update(f).update('\0').update(readFileSync(f)).update('\0');
  }
  return h.digest('hex').slice(0, 16);
}
