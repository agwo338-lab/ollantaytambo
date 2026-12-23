// The worn ways of the llaqta: lines with a count of the people passing (data/sites/machu-picchu/ways.json, drawn from a
// walk of the site by ../../cast/plan/ways.mjs), as the wear of the ground at a point.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FILE = fileURLToPath(new URL('../../../data/sites/machu-picchu/ways.json', import.meta.url)), CELL = 4, YARDS = fileURLToPath(new URL('../../../data/sites/machu-picchu/yards.json', import.meta.url)), WORKS = fileURLToPath(new URL('../../../data/sites/machu-picchu/works.json', import.meta.url));

/** The places where people work out of doors (yards.json; the heaps of spalls in works.json), trodden bare: [x, z, radius]. */
export function troddenYards([small, great]) {
  if (!existsSync(YARDS)) return [];
  const D = JSON.parse(readFileSync(YARDS, 'utf8'));
  const heaps = existsSync(WORKS) ? JSON.parse(readFileSync(WORKS, 'utf8')).spalls : [];
  return [...heaps.map((q) => [...q.at, 1.5 * q.r + 0.3]), [...D.metal.at, great], ...D.ornament.map((q) => [...q.at, small]), ...D.looms.map((q) => [...q.at, small])];
}

/**
 * (x, z) → wear, 0 .. 1. shape: half width of a way one household walks and of the main ways (from `full` passing on),
 * the breadth of their edge, (the trodden earth's tone,) the count at which a way is worn bare.
 * spots: [x, z, radius] trodden bare besides.
 */
export function loadWays([narrow, broad, edge, , full], noise, spots = []) {
  const ways = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')).ways : [], grid = new Map();
  for (const w of [...ways, ...spots.map(([x, z, r]) => ({ points: [[x, z], [x, z]], r }))]) {
    const t = w.r ? 1 : Math.min(1, Math.log1p(w.use) / Math.log1p(full)), half = w.r ? w.r - edge : narrow + (broad - narrow) * t * t, deep = 0.35 + 0.65 * t, r = half + 2 * edge;
    for (let i = 1; i < w.points.length; i++) {
      const [a, b] = [w.points[i - 1], w.points[i]], s = { a, e: [b[0] - a[0], b[1] - a[1]], half, deep };
      for (let j = Math.floor((Math.min(a[1], b[1]) - r) / CELL); j <= Math.floor((Math.max(a[1], b[1]) + r) / CELL); j++)
        for (let k = Math.floor((Math.min(a[0], b[0]) - r) / CELL); k <= Math.floor((Math.max(a[0], b[0]) + r) / CELL); k++) { const key = `${k},${j}`; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(s); }
    }
  }
  return (x, z) => {
    let best = 0;
    for (const { a, e, half, deep } of grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) {
      const l = e[0] * e[0] + e[1] * e[1], t = l ? Math.max(0, Math.min(1, ((x - a[0]) * e[0] + (z - a[1]) * e[1]) / l)) : 0;
      const d = Math.hypot(x - a[0] - e[0] * t, z - a[1] - e[1] * t) + 0.5 * edge * (noise(x * 0.9, z * 0.9, 27) - 0.5) * 2;
      const v = Math.max(0, Math.min(1, (half + edge - d) / (2 * edge))), w = deep * v * v * (3 - 2 * v);
      if (w > best) best = w;
    }
    return best;
  };
}
