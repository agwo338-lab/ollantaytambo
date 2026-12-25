// What the layouts of the villages share (layout.mjs, valley.mjs): a seeded
// source of numbers, points strewn apart from each other, paths bent round
// what stands in their way.

import { walk } from '../bake/village/ground.mjs';
import { padOf } from '../bake/village/houses.mjs';
import { corners, depthIn } from '../bake/village/plan.mjs';

export const random = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const lerp = (a, b, t) => a + (b - a) * t, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), round = (v) => Math.round(v * 100) / 100, bearing = (a, b) => ((Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180) / Math.PI + 360) % 360;

/** Points strewn over an area no nearer to each other than `apart(p)`; `ok(p)` says where. */
export function strew({ box: [x0, z0, x1, z1], apart, ok, count, rand }) {
  const out = [];
  for (let k = 0; k < 40000 && out.length < count; k++) { const p = [lerp(x0, x1, rand()), lerp(z0, z1, rand())]; if (ok(p) && out.every((q) => dist(p, q) > apart(p))) out.push(p); }
  return out;
}

/** A path bent round the yards, courts and buildings in its way, its ends kept. */
export function bendRound(line, width, plan) {
  const blocks = [...plan.houses.map((h) => padOf(h)), ...plan.courts.filter((c) => !c.sloping).map((c) => c.outline), ...plan.buildings.map((b) => corners(b, 1))], free = width / 2 + 0.5;
  const deep = (p) => Math.max(...blocks.map((r) => depthIn(r, ...p))) + free;
  if (walk(line, 1).slice(1, -1).every((p) => deep(p) <= 0.1)) return line;
  let L = walk(line, 2.5);
  for (let k = 0; k < 160; k++) {
    if (k < 130) L = L.map((p, i) => (i && i < L.length - 1 ? [0, 1].map((c) => 0.5 * p[c] + 0.25 * (L[i - 1][c] + L[i + 1][c])) : p));
    L = L.map((p, i) => {
      const d = deep(p);
      if (!i || i === L.length - 1 || d <= 0) return p;
      const e = 0.05, g = [deep([p[0] + e, p[1]]) - deep([p[0] - e, p[1]]), deep([p[0], p[1] + e]) - deep([p[0], p[1] - e])], l = Math.hypot(...g) || 1;
      return [p[0] - (g[0] / l) * d, p[1] - (g[1] / l) * d];
    });
  }
  return L.map((p) => p.map(round));
}
