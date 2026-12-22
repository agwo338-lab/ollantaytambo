// Ways between the llaqta's levels where neither the scan nor a photograph
// shows one (data/sites/<site>/links.json, placed and frozen by
// tools/cast/plan/links.mjs; LINKS=0 builds without them). A `flight` is a
// stair of the plan it stands in and is built as one; `flying` steps are long
// stones let into a retaining wall's face, one above another along it.
import { existsSync, readFileSync } from 'node:fs';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import * as THREE from 'three';
import { SITE_DATA } from '../../../src/shared/config.js';

const xz = ([x, z]) => ({ x, z });

export function loadLinks(file = `${SITE_DATA}/links.json`) {
  if (process.env.LINKS === '0' || !existsSync(file)) return [];
  return JSON.parse(readFileSync(file, 'utf8')).links.map((l) => {
    const points = l.points.map(xz), L = points.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - points[i].x, q.z - points[i].z), 0);
    return { ...l, key: `link:${l.name}`, link: true, points, ...(l.form === 'flight' ? { profile: [[0, l.foot], [L, l.head]] } : { out: xz(l.out) }) };
  });
}

/**
 * The stones of one flying stair: each a long block, roughly squared, its
 * tail in the wall. P: { run, length, thick, out, tail } in metres
 * (src/shared/params/sites/machu-picchu/terraces.js, links.flying).
 */
export function flyingStones(l, P, { batter, noise }) {
  const [a, b] = l.points, len = Math.hypot(b.x - a.x, b.z - a.z), u = { x: (b.x - a.x) / len, z: (b.z - a.z) / len }, n = l.steps, rise = (l.head - l.foot) / (n + 1);
  return Array.from({ length: n }, (_, k) => {
    const r = (i) => noise(a.x * 3.1 + k * 7.3 + i * 5.7, a.z * 2.7 - i * 3.9, 57) - 0.5; // 0 to 1, less a half
    const top = l.foot + rise * (k + 1) + 0.02 * r(1), s = P.length / 2 + k * P.run + 0.05 * r(2), half = (P.length / 2) * (1 + 0.24 * r(3)), thick = P.thick * (1 + 0.35 * r(4));
    const face = batter * (l.head - top), out = face + P.out * (1 + 0.2 * r(5)), pts = [];
    // Two outlines, the upper drawn in a little, corners cut: a block dressed on its top and rounded by feet.
    for (const [y, d, j] of [[top, 0.025, 0], [top - 0.03, 0, 1], [top - thick * 0.7, 0.01, 2], [top - thick, 0.06, 3]])
      for (const [q, o, i] of [[-half, -P.tail, 0], [half, -P.tail, 1], [half, out - 0.09, 2], [half - 0.1, out, 3], [-half + 0.08, out, 4], [-half, out - 0.07, 5]]) {
        const w = 0.03 * r(7 + i * 4 + j), sq = q - Math.sign(q) * d + w, so = o - (o > 0 ? d : 0) + w;
        pts.push(new THREE.Vector3(a.x + u.x * (s + sq) + l.out.x * so, y + (j ? 0.015 * r(40 + i + j) : 0), a.z + u.z * (s + sq) + l.out.z * so));
      }
    const g = new ConvexGeometry(pts); // (flat faces, each with its own corners)
    g.deleteAttribute('uv');
    const m = g.getAttribute('position').count; g.setIndex(Array.from({ length: m }, (_, i) => i));
    return g;
  });
}
