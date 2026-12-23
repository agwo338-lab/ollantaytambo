// The stops along the Inca Trail that a site's tile builds: the plans of
// data/regions/<region>/stops/*.json (schema in their README) that carry a
// `model` block, which sets a plan into the model: its level, the ground
// shaped under it (`pads`), what roofs it over and how far it is kept open.
// What stands on it: ./parts/stops.mjs.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { lonLatToScene, SITE } from '../../src/shared/config.js';
import { stopFiles } from './stop-files.mjs';
import { localFrame } from './water/shapes.mjs';

const VERSION = 2; // of the ground's code here, for the cache of terrain v2's tiles
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/** The active site's stops: each plan with P([u, v]) → { x, z } of the scene, Y its level 0 and `key`, a hash of the plan. */
export const loadStops = () => stopFiles(SITE.id).map((file) => {
  const text = readFileSync(file, 'utf8'), plan = JSON.parse(text), o = plan.origin;
  const F = localFrame(lonLatToScene(o.lon, o.lat), o.bearing);
  return { ...plan, F, Y: plan.model.floor, P: ([u, v]) => F.xz(v, u), UV: (x, z) => { const q = F.uv(x, z); return [q.v, q.u]; },
    key: [VERSION, createHash('sha256').update(text).digest('hex').slice(0, 12)] };
});

/** A value given at compass bearings [[degrees, value], …] in ascending order, between them. */
function byBearing(T, b) {
  if (T.length === 1) return T[0][1];
  const i = T.findIndex(([a]) => a > b), [a1, v1] = i < 0 ? [T[0][0] + 360, T[0][1]] : T[i], [a0, v0] = i > 0 ? T[i - 1] : i < 0 ? T.at(-1) : [T.at(-1)[0] - 360, T.at(-1)[1]];
  return v0 + (v1 - v0) * smooth((b - a0) / (a1 - a0));
}

/**
 * The ground of a stop. Each pad { c: [u, v], y, r, step, fade } is a level
 * disc at y (over the plan's 0) out to `r` m; past its edge the ground steps by
 * `step` m, behind or before a retaining wall, and gives way to the model's
 * hillside over `fade` m; r, step and fade by compass bearing.
 * @param base (x, z) → the model's hillside
 * @returns { box, lift(x, z), face(x, z) } as cliff() (./approaches.mjs)
 */
export function stopGround(stop, base) {
  const EDGE = 0.75; // m over which the step rises
  const pads = stop.model.pads.map((p) => ({ ...p, at: stop.P(p.c), reach: Math.max(...p.r.map((q) => q[1])) + EDGE + Math.max(...p.fade.map((q) => q[1])) }));
  const box = { x0: Math.min(...pads.map((p) => p.at.x - p.reach)), x1: Math.max(...pads.map((p) => p.at.x + p.reach)), z0: Math.min(...pads.map((p) => p.at.z - p.reach)), z1: Math.max(...pads.map((p) => p.at.z + p.reach)) };
  const polar = (p, x, z) => { const dx = x - p.at.x, dz = z - p.at.z; return { d: Math.hypot(dx, dz), b: ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360 }; };
  const lift = (x, z) => {
    if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) return 0;
    const y0 = base(x, z);
    let y = y0;
    for (const p of pads) {
      const { d, b } = polar(p, x, z);
      if (d > p.reach) continue;
      const e = d - byBearing(p.r, b), w = 1 - smooth((e - EDGE) / byBearing(p.fade, b));
      if (w > 0) y += w * (stop.Y + p.y + byBearing(p.step, b) * smooth(e / EDGE) - y);
    }
    return y - y0;
  };
  // (Grass, not rock: photographs show Runkurakay's spur green to its foot.)
  return { box, lift, face: () => 0 };
}

/** The surface over the ground at (x, z) where a stop's roofs or floors lie on it, for the ground's light; null elsewhere. */
export const stopTop = (stops) => (x, z) => {
  for (const s of stops) for (const r of s.model.roofs ?? []) { const c = s.P(r.c); if (Math.hypot(x - c.x, z - c.z) < r.r) return s.Y + r.y; }
  return null;
};

/** The ground kept open at the stops, for terrain v2 (roads.open). */
export const stopOpen = (stops) => stops.flatMap((s) => (s.model.open ?? []).map(([u, v, r]) => ({ ...s.P([u, v]), r, key: s.key })));

/** The stops' own ways, for the roads (./parts/inca-roads.mjs, v2.ways): each begins or ends on a road, or at the level it gives. */
export const stopWays = (stops) => stops.flatMap((s) => (s.roads ?? []).filter((r) => r.line && s.model).map((r) => ({
  name: `${s.id}-${r.id}`, hw: r.width / 2, points: r.line.map(s.P), y0: r.y0 === undefined ? null : s.Y + r.y0, y1: r.y1 === undefined ? null : s.Y + r.y1,
  key: `stop:${s.id}:${r.id}`, label: `Way at ${s.name}`, evidence: r.evidence, source: r.source, ref: r.ref })));
