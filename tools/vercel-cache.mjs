// Keeps the bake output in Vercel's build cache, so that a deployment whose
// bake inputs are unchanged skips the bake, and one that changes only albedo
// or exposure reuses the traced light (baked/<moment>/light.bin).
//
//   node tools/vercel-cache.mjs restore   before the bake
//   node tools/vercel-cache.mjs save      after it
//
// Vercel restores .vercel/cache before the build and keeps what a successful
// build leaves there ("Files that tools write here persist across builds").
// Outside a Vercel build (no VERCEL environment variable) this does nothing.

import { cpSync, existsSync, rmSync } from 'node:fs';

const CACHE = '.vercel/cache/baked';
const mode = process.argv[2];

if (!process.env.VERCEL) process.exit(0);
if (mode === 'restore') {
  if (existsSync(CACHE) && !existsSync('baked/manifest.json')) {
    cpSync(CACHE, 'baked', { recursive: true });
    console.log('Restored the previous bake from the Vercel build cache.');
  } else {
    console.log(existsSync(CACHE) ? 'A bake is already present; build cache not used.' : 'No bake in the Vercel build cache.');
  }
} else if (mode === 'save') {
  rmSync(CACHE, { recursive: true, force: true });
  cpSync('baked', CACHE, { recursive: true });
  console.log('Saved the bake to the Vercel build cache.');
} else {
  console.error('usage: node tools/vercel-cache.mjs restore|save');
  process.exit(1);
}
