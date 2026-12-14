// Dump the levels the current Machu Picchu build gives the llaqta, for
// comparison with the measured levels (tools/cast/measure.py).
//
//   BAKE_SITE=machu-picchu node tools/cast/model-levels.mjs <out-dir>
//
// Writes <out-dir>/model-levels.f32 (the built ground, levelAt, on a 0.5 m
// grid over the site's outline box, rows north to south), model-kind.u8 (the
// designed kind per node, 255 where undesigned: the terrace builder's KIND)
// and model-levels.json (grid header, each claim's floor, each plaza's level).
import { mkdirSync, writeFileSync } from 'node:fs';
import { siteParts } from '../bake/sites/machu-picchu.mjs';

const out = process.argv[2] ?? 'model-levels';
mkdirSync(out, { recursive: true });
const LOD = { town: [{ far: 60, error: 0.03 }], vegetation: [{ far: 150, error: 0.08 }], life: [{ far: 20, error: 0.015 }] };
const { llaqta } = siteParts({ LOD });
const T = llaqta.debug;
// The box: the designed grid's extent, from the plazas and floors outward.
const step = 0.5, x0 = -200, x1 = 260, z0 = -150, z1 = 330; // scene metres; covers the outline (way 157376572)
const W = Math.round((x1 - x0) / step) + 1, H = Math.round((z1 - z0) / step) + 1;
const lev = new Float32Array(W * H), kind = new Uint8Array(W * H).fill(255);
for (let r = 0; r < H; r++) {
  const z = z0 + r * step;
  for (let c = 0; c < W; c++) {
    const x = x0 + c * step;
    lev[r * W + c] = llaqta.groundAt(x, z);
    const L = T.designed(x, z);
    if (L) kind[r * W + c] = L.kind;
  }
}
writeFileSync(`${out}/model-levels.f32`, Buffer.from(lev.buffer));
writeFileSync(`${out}/model-kind.u8`, Buffer.from(kind.buffer));
const floors = Object.fromEntries([...llaqta.floors].map(([k, f]) => [k, { y: f.y, pad: f.pad, on: f.on }]));
const pads = T.pads.map((p) => ({ key: p.key, y: p.y, plaza: !!p.plaza }));
const runs = T.runs.map((r) => ({ key: r.key, kind: r.kind, use: r.use, T: r.T ?? null }));
writeFileSync(`${out}/model-levels.json`, JSON.stringify({ x0, z0, step, W, H, rowOrder: 'north-to-south (z increasing)', kinds: 'tools/bake/terraces.mjs KIND (ground colour classes of tools/bake/llaqta/build.mjs)', floors, pads, runs }, null, 1));
console.log(`model levels: ${W}x${H} at ${step} m -> ${out}`);
