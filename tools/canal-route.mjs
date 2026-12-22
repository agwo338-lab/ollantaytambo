// Lays the spring's canal of Machu Picchu above the terraces on the model's
// ground, by level: from the end of the farm terrace that carries it
// (data/sites/machu-picchu/water.json, canal.inside) up to the spring, at the
// gradients of MP_WATER.canal.falls, each point where the hillside stands at
// the bed's level. Writes canal.outside back into that file: a line every 6 m,
// [x, z, y], down from the spring. Run again after the ground there changes.
//
//   node tools/canal-route.mjs [--dry]

process.env.BAKE_SITE = 'machu-picchu';
process.env.BAKE_TERRAIN = 'v2';
const { siteParts } = await import('./bake/sites/machu-picchu.mjs');
const { MP_WATER } = await import('../src/shared/params/sites/machu-picchu/water.js');
const { values } = await import('../src/shared/params/schema.js');
const { readFileSync, writeFileSync } = await import('node:fs');
const { SITE_DATA } = await import('../src/shared/config.js');
const { loadTerrain } = await import('./bake/parts/terrain.mjs');

const FILE = `${SITE_DATA}/water.json`, W = JSON.parse(readFileSync(FILE, 'utf8')), C = values(MP_WATER).canal;
const { llaqta } = siteParts({ LOD: { town: [], ground: [] }, only: 'plan' }); // (before the water is laid)
const T = loadTerrain().ground, inPatch = (x, z) => llaqta.holes.some((h) => x >= h.x0 && x <= h.x1 && z >= h.z0 && z <= h.z1);
const raw = (x, z) => (inPatch(x, z) ? llaqta.groundAt(x, z) : T.heightAt(x, z));
/** The hillside without its small relief: the mean over a disc of r metres. */
const smoothed = (x, z, r) => { let v = 0, n = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (a * a + b * b <= 5) { v += raw(x + (a * r) / 2, z + (b * r) / 2); n++; } return v / n; };

const inside = W.canal.inside, end = inside[0], prev = inside[1];
let p = { x: end[0], z: end[1] }, dir = Math.atan2(end[1] - prev[1], end[0] - prev[0]), y = W.canal.level;
const line = [{ ...p, y }], STEP = 2, total = C.length - W.canal.insideLength;
for (let s = STEP; s <= total + 1e-6; s += STEP) {
  let along = 0, fall = 0;
  for (const [l, g] of C.falls) { along += l; fall = g; if (s <= along) break; }
  y += fall * STEP;
  // The heading within reach of the last whose ground, 1 m uphill of the line, is nearest the bed; turning costs.
  let best = null;
  for (let a = -0.5; a <= 0.5; a += 0.02) {
    const h = dir + a, q = { x: p.x + STEP * Math.cos(h), z: p.z + STEP * Math.sin(h) }, far = { x: p.x + 7 * Math.cos(h), z: p.z + 7 * Math.sin(h) };
    // On the works' own ground, into which no bed is cut, the line keeps to the lower side: the slope's rise over
    // half the terrace stays below the bed.
    const r = s < 40 ? 1 : 5, low = 0.55 * Math.min(1, s / 6) * Math.max(0, Math.min(1, (56 - s) / 12)), e = Math.abs(smoothed(q.x, q.z, r) - y + low) + 0.7 * Math.abs(smoothed(far.x, far.z, r) - y - 5 * fall) + 0.5 * Math.abs(a);
    if (!best || e < best.e) best = { e, q, h };
  }
  p = best.q; dir = best.h; line.push({ ...p, y });
}
// Smoothed in plan, the ends held.
let L = line;
for (let k = 0; k < 6; k++) L = L.map((q, i) => (i === 0 || i === L.length - 1 ? q : { x: (L[i - 1].x + 2 * q.x + L[i + 1].x) / 4, z: (L[i - 1].z + 2 * q.z + L[i + 1].z) / 4, y: q.y }));
const out = L.filter((_, i) => i % 3 === 0 || i === L.length - 1).reverse();
let off = 0;
for (const q of L) off = Math.max(off, Math.abs(raw(q.x, q.z) - q.y));
console.log(`Canal above the terraces: ${total.toFixed(0)} m, spring at ${out[0].x.toFixed(0)}, ${out[0].z.toFixed(0)}, ${out[0].y.toFixed(1)} m; ground up to ${off.toFixed(1)} m off the bed`);
if (process.argv.includes('--dry')) for (const q of out) console.log(q.x.toFixed(1), q.z.toFixed(1), q.y.toFixed(1), raw(q.x, q.z).toFixed(1));
else {
  W.canal.outside = out.map((q) => [+q.x.toFixed(2), +q.z.toFixed(2), +q.y.toFixed(2)]);
  writeFileSync(FILE, `${JSON.stringify(W, null, 1).replace(/\[\s+([^[\]{}]+?)\s+\]/g, (_, a) => `[${a.replace(/\s*\n\s*/g, ' ')}]`)}\n`);
}
