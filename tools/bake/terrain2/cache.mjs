// Terrain v2's build cache (baked/<site>-t2/cache/): what the terrain build
// computed for each tile and block of the images and occluders, stored under
// a key of its inputs, so a bake recomputes only what an edit reaches.
//
// A product's key is the hash of
// - the global inputs (`global`): the build's code (the modules
//   tools/bake/terrain2/index.mjs imports), the site's elevation and land
//   cover as the terrain loaded them, and whatever the site passes in;
// - its kind and place (layer, level, tile; or block);
// - the local inputs within its window and a margin (`local`): the roads'
//   designed line, levels and walls sampled every quarter metre, the
//   llaqta's patch, and the trail's painted lines beyond the box, gathered
//   by 32 m cell.
// Products are typed arrays, one file each; files not used by a bake are
// removed after it (`prune`). Everything is deterministic and nothing comes
// from the network.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const TYPES = { Float32Array, Float64Array, Uint8Array, Uint16Array, Uint32Array, Int32Array };
const CELL = 32; // m

/**
 * Local inputs by 32 m cell. `add(x, z, values)` adds numbers to the cell
 * holding (x, z); `local(x0, x1, z0, z1)` is a string naming every non-empty
 * cell that the rectangle meets, with the hash of what it holds.
 */
export function createLocalIndex() {
  const cells = new Map();
  const keyOf = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
  let digests = null;
  return {
    add(x, z, values) {
      const k = keyOf(Math.floor(x / CELL), Math.floor(z / CELL));
      let list = cells.get(k);
      if (!list) cells.set(k, (list = []));
      for (const v of values) list.push(v);
      digests = null;
    },
    local(x0, x1, z0, z1) {
      if (!digests) {
        digests = new Map();
        for (const [k, list] of cells) digests.set(k, createHash('sha256').update(new Uint8Array(Float64Array.from(list).buffer)).digest('hex').slice(0, 16));
      }
      const out = [];
      for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) {
        for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) {
          const d = digests.get(keyOf(cx, cz));
          if (d) out.push(`${cx},${cz}:${d}`);
        }
      }
      return out.join(';');
    },
  };
}

/** The products' store in `dir`, keyed under `global` (a string). */
export function createBuildCache(dir, global) {
  mkdirSync(dir, { recursive: true });
  const used = new Set();
  const stats = { hits: 0, misses: 0, written: 0 };
  const file = (key) => `${dir}/${key}.dat`;
  return {
    stats,
    key: (...parts) => {
      const h = createHash('sha256').update(global);
      for (const p of parts) h.update('\0').update(String(p));
      return h.digest('hex').slice(0, 24);
    },
    /** The arrays stored under `key` ({ name: TypedArray }), or null. */
    get(key) {
      used.add(key);
      const f = file(key);
      if (!existsSync(f)) { stats.misses++; return null; }
      const buf = readFileSync(f);
      const n = buf.readUInt32LE(0), head = JSON.parse(buf.subarray(4, 4 + n).toString());
      let o = Math.ceil((4 + n) / 8) * 8;
      const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      const out = {};
      for (const { name, type, length } of head) {
        const T = TYPES[type];
        out[name] = new T(ab, o, length);
        o += Math.ceil((length * T.BYTES_PER_ELEMENT) / 8) * 8;
      }
      stats.hits++;
      return out;
    },
    /** Stores `arrays` ({ name: TypedArray }) under `key`. */
    put(key, arrays) {
      used.add(key);
      const head = Object.entries(arrays).map(([name, a]) => ({ name, type: a.constructor.name, length: a.length }));
      const json = Buffer.from(JSON.stringify(head));
      const chunks = [Buffer.alloc(4), json];
      chunks[0].writeUInt32LE(json.length);
      const pad = (len) => { if (len % 8) chunks.push(Buffer.alloc(8 - (len % 8))); };
      pad(4 + json.length);
      for (const a of Object.values(arrays)) {
        chunks.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength));
        pad(a.byteLength);
      }
      writeFileSync(file(key), Buffer.concat(chunks));
      stats.written++;
    },
    /** Removes the products this bake did not use. */
    prune() {
      let removed = 0;
      for (const name of readdirSync(dir)) {
        if (name.endsWith('.dat') && !used.has(name.slice(0, -4))) { rmSync(`${dir}/${name}`); removed++; }
      }
      return removed;
    },
  };
}

/** The relative imports of `entries`, followed (files, sorted), but not into files `skip` matches. */
export function importGraph(entries, skip = null) {
  const IMPORT = /(?:import|export)\s[^'"]*?from\s*['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)/g;
  const seen = new Set();
  const visit = (f) => {
    if (seen.has(f) || !existsSync(f) || skip?.test(f)) return;
    seen.add(f);
    for (const m of readFileSync(f, 'utf8').matchAll(IMPORT)) visit(new URL(m[1] ?? m[2], `file://${f}`).pathname);
  };
  entries.forEach(visit);
  return [...seen].sort();
}
