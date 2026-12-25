// A village's plan (data/regions/<region>/villages/*.json, schema in their
// README) set on the ground of the model: the plan says where things stand,
// their levels are taken from the hillside here.

import { readFileSync } from 'node:fs';
import { SITE } from '../../../src/shared/config.js';
import { villageFiles } from '../village-files.mjs';
import { inRing, levelOf, walk } from './ground.mjs';
import { padOf, toward } from './houses.mjs';
import { terraces } from './terraces.mjs';

export const loadVillages = () => villageFiles(SITE.id).map((f) => JSON.parse(readFileSync(f, 'utf8')));

const toSeg = (x, z, a, b) => { const u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1))); return Math.hypot(a[0] + t * u - x, a[1] + t * v - z); };
export const toLine = (line, x, z) => { let d = Infinity; for (let i = 0; i + 1 < line.length; i++) d = Math.min(d, toSeg(x, z, line[i], line[i + 1])); return d; };
/** Signed distance to a ring, positive inside. */
export const depthIn = (ring, x, z) => (inRing(ring, x, z) ? 1 : -1) * toLine([...ring, ring[0]], x, z);

/** The corners of a building { c: [x, z], l, w, turn } `more` m beyond its walls, from the back left; its long way at the compass bearing `turn`, its front to the right of that. */
export function corners(b, more = 0) {
  const e = toward(b.turn), d = [-e[1], e[0]], h = b.l / 2 + more, k = b.w / 2 + more, P = (u, v) => [b.c[0] + e[0] * u + d[0] * v, b.c[1] + e[1] * u + d[1] * v];
  return [P(-h, k), P(h, k), P(h, -k), P(-h, -k)];
}

/** Whether (x, z) is kept free of trees and shrubs. */
export function villageClear(plans) {
  const boxed = (pts, r, test) => { const x0 = Math.min(...pts.map((p) => p[0])) - r, x1 = Math.max(...pts.map((p) => p[0])) + r, z0 = Math.min(...pts.map((p) => p[1])) - r, z1 = Math.max(...pts.map((p) => p[1])) + r; return (x, z) => x > x0 && x < x1 && z > z0 && z < z1 && test(x, z); };
  const tests = plans.flatMap((v) => [
    ...v.houses.map((h) => boxed([h.at], h.r + 3, (x, z) => Math.hypot(x - h.at[0], z - h.at[1]) < h.r + 3)),
    ...v.buildings.map((b) => { const o = corners(b, 3); return boxed(o, 0, (x, z) => inRing(o, x, z)); }),
    ...[...v.fields, ...v.courts, ...(v.pools ?? [])].map((f) => boxed(f.outline, 2, (x, z) => depthIn(f.outline, x, z) > -2)),
    ...[...v.ways, ...v.walls, ...(v.canals ?? []), ...(v.rivers ?? [])].map((w) => boxed(w.line, 3, (x, z) => toLine(w.line, x, z) < (w.width ?? 1) / 2 + 1.5)),
  ]);
  return (x, z) => tests.some((t) => t(x, z));
}

/**
 * A river in its walled channel, cut into the ground in level reaches that step
 * down with the valley: { line, width, depth, taper?, rise? (m at its end, at
 * its head, over which it comes level with the ground), mouth? (it comes out
 * from under a street) } → { …, reaches: [{ outline, y (its floor), bank (the lower side's
 * ground), a, b: its two ends, each [left, right] }] }.
 */
