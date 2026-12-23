// The stop plans (data/regions/urubamba/stops/*.json): the frame and shapes,
// shared by draw.mjs and ground.mjs. Schema: stops/README.md.
import { readFileSync } from 'node:fs';
import { lonLatToFrame, frameToLonLat } from '../../src/shared/config.js';

export const load = (file) => JSON.parse(readFileSync(file, 'utf8'));

const rad = (d) => (d * Math.PI) / 180;

/** Local (u, v) to metres east and north of the plan's origin. */
export function toEN(plan, [u, v]) {
  const c = Math.cos(rad(plan.origin.bearing)), s = Math.sin(rad(plan.origin.bearing));
  return [u * c + v * s, -u * s + v * c];
}

/** Metres east and north of the origin to local (u, v). */
export function fromEN(plan, [e, n]) {
  const c = Math.cos(rad(plan.origin.bearing)), s = Math.sin(rad(plan.origin.bearing));
  return [e * c - n * s, e * s + n * c];
}

export function toLonLat(plan, p) {
  const [e, n] = toEN(plan, p);
  return frameToLonLat(plan.origin, e, -n);
}

export function fromLonLat(plan, lon, lat) {
  const { x, z } = lonLatToFrame(plan.origin, lon, lat);
  return fromEN(plan, [x, -z]);
}

/** The outer outline of a building, rock or floor, as local points. */
export function outlineOf(item) {
  if (item.outline) return item.outline;
  if (item.rect) {
    const { c, l, w, a } = item.rect;
    const d = [Math.sin(rad(a)), Math.cos(rad(a))], q = [d[1], -d[0]];
    return [[-l / 2, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2]]
      .map(([x, y]) => [c[0] + d[0] * x + q[0] * y, c[1] + d[1] * x + q[1] * y]);
  }
  if (item.round) {
    const { c, r } = item.round;
    return Array.from({ length: 24 }, (_, i) => [c[0] + r * Math.cos((i / 24) * 2 * Math.PI), c[1] + r * Math.sin((i / 24) * 2 * Math.PI)]);
  }
  if (item.at && item.r) { // a rock: half axes across and along `turn`, clockwise of +v
    const [a, b] = item.r, t = rad(item.turn ?? 0);
    return Array.from({ length: 24 }, (_, i) => { const x = a * Math.cos((i / 24) * 2 * Math.PI), y = b * Math.sin((i / 24) * 2 * Math.PI); return [item.at[0] + x * Math.cos(t) + y * Math.sin(t), item.at[1] - x * Math.sin(t) + y * Math.cos(t)]; });
  }
  throw new Error(`${item.id}: no shape`);
}

export const centroid = (pts) => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
export const LISTS = ['buildings', 'walls', 'stairs', 'floors', 'water', 'rocks', 'roads'];
