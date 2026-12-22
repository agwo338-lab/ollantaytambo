// The tunnel of the Inca Trail between Sayacmarca and Phuyupatamarka (Fejos
// 1944, p. 56; parameters ROADS.tunnel): a buttress of jointed granite that
// stands out of the slope across the road, and the passage through it along a
// cleft, wide at the floor and narrowing upwards, open to the sky for two
// thirds of a metre between its two halves. The floor and its steps are the
// road's own (./road.mjs, a road with `tunnel`); the ground under the rock is
// kept below them.

import { MP_TERRACES, ROADS, TERRAIN, values } from '../../src/shared/params/index.js';
import { jointed, noise3, rockMesh, smax, weathered } from './rock.mjs';
import { scale3 } from './terraces.mjs';

const T = values(ROADS).tunnel;
const ROCK = values(TERRAIN).cover.rockGranite, FACE = values(MP_TERRACES).albedo.granite;

/**
 * The rock of tunnel road `r` on the hillside nat(x, z), into the RoadMesh M.
 */
export function tunnelRock(r, { nat, M, entry }) {
  const L = r.L, a = r.xz(0), b = r.xz(L), u = { x: (b.x - a.x) / L, z: (b.z - a.z) / L };
  const up = r.profile.upAt(L / 2), n = { x: -u.z * up, z: u.x * up }; // uphill
  const floor = (s) => r.profile.level(s), split = r.profile.pieces[0].s1, mid = floor(L / 2);
  const block = jointed({ dir: Math.atan2(u.z, u.x) + 0.35, size: [4.2, 3.2, 2.6], tilt: [0.16, -0.2], step: 0.9, open: [0.3, 0.5], arris: 0.3, seed: 56 });
  const grain = weathered(0.17, 57), cut = weathered(0.09, 58);
  const field = (x, y, z) => {
    const s = (x - a.x) * u.x + (z - a.z) * u.z, d = (x - a.x) * n.x + (z - a.z) * n.z; // along, and uphill
    const c = Math.min(L, Math.max(0, s)), f = floor(c), h = y - f;
    // The buttress: its top falling with the hill, less steeply than it; a
    // face on the downhill side; an end over each mouth, leaning back.
    const wave = 2.6 * (noise3(x * 0.13, y * 0.13, z * 0.13, 59) - 0.5);
    const top = (y - (mid + 5 + 0.55 * d + 0.3 * (s - L / 2) + 1.3 * Math.sin((s / L) * 2.8 + 0.2))) * 0.88 + wave;
    const face = (-d - 4.1 + 0.3 * (y - mid)) * 0.95 + wave;
    const west = -s - 0.3 + 0.3 * Math.max(0, h) + 0.1 * Math.max(0, -h) - 0.22 * Math.max(0, d) + 0.5 * wave, east = s - L - 0.3 + 0.3 * Math.max(0, h) + 0.24 * Math.max(0, d - 1) + 0.5 * wave;
    let g = smax(smax(top, face, 2.2), smax(west, east, 0.1), 1.6);
    g += block(x, y, z) + grain(x, y, z);
    // The passage: walls leaning together into the cleft.
    const lean = Math.max(0, h) / T.height, half = T.width / 2 - 0.36 * lean ** 1.6 + 0.12 * (noise3(s * 0.7, h * 0.5, d > 0 ? 3.5 : 9.5, 60) - 0.5);
    let hole = smax(Math.abs(d) - half, h - T.height - 0.5 * (noise3(s * 0.45, 2, 1, 61) - 0.3), 0.7);
    // The opening between the halves: a shaft up the cleft.
    hole = Math.min(hole, smax(Math.abs(d + 0.15) - 0.75 - 0.05 * h, Math.max(Math.abs(s - split) - T.opening / 2 - 0.02 * h, -h), 0.25));
    hole = Math.max(hole, -h - 0.5);
    return smax(g, -(hole + cut(x, y, z)), 0.12);
  };
  const box = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, y0: Math.min(floor(0), floor(L)) - 9, y1: Math.max(floor(0), floor(L)) + 15 };
  for (const s of [-2, L + 2]) for (const d of [-8, 14]) {
    const x = a.x + u.x * s + n.x * d, z = a.z + u.z * s + n.z * d;
    box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x); box.z0 = Math.min(box.z0, z); box.z1 = Math.max(box.z1, z);
  }
  // What lies in the hillside is left out, but for the passage.
  const keep = (x, y, z) => { const s = (x - a.x) * u.x + (z - a.z) * u.z, d = (x - a.x) * n.x + (z - a.z) * n.z; return y > nat(x, z) - 0.7 || (Math.abs(d) < 2 && s > -0.5 && s < L + 0.5 && y > floor(s) - 0.45); };
  const g = rockMesh({ box, cell: 0.24, field, keep }), p = g.attributes.position.array, m = g.attributes.normal.array, id = M.id(entry), base = M.ids.length;
  for (let i = 0; i < p.length; i += 3) {
    const [x, y, z] = [p[i], p[i + 1], p[i + 2]], d = (x - a.x) * n.x + (z - a.z) * n.z, s = (x - a.x) * u.x + (z - a.z) * u.z;
    // Under the roof the rock keeps no crust: as the walls' split granite.
    const inside = Math.abs(d) < 1.4 && s > 0.6 && s < L - 0.6 && y - floor(s) < T.height + 0.8;
    const k = 0.86 + 0.28 * noise3(x * 0.4, y * 0.4, z * 0.4, 62);
    M.vert([x, y, z], [m[i], m[i + 1], m[i + 2]], inside ? scale3(FACE, 0.75 * k) : scale3(ROCK, k), id, [0, 0, 65535, 65535]);
  }
  for (const i of g.index.array) M.idx.push(base + i);
  return { vertices: p.length / 3, triangles: g.index.count / 3 };
}