export function channelOf(r, base) {
  const L = walk(r.line, 5), h = r.width / 2, sides = L.map((p, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / d, (b[0] - a[0]) / d]; return [1, -1].map((s) => [p[0] + n[0] * h * s, p[1] + n[1] * h * s]); });
  const long = [0]; for (let i = 1; i < L.length; i++) long.push(long[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
  const deep = (s) => r.depth * Math.min(1, r.rise ? 0.12 + s / r.rise : 1, r.taper ? 0.12 + (long.at(-1) - s) / r.taper : 1);
  let y = Infinity;
  const reaches = L.slice(1).map((_, i) => {
    const [a, b] = [sides[i], sides[i + 1]], over = (q, e) => { const m = L[i], d = Math.hypot(q[0] - m[0], q[1] - m[1]) || 1; return base(q[0] + ((q[0] - m[0]) / d) * e, q[1] + ((q[1] - m[1]) / d) * e); };
    const bank = Math.min(...[a[0], a[1], b[0], b[1]].map((q) => over(q, 0.8)));
    y = Math.min(y, bank - deep(long[i + 1]));
    return { outline: [a[0], b[0], b[1], a[1]], y, bank, a, b };
  });
  return { ...r, reaches };
}

/**
 * @param base (x, z) → the hillside as the model draws it @param roads the model's roads: distance (x, z) → m outside their edge
 * @returns { levels, houses: [{…, y}], buildings: [{…, y}], treads, pools }: `levels` for ./ground.mjs, those that count first in front
 */
export function settle(plan, { base, steepest, roads = () => Infinity }) {
  const levels = [], courts = plan.courts.map((c) => ({ ...c, y: c.sloping ? undefined : levelOf(c.outline, base) + (c.rise ?? 0) }));
  const courtOf = new Map(courts.map((c) => [c.id, c]));
  const houses = plan.houses.map((h) => {
    if (h.on) return { ...h, y: courtOf.get(h.on).y };
    const outline = padOf(h, h.tomb ? [1, 0.6] : undefined), y = levelOf(outline, base) - 0.1;
    levels.push({ outline, y, kind: 'yard', house: h });
    return { ...h, y };
  });
  const buildings = plan.buildings.map((b) => {
    if (b.on) return { ...b, y: courtOf.get(b.on).y };
    const outline = corners(b, b.apron ?? 1.3), y = levelOf(outline, base) + (b.rise ?? 0);
    levels.push({ outline, y, kind: 'yard' });
    return { ...b, y };
  });
  // A reservoir: its floor, and round it the head of its wall.
  const pools = (plan.pools ?? []).map((q) => {
    const mid = q.outline.reduce((s, p) => [s[0] + p[0] / q.outline.length, s[1] + p[1] / q.outline.length], [0, 0]);
    const ring = q.outline.map((p) => { const d = Math.hypot(p[0] - mid[0], p[1] - mid[1]), k = (d + q.wall * 1.15) / d; return [mid[0] + (p[0] - mid[0]) * k, mid[1] + (p[1] - mid[1]) * k]; }), top = levelOf(ring, base) + (q.rise ?? 0.2);
    levels.push({ outline: q.outline, y: top - q.depth, kind: 'bed' }, { outline: ring, y: top, kind: 'coping' });
    return { ...q, ring, top };
  });
  for (const c of courts) levels.push({ outline: c.outline, y: c.y, kind: c.ground ?? (c.sloping ? 'open' : 'yard'), id: c.id, court: c });
  const rivers = (plan.rivers ?? []).map((r) => channelOf(r, base));
  for (const r of rivers) for (const q of r.reaches) levels.push({ outline: q.outline, y: q.y, kind: 'river', bank: q.bank });
  const treads = plan.fields.flatMap((f) => {
    // (A plot lies on the slope as it is.)
    if (f.plot) return [{ outline: f.outline, y: undefined, field: f, kind: f.states[0] }];
    const T = terraces({ field: f.outline, riser: f.riser, base, steepest, out: (x, z) => Math.min(roads(x, z) - 1.2, ...(f.keepOut ?? []).map((r) => -depthIn(r, x, z))) });
    return T.map((t, i) => ({ ...t, field: f, kind: f.states?.[i % f.states.length] ?? 'stubble' }));
  });
  levels.push(...treads);
  return { levels, houses, buildings, treads, pools, courts, rivers };
}

/** What a village wears bare: 0 (as the hillside) to 1, about its doors, yards and ways. */
export function wearOf(plan, { near = 5 } = {}) {
  const spots = [...plan.houses.map((h) => { const f = toward(h.door); return { x: h.at[0] + f[0] * (h.r + 1), z: h.at[1] + f[1] * (h.r + 1), r: h.r + near }; }), ...plan.buildings.map((b) => ({ x: b.c[0], z: b.c[1], r: b.l / 2 + near }))];
  return (x, z) => { let w = 0; for (const s of spots) { const d = Math.hypot(s.x - x, s.z - z) / s.r; if (d < 1) w = Math.max(w, 1 - d * d); } return w; };
}
export { walk };
