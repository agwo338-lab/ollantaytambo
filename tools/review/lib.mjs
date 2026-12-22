// What the review tools share: their arguments, a headless Chromium with
// WebGL on SwiftShader (Playwright is installed globally, not in the repo),
// and hashes of a site's parts.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { join } from 'node:path';

/** argv as { _: [positional], flag: value | true } (`--flag value` or `--flag`). */
export function args(argv = process.argv.slice(2), booleans = []) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { out._.push(a); continue; }
    const [k, v] = a.slice(2).split('=', 2);
    if (v !== undefined) out[k] = v;
    else if (booleans.includes(k) || i + 1 >= argv.length || argv[i + 1].startsWith('--')) out[k] = true;
    else out[k] = argv[++i];
  }
  return out;
}

/** Playwright from NODE_PATH or the global modules. */
export function playwright() {
  const here = createRequire(import.meta.url);
  try { return here('playwright'); } catch { /* not on NODE_PATH */ }
  const root = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim();
  return createRequire(join(root, 'noop.js'))('playwright');
}

const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

/** Chromium with WebGL through ANGLE on SwiftShader (CLAUDE.md). */
export function launch() {
  return playwright().chromium.launch({ args: GL });
}

/** The same with its profile (so its disk cache) in `dir`: a browser context. */
export function launchProfile(dir, viewport) {
  return playwright().chromium.launchPersistentContext(dir, { args: GL, viewport });
}

/** A typed array's (or plain array's) bytes. */
const bytes = (a) => (ArrayBuffer.isView(a) ? Buffer.from(a.buffer, a.byteOffset, a.byteLength) : Buffer.from(Float64Array.from(a).buffer));
const digest = (fill) => { const h = createHash('sha256'); fill(h); return h.digest('hex').slice(0, 12); };

/** Waits for the viewer to be ready and puts the start card away, as a click on it would. */
export async function enter(page) {
  await page.waitForFunction(() => document.getElementById('overlay')?.classList.contains('ready'), null, { timeout: 600000 });
  await page.evaluate(() => {
    document.getElementById('overlay').classList.add('hidden');
    document.body.classList.remove('start');
  });
}

/**
 * Hashes of each part's outputs as the bake receives them from siteParts:
 * { name: { vertices, triangles, geometry, albedo, features } }, geometry
 * over every attribute and the index, features over the keys and per-vertex ids.
 * Names that repeat get #2, #3, ...
 */
export function partHashes(parts) {
  const out = {};
  for (const p of parts) {
    const g = p.geometry;
    let name = p.name;
    for (let k = 2; out[name]; k++) name = `${p.name}#${k}`;
    out[name] = {
      vertices: g.attributes.position.count,
      triangles: (g.index?.count ?? g.attributes.position.count) / 3,
      geometry: digest((h) => {
        for (const a of Object.keys(g.attributes).sort()) h.update(a).update(bytes(g.attributes[a].array));
        if (g.index) h.update('index').update(bytes(g.index.array));
      }),
      albedo: p.albedo ? digest((h) => h.update(bytes(p.albedo))) : null,
      features: p.features ? digest((h) => h.update(JSON.stringify(p.features.keys)).update(bytes(p.features.ids))) : null,
    };
  }
  return out;
}

/** A copy of the levels of detail tools/bake.mjs hands siteParts (keep it in step). */
export const LOD = {
  town: [{ far: 60, error: 0.03 }, { far: 250, error: 0.12 }],
  vegetation: [{ far: 150, error: 0.08 }, { far: 600, error: 0.3 }],
  life: [{ far: 20, error: 0.015 }, { far: 45, error: 0.035 }],
};

/** Compares two { key: value } tables (values compared as JSON); prints and returns the keys that differ. */
export function compare(was, now, what = '') {
  const keys = [...new Set([...Object.keys(was), ...Object.keys(now)])];
  const changed = keys.filter((k) => JSON.stringify(was[k]) !== JSON.stringify(now[k]));
  for (const k of changed) console.log(`CHANGED ${what}${k}: ${JSON.stringify(was[k] ?? null)} -> ${JSON.stringify(now[k] ?? null)}`);
  console.log(changed.length ? `${changed.length} of ${keys.length} changed` : `all ${keys.length} unchanged`);
  return changed;
}
