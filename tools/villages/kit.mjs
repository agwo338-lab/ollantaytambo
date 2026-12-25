// What the layouts of the villages share (layout.mjs, valley.mjs): a seeded
// source of numbers, points strewn apart from each other, paths bent round
// what stands in their way.

import { inRing, walk } from '../bake/village/ground.mjs';
import { padOf } from '../bake/village/houses.mjs';
import { corners, depthIn, toLine } from '../bake/village/plan.mjs';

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

/**
 * A path led along the edge of each house it still runs through: pushed out
 * of a house on both sides at once, bendRound's line stays in it.
 */
export function leadRound(line, width, plan) {
  const disc = ({ at, r }, more) => Array.from({ length: 12 }, (_, k) => [at[0] + (r + more) * Math.cos((k * Math.PI) / 6), at[1] + (r + more) * Math.sin((k * Math.PI) / 6)]);
  const rings = [...plan.buildings.map((b) => ({ hold: corners(b, b.apron ?? 1), ring: corners(b, (b.apron ?? 1) + width / 2 + 0.35) })), ...plan.houses.map((h) => ({ hold: disc(h, 0.4), ring: disc(h, width / 2 + 0.8) }))];
  let L = line;
  for (const { hold, ring } of rings) {
    if (inRing(ring, ...L[0]) || inRing(ring, ...L.at(-1)) || !walk(L, 0.5).some((p) => inRing(hold, ...p))) continue;
    const N = ring.length, P = walk(L, 0.5), i = P.findIndex((p) => inRing(ring, ...p)), j = P.findLastIndex((p) => inRing(ring, ...p)), a = P[i - 1], c = P[j + 1];
    // The corners met going round from where the path comes in to where it goes out, either way.
    const edge = (p) => ring.reduce((m, q, k) => { const d = toLine([q, ring[(k + 1) % N]], ...p); return d < m.d ? { d, k } : m; }, { d: Infinity }).k, from = edge(a), to = edge(c);
    const ways = [1, -1].map((s) => { const W = []; if (s > 0) for (let k = from; k !== to; k = (k + 1) % N) W.push(ring[(k + 1) % N]); else for (let k = from; k !== to; k = (k + N - 1) % N) W.push(ring[k]); return [a, ...W, c]; });
    const cost = (w) => walk(w, 0.5).reduce((n, p) => n + 0.5 + rings.filter((r) => r.ring !== ring && inRing(r.hold, ...p)).length * 20, 0);
    L = [...P.slice(0, i), ...(cost(ways[0]) <= cost(ways[1]) ? ways[0] : ways[1]).slice(1, -1), ...P.slice(j + 1)].map((p) => p.map(round));
  }
  return L;
}

/** The low walls of yards, open where a path goes through. */
export function gapped(walls, ways) {
  return walls.flatMap((w) => {
    const runs = [[]];
    let cut = false;
    for (const p of walk(w.line, 0.3)) if (ways.some((q) => toLine(q.line, ...p) < q.width / 2 + 0.55)) { cut = true; if (runs.at(-1).length) runs.push([]); } else runs.at(-1).push(p);
    if (!cut) return [w];
    return runs.filter((r) => r.length > 4).map((r, k) => ({ ...w, id: `${w.id}${'abcdef'[k] ?? ''}`, line: r.filter((_, n) => n % 3 === 0 || n === r.length - 1).map((p) => p.map(round)) }));
  });
}
